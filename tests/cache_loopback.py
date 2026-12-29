"""Opt-in local Claude CLI transcript test. No remote cache or real account."""
import argparse
import json
from pathlib import Path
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
                if server.child == 2:
                    print("Waiting", server.delay, "seconds before the second synthetic child response.", flush=True)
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


def run(root, delay):
    cli = shutil.which('claude')
    if not cli or not shutil.which('node'):
        raise RuntimeError('Install Claude Code CLI and Node.js 20+ for this optional test.')
    srv = ThreadingHTTPServer(('127.0.0.1', 0), GapMock)
    srv.idx, srv.child, srv.delay = 0, 0, delay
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
    try:
        print(subprocess.check_output([cli, '--version'], cwd=project, env=env, text=True, timeout=15).strip(), flush=True)
        args = [cli, '-p', 'GAP_LAB_START', '--model', 'claude-sonnet-4-6', '--tools', 'Agent,Read',
                '--disable-slash-commands', '--output-format', 'json', '--max-turns', '5']
        job = subprocess.run(args, cwd=project, env=env, text=True, capture_output=True, timeout=delay + 100)
        assert job.returncode == 0, 'Local CLI did not complete.'
        result = json.loads(job.stdout)
        assert result.get('result') == 'STUB_DONE' and not result.get('is_error')
        check = """
const path=require('node:path'),fs=require('node:fs');
const E=require(process.argv[1]),root=process.argv[2],c=E.newCollector();
for(const f of fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.jsonl'))){
  c.begin(f);
  for(const line of fs.readFileSync(path.join(root,f),'utf8').split('\\n'))c.accept(line);
}
const d=c.finish(),steps=d.rows.filter(r=>r.aid);
console.log(JSON.stringify({agents:E.aggregate(steps).agents,childCalls:steps.length,
  gaps:E.pauseStats(steps),steps:steps.map(r=>[r.interval,r.w,r.r,r.candidate])}));
"""
        output = subprocess.check_output(['node', '-e', check, str(BASE / 'src' / 'engine.js'), str(cfg / 'projects')], text=True)
        print(output.strip(), flush=True)
        parsed = json.loads(output)
        assert parsed['agents'] == 1 and parsed['childCalls'] == 3
        assert len(srv.child_requests) == 3, 'Unexpected extra request or retry'
        elapsed = (srv.child_requests[1] - srv.child_requests[0]) / 1e6
        logged = parsed['steps'][1][0]
        print(f'First to second child request, measured inside the mock: {elapsed:.1f} ms')
        print(f'First to second assistant timestamp in the CLI file: {logged} ms')
        assert 0 <= elapsed < 300_000
        assert logged >= delay * 1000
        assert [x[1:3] for x in parsed['steps']] == [[24000, 0], [24000, 0], [250, 23750]]
        expected = int(delay >= 300)
        assert parsed['gaps'] == dict(gaps=expected, underHour=expected, flagged=expected, eligible=expected)
        assert parsed['steps'][1][3] == expected * 24000
        print('PASS · real CLI timestamps, synthetic counters. No remote cache behavior was tested.', flush=True)
    finally:
        srv.shutdown()
        srv.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--loopback', action='store_true', required=True, help='Use temporary local mock responses.')
    parser.add_argument('--wait', action='store_true', help='Insert a real 305 second pause instead of the short control.')
    args = parser.parse_args()
    with TemporaryDirectory(prefix='branchlight-cache-') as tmp:
        run(Path(tmp), 305 if args.wait else 0)
