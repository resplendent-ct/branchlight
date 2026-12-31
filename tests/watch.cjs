'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/engine.js'),D=require('../src/demo.js');
const {newWatch,alerts,describe}=require('../bin/watch.cjs');
const sample=path.resolve(__dirname,'../examples/clocks');
const run=(...args)=>spawnSync(process.execPath,[path.resolve(__dirname,'../bin/watch.cjs'),...args],{encoding:'utf8'});
function setup(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'branchlight-watch-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'agent-PRIVATE.jsonl'),events=[],notes=[];
  const scan=newWatch(dir,{},event=>events.push(event),(...args)=>notes.push(args)).scan;
  const put=(text,append=true)=>fs.writeFileSync(file,text,{flag:append?'a':'w'});
  return {dir,file,events,notes,scan,put};
}
const rows=D.clockSample().lines;
const text=list=>list.map(r=>JSON.stringify(r)).join('\n')+'\n';
const lines=(start,end)=>text(rows.slice(start,end));
const tokens=(...xs)=>xs.map(v=>v.requestGapMs);

test('watch CLI reports only pauses with token evidence, including hour-plus rewrites',()=>{
  const full=run('--once','--json',sample),logged=run('--once','--json','--logged-only',sample);
  assert.equal(full.status,0);assert.equal(logged.status,0);
  const all=full.stdout.trim().split('\n').map(JSON.parse);
  assert.deepEqual(tokens(...all),[305001,300000,3600000]);
  assert.deepEqual(all.map(a=>[a.line,a.estimated,a.synthetic]),[[8,false,true],[10,true,true],[12,true,true]]);
  assert.deepEqual(JSON.parse(logged.stdout),all[0]);
  assert.equal(all[0].writeTokens,24000);assert.equal(all[0].priorCachedTokens,24000);
  assert.equal(all[0].readTokens,0);assert.equal(all[0].event,'possible-rewrite');
  assert.match(run('--once','--zh',sample).stdout,/疑似重写 · 请求相隔 ≈300 s/);
  assert.match(describe(all[0],false),/request gap 305\.001 s/);
  assert.equal(run('--once',path.join(sample,'../issue-120261')).stdout,'');
  assert.doesNotMatch(full.stdout+full.stderr,/synthetic-clock|clock-check|\/synthetic|Explore|2026|PRIVATE/);
});
test('startup establishes a silent baseline. Only appended completed calls alert, once',t=>{
  const {file,put,events,scan}=setup(t);
  put(lines(0,8));assert.equal(scan(),1);assert.equal(events.length,0);
  put(lines(8,10));scan();scan();
  assert.deepEqual(tokens(...events),[300000]);
  put(lines(9,10));scan();assert.equal(events.length,1);
  put(lines(10,13));scan();assert.deepEqual(tokens(...events),[300000,3600000]);
  assert.equal(fs.readFileSync(file,'utf8'),lines(0,10)+lines(9,10)+lines(10,13));
});
test('a complete startup record without its newline stays historical, including after rotation',t=>{
  const {put,events,scan,file}=setup(t);
  const initial=lines(0,8).trimEnd();
  put(initial);scan();assert.equal(events.length,0);
  assert.equal(JSON.parse(run('--once','--json',file).stdout).requestGapMs,305001);
  put('\r\n');scan();assert.equal(events.length,0);
  put(lines(8,10));scan();assert.deepEqual(tokens(...events),[300000]);
  fs.renameSync(file,file+'.old');put(initial+' ');scan();
  put('\n'+lines(8,10));scan();assert.deepEqual(tokens(...events),[300000,300000]);
});
test('a record still being written at startup is new once completed',t=>{
  const {put,events,scan}=setup(t);
  const data=lines(0,8),head=data.lastIndexOf('}');
  // The truncated object still ends in a closing brace from an inner field.
  const at=data.lastIndexOf('}',head-1)+1;
  assert.ok(at>data.lastIndexOf('\n',head));
  put(data.slice(0,at));scan();
  put(data.slice(at,-1));scan();assert.equal(events.length,0);
  put('\n');scan();scan();assert.deepEqual(tokens(...events),[305001]);
});
test('read an incomplete multibyte line once and discover new subagent files',t=>{
  const {dir,file,put,events,scan,notes}=setup(t);
  assert.equal(scan(),0);
  const last=structuredClone(rows[7]);
  last.message.content=[{type:'text',text:'PRIVATE 中文💡'}];
  const buf=Buffer.from(text([last])),split=buf.indexOf(Buffer.from('💡'))+1;
  put(lines(0,7));put(buf.subarray(0,split));scan();
  put(buf.subarray(split,-1));scan();assert.equal(events.length,0);
  put('\n');scan();assert.deepEqual(tokens(...events),[305001]);
  assert.equal(notes.length,0);
  const nested=path.join(dir,'new','subagents');fs.mkdirSync(nested,{recursive:true});
  fs.copyFileSync(file,path.join(nested,'agent-new.jsonl'));scan();
  assert.deepEqual(events.map(r=>r.file),['F001','F002']);
  assert.doesNotMatch(JSON.stringify(events),/PRIVATE|中文|2026|clock|synthetic-/);
});
test('symbolic links, hidden descendants, non-agent files and main sessions stay out',t=>{
  const {dir,file,events,scan}=setup(t);
  scan();
  const temp=path.join(dir,'.old');fs.mkdirSync(temp);
  fs.writeFileSync(path.join(temp,'agent-old.jsonl'),lines(0,8));
  fs.symlinkSync(temp,path.join(dir,'link-dir'),'dir');
  fs.symlinkSync(path.join(temp,'agent-old.jsonl'),file,'file');
  const manual=path.join(dir,'manual.jsonl');fs.writeFileSync(manual,lines(0,8));
  assert.equal(scan(),0);assert.equal(events.length,0);
  assert.equal(run('--once',file).status,1);
  assert.equal(run('--once','--json',manual).status,0);
  assert.equal(JSON.parse(run('--once','--json',manual).stdout).requestGapMs,305001);
  const main=rows.map(({agentId,...rest})=>rest);
  fs.writeFileSync(manual,text(main));assert.equal(run('--once',manual).stdout,'');
});
test('no replay after truncation or replacement and no pairing across damaged lines',t=>{
  const {file,put,scan,events,notes}=setup(t);
  scan();put(lines(0,13));scan();assert.equal(events.length,3);
  put(lines(0,8),false);scan();assert.equal(events.length,3);
  put(lines(8,10));scan();assert.equal(events.length,4);
  fs.renameSync(file,file+'.old');
  put(lines(0,8));scan();assert.equal(events.length,4);
  put('{"bad":\n'+lines(8,10));scan();scan();
  assert.equal(events.length,4);assert.deepEqual(notes,[['incomplete','F001']]);
  assert.deepEqual([...new Set(events.map(a=>a.file))],['F001']);
});
test('mixed fixtures never generate unlabelled alerts and invalid paths are private',t=>{
  const {file,put,scan,events,notes}=setup(t);
  scan();
  const data=structuredClone(rows);
  delete data[7].branchlightSyntheticFixture;
  put(text(data));scan();assert.equal(events.length,0);assert.equal(notes.length,1);
  for(const args of [[file+'-PRIVATE'],['--unsafe',file],[],[file,file]]){
    const result=run(...args);assert.equal(result.status,1);
    assert.doesNotMatch(result.stdout+result.stderr,/PRIVATE|at Object|Error:/);
  }
  assert.match(run('--help').stdout,/--logged-only/);
});
test('opt-in local filenames are only sent to stderr and control codes stay escaped',t=>{
  const {dir}=setup(t);
  const name='agent-PRIVATE'+(process.platform==='win32'?'':'\x1b[31m\n\u202e')+'.jsonl';
  fs.writeFileSync(path.join(dir,name),lines(0,8));
  const quiet=run('--once','--json',dir),located=run('--once','--locate','--json',dir);
  assert.equal(quiet.stdout,located.stdout);assert.equal(JSON.parse(located.stdout).file,'F001');
  assert.equal(quiet.stderr,'');assert.doesNotMatch(located.stdout,/PRIVATE/);
  assert.match(located.stderr,/F001.*agent-PRIVATE/);
  assert.doesNotMatch(located.stderr.trim(),/[\x1b\n\u202e]/);
});
test('non-consuming snapshots accept late requests without fabricating a gap or mutating usage',()=>{
  const c=E.newCollector(),d=E.newCollector();
  c.begin('agent-sample.jsonl');d.begin('agent-sample.jsonl');
  const list=[...rows.slice(0,6),rows[7],rows[6],...rows.slice(8)];
  for(const [i,row] of list.entries()){
    c.accept(row);d.accept(row);
    const snap=c.snapshot();assert.equal(snap.lines,i+1);
    if(i===6)assert.equal(alerts(snap.rows).length,0);
    if(i===7)assert.equal(alerts(snap.rows).length,1);
    snap.rows[0]&&(snap.rows[0].w=0);
  }
  assert.deepEqual(c.finish(),d.finish());
});
test('missing usage or timing never qualifies, even if reply timestamps are far apart',t=>{
  const {put,scan,events}=setup(t);
  scan();put(lines(0,6));
  const gap={...rows[5],timestamp:'2026-12-20T12:06:01.000Z',message:{id:'other'},requestRef:'other'};
  put(text([gap,...rows.slice(6,8)]));scan();assert.equal(events.length,0);
  assert.equal(alerts(E.newCollector().finish().rows).length,0);
});
test('the idle watcher reads no historical file content until a file grows',t=>{
  const {dir,file,put,scan,events}=setup(t);
  put(lines(0,6));scan();
  const duplicate=path.join(dir,'agent-manual.jsonl');fs.copyFileSync(file,duplicate);
  scan();assert.equal(events.length,0);
  const original=fs.readSync;let bytes=0;
  t.mock.method(fs,'readSync',(...args)=>{const read=original(...args);bytes+=read;return read;});
  scan();assert.equal(bytes,0);
  put(lines(6,8));scan();assert.equal(events.length,1);
  assert.equal(bytes,fs.statSync(file).size);
  bytes=0;put(lines(8,10));scan();assert.equal(bytes,Buffer.byteLength(lines(8,10)));
});
