'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/engine.js'),R=require('../src/report.js'),D=require('../src/demo.js');
const origin=Date.UTC(2026,11,31,23,58),common={sessionId:'test',agentId:'child',cwd:'/example'};
const at=ms=>new Date(origin+ms).toISOString();
const request=(id,ms,extra={})=>({...common,type:'api-request',timestamp:at(ms),id,...extra});
const reply=(id,ms,read=0,extra={})=>({...common,type:'assistant',timestamp:at(ms),requestRef:id,
  message:{model:'claude-opus-5-5',id:'msg-'+id,usage:{input_tokens:1,output_tokens:5,cache_read_input_tokens:read,
    cache_creation_input_tokens:24000-read,cache_creation:{ephemeral_5m_input_tokens:24000-read,ephemeral_1h_input_tokens:0}}},...extra});
const user=(ms,extra={})=>({...common,type:'user',timestamp:at(ms),message:{content:'private text'},...extra});
const tool=(ms,extra={})=>user(ms,{message:{content:[{type:'tool_result',content:'private result'}]},...extra});
function collect(...lines){
  const c=E.newCollector();c.begin('agent-child.jsonl');
  for(const line of lines)c.accept(line);
  return c.finish().rows;
}
test('actual clocks are linked by requestRef even when an unrelated request was logged later',()=>{
  const rows=collect(user(0),request('one',12),request('other',16),reply('one',21,0,{requestId:'wire-id'}),
    tool(39),request('two',42),reply('two',305061),tool(305070),request('three',305075),reply('three',305090,23750));
  assert.deepEqual(rows.map(r=>r.startLine),[2,6,9]);
  assert.deepEqual(rows.map(r=>r.clock),['api','api','api']);
  assert.deepEqual(rows.map(r=>r.interval),[null,30,305033]);
  assert.deepEqual(rows.map(r=>r.idleGap),[null,21,14]);
  assert.deepEqual(rows.map(r=>r.replyGap),[null,305040,29]);
  assert.deepEqual(rows.map(r=>r.rewrite),[false,true,false]);
  assert.deepEqual(rows.map(r=>r.disagrees),[false,true,true]);
  assert.equal(E.clockStats(rows).request.rewrites,0);
  assert.equal(E.clockStats(rows).reply.rewrites,1);
  assert.equal(E.scenario(rows).eligible,0);
  assert.notEqual(rows[0].day,rows[1].day);
  assert.doesNotMatch(JSON.stringify(rows),/wire-id|private|msg-|other|parent|requestRef/);
});
test('slow reply cannot turn a normal read into a rewrite, or hide a short write',()=>{
  for(const read of [0,23750]){
    for(const delay of [1,300000,3600000,4200000]){
      const rows=collect(request('a',0),reply('a',2),request('b',23),reply('b',23+delay,read));
      const r=rows[1];
      assert.equal(r.rewrite,read===0);assert.equal(r.interval,23);assert.equal(r.candidate,0);
      assert.equal(E.clockStats(rows).rewrites,read===0?1:0);
    }
  }
});
test('a real wait before a request still qualifies, including at the lower boundary',()=>{
  for(const [gap,qualifies] of [[10,false],[299999,false],[300000,true],[3599999,true],[3600000,false]]){
    const r=collect(request('a',0),reply('a',10),request('b',gap),reply('b',gap+2))[1];
    assert.equal(r.rewrite,true);assert.equal(!!r.pause,qualifies);assert.equal(r.candidate,qualifies?24000:0);
  }
});
test('legacy input uses the last relevant entry, follows attachment links, and never reuses a start',()=>{
  const rows=collect(user(1,{uuid:'root'}),{...common,type:'attachment',parentUuid:'root',uuid:'attachment'},reply('a',10,0,{parentUuid:'attachment'}),
    tool(45),tool(310001),user(310005,{isMeta:true}),{...common,type:'progress',timestamp:at(310099)},reply('b',310103),reply('c',620103));
  assert.deepEqual(rows.map(r=>r.clock),['user','tool',null]);
  assert.deepEqual(rows.map(r=>r.startLine),[1,5,null]);
  assert.deepEqual(rows.map(r=>r.interval),[null,310000,null]);
  assert.equal(rows[1].estimated,true);assert.equal(rows[1].candidate,24000);
  assert.equal(rows[2].rewrite,true);assert.equal(rows[2].candidate,0);
  assert.equal(E.clockStats(rows).missing,1);
});
test('a partial or duplicate stream cannot steal the following tool result',()=>{
  const first=reply('a',20),copy=reply('a',24);
  const empty=reply('a',19);delete empty.message.usage;
  const rows=collect(user(0),empty,first,tool(350000),copy,reply('b',350020));
  assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.startLine),[1,4]);
  assert.equal(rows[1].interval,350000);
  const orphan=reply('skipped',100);delete orphan.message.usage;
  assert.equal(collect(user(1),orphan,reply('b',301000))[0].start,null);
});
test('request timing survives a no-usage stream bridge and the most complete snapshot wins',()=>{
  const a=reply('one',100),b=reply('one',130);
  delete a.requestRef;b.message.usage.output_tokens=100;
  const c=reply('one',120);delete c.message.usage;
  const rows=collect(request('one',50),a,c,b);
  assert.equal(rows.length,1);assert.equal(rows[0].line,4);
  assert.equal(rows[0].start,origin+50);assert.equal(rows[0].t,origin+100);
});
test('invalid inputs, unknown request times and negative time differences stay unknown',()=>{
  for(const inputs of [[user(0),'bad'],[tool(0),user(1,{timestamp:'bad'})],[user(0,{cwd:'/other'})],
    [user(0,{uuid:'different'})],[request('a',8),request('a',9)],[request('a',101)],
    [request('a',0,{timestamp:'bad'})],[user(101)],[tool(0,{agentId:'other'})],[user(0,{sessionId:'other'})]]){
    const [r]=collect(...inputs,reply('a',100,0,{parentUuid:'parent'}));
    assert.equal(r.start,null);assert.equal(r.clock,null);
  }
  const [a,b]=collect(request('a',0),reply('a',11),request('b',10),reply('b',450000));
  assert.equal(a.interval,null);assert.equal(b.interval,null);assert.equal(b.idleGap,null);
  assert.equal(b.rewrite,true);assert.equal(b.candidate,0);
  assert.equal(b.disagrees,false);
});
test('same ids on different tracks or sessions cannot collapse calls or transfer timing',()=>{
  const rows=collect(request('same',0),reply('same',11),reply('same',12,0,{agentId:'other'}),
    reply('same',13,0,{sessionId:'other'}),request('b',310000),reply('b',310010));
  assert.equal(rows.length,4);
  assert.deepEqual(rows.map(r=>r.clock),['api',null,null,'api']);
  assert.equal(E.clockStats(rows).pairs,1);assert.equal(rows[3].interval,310000);
  const c=E.newCollector();c.begin('one.jsonl');c.accept(user(0));c.accept(reply('a',1));c.accept(tool(300000));
  c.begin('two.jsonl');c.accept(reply('b',300010));
  const end=c.finish().rows[1];
  assert.equal(end.start,null);assert.equal(end.rewrite,false);
});
test('1h history, missing TTL and unknown pricing affect eligibility only',()=>{
  for(const variant of ['hour','missing','model','fast']){
    const a=reply('a',4),b=reply('b',320004);
    if(variant==='hour')a.message.usage.cache_creation={ephemeral_5m_input_tokens:0,ephemeral_1h_input_tokens:24000};
    if(variant==='missing')delete a.message.usage.cache_creation;
    if(variant==='model')a.message.model=b.message.model='private';
    if(variant==='fast')a.message.usage.speed=b.message.usage.speed='fast';
    const r=collect(request('a',0),a,request('b',320000),b)[1];
    assert.equal(r.rewrite,true);assert.ok(r.pause);assert.equal(r.candidate,0);
  }
});
test('all three independent denominators, missing starts, and disjoint token buckets',()=>{
  const rows=D.clockDemo(E).rows,stats=E.clockStats(rows);
  assert.deepEqual([stats.recorded,stats.estimated,stats.missing,stats.disagree],[3,2,1,2]);
  assert.equal(stats.pairs,stats.recorded+stats.estimated+stats.missing);
  assert.equal(stats.rewrites,stats.request.shortRewrites+stats.request.rewrites+stats.request.longRewrites+stats.untimedRewrites);
  for(const [key,known,window,rewrite] of [['request',5,3,2],['reply',6,4,4],['idle',5,2,2]]){
    const v=stats[key];assert.equal(v.known,known);assert.equal(v.window,window);assert.equal(v.rewrites,rewrite);
    assert.equal(v.known,v.short+v.window+v.long);
  }
  assert.equal(E.clockStats([rows[3]]).eligible,1);
  assert.equal(E.aggregate(rows).sub.rewrites,5);assert.equal(E.aggregate(rows).sub.pauses,2);
});
test('legacy reports stay readable but incompatible timing methods cannot silently mix',()=>{
  const d=D.demoData(E),s=E.defaults(d),report=R.pack(d,E.compare(d,s),s,true);
  const old=structuredClone(report);old.schema='branchlight/1';
  for(const key of ['before','after'])for(const lane of ['main','sub'])delete old[key][lane].rewrites;
  assert.match(R.markdown(old,'en'),/Legacy/);
  assert.deepEqual(R.team([report,old]).reject,[[1,'mismatch']]);
  assert.deepEqual(R.team([old,report]).reject,[[1,'mismatch']]);
  assert.throws(()=>R.validate({...old,schema:report.schema}));
  const bad=structuredClone(report);bad.after.sub.rewrites=0;
  assert.throws(()=>R.validate(bad));
});
test('a missing middle call or a broken record cannot create a five-minute candidate',()=>{
  const missing=reply('cut',170000);delete missing.message.usage;
  for(const middle of [missing,'{bad',reply('invalid',50,0,{timestamp:'?'})]){
    const rows=collect(request('one',0),reply('one',4),middle,request('next',305000),reply('next',305010));
    assert.equal(rows.length,2);assert.equal(rows[1].interval,null);
    assert.equal(rows[1].replyGap,null);assert.equal(rows[1].rewrite,false);
    assert.equal(E.scenario(rows).eligible,0);
  }
  const other=collect(request('one',0),reply('one',4),{...missing,agentId:'other'},
    request('next',305000),reply('next',305010));
  assert.equal(other[1].candidate,24000);
});
test('out-of-order request lines are resolved by exact ID within the file only',()=>{
  const a=reply('one',30),b=reply('two',305006);
  const rows=collect(a,b,request('two',305000),request('one',5));
  assert.deepEqual(rows.map(r=>r.startLine),[4,3]);assert.equal(rows[1].interval,304995);
  assert.deepEqual(rows.map(r=>r.replyLine),[1,2]);
  assert.equal(rows[1].candidate,24000);
  const conflict=collect(request('one',9),request('two',5),a,{...a,requestRef:'two'});
  assert.equal(conflict.length,1);assert.equal(conflict[0].clock,null);
});
test('a stream keeps its first reply timestamp, usage line and local reference with both request IDs',()=>{
  const first=reply('local',21,0,{requestId:'wire'});delete first.message.usage;
  const last=reply('local',7000);delete last.message.id;
  const copy=reply('local',7500);delete copy.requestRef;copy.requestId='wire';
  const rows=collect(request('local',11),first,last,copy,request('next',310000),reply('next',310500));
  assert.equal(rows.length,2);assert.equal(rows[0].start,origin+11);
  assert.equal(rows[0].replyLine,2);assert.equal(rows[0].line,3);
  assert.equal(rows[0].t,origin+21);assert.equal(rows[1].replyGap,310479);
  assert.equal(rows[1].interval,309989);
});

test('logged-only mode changes modeled reuse, leaving observed gaps and base prices alone',()=>{
  const rows=D.clockDemo(E).rows,snapshot=JSON.stringify(rows);
  const normal=E.scenario(rows,75),strict=E.scenario(rows,75,true);
  assert.equal(strict.eligible,24000);
  assert.equal(strict.estimatedTokens,24000);
  assert.equal(strict.minutes,1);
  assert.equal(normal.eligible,48000);
  assert.equal(strict.discount*2,normal.discount);
  for(const field of ['w','before','upper','missing'])assert.equal(strict[field],normal[field]);
  assert.equal(strict.after,strict.upper-strict.discount*.75);
  assert.deepEqual(E.clockStats(rows,true),{...E.clockStats(rows),eligible:1});
  assert.equal(E.scenario([rows[4]],75,true).breakEven,null);
  assert.equal(E.scenario([rows[4]],75,true).discount,0);
  assert.equal(E.scenario([rows[4]],75,true).upper,E.scenario([rows[4]],75,true).after);
  const note=R.excerpt(rows.slice(3,5),true,0,0,rows[0].t,true,'en',true);
  assert.match(note,/Estimated timing excluded/);assert.doesNotMatch(note,/Candidate volume is/);
  assert.equal(JSON.stringify(rows),snapshot);
});

test('list-price endpoints keep continuous work in the baseline even with 100% reuse',()=>{
  const rows=D.clockDemo(E).rows;
  const base=E.scenario(rows,0),full=E.scenario(rows,100),strict=E.scenario(rows,100,true);
  assert.deepEqual(E.reuseBounds(base),E.reuseBounds(full));
  assert.equal(base.after,base.upper);assert.equal(full.after,full.fullReuse);
  assert.ok(Math.abs(full.fullReuse-0.5919)<1e-9);
  assert.ok(Math.abs(strict.fullReuse-0.7287)<1e-9);
  assert.ok(strict.fullReuse>full.fullReuse&&full.fullReuse>base.before);
  assert.ok(base.breakEven>1);
  const none=E.reuseBounds(E.scenario([rows[0],rows[1]]));
  assert.deepEqual(none,{now5m:.18,oneHourNoReuse:.288,oneHourFullReuse:null,breakEvenFraction:null});
  assert.equal(E.reuseBounds(E.scenario([])),null);
  const longOnly=E.scenario([rows[3]],100);
  assert.ok(longOnly.breakEven<1&&longOnly.before>longOnly.fullReuse);
  assert.match(R.gapNote([rows[3]]),/Break-even at 39\.5%/);
  assert.match(R.gapNote(rows),/Even full reuse/);
});

test('continuous and waiting tracks include initial writes and form a disjoint partition',()=>{
  const d=D.demoData(E),rows=E.compare(d,E.defaults(d)).b;
  const summary=E.trackSummary(rows),all=E.scenario(rows);
  assert.deepEqual(summary.map(g=>[g.key,g.tracks,g.priced5mWriteTokens,g.candidateWriteTokens]),
    [['short',13,495912,0],['window',39,4282938,2759366]]);
  assert.equal(summary.reduce((a,x)=>a+x.priced5mWriteTokens,0),all.w);
  assert.equal(summary.reduce((a,x)=>a+x.calls,0),E.aggregate(rows).sub.calls);
  assert.equal(summary.reduce((a,x)=>a+x.candidateWriteTokens,0),all.eligible);
  const groups=E.trackGroups(rows);
  assert.equal(E.scenario(groups.short).eligible,0);
  assert.ok(E.scenario(groups.short).after>E.scenario(groups.short).before);
  assert.ok(E.scenario(groups.window).after<E.scenario(groups.window).before);
  assert.doesNotMatch(R.gapNote(rows),/A056|Explore|studio-web/);
});
test('a single call or missing timing never proves continuous work, and mixed tracks count once',()=>{
  const rows=D.clockDemo(E).rows;
  const kind=arr=>E.trackSummary(arr).map(g=>g.key);
  assert.deepEqual(kind([rows[0]]),['unknown']);
  assert.deepEqual(kind([rows[0],rows[1]]),['short']);
  assert.deepEqual(kind([rows[0],rows[1],rows[6]]),['unknown']);
  assert.deepEqual(kind([rows[0],rows[5]]),['long']);
  assert.deepEqual(kind(rows),['window']);
  assert.equal(E.trackSummary(rows,true)[0].candidateWriteTokens,24000);
  assert.equal(E.trackSummary(rows,true)[0].key,'window');
  assert.deepEqual(kind([{...rows[0],aid:''}]),[]);
});

test('conflicting references do not manufacture a pause when both requests arrive late',()=>{
  const first=reply('first',301050),duplicate={...first,requestRef:'other'};
  const a=request('first',301000),b=request('other',0);
  for(const mixed of [[first,duplicate,a,b],[duplicate,first,b,a],[a,first,duplicate,b],[first,b,a,duplicate],[a,b,first,duplicate]]){
    const rows=collect(user(0),...mixed,request('next',301060),reply('next',301100));
    assert.equal(rows.length,2);assert.equal(rows[0].start,null);assert.ok(rows[0].ambiguousStart);
    assert.ok(rows[1].rewrite);assert.equal(rows[1].candidate,0);assert.equal(E.clockStats(rows).missing,1);
    assert.match(R.gapNote(rows),/Conflicting request records/);
  }
  const x=collect(request('one',0),reply('one',301050),request('one',301000))[0];
  assert.ok(x.ambiguousStart);assert.equal(x.clock,null);
});
test('a wire ID and a local request reference join even without a message ID',()=>{
  const one=reply('local',3,0,{requestId:'wire'});delete one.message.id;
  const two=reply('local',5);delete two.message.id;
  const three=reply('local',6,0,{requestId:'wire'});delete three.message.id;delete three.requestRef;
  for(const order of [[one,two,three],[two,three,one],[three,one,two]]){
    const rows=collect(request('local',1),...order,request('next',302000),reply('next',302010));
    assert.equal(rows.length,2);assert.equal(rows[0].startLine,1);
    assert.equal(rows[1].interval,301999);assert.equal(rows[1].candidate,24000);
  }
});
