'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const E=require('../src/engine.js'),R=require('../src/report.js'),D=require('../src/demo.js');
const origin=Date.UTC(2026,11,31),at=ms=>new Date(origin+ms).toISOString();
const common={sessionId:'SESSION_PRIVATE',agentId:'CHILD_PRIVATE',cwd:'/private/project',attributionAgent:'KIND_PRIVATE'};
const marker=ttl=>({path:['system',0],value:{type:'ephemeral',...(ttl!==undefined?{ttl}:{})}});
const request=(id,ms=0,controls=[marker()],extra={})=>({...common,type:'api-request',id,timestamp:at(ms),cacheControl:controls,...extra});
const usage=(five=10000,hour=0,read=0)=>({input_tokens:7,output_tokens:4,cache_read_input_tokens:read,cache_creation_input_tokens:five+hour,
  cache_creation:{ephemeral_5m_input_tokens:five,ephemeral_1h_input_tokens:hour}});
const reply=(id,ms=3,hint='',counts=usage(),extra={})=>({...common,type:'assistant',requestRef:id,timestamp:at(ms),
  message:{model:'claude-sonnet-4-6',id:'message-'+id,usage:counts},promptCacheRequested:hint,...extra});
function collect(...entries){
  const c=E.newCollector();c.begin('agent-safe.jsonl');
  for(const x of entries)c.accept(x);
  return c.finish().rows;
}
function summary(row){return [row.ttl,row.written,E.ttlMismatch(row)];}
test('a bare ephemeral is 5m. Explicit TTL markers and mixed breakpoints are distinct',()=>{
  const cases=[
    [[marker()],'',usage(0,0),['5m','none',false]],
    [[marker('5m')],'5m',usage(0,4),['5m','1h',true]],
    [[marker('1h')],'',usage(5),['1h','5m',true]],
    [[marker(),marker('1h')],'1h',usage(100,120),['mixed','mixed',false]],
    [[marker('1h')],'1h',usage(0,120),['1h','1h',false]],
    [[marker('1h')],'5m',usage(),['conflict','5m',false]],
    [[marker(),marker('5m')],'5m',usage(),['5m','5m',false]]
  ];
  for(const [controls,hint,counts,expected] of cases){
    const r=collect(request('a',0,controls),reply('a',2,hint,counts))[0];
    assert.deepEqual(summary(r),expected);
    assert.equal(r.controlLine,1);
    assert.equal(r.hintLine,hint?2:null);
  }
});
test('missing fields, empty controls, malformed values and zero writes are separate',()=>{
  const r=collect(reply('a',1,'1h',usage(0,0,10000)))[0];
  assert.deepEqual(summary(r),['1h','none',false]);assert.equal(r.controls,null);
  assert.equal(E.ttlStats([r]).hintOnly,1);
  for(const [controls,code] of [[[],'none'],[[null],'invalid'],[[marker(null)],'invalid'],[[marker('2d')],'invalid'],
    [[marker('1h'),{value:{type:'other'}}],'invalid'],[0,'invalid'],['IGNORE_PRIVATE','invalid']]){
    const call=collect(request('a',0,controls),reply('a',1,'1h'))[0];
    assert.equal(call.marked,code);assert.equal(call.ttl,'');
    assert.equal(E.ttlStats([call]).hintOnly,0);assert.equal(E.ttlMismatch(call),false);
  }
  assert.deepEqual(summary(collect(reply('a'))[0]),['','5m',false]);
  for(const counts of [{input_tokens:1},{cache_creation_input_tokens:4},
    {cache_creation:{ephemeral_5m_input_tokens:0}},{cache_creation:{ephemeral_1h_input_tokens:10}},
    {...usage(2,1),cache_creation_input_tokens:4},{...usage(1,2),cache_creation_input_tokens:2}]){
    const call=collect(reply('a',1,'5m',counts))[0];
    assert.equal(call.written,'unknown');assert.equal(E.ttlMismatch(call),false);
  }
  for(const counts of [{cache_creation_input_tokens:0},{cache_creation:usage(0,0).cache_creation}]){
    assert.equal(collect(reply('a',1,'5m',counts))[0].written,'none');
  }
});
test('late request metadata and usage on different stream fragments join only once',()=>{
  const start=reply('a',4,'1h');delete start.message.usage;
  const finish=reply('a',90,'',usage(0,500));delete finish.requestRef;
  const req=request('a',0,[marker('1h')]);
  const rows=collect(start,finish,req);
  assert.equal(rows.length,1);assert.equal(rows[0].start,origin);
  assert.deepEqual(summary(rows[0]),['1h','1h',false]);
  assert.deepEqual([rows[0].controlLine,rows[0].hintLine,rows[0].line],[3,1,2]);
  const empty={...req};delete empty.cacheControl;
  assert.equal(collect(empty,finish,start,req)[0].controlLine,4);
});
test('two prompt hints in a stream cannot silently become a 1h request',()=>{
  const a=reply('a',1,'1h',usage(0,0)),b=reply('a',4,'5m');
  for(const xs of [[a,b],[b,a]]){
    const rs=collect(...xs);
    assert.equal(rs.length,1);assert.equal(rs[0].ttl,'conflict');
    assert.equal(E.ttlStats(rs).conflicts,1);
  }
});
test('conflicting request metadata does not change a valid clock or invent a write',()=>{
  const a=request('a'),b=request('a',0,[marker('1h')]),response=reply('a',1,'',usage(0,0));
  for(const input of [[a,b,response],[response,b,a],[b,response,a]]){
    const [r]=collect(...input);
    assert.deepEqual(summary(r),['conflict','none',false]);
    assert.equal(r.start,origin);assert.equal(r.clock,'api');
  }
  const alias={...response,requestRef:'b'};
  const [r]=collect(a,response,alias,request('b'));
  assert.equal(r.ttl,'conflict');assert.equal(r.start,null);assert.equal(r.controlLine,null);
  const [timeConflict]=collect(a,{...a,timestamp:at(8)},response);
  assert.equal(timeConflict.start,null);assert.equal(timeConflict.ttl,'5m');
});
test('reused references on distinct tracks, sessions, projects and files stay isolated',()=>{
  const one=request('same',0,[marker('1h')]);
  const other=request('same',1,[marker()],{agentId:'b'});
  const c=E.newCollector();c.begin('agent-1.jsonl');
  for(const x of [one,other,reply('same',3,'',usage(),{agentId:'b'}),reply('same',4),reply('same',5,'',usage(),{sessionId:'2'})])c.accept(x);
  c.begin('agent-2.jsonl');c.accept(reply('same',6,'',usage(),{agentId:'c',cwd:'/another'}));
  const rows=c.finish().rows;
  assert.deepEqual(rows.map(r=>r.ttl),['5m','1h','','']);
});
test('group by the preceding request, even if the new request changed TTL',()=>{
  for(const [time,inside] of [[299999,false],[300000,true],[3599999,true],[3600000,false]]){
    const rows=collect(request('a'),reply('a'),request('b',time,[marker('1h')]),reply('b',time+2,'1h',usage(0,10000)));
    const r=rows[1],q=E.ttlStats([r]);
    assert.equal(r.previousTTL,'5m');assert.equal(r.ttl,'1h');assert.equal(r.rewrite,true);
    assert.equal(r.candidate,0);
    assert.equal(q.prior['5m'].pairs,Number(inside));assert.equal(q.prior['5m'].rewrites,Number(inside));
    assert.equal(q.prior['1h'].pairs,0);assert.equal(q.calls,1);assert.equal(q.opposite,0);
  }
});
test('a switch, mixed markers, unknown format or contradictory flags cannot inflate a reuse estimate',()=>{
  for(const [controls,hint] of [[[marker('1h')],''],[[marker(),marker('1h')],'5m'],[[marker()],'1h'],[[marker('2d')],''],[[],'']]){
    for(const current of [true,false]){
      const rows=collect(request('a',0,current?undefined:controls),reply('a',2,current?'':hint),
        request('b',310000,current?controls:undefined),reply('b',310010,current?hint:''));
      assert.equal(rows[1].rewrite,true);assert.equal(rows[1].candidate,0);assert.equal(rows[1].interval,310000);
      assert.equal(E.scenario(rows).eligible,0);assert.equal(E.scenario(rows).w,20000);
    }
  }
  const mixed=collect(request('a'),reply('a'),request('b',310000),reply('b',310010,'5m',usage(8000,2000)));
  assert.equal(mixed[1].candidate,0);assert.equal(mixed[1].rewrite,true);
});
test('5m request evidence can qualify a read-only predecessor but never price an unknown write as 5m',()=>{
  const rows=collect(request('a'),reply('a',2,'',usage(0,0,10000)),request('b',310000),reply('b',310010));
  assert.equal(rows[0].written,'none');assert.equal(rows[1].candidate,10000);
  const counts=usage(10000);delete counts.cache_creation;
  const missing=collect(request('a'),reply('a'),request('b',310000),reply('b',310006,'5m',counts));
  assert.equal(missing[1].candidate,0);assert.equal(E.scenario(missing).missing,10000);
});
test('input aliases group separate child files only within the same session',()=>{
  const c=E.newCollector();
  for(const [i,sid,pid] of [[1,'s','a'],[2,'s','a'],[3,'s','b'],[4,'t','a'],[5,'s','']]){
    const key={sessionId:sid,agentId:'child'+i};
    c.begin(`agent-${i}.jsonl`);c.accept({...key,type:'user',promptId:pid,message:{content:'PRIVATE'},timestamp:at(0)});
    c.accept(reply('n'+i,i,'5m',usage(),key));
  }
  assert.deepEqual(c.finish().rows.map(x=>x.pid),['T001','T001','T002','T003','']);
});
test('sample matrix and prior-gap denominators agree with independent counts',()=>{
  assert.match(R.gapNote(D.ttlDemo(E).rows,true),/suggest 1 possible rewrite\./);
  const d=D.ttlDemo(E),q=E.ttlStats(d.rows);
  assert.deepEqual([q.calls,q.markers,q.hintOnly,q.conflicts,q.opposite],[13,10,1,1,1]);
  assert.deepEqual(q.matrix['5m'],{'5m':2,'1h':0,mixed:0,none:3,unknown:0});
  assert.deepEqual(q.matrix['1h'],{'5m':1,'1h':3,mixed:0,none:1,unknown:0});
  assert.equal(q.matrix.mixed.mixed,1);assert.equal(q.matrix.conflict['5m'],1);assert.equal(q.matrix.unknown.unknown,1);
  assert.deepEqual(q.prior['5m'],{pairs:1,rewrites:1,estimated:0});
  assert.deepEqual(q.prior['1h'],{pairs:1,rewrites:0,estimated:0});
  assert.deepEqual(q,E.ttlStats([...d.rows,{...d.rows[0],aid:''}]));
  const c=D.clockDemo(E).rows;assert.deepEqual(E.ttlStats(c).prior.unknown,{pairs:3,rewrites:2,estimated:1});
});
test('generated fixture, CLI and browser report agree without leaking identifiers',()=>{
  const dir=path.resolve(__dirname,'../examples/ttl'),fixture=D.ttlSample();
  assert.equal(fs.readFileSync(path.join(dir,fixture.name),'utf8'),fixture.lines.map(v=>JSON.stringify(v)).join('\n')+'\n');
  const d=D.ttlDemo(E);
  const run=(...flags)=>spawnSync(process.execPath,[path.resolve(__dirname,'../bin/gaps.cjs'),...flags,dir],{encoding:'utf8'});
  const out=run('--json'),text=run().stdout;
  assert.equal(out.status,0);assert.equal(JSON.parse(out.stdout).synthetic,true);
  assert.deepEqual(JSON.parse(out.stdout).ttl,E.ttlStats(d.rows));
  assert.equal(text,R.gapNote(d.rows,true,'en',true));
  assert.equal(text,fs.readFileSync(path.join(dir,'gaps.md'),'utf8'));
  assert.match(text,/Prior request TTL/);assert.match(run('--zh').stdout,/上次请求 TTL/);
  const secret='SECRET_PRIVATE';
  const req=request('a',0,[{...marker(),path:['system',secret],extra:secret}]);
  const count=collect(req,reply('a',3,secret));
  assert.equal(count[0].hint,'');assert.doesNotMatch(JSON.stringify(count),/PRIVATE/);
  const note=R.excerpt(count,true,null,null,origin,false,'en');
  assert.match(note,/Request TTL.*Write TTL/);
  assert.doesNotMatch(text+out.stdout+note+R.gapNote(count),/PRIVATE|synthetic-ttl|ttl-check|T001|A001|2026-12|cache-probe/);
});

function launch(id,ms,ttl,pid,extra={}){
  const who={agentId:id,version:'2.1.354',...extra};
  return [request(id,ms,[marker(ttl)],who),reply(id,ms+2,ttl,usage(0,0),{...who,promptId:pid})];
}
test('TTL changes require two visible starts on successive comparable tracks',()=>{
  const d=D.ttlDemo(E),rows=d.rows;
  const [pair]=E.ttlChanges(rows);
  assert.deepEqual(pair,[rows[3],rows[2]]);
  assert.equal(pair[0].start-pair[1].start,30);
  assert.deepEqual(E.ttlStats(rows).changes,{same:0,different:1,unknown:0});
  assert.equal(E.ttlStats(rows).firstRequests,6);
  assert.equal(E.ttlChanges([rows[0],rows[3]]).size,0);
  assert.equal(E.ttlChanges(rows.slice(4)).size,0);
  for(const [first,second,relation] of [['pid','pid','same'],['p1','p2','different'],['','p1','unknown']]){
    const picked=collect(...launch('a',0,'5m',first),...launch('b',60,'1h',second));
    assert.equal(E.ttlStats(picked).changes[relation],1);
  }
});
test('a slow reply cannot reverse a change, ambiguous starts and different origins are excluded',()=>{
  const initial=launch('a',0,'5m','p1');
  initial[1].timestamp=at(400000);
  const later=launch('b',10,'1h','p2');
  const [newer,older]=collect(...initial,...later);
  assert.deepEqual([...E.ttlChanges([newer,older])],[[newer,older]]);
  for(const changed of [{sessionId:'other'},{agentId:'a'},{cwd:'/second'},{version:'2.1.358'},{attributionAgent:'other'},
    {attributionAgent:''},{cwd:undefined},{version:undefined}]){
    const other=launch('b',30,'1h','p2',changed);
    assert.equal(E.ttlChanges(collect(...initial,...other)).size,0);
  }
  for(const collision of [0,10]){
    const middle=launch('m',collision,'5m','mid');
    assert.equal(E.ttlChanges(collect(...initial,...middle,...later)).size,0);
  }
  const unknown=launch('other',4,'5m','another');
  assert.equal(E.ttlChanges(collect(...initial,unknown[1],...later)).size,0);
  assert.equal(E.ttlChanges(collect(...initial,later[1])).size,0);
});

test('unchanged launches count in the denominator and both sides must remain visible',()=>{
  const rows=D.ttlDemo(E).rows;
  const q=E.ttlStats(rows);
  assert.deepEqual(q.comparisons,{same:2,different:1,unknown:0});
  assert.deepEqual(q.changes,{same:0,different:1,unknown:0});
  assert.equal(E.ttlComparisons(rows).size,3);
  const subset=[rows[0],rows[2],rows[3]];
  assert.deepEqual([...E.ttlComparisons(subset)],[[rows[3],rows[2]]]);
  assert.equal(R.launchNote(subset,rows[2]),'');
  assert.equal(R.launchNote(rows,rows[0]),'');
  assert.equal(R.launchNote(rows,undefined),'');
  assert.match(R.launchNote(rows,rows[1]),/Same input\. Request starts were 4,000 ms apart/);
  assert.match(R.gapNote(rows,true,'en'),/Same input \| 2 \| 0 \|/);
});
test('pair notes contain relative timing and counts without raw or local IDs',()=>{
  const rows=D.ttlDemo(E).rows,note=R.launchNote(rows,rows[3],true);
  assert.match(note,/synthetic sample/);
  assert.match(note,/Different inputs\. Request starts were 30 ms apart/);
  assert.match(note,/\| Earlier \| 5 min \| 3 \| 0 \| 0 \| 5 min \| 0 \| No write \|/);
  assert.match(note,/\| Later \| 1 h \| 0 \| 0 \| 3 \| 1 h \| 0 \| No write \|/);
  assert.doesNotMatch(note,/cache-probe|T001|T002|A003|A004|S001|2026-12|agent-ttl|probe-3|synthetic-ttl/);
  const earlier=launch('privateA',0,'5m','PID_PRIVATE'),later=launch('privateB',66,'1h','');
  earlier[1].message.model=later[1].message.model='PRIVATE';
  delete later[0].cacheControl;
  later[1].message.usage={input_tokens:8};
  const group=collect(...earlier,...later),second=R.launchNote(group,group[1],false,'en');
  assert.match(second,/Unknown input relation/);
  assert.match(second,/\| Later \| 1 h \| — \| — \| — \| 1 h \| — \| Unknown \|/);
  assert.doesNotMatch(second,/PRIVATE|privateA|privateB|synthetic|2026|USD/);
});
test('an incomplete track, missing real identities or colliding display names cannot create a pair',()=>{
  for(const extra of [{agentId:''},{sessionId:''},{attributionAgent:'abc'.repeat(20)}]){
    const rows=collect(...launch('a',0,'5m','p1',extra),...launch('b',15,'1h','p2',extra));
    assert.equal(E.ttlComparisons(rows).size,0);
  }
  const a=launch('a',0,'5m','p1'),b=launch('b',15,'1h','p2');
  const unseen=launch('b',5,'5m','p2')[1];
  unseen.message.id='unseen';unseen.requestRef='unseen';delete unseen.message.usage;
  assert.equal(E.ttlComparisons(collect(...a,unseen,...b)).size,0);
  assert.equal(E.ttlComparisons(collect(...a,'broken',...b)).size,0);
});
test('contradictory prompt ids on one streamed request make the input relation unknown',()=>{
  const first=launch('a',0,'5m','p1'),second=launch('b',40,'1h','p1');
  const rows=collect(...first,...second,{...second[1],promptId:'p2'},second[1]);
  assert.equal(rows[1].pid,'');
  assert.deepEqual(E.ttlStats(rows).changes,{same:0,different:0,unknown:1});
});
