"""Opt-in local Claude CLI transcript test. No remote cache or real account."""
import argparse
import json
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import threading
import time
from http.server import ThreadingHTTPServer

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cli_loopback import Mock, loopback_env

BASE = Path(__file__).resolve().parents[1]


class GapMock(Mock):
    """Return controlled counters. Let the installed CLI write all timestamps."""
    def before_message(self, server, it, emit):
        if not getattr(self, 'hold', 0):
            return
        # A long period without HTTP headers can cause the client to retry.
        # Open the SSE stream and send only ping events until message_start.
        end = time.monotonic() + self.hold
        pings = 0
        while time.monotonic() < end:
            emit('ping')
            pings += 1
            time.sleep(max(0, min(10, end - time.monotonic())))
        print('SSE pings before message_start', pings, flush=True)

    def reply(self, server, it, text, request):
        names = [x['name'] for x in request.get('tools', [])]
        tool = any(
            any(c.get('type') == 'tool_result' for c in m['content'] if isinstance(c, dict))
            for m in request['messages'] if isinstance(m.get('content'), list)
        )
        has_parent = 'GAP_LAB_START' in text
        has_child = 'CHILD_CACHE_LAB' in text
        tokens = 0
        read = 0
        blocks = [dict(type='text', text='STUB_DONE')]
        phase = 'other'
        if has_parent and not tool and 'Agent' in names:
            phase = 'start'
            blocks = [dict(type='tool_use', id='toolu_local_child', name='Agent', input=dict(
                description='Read a synthetic file', subagent_type='Explore',
                prompt='CHILD_CACHE_LAB Read the supplied sample, then respond.'))]
        elif has_child and not has_parent:
            server.child_requests.append(time.monotonic_ns())
            server.child += 1
            phase = 'child-' + str(server.child)
            tokens = 24000
            if server.child < 3:
                if server.child == 2 and server.delay:
                    print("Waiting", server.delay, "seconds before the second synthetic child response.", flush=True)
                    if server.pings:
                        assert request.get('stream')
                        self.hold = server.delay
                    else:
                        time.sleep(server.delay)
                blocks = [dict(type='tool_use', id='toolu_local_read_' + str(it), name='Read',
                               input=dict(file_path=str(server.project / ('file' + str(server.child) + '.txt'))))]
            else:
                tokens, read = 250, 23750
        elif has_parent:
            phase = 'finish'
        print("Local reply", it, phase, "write", tokens, "read", read, flush=True)
        usage = dict(input_tokens=13, output_tokens=11, cache_read_input_tokens=read,
                     cache_creation_input_tokens=tokens,
                     cache_creation=dict(ephemeral_5m_input_tokens=tokens, ephemeral_1h_input_tokens=0))
        return blocks, usage


def run(root, delay, tool_wait, watch=False, pings=False):
    cli = shutil.which('claude')
    if not cli or not shutil.which('node'):
        raise RuntimeError('Install Claude Code CLI and Node.js 20+ for this optional test.')
    srv = ThreadingHTTPServer(('127.0.0.1', 0), GapMock)
    srv.idx, srv.child, srv.delay = 0, 0, 0 if tool_wait else delay
    srv.pings = pings
    srv.incoming, srv.lock, srv.child_requests = [], threading.Lock(), []
    project, home, cfg = [root / k for k in ['project', 'home', 'config']]
    for folder in (project, home, cfg):
        folder.mkdir()
    for i in (1, 2):
        (project / ('file' + str(i) + '.txt')).write_text('Synthetic file ' + str(i) + '\n')
    srv.project = project
    env = loopback_env(home, cfg, root, srv)
    env['API_TIMEOUT_MS'] = str((delay + 120) * 1000)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    monitor = None
    try:
        print(subprocess.check_output([cli, '--version'], cwd=project, env=env, text=True, timeout=15).strip(), flush=True)
        args = [cli, '-p', 'GAP_LAB_START', '--model', 'claude-sonnet-4-6', '--tools', 'Agent,Read',
                '--disable-slash-commands', '--output-format', 'json', '--max-turns', '5']
        if tool_wait:
            print("Waiting", delay, "seconds in the first Read hook before the second request.", flush=True)
            # Temporary, test-only hook. No user settings or projects are touched.
            hook = root / 'hold.py'
            hook.write_text("import json,sys,time\n"
                            "if json.load(sys.stdin)['tool_input']['file_path'].endswith('file1.txt'):\n"
                            f"    time.sleep({delay})\n")
            command = shlex.join([sys.executable, '-I', str(hook)])
            hooks = [dict(type='command', command=command, timeout=delay+30)]
            args += ['--settings', json.dumps(dict(hooks=dict(PreToolUse=[dict(matcher='Read', hooks=hooks)])))]
        if watch:
            (cfg / 'projects').mkdir()
            monitor = subprocess.Popen(['node', str(BASE / 'bin/watch.cjs'), '--json',
                                        '--logged-only', str(cfg / 'projects')], cwd=project, env=env,
                                       text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            assert monitor.stderr.readline().startswith('Watching new records.')
        job = subprocess.run(args, cwd=project, env=env, text=True, capture_output=True, timeout=delay + 100)
        assert job.returncode == 0, 'Local CLI did not complete.'
        result = json.loads(job.stdout)
        assert result.get('result') == 'STUB_DONE' and not result.get('is_error')
        check = r"""
const path=require('node:path'),fs=require('node:fs');
const E=require(process.argv[1]),root=process.argv[2];
function scan(removeRequests){
  const c=E.newCollector();
  for(const f of fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.jsonl'))){
    c.begin(f);
    for(const line of fs.readFileSync(path.join(root,f),'utf8').split('\n')){
      if(line.trim()&&(!removeRequests||JSON.parse(line).type!=='api-request'))c.accept(line);
    }
  }
  const d=c.finish(),steps=d.rows.filter(r=>r.aid);
  return {agents:E.aggregate(steps).agents,gaps:E.pauseStats(steps),
    steps:steps.map(r=>({source:r.clock,request:r.interval,afterReply:r.idleGap,reply:r.replyGap,
      read:r.r,write:r.w,rewrite:r.rewrite,candidate:r.candidate}))};
}
console.log(JSON.stringify({full:scan(false),legacy:scan(true)}));
"""
        output = subprocess.check_output(['node', '-e', check, str(BASE / 'src' / 'engine.js'), str(cfg / 'projects')], text=True)
        parsed = json.loads(output)
        assert len(srv.child_requests) == 3, 'Unexpected extra request or retry'
        observed = [(b - a) / 1e6 for a,b in zip(srv.child_requests, srv.child_requests[1:])]
        print("Milliseconds between arrivals at the local stub:", *(round(i, 1) for i in observed))
        assert all(abs(ms-(delay*1000 if i==(0 if tool_wait else 1) else 0))<15000
                   for i,ms in enumerate(observed)), 'Check tool hook support and system load'
        for view in ['full', 'legacy']:
            steps = parsed[view]['steps']
            print(view, '·', json.dumps(steps, separators=(',', ':')), flush=True)
            assert parsed[view]['agents'] == 1 and len(steps) == 3
            sources = [x['source'] for x in steps]
            assert sources == (['user', 'tool', 'tool'] if view=='legacy' else ['api']*3), sources
            assert [(x['write'],x['read']) for x in steps] == [(24000,0),(24000,0),(250,23750)]
            assert [x['rewrite'] for x in steps] == [False, True, False]
            for pair, x in enumerate(steps[1:]):
                # This checks bucket placement, not clock synchronization.
                assert (x['request'] >= 300000) == (observed[pair] >= 300000)
                assert (x['reply'] >= 300000) == bool(pair==0 and delay>=300)
                assert (x['afterReply'] >= 300000) == bool(pair==0 and tool_wait and delay>=300)
            expected = int(delay >= 300)
            modeled = expected if tool_wait else 0
            assert parsed[view]['gaps'] == dict(gaps=expected, underHour=expected, flagged=modeled, eligible=modeled)
            assert [x['candidate'] for x in steps] == [0, modeled*24000, 0]
        if monitor:
            # Include two scans after the CLI exits, so repeated alerts fail too.
            time.sleep(2.4)
            assert monitor.poll() is None
            monitor.terminate()
            alerts, errors = monitor.communicate(timeout=5)
            assert not errors
            events = [json.loads(line) for line in alerts.splitlines()]
            assert len(events) == int(tool_wait and delay >= 300), 'Unexpected number of alerts'
            for event in events:
                assert event['event'] == 'possible-rewrite' and not event['estimated']
                assert event['requestGapMs'] == parsed['full']['steps'][1]['request']
                assert (event['priorCachedTokens'], event['readTokens'], event['writeTokens']) == (24000, 0, 24000)
            print('Live alerts from scripted usage', len(events), '·', alerts.strip() or 'none', flush=True)
        print('PASS · real CLI timestamps, synthetic counters. No remote cache behavior was tested.', flush=True)
    finally:
        if monitor and monitor.poll() is None:
            monitor.kill()
            monitor.communicate(timeout=5)
        srv.shutdown()
        srv.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--loopback', action='store_true', required=True, help='Use temporary local mock responses.')
    parser.add_argument('--wait', action='store_true', help='Insert a real 305 second pause instead of the short control.')
    parser.add_argument('--tool', action='store_true', help='Place the delay before Read, instead of inside the response.')
    parser.add_argument('--watch', action='store_true', help='Check live terminal alerts against this run.')
    parser.add_argument('--pings', action='store_true', help='Send SSE pings during the slow reply to avoid idle retries.')
    args = parser.parse_args()
    if args.pings and (args.tool or not args.wait):
        parser.error('--pings requires --wait without --tool.')
    with TemporaryDirectory(prefix='branchlight-cache-') as tmp:
        run(Path(tmp), 305 if args.wait else 0, args.tool, args.watch, args.pings)
