"""Check how a running Claude CLI picks up agent edits. Opt in with --loopback.

Only the agent revision and cache markers come from the request. The local
server supplies every tool call, every response and zero cache tokens.
"""
import argparse
import collections
import csv
import json
import os
from pathlib import Path
import platform
import queue
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import ThreadingHTTPServer

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cli_loopback import Mock, dump, loopback_env

BASE = Path(__file__).resolve().parents[1]
AGENT = 'cache-probe'
MODEL = 'claude-sonnet-4-6'
FIELDS = ['version', 'system', 'location', 'edit', 'mode', 'run', 'phase',
          'after_edit_s', 'input_group', 'body', 'ephemeral_no_ttl', 'explicit_5m', 'explicit_1h',
          'promptCacheRequested', 'cache_creation_input_tokens', 'read_body', 'read_result_s']


def require(test, message):
    if not test:
        raise RuntimeError(message)


def definition(revision):
    ttl = 'experimental:\n  cacheTtl: 1h\n' if revision == 'B' else ''
    return (f'---\nname: {AGENT}\ndescription: Check cache markers\ntools: Read\n'
            f'{ttl}---\nDefinition BRANCHLIGHT_REV_{revision}. End with STUB_DONE.\n')


def edit(s):
    if s.edit in ('file', 'ttl'):
        body = definition('B')
        if s.edit == 'ttl':
            body = body.replace('BRANCHLIGHT_REV_B', 'BRANCHLIGHT_REV_A')
        s.file.write_text(body, encoding='utf-8')
    else:
        s.settings.write_text(dump({'subagentPromptCacheTtl': '1h'}), encoding='utf-8')
    s.edited = time.monotonic()


def markers(body):
    """Only API cache controls, never tool input or message text."""
    for section in ('system', 'tools', 'messages'):
        parts = body.get(section)
        if not isinstance(parts, list):
            continue
        for part in parts:
            content = part.get('content') if section == 'messages' else [part]
            if isinstance(content, list):
                for block in content:
                    if isinstance(block, dict) and 'cache_control' in block:
                        yield block['cache_control']
    if 'cache_control' in body:
        yield body['cache_control']


def counts(values):
    groups = collections.Counter()
    for value in values:
        require(value.get('type') == 'ephemeral', 'Unknown marker type.')
        key = value.get('ttl', 'omitted')
        require(key in ('omitted', '5m', '1h'), 'Unknown TTL.')
        groups[key] += 1
    require(groups, 'No ephemeral marker on the child request.')
    return (groups['omitted'], groups['5m'], groups['1h'])


def wait_until(s, delay):
    time.sleep(max(0, s.edited + delay - time.monotonic()))


class Probe(Mock):
    def read_before_launch(self, s, it, request):
        """Read the file in the parent twice, before the first and second children."""
        if s.parents in (1, 3):
            if s.parents == 1:
                edit(s)
            wait_until(s, s.delays[s.parents // 2])
            s.read_id = f'toolu_read_{it}'
            return [dict(type='tool_use', id=s.read_id, name='Read', input=dict(file_path=str(s.file)))]
        result = [b for b in request['messages'][-1]['content']
                  if isinstance(b, dict) and b.get('type') == 'tool_result' and b.get('tool_use_id') == s.read_id]
        require(len(result) == 1 and not result[0].get('is_error'), 'Parent Read failed.')
        content = dump(result[0]['content'])
        require('BRANCHLIGHT_REV_B' in content and 'cacheTtl: 1h' in content, 'Missing edited definition.')
        s.reads[s.phases[len(s.observed)]] = ('B', f'{time.monotonic() - s.edited:.3f}')
        return self.delegate(it)

    @staticmethod
    def delegate(it):
        return [dict(type='tool_use', id=f'toolu_probe_{it}', name='Agent',
                     input=dict(description='Check markers', subagent_type=AGENT,
                                prompt=f'TTL_PROBE_CHILD {it}. Reply STUB_DONE.'))]

    def reply(self, s, it, text, request):
        blocks = [dict(type='text', text='STUB_DONE')]
        names = [tool['name'] for tool in request.get('tools', [])]
        parent = 'TTL_PROBE_PARENT' in text
        if parent and 'Agent' in names:
            s.parents += 1
            # A single turn uses multiple Agent results before returning
            # control to stdin. All other turns issue exactly one Agent call.
            if s.multi and not s.read_first and s.parents == 2:
                edit(s)
            if s.multi and s.read_first and s.parents <= s.targets:
                blocks = self.read_before_launch(s, it, request)
            elif s.multi and s.tool and s.parents in (2, 4):
                i = s.parents // 2 - 1
                target = s.edited + s.delays[i]
                s.files[i].write_text(str(target), encoding='utf-8')
                blocks = [dict(type='tool_use', id=f'toolu_read_{it}', name='Read',
                               input=dict(file_path=str(s.files[i])))]
            elif s.parents <= s.targets:
                if s.multi and not s.tool and s.parents > 1:
                    wait_until(s, s.delays[s.parents - 2])
                blocks = self.delegate(it)
        elif not parent and 'TTL_PROBE_CHILD' in text:
            elapsed = '' if s.edited is None else f'{time.monotonic() - s.edited:.3f}'
            rev = re.findall('BRANCHLIGHT_REV_([AB])', dump(request.get('system', [])))
            require(len(rev) == 1, 'Expected one body revision.')
            s.observed[f'msg_lab_{it}'] = (s.phases[len(s.observed)], elapsed, rev[0],
                                          counts(markers(request)))
        return blocks, dict(input_tokens=10, output_tokens=3, cache_read_input_tokens=0,
                            cache_creation_input_tokens=0, cache_creation=dict(
                                ephemeral_5m_input_tokens=0, ephemeral_1h_input_tokens=0))


def turn(s, calls):
    s.multi = calls > 1
    s.targets = calls
    if s.multi and (s.read_first or s.tool):
        s.targets = 4 if s.read_first else 5
    s.parents = 0


def read_delays(s, root):
    """Hold the parent's two local Read calls instead of holding the HTTP reply."""
    s.files = [s.project / f'wait-{i}.txt' for i in range(2)]
    hook = root / 'hold.py'
    hook.write_text(
        'import json, pathlib, sys, time\n'
        'p = pathlib.Path(json.load(sys.stdin)["tool_input"]["file_path"])\n'
        'if p.name in ("wait-0.txt", "wait-1.txt"):\n'
        '    target = float(p.read_text())\n'
        '    start = time.monotonic()\n'
        '    time.sleep(max(0, target - start))\n'
        '    p.with_suffix(".done").write_text(str(time.monotonic() - start))\n',
        encoding='utf-8')
    run = shlex.join([sys.executable, '-I', str(hook)])
    hooks = [dict(type='command', command=run, timeout=s.delays[-1] + 30)]
    spec = dict(hooks=dict(PreToolUse=[dict(matcher='Read', hooks=hooks)]))
    s.args += ['--settings', dump(spec)]


def stream(s, one_turn, restart=False):
    args = s.args + ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json',
                     '--verbose', '--max-turns', '12']
    # A bounded read also covers CLI versions which do not support stream-json.
    replies = queue.Queue()

    def read(pipe):
        for line in pipe:
            item = json.loads(line)
            if item.get('type') == 'result':
                replies.put(item)
        replies.put(None)

    proc = subprocess.Popen(args, cwd=s.project, env=s.env, text=True, stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    reader = threading.Thread(target=read, args=(proc.stdout,), daemon=True)
    reader.start()
    try:
        session = None
        for i in range(1 if restart else 2 if one_turn else 3):
            if not one_turn and not restart and i:
                if i == 1:
                    edit(s)
                wait_until(s, s.delays[i - 1])
            turn(s, 3 if one_turn and i == 0 else 1)
            proc.stdin.write(dump(dict(type='user', message=dict(
                role='user', content=f'TTL_PROBE_PARENT {i}'))) + '\n')
            proc.stdin.flush()
            result = replies.get(timeout=110 + s.delays[-1])
            require(result and not result.get('is_error') and result.get('result') == 'STUB_DONE',
                    'Local CLI turn failed.')
            session = session or result.get('session_id')
            require(session and result.get('session_id') == session, 'Session changed between turns.')
        proc.stdin.close()
        require(proc.wait(timeout=20) == 0, 'Local CLI process failed.')
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
        reader.join(2)
        proc.stdout.close()
        if not proc.stdin.closed:
            proc.stdin.close()


def terminal(s, version, one_turn):
    """Optional macOS terminal control. Only type in the isolated test PTY."""
    import fcntl
    import pty
    import select
    import struct
    import termios

    env = dict(s.env, TERM='xterm-256color', COLUMNS='126', LINES='42')
    config = dict(theme='dark', hasCompletedOnboarding=True, lastOnboardingVersion=version)
    (s.settings.parent / '.claude.json').write_text(dump(config), encoding='utf-8')
    args = s.args + ['--permission-mode', 'default', '--allowedTools', 'Agent(cache-probe)']
    fd, slave = pty.openpty()
    fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack('HHHH', 42, 126, 0, 0))

    def drain(seconds):
        bound = time.monotonic() + seconds
        buf = bytearray()
        while time.monotonic() < bound:
            if select.select([fd], [], [], 0.03)[0]:
                chunk = os.read(fd, 65536)
                require(chunk, 'Terminal closed early.')
                if b'\x1b[6n' in chunk:
                    os.write(fd, b'\x1b[1;1R')
                buf.extend(chunk)
        clean = re.sub(r'\x1b\[[0-9;:?<>]*[a-zA-Z@~]|\x1b\][^\x07]*\x07', '',
                       buf.decode('utf-8', 'ignore'))
        return re.sub(r'\s+', '', clean)

    proc = subprocess.Popen(args, cwd=s.project, env=env, stdin=slave, stdout=slave,
                            stderr=slave, start_new_session=True)
    os.close(slave)
    try:
        screen = drain(2.5)
        require('Trustthisfolder?' in screen and str(s.project.resolve()) in screen and
                '❯No,exit' in screen and 'Yes,Itrustthisfolder' in screen, 'Unexpected project prompt.')
        os.write(fd, b'\x1b[B')
        require('❯Yes,Itrustthisfolder' in drain(.3), 'Unexpected project choice.')
        os.write(fd, b'\r')
        screen = drain(2)
        require('DoyouwanttousethisAPIkey?' in screen and s.env['ANTHROPIC_API_KEY'] in screen
                and '❯No' in screen, 'Expected the local dummy key.')
        os.write(fd, b'\x1b[A')
        require('❯Yes' in drain(.3), 'Unexpected key choice.')
        os.write(fd, b'\r')
        drain(2)
        for i, delay in enumerate((0, 0) if one_turn else (0,) + s.delays):
            if i == 1 and not one_turn:
                edit(s)
            if i and not one_turn:
                drain(max(0, s.edited + delay - .3 - time.monotonic()))
            turn(s, 3 if i == 0 and one_turn else 1)
            os.write(fd, f'TTL_PROBE_PARENT {i}'.encode())
            drain(.3)
            os.write(fd, b'\r')
            expected = ((2 if s.read_first else 3) if one_turn else 1) + i
            end = time.monotonic() + 15 + (s.delays[-1] if s.multi else 0)
            while time.monotonic() < end and (len(s.observed) < expected or s.parents <= s.targets):
                drain(.1)
            drain(.65)
            require(len(s.observed) == expected and s.parents == s.targets + 1, 'Incomplete terminal turn.')
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
        os.close(fd)


def verify(s, cfg, version, opts, run):
    # Join on the mock message id, then use the CLI's actual requestRef.
    lines, groups = {}, {}
    sessions, children = set(), set()
    restart_session = None
    for path in (cfg / 'projects').rglob('agent-*.jsonl'):
        entries = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines()]
        first_input = next(v for v in entries if v.get('type') == 'user')
        pid = first_input.get('turnPromptId') or first_input.get('promptId')
        require(pid, 'No prompt id on the child input.')
        requests = {v['id']: v for v in entries if v.get('type') == 'api-request'}
        for v in entries:
            if v.get('type') != 'assistant':
                continue
            mid = v['message']['id']
            require(mid in s.observed and mid not in lines, 'Unexpected child response.')
            phase, elapsed, rev, wire = s.observed[mid]
            req = requests[v['requestRef']]
            require(wire == counts(item['value'] for item in req['cacheControl']),
                    'Local markers differ from the request.')
            ttl = v['promptCacheRequested']
            require(ttl == ('1h' if wire[2] == sum(wire) else '5m' if wire[2] == 0 else 'mixed'),
                    'Requested TTL and markers differ.')
            writes = v['message']['usage']['cache_creation_input_tokens']
            require(writes == 0, 'Unexpected cache usage.')
            require(v['attributionAgent'] == AGENT and v['agentId'] == req['agentId']
                    and v['sessionId'] == req['sessionId'], 'Agent mismatch.')
            children.add(v['agentId'])
            if phase != 'restart':
                sessions.add(v['sessionId'])
            else:
                restart_session = v['sessionId']
            groups[mid] = (v['sessionId'], pid)
            system = f'{platform.system()}-{platform.machine()}'
            lines[mid] = [version, system, opts.location, opts.edit, opts.mode, run,
                          phase, elapsed, rev, *wire, ttl, writes, *s.reads.get(phase, ('', ''))]
    require(len(sessions) == 1 and len(children) == len(s.phases) == len(lines) == len(s.observed),
            'Expected different children in the same live session before restart.')
    require(restart_session not in sessions, 'Restart did not start a new session.')
    turns = {}
    results = []
    for mid in s.observed:
        row = lines[mid]
        index = turns.setdefault(groups[mid], len(turns) + 1)
        row.insert(8, index)
        results.append(row)
    expected = [1, 1, 1, 2, 3] if len(s.phases) == 5 else [1, 2, 3, 4]
    if s.read_first:
        expected = [1, 1, 2, 3]
    require([r[8] for r in results] == expected, 'Unexpected prompt group on child input.')
    if s.read_first:
        require(list(s.reads) == ['first', 'second'], 'Missing parent Read results.')
    if s.tool:
        for i, file in enumerate(s.files):
            done = file.with_suffix('.done')
            require(done.exists(), 'A Read hook did not run.')
            if opts.wait:
                hold = s.delays[i] - (s.delays[i-1] if i else 0)
                require(float(done.read_text(encoding='utf-8')) >= hold - 1, 'Unexpectedly short Read delay.')
    if opts.wait:
        for when, row in zip(s.delays, results if s.read_first else results[1:3]):
            require(when <= float(row[7]) < when + 1, 'Dispatch outside the target one-second window.')
    if opts.check_engine:
        audit = r"""
const fs=require('node:fs'),path=require('node:path'),E=require(process.argv[1]);
const root=process.argv[2],c=E.newCollector();
for(const file of fs.readdirSync(root,{recursive:true})){
  if(!/^agent-.*\.jsonl$/.test(path.basename(file)))continue;
  c.begin(file);
  for(const line of fs.readFileSync(path.join(root,file),'utf8').split('\n'))c.accept(line);
}
const d=c.finish(),turns=new Map(),pairs=E.ttlComparisons(d.rows);
console.log(JSON.stringify(d.rows.map(r=>{
  if(!turns.has(r.pid))turns.set(r.pid,turns.size+1);
  return [r.pid?turns.get(r.pid):0,r.ttl,r.written,r.controls.implicit,r.controls.five,r.controls.hour,
    pairs.has(r)?r.changeInput:null];
})));
"""
        actual = json.loads(subprocess.check_output(
            ['node', '-e', audit, str(BASE / 'src' / 'engine.js'), str(cfg / 'projects')],
            cwd=s.project, env=s.env, text=True, timeout=15))
        reference = []
        for idx, row in enumerate(results):
            relation = None
            if idx and row[6] != 'restart':
                relation = 'same' if results[idx - 1][8] == row[8] else 'different'
            reference.append([row[8], row[13], 'none', *row[10:13], relation])
        require(actual == reference, 'Branchlight and the request capture disagree.')
    return results


def conduct(root, cli, opts, run):
    home, cfg, project = (root / k for k in ('home', 'config', 'project'))
    for folder in (home, cfg, project):
        folder.mkdir()
    with ThreadingHTTPServer(('127.0.0.1', 0), Probe) as s:
        s.idx, s.lock, s.incoming = 0, threading.Lock(), []
        s.env = loopback_env(home, cfg, root, s)
        s.env['API_TIMEOUT_MS'] = '180000'
        s.args = [cli, '--model', MODEL, '--tools', 'Agent,Read']
        s.settings, s.project = cfg / 'settings.json', project
        s.file = (cfg if opts.location == 'user' else project / '.claude') / 'agents' / (AGENT + '.md')
        s.file.parent.mkdir(parents=True)
        s.file.write_text(definition('A'), encoding='utf-8')
        s.observed, s.edited, s.edit = {}, None, opts.edit
        s.delays = (4, 305 if opts.long else 67) if opts.wait else (.5, 2)
        s.tool = opts.mode == 'tool'
        s.read_first, s.reads = opts.mode.endswith('read-first'), {}
        if s.tool:
            read_delays(s, root)
        s.phases = ['before', 'first', 'second-305s' if opts.long else 'second']
        if s.read_first:
            s.phases = ['first', 'second', 'next-input']
        elif opts.mode in ('turn', 'terminal-turn', 'tool'):
            s.phases.append('next-input')
        s.phases.append('restart')
        version = subprocess.check_output([cli, '--version'], cwd=project, env=s.env,
                                          text=True, timeout=15).strip().split()[0]
        require(re.fullmatch(r'\d+\.\d+\.\d+', version), 'Unrecognized CLI version.')
        thread = threading.Thread(target=s.serve_forever, daemon=True)
        thread.start()
        try:
            if opts.mode.startswith('terminal'):
                terminal(s, version, opts.mode != 'terminal')
            else:
                stream(s, opts.mode != 'inputs')
            require(len(s.observed) == len(s.phases) - 1, 'Missing child before restart.')
            stream(s, False, restart=True)
            return verify(s, cfg, version, opts, run)
        finally:
            s.shutdown()
            thread.join(2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--loopback', action='store_true', required=True, help='Use a temporary local stub.')
    parser.add_argument('--cli', default='claude', help='Path to a Claude Code executable.')
    parser.add_argument('--mode', choices=('turn', 'inputs', 'terminal', 'terminal-turn', 'tool',
                                           'read-first', 'terminal-read-first'), default='turn',
                        help='inputs and terminal use separate inputs. read-first starts without a baseline child.')
    parser.add_argument('--edit', choices=('file', 'ttl', 'settings'), default='file',
                        help='Change TTL and body, TTL alone, or subagentPromptCacheTtl in settings.json.')
    parser.add_argument('--location', choices=('user', 'project'), default='project')
    parser.add_argument('--long', action='store_true', help='With --mode tool --wait, delay the second dispatch to +305 s.')
    parser.add_argument('--wait', action='store_true', help='Dispatch at +4 s and +67 s after editing.')
    parser.add_argument('--check-engine', action='store_true', help='Compare every child with Branchlight using Node.js 22+.')
    parser.add_argument('--repeat', type=int, default=1)
    opts = parser.parse_args()
    if opts.mode.endswith('read-first') and (opts.edit != 'file' or opts.location != 'project'):
        parser.error('Read-first trials require --edit file --location project.')
    if opts.long and not (opts.mode == 'tool' and opts.wait):
        parser.error('--long requires --mode tool --wait.')
    if opts.mode.startswith('terminal') and (not opts.wait or platform.system() != 'Darwin'):
        parser.error('The terminal control requires macOS and --wait.')
    cli = shutil.which(opts.cli)
    if not cli or opts.repeat < 1:
        parser.error('Check --cli and --repeat.')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(FIELDS)
    for run in range(1, opts.repeat + 1):
        with tempfile.TemporaryDirectory(prefix='branchlight-ttl-') as tmp:
            writer.writerows(conduct(Path(tmp).resolve(), str(Path(cli).resolve()), opts, run))
        sys.stdout.flush()


if __name__ == '__main__':
    main()
