"""Loopback-only deterministic Claude CLI test. No model or user account."""
import sys, json, threading, os, subprocess, pathlib, shutil, tempfile, gzip, re
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
def dump(v):return json.dumps(v,separators=(',',':'))
def loopback_env(home,cfg,root,srv):
    return dict(HOME=str(home),CLAUDE_CONFIG_DIR=str(cfg),PATH=os.environ['PATH'],TMPDIR=str(root),ANTHROPIC_BASE_URL=f'http://127.0.0.1:{srv.server_port}',ANTHROPIC_API_KEY='local-synthetic-only',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC='1',DISABLE_TELEMETRY='1',DISABLE_ERROR_REPORTING='1',DISABLE_AUTOUPDATER='1',DISABLE_NON_ESSENTIAL_MODEL_CALLS='1',CLAUDE_CODE_DISABLE_BACKGROUND_TASKS='1',CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY='1',NO_PROXY='127.0.0.1,localhost',HTTPS_PROXY='http://127.0.0.1:1',HTTP_PROXY='http://127.0.0.1:1',LANG='en_US.UTF-8',CFFIXED_USER_HOME=str(home),CLAUDE_CODE_DISABLE_AUTO_MEMORY='1',CLAUDE_CODE_DISABLE_CLAUDE_MDS='1')

class Mock(BaseHTTPRequestHandler):
    def log_message(self,*_):pass
    def before_message(self,server,it,emit):
        pass
    def json(self,v):
        b=dump(v).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def reply(self,s,it,t,v):
        if 'BRANCHLIGHT_MAIN' in t and '"type":"tool_result"' not in t and any(a['name']=='Agent' for a in v.get('tools',[])):
            blocks=[dict(type='tool_use',id=f'toolu_test_{it}_{n}',name='Agent',input=dict(description='Read only example',prompt='BRANCHLIGHT_STUB reply with ok.',subagent_type='Explore')) for n in range(s.n)]
        else: blocks=[dict(type='text',text='STUB_DONE')]
        usage=dict(input_tokens=10*it,output_tokens=25*it,cache_read_input_tokens=2000*it,cache_creation_input_tokens=1800*it,cache_creation=dict(ephemeral_5m_input_tokens=1800*it,ephemeral_1h_input_tokens=0))
        return blocks,usage
    def do_GET(self):
        self.json({'data':[]})
    def do_POST(self):
        raw=self.rfile.read(int(self.headers.get('Content-Length','0')))
        if self.headers.get('Content-Encoding')=='gzip':raw=gzip.decompress(raw)
        if 'count_tokens' in self.path:return self.json({'input_tokens':110})
        if not self.path.startswith('/v1/messages'):return self.json({})
        v=json.loads(raw); s=self.server
        with s.lock:
            s.idx+=1; it=s.idx
        assert self.client_address[0]=='127.0.0.1'
        msgs=v['messages']; t=dump(msgs)
        s.incoming.append(t)
        model=v.get('model','claude-sonnet-4-6')
        blocks,usage=self.reply(s,it,t,v)
        reason='tool_use' if blocks[0]['type']=='tool_use' else 'end_turn'
        msg=dict(id='msg_lab_'+str(it),type='message',role='assistant',content=blocks,model=model,stop_reason=reason,stop_sequence=None,usage=usage)
        if not v.get('stream'):return self.json(msg)
        self.send_response(200);self.send_header('Content-Type','text/event-stream');self.send_header('Cache-Control','no-cache');self.end_headers()
        def emit(typ,**kwargs):
            self.wfile.write(('event: '+typ+'\ndata: '+dump({'type':typ,**kwargs})+'\n\n').encode());self.wfile.flush()
        self.before_message(s,it,emit)
        emit('message_start',message=dict(msg,content=[],stop_reason=None,usage=dict(usage,output_tokens=1)))
        for i,b in enumerate(blocks):
            istext=b['type']=='text';emit('content_block_start',index=i,content_block=dict(b,text='') if istext else dict(b,input={}))
            emit('content_block_delta',index=i,delta={'type':'text_delta','text':b['text']} if istext else {'type':'input_json_delta','partial_json':dump(b['input'])})
            emit('content_block_stop',index=i)
        emit('message_delta',delta={'stop_reason':reason,'stop_sequence':None},usage=usage)
        emit('message_stop')
BASE=pathlib.Path(__file__).resolve().parents[1]
def run(root,prompt=None,observe=False,n=2):
    srv=ThreadingHTTPServer(('127.0.0.1',0),Mock);srv.idx=0;srv.n=n;srv.incoming=[];srv.lock=threading.Lock()
    worker=threading.Thread(target=srv.serve_forever,daemon=True);worker.start()
    home=root/'home';home.mkdir();cfg=root/'config';cfg.mkdir(); project=root/'project';project.mkdir()
    exe=shutil.which('claude');assert exe
    env=loopback_env(home,cfg,root,srv)
    args=[exe]
    if prompt is not None:
        policy=dict(prompt=prompt,session=8,observe=observe,workflow=True)
        launcher=root/'launcher test.py'
        source=(BASE/'src'/'guard.py').read_text(encoding='utf-8')
        launcher.write_text(re.sub('^POLICY = .*$', 'POLICY = '+repr(policy),source,flags=re.M),encoding='utf-8')
        args=[sys.executable,'-I',str(launcher),'run']
    args+=['-p','BRANCHLIGHT_MAIN','--model','claude-sonnet-4-6','--tools','Agent','--disable-slash-commands','--output-format','json','--max-turns','4']
    try:
        p=subprocess.run(args,env=env,cwd=project,capture_output=True,timeout=45,text=True)
        if p.returncode:
            raise RuntimeError('Local client failed. Check local binary, version and loopback support.')
        result=json.loads(p.stdout)
        assert result['result']=='STUB_DONE' and not result['is_error']
        matches=0 if prompt is None else max(n-prompt,0)
        expected=n if observe else n-matches
        if prompt is not None:
            assert f'observed: {n} | policy matches: {matches}' in p.stderr
        folder=cfg/'projects'
        assert len(list(folder.rglob('agent-*.jsonl')))==expected
        assert (any('Branchlight:' in t for t in srv.incoming) or expected==n)
        check='''
const path=require('node:path'),fs=require('node:fs');
const E=require(process.argv[1]),root=process.argv[2],c=E.newCollector();
for(const f of fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.jsonl'))){
  c.begin(f);
  for(const line of fs.readFileSync(path.join(root,f),'utf8').split('\\n')) c.accept(line);
}
const d=c.finish(),g=E.aggregate(d.rows);
console.log(JSON.stringify([g.total.calls,g.agents,g.total.usd,g.total.w,d.events.length,
  E.replay(d.events,{prompt:Number(process.argv[3]),session:8,workflow:true}).filter(x=>x.reason).length]));
'''
        calls,actors,price,writes,events,replayed=json.loads(subprocess.check_output(
            ['node','-e',check, str(BASE/'src'/'engine.js'),str(folder),str(n if prompt is None else prompt)],text=True))
        assert (calls,actors,events,replayed)==(expected+2,expected,n,matches)
        assert abs(result['total_cost_usd']-price)<0.000001
        assert writes==1800*calls*(calls+1)//2
        print(f"PASS cap={prompt} observe={observe} tool requests={events} matches={matches} "
              f"child logs={actors} calls={calls} cache writes={writes} reference USD={price:.5f}")
    finally: srv.shutdown();srv.server_close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Optional loopback-only Claude CLI test. Requires Node 20+ and local Claude Code 2.1.346+. Uses temporary HOME, fake key and scripted localhost responses. No live model.')
    parser.add_argument('--loopback',action='store_true',required=True,help='Start temporary localhost server and invoke installed Claude Code on a synthetic test.')
    parser.parse_args()
    for limit,watch in [(None,False),(0,False),(1,False),(2,False),(1,True)]:
        with tempfile.TemporaryDirectory(prefix='branchlight mock ') as folder:
            run(pathlib.Path(folder),limit,watch)
