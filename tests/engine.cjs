'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const E=require('../src/engine.js'), R=require('../src/report.js'), D=require('../src/demo.js');
const iso=sec=>new Date(Date.UTC(2026,11,1)+1000*sec).toISOString();
const u=(w=15000,r=0,o=40,five=w,hour=0)=>({input_tokens:10,output_tokens:o,cache_read_input_tokens:r,cache_creation_input_tokens:w,cache_creation:{ephemeral_5m_input_tokens:five,ephemeral_1h_input_tokens:hour}});
const a=(id,sec=0,usage=u(),extra={},content=[])=>({timestamp:iso(sec),sessionId:'s',version:'2.1.346',cwd:'/home/demo',type:'assistant',message:{id,model:'claude-opus-5-5',role:'assistant',usage,content},...extra});
const agent=(id,name='Agent')=>({type:'tool_use',id,name,input:{prompt:'private'}});
function collect(entries,name='project/session.jsonl'){const b=E.newCollector();b.begin(name);for(const x of entries)b.accept(x);return b.finish();}
// These scenarios vary request-to-request timing. Tests with missing starts
// and slow responses live in clocks.cjs.
function timed(entries,name){
  return collect(entries.flatMap((x,i)=>{
    const requestRef='time-'+i;
    return [{type:'api-request',id:requestRef,sessionId:x.sessionId,agentId:x.agentId,timestamp:x.timestamp},
      {...x,requestRef}];
  }),name);
}
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,'expected '+b+', got '+a);
const fixture=()=>D.demoData(E);
test('duplicate content blocks are one usage snapshot, all distinct tools survive',()=>{
 const rows=[a('m',0,u(123,444,10),{requestRef:'r'},[agent('t1')]),a('m',0,u(123,444,90),{requestRef:'r'},[agent('t2')]),a('m',1,u(123,444,90),{requestRef:'r'},[agent('t2')])];
 const x=collect(rows);assert.equal(x.rows.length,1);assert.equal(x.rows[0].o,90);assert.equal(x.stats.duplicates,2);assert.equal(x.events.length,2);
});
test('request ID fallback, timestamp order, missing identifiers',()=>{
 const x=collect([a(undefined,10,u(240),{requestId:'rr'}),a(undefined,10,u(240),{requestId:'rr'}),a(undefined,1,u(45))]);assert.equal(x.rows.length,2);assert.equal(x.rows[0].w,45);assert.equal(x.stats.unkeyed,1);
});
test('name, directory and sidechain flag identify children',()=>{
 for(const [name,extra] of [['folder/subagents/agent-ab.jsonl',{}],['agent-b.jsonl',{}],['s.jsonl',{isSidechain:true}],['s.jsonl',{agentId:'X'}]]){
   const d=collect([a('x',0,u(),extra)],name);assert.ok(d.rows[0].aid);assert.equal(d.stats.sideOnly,1);
 }
});
test('parent and child stay separate, even when model and time coincide',()=>{
 const d=collect([a('1'),a('2',0,u(),{agentId:'agent1'}),a('3',0,u(),{agentId:'agent2'})]);const j=E.aggregate(d.rows);
 assert.equal(j.sessions,1);assert.equal(j.agents,2);assert.equal(j.sub.w,30000);assert.equal(j.main.w,15000);assert.equal(d.stats.sideOnly,0);
});
test('synthetic, non-usage, invalid and oversized material does not count',()=>{
 const d=collect([a('1'),a('2',5,null),null,'{oops',a('3',0,u(),{isApiErrorMessage:true}),a('4',0,u(),{timestamp:'invalid'}),a('5',0,u(-1)),a('6',0,u(),{message:{model:'<synthetic>',usage:u()}}),{type:'api-request'},'x'.repeat(E.LIMIT+1)]);
 assert.equal(d.rows.length,1);assert.equal(d.stats.invalidTime,1);assert.equal(d.stats.oversize,1);assert.equal(d.stats.bad,2);assert.equal(d.stats.noUsage,2);
});
test('missing usage on a tool block preserves observable request counts',()=>{
 const d=collect([a('a',0,null,{},[agent('t')]),a('b')]);assert.equal(d.events.length,1);assert.equal(d.rows.length,1);assert.equal(d.stats.mainWithUnlinked,1);
});
test('5 minute and hour splits are disjoint, aggregate wins on conflict',()=>{
 assert.equal(E.usage({cache_creation:u(125,0,0,100,25).cache_creation}).w,125);
 const x=E.usage(u(100,0,0,60,60));assert.equal(x.w,100);assert.equal(x.five,0);assert.equal(x.hour,0);assert.ok(x.conflict);
});
test('price uses official model-specific cache reads, not a generic multiplier',()=>{
 const p=E.price({...E.usage(u(200,500,3,150,50)),model:'claude-fable-5-2'});
 near(p.low,(10*8+3*40+150*10+50*16+500*.2)/1e6);near(p.low,p.high);
 assert.equal(E.price({model:'private-testing-model'}),null);
 assert.equal(E.price({model:'claude-opus-5-6',fast:true}),null);
 assert.equal(E.modelKey('claude-sonnet-4-5-20250929'),'sonnet-4-5');
 assert.equal(E.modelKey('claude-opus-5-5[1m]'),'opus-5-5');
 assert.equal(E.modelKey('constructor'),null);
});
test('price bounds unknown write lifetime and Haiku tiers',()=>{
 const p=E.price({...E.usage(u(100,0,0,0,0)),model:'claude-opus-5-5'});near(p.low,540/1e6);near(p.high,840/1e6);
 for(const [tokens,rate] of [[99990,.1],[99991,.5]])assert.equal(E.price({...E.usage(u(tokens)),model:'claude-haiku-5-5'}).input,rate);
});
test('cache rule is inclusive at 300s and exclusive at 3600s, no cross-thread or model joins',()=>{
 for(const [sec,amount] of [[299,0],[300,15000],[3599,15000],[3600,0]])assert.equal(timed([a('a'),a('b',sec)],'agent-test.jsonl').rows[1].candidate,amount);
 assert.equal(timed([a('x'),a('y',400,u(),{agentId:'ai'})]).rows[1].pause,0);
 assert.equal(timed([a('x'),a('y',400,u(),{sessionId:'other'})]).rows[1].pause,0);
 assert.equal(timed([a('x'),a('y',400,u(),{message:{id:'y',model:'claude-fable-5-2',usage:u()}})]).rows[1].pause,0);
 const longTTL=timed([a('x',0,u(15000,0,0,0,15000)),a('y',400)],'agent-test.jsonl').rows[1];
 assert.equal(longTTL.rewrite,true);assert.equal(longTTL.candidate,0);
 assert.equal(timed([a('x'),a('y',400,u(40000))]).rows[1].candidate,0);
 assert.equal(timed([a('x',0,u(100)),a('y',400,u(110))]).rows[1].candidate,0);
});
test('cache scenario uses actual write premium, possible hits and model-specific break-even',()=>{
 const d=timed([a('1'),a('2',360),a('3',760)],'agent-1.jsonl');const s=E.scenario(d.rows,50);
 assert.equal(s.eligible,30000);assert.equal(s.w,45000);near(s.before,.225);near(s.after,.243);
 near(s.breakEven,(45000*3)/(30000*7.8));near(E.scenario(d.rows,s.breakEven*100).after,s.before);
 assert.equal(E.scenario(timed([a('1'),a('2',360)]).rows).w,0);
});
test('replay combines prompt, session, and workflow logic',()=>{
 const t=(id,name='Agent')=>a('z'+id,Number(id),u(),{},[agent(id,name)]);
 const d=collect([{type:'user',promptId:'p1'},t('1'),t('2'),t('3','Task'),{type:'user',promptId:'p2'},t('4'),t('5'),t('6','Workflow')]);
 const g=E.replay(d.events,{prompt:2,session:3,workflow:true});assert.deepEqual(g.map(e=>e.reason),['','','prompt','','session','workflow']);
 assert.equal(E.replay(d.events,{prompt:0,session:5,workflow:false}).filter(e=>e.reason).length,5);
});
test('grouping honors versions, UTC dates, model and project',()=>{
 const d=collect([a('1',1,u(),{version:'2.1.9'}),a('2',86400,u(),{version:'2.1.19',cwd:'/home/b'}),a('3',86500,u(),{version:'2.1.19'})]);
 const s=E.defaults(d);assert.equal(s.b,'2.1.19');const c=E.compare(d,s);assert.deepEqual([c.a.length,c.b.length],[1,2]);
 assert.equal(E.compare(d,{...s,mode:'date',project:d.meta.projects[0].id}).B.total.calls,1);
 assert.equal(E.compare(d,{...s,mode:'all',model:'other'}).B.total.calls,0);
 assert.equal(E.defaults(collect([a('one')])).mode,'all');
});
test('symmetric factor split is exact, including declines',()=>{
 for(let i=1;i<=80;i++){const a={calls:i,w:i*101},b={calls:81-i,w:i*17+90};let x=E.decompose(a,b,'w');near(x.delta,x.volume+x.intensity);near(x.delta,b.w-a.w);}
});
test('sample data matches independent totals',()=>{
 const d=fixture(),s=E.defaults(d),{A,B}=E.compare(d,s);
 const seen=new Set();let w=0;for(const file of D.sampleLogs())for(const x of file.lines)if(x.type==='assistant'&&!seen.has(x.message.id)){w+=x.message.usage.cache_creation_input_tokens;seen.add(x.message.id);}
 assert.equal(w,A.total.w+B.total.w);assert.equal(d.rows.length,seen.size);assert.equal(B.sub.w,4778850);assert.equal(d.events.length,77);assert.equal(d.stats.duplicates,38);assert.equal(B.sub.pauses,85);
});
test('both report formats remove session, project, tool, prompt, custom model and path',()=>{
 let x=a('PRIVATE_MESSAGE',0,u(),{sessionId:'PRIVATE_SID',cwd:'/foo/PRIVATE_PATH',agentId:'PRIVATE_AGENT',attributionAgent:'PRIVATE_NAME',version:'PRIVATE_VERSION'},[agent('PRIVATE_TOOL')]);x.message.model='PRIVATE_MODEL';
 const d=collect([x]),s=E.defaults(d),v=R.pack(d,E.compare(d,s),s,false);
 for(const out of [JSON.stringify(v),R.markdown(v,'zh'),R.markdown(v,'en')])assert.doesNotMatch(out,/private|foo/i);
 assert.throws(()=>R.validate({...v,prompt:'PRIVATE'}));
});
test('team comparison excludes duplicates, incompatible filters, one-sided and malformed inputs',()=>{
 const d=fixture(),s=E.defaults(d),r=R.pack(d,E.compare(d,s),s,false);
 const t=structuredClone(r);t.after.main.w+=10;
 const other=structuredClone(r);other.comparison.after=['2.1.347'];
 const invalid=structuredClone(r);invalid.after.main.o=-1;
 const single=R.pack(d,E.compare(d,{...s,mode:'all'}),{...s,mode:'all'},false);
 const team=R.team([r,r,t,single,other,invalid,{}]);assert.equal(team.valid.length,2);assert.equal(team.known,2);
 assert.deepEqual(team.reject.map(x=>x[1]),['duplicate','single','mismatch','format','format']);near(team.median,(team.valid[0].change+team.valid[1].change)/2);
});
test('reader handles split UTF-8, CRLF and no newline at EOF; extra file types excluded',async()=>{
 const content=[a('u',0,u(),{cwd:'/tmp/小队'}),a('v',1)].map(x=>JSON.stringify(x)).join('\r\n');
 const raw=new TextEncoder().encode(content);const f={name:'s.jsonl',size:raw.length,stream:()=>new ReadableStream({start(c){for(let i=0;i<raw.length;i+=7)c.enqueue(raw.slice(i,i+7));c.close();}})};
 const d=await E.parseFiles([f,{name:'private.db'}]);assert.equal(d.stats.ignoredFiles,1);assert.equal(d.rows.length,2);assert.equal(d.meta.projects[0].local,'小队');
});

test('Simpson reversal: same-mix writes fall although overall writes increase',()=>{
  const mk=(project,w,aid='')=>({model:'actual',project,aid,w});
  const many=(n,obj)=>Array.from({length:n},()=>obj);
  const left=[...many(90,mk('a',10)),...many(10,mk('b',100))];
  const right=[...many(10,mk('a',9)),...many(90,mk('b',90))];
  const result=R.matched(left,right);
  assert.ok(right.reduce((s,r)=>s+r.w,0)>left.reduce((s,r)=>s+r.w,0));
  assert.deepEqual(result,{count:20,strata:2,first:55,second:49.5});
  near(result.second/result.first,.9);
});
test('matching excludes missing project labels and does not mix roles, fast flags, projects or models',()=>{
  const one={project:'p',model:'alpha',aid:'',w:5};
  for(const extra of [{project:'q'},{model:'beta'},{aid:'child'},{fast:true},{unknownProject:true}]){
    assert.deepEqual(R.matched([one],[{...one,...extra}]),{count:0,strata:0,first:0,second:0});
  }
  assert.equal(R.matched([{...one,aid:'x'}],[{...one,aid:'y'}]).count,1);
  const d=collect([a('a',0,u(),{cwd:undefined,version:'2.1.300'}),a('b',8,u(),{cwd:undefined})]);
  assert.equal(R.matched(d.rows.slice(0,1),d.rows.slice(1)).count,0);
});
test('comparison-only templates carry no logs; date, version, model and project scope align',()=>{
  const d=fixture(),s=E.defaults(d);
  const data={...s,project:d.meta.projects[0].id,model:d.models[0]};
  const report=R.pack(d,E.compare(d,data),data,false),p=R.plan(report.comparison);
  assert.equal(p.schema,'branchlight/pair-1');assert.deepEqual(Object.keys(p),['schema','comparison']);
  assert.doesNotMatch(JSON.stringify(p),/demo-|studio-web|orbit-ios|atlas-api|usage|calls|P001|usd/);
  assert.throws(()=>R.usePlan(d,s,p),/PROJECT/);
  const fixed=R.usePlan(d,{...s,project:data.project},p);
  assert.deepEqual(fixed,data);
  const byDay={...s,mode:'date',a0:'2026-12-01',a1:'2026-12-11',b0:'2026-12-17',b1:'2026-12-31'};
  const byDate=R.plan(R.pack(d,E.compare(d,byDay),byDay,true).comparison);
  assert.deepEqual(R.usePlan(d,s,byDate),byDay);
  assert.throws(()=>R.usePlan(d,s,{...byDate,command:'arbitrary'}));
  assert.throws(()=>R.usePlan(d,s,{...p,comparison:{...p.comparison,projectFiltered:false,after:['2.1.555']}}),/EMPTY/);
  assert.throws(()=>R.usePlan(d,s,{...byDate,comparison:{...byDate.comparison,before:['2026-02-30','2026-03-24']}}));
});
test('team review rejects fabricated matched counts and reads prior format without matching',()=>{
  const d=fixture(),s=E.defaults(d),v=R.pack(d,E.compare(d,s),s,false);
  assert.equal(v.matched.count,424);assert.equal(v.matched.strata,9);near(v.matched.first,3053.6669203);
  for(const extra of [{first:-10},{count:9000},{strata:425},{second:1e10},{text:'X'}]){
    assert.throws(()=>R.validate({...v,matched:{...v.matched,...extra}}));
  }
  const {matched,...legacy}=v;
  assert.equal(R.team([legacy]).matchedN,0);assert.equal(R.team([legacy]).adjustedMedian,null);
  assert.equal(R.team([legacy,v]).valid.length,1);
  const reports=d.meta.projects.map(p=>{const v={...s,project:p.id};return R.pack(d,E.compare(d,v),v,true)});
  const data=R.team(reports);
  assert.equal(data.matchedN,3);assert.equal((100*data.adjustedMedian).toFixed(1),'45.7');
});


test('inspector points to the most complete snapshot and keeps the earliest timestamp, including UTC midnight',()=>{
  const d=collect(['','{bad',a('x',86399),a('x',86401,u(22334,0,100))],'parent/P/agent-test.jsonl');
  assert.equal(d.stats.duplicates,1);assert.equal(d.stats.inconsistent,1);assert.equal(d.stats.bad,1);
  assert.equal(d.rows.length,1);const r=d.rows[0];
  assert.equal(r.t,Date.parse(iso(86399)));assert.equal(r.day,'2026-12-01');
  assert.equal(r.usageTime,Date.parse(iso(86401)));assert.equal(r.line,4);assert.equal(r.w,22334);
  assert.equal(r.file,0);assert.deepEqual(d.meta.files,['agent-test.jsonl']);
});
test('oversize lines, CRLF blanks and UTF-8 do not break physical line numbers',async()=>{
  const line=JSON.stringify(a('call',0,u(),{cwd:'/local/测试'}));
  const f=new File(['\uFEFF\r\n', 'x'.repeat(E.LIMIT+600),'\r\n\r\n!\r\n',line], 'agent-x.jsonl');
  const d=await E.parseFiles([f]);
  assert.equal(d.rows[0].line,5);assert.equal(d.stats.oversize,1);assert.equal(d.stats.bad,1);
  assert.equal(d.stats.lines,3);assert.equal(d.meta.projects[0].local,'测试');
});
test('a late request/message bridge reconciles already-counted snapshots independent of order',()=>{
  const one=a(undefined,2,u(12,2,50),{requestId:'r'});
  const two=a('m',3,u(12,2,60));
  const bridge=a('m',4,u(12,2,70),{requestId:'r'});
  for(const order of [[one,two,bridge],[two,one,bridge],[bridge,two,one],[one,bridge,two],[two,bridge,one],[bridge,one,two]]){
    const d=collect(order);assert.equal(d.stats.duplicates,2);
    assert.equal(d.rows.length,1);assert.equal(d.rows[0].o,70);assert.equal(d.rows[0].line,order.indexOf(bridge)+1);
    assert.equal(d.rows[0].t,Date.parse(iso(2)));
  }
  const d=collect([one,two,a('m',4,null,{requestId:'r'})]);
  assert.equal(d.rows.length,1);assert.equal(d.rows[0].o,60);
});
test('unknown values are distinct from zero, exclude incomplete or conflicting values from gap hypotheses',()=>{
  const values=u();delete values.cache_read_input_tokens;
  const conflict=u(15000,0,40,8000,8000);
  for(const broken of [values,conflict]){
    for(const [l,r] of [[u(),broken],[broken,u()]]){
      const d=timed([a('x',0,l),a('y',350,r)]);
      assert.equal(d.rows[1].pause,0);
    }
  }
  const d=timed([a('a',0,values),a('b',400,u())]);
  assert.equal(d.rows[0].presence&4,0);assert.equal(d.rows[0].usd,null);
  assert.equal(E.aggregate(d.rows).total.priced,1);assert.equal(d.stats.partial,1);
  const ok=timed([a('a',0,u()),a('b',400,u())]);
  assert.equal(ok.rows[1].pause,400000);
  const fixed=collect([a('a',0,{...values,output_tokens:80}),a('a',1,u())]);
  assert.equal(fixed.rows[0].presence,63);assert.equal(fixed.rows[0].line,2);
  assert.equal(fixed.stats.partial,0);
});
test('no matching across projects or switches between standard and fast service',()=>{
  for(const right of [a('other',310,u(),{cwd:'/new/root'}),a('fast',310,{...u(),speed:'fast'})]){
    assert.equal(timed([a('x'),right]).rows[1].pause,0);
  }
});
test('a tool ID is scoped to a session, even if the client reuses it',()=>{
  const d=collect([a('x',0,u(),{},[agent('same')]),a('y',1,u(),{sessionId:'b'},[agent('same')])]);
  assert.equal(d.events.length,2);
});
test('directory enumeration does not alter local aliases, unknown project names excluded from matching',async()=>{
  const f=(key,sec)=>new File([JSON.stringify(a(key,sec,u(),{sessionId:key,cwd:undefined}))],key+'.jsonl');
  const one=f('project-2',0),two=f('project-10',1);
  assert.deepEqual(await E.parseFiles([one,two]),await E.parseFiles([two,one]));
  const d=await E.parseFiles([one,two]);assert.equal(d.meta.sessions[0].local,'project-2');
  assert.equal(R.matched(d.rows,d.rows).count,0);
});
test('review packet gives coverage and omits member metadata, including rejected content',()=>{
  const d=fixture(),s=E.defaults(d);
  const reports=d.meta.projects.map(p=>{const f={...s,project:p.id};return R.pack(d,E.compare(d,f),f,true)});
  const packet=R.review([...reports,reports[0],{prompt:'secret-id'}]);
  assert.equal(packet.rows.length,3);assert.match(packet.omitted,/#4 重复汇总, #5 格式/);
  for(const val of ['+88.7%','+45.7%','42.9%','不足一半','模拟数据'])assert.ok(packet.md.includes(val));
  assert.doesNotMatch(packet.md,/studio-web|orbit-ios|atlas-api|secret-id|agent-a56|demo-025/);
  const en=R.review(reports,'en');assert.match(en.md,/synthetic sample/);assert.match(en.md,/42.9%/);
  assert.equal(R.review([null,{}]),null);
  assert.match(R.review([reports[0]]).md,/不能判断团队共性/);
  const local={...reports[1],demo:false};
  assert.equal(R.review([reports[0],local]).rows.length,1);
});
test('zero reference writes stay undefined in relative comparisons and incomplete sessions are flagged',()=>{
  const d=collect([a('old',0,u(0),{version:'2.1.345'}),a('new',400,u())],'agent-id.jsonl');
  const s=E.defaults(d),r=R.pack(d,E.compare(d,s),s,false);
  const t=R.team([r]);assert.equal(t.known,0);assert.equal(t.median,null);
  const text=R.review([r]).md;
  assert.match(text,/基准组写入为零/);assert.match(text,/查日志/);assert.doesNotMatch(text,/NaN|undefined|Infinity/);
});


test('event and interval Markdown omit original timestamps, custom model strings, path and names',()=>{
  const first=a('private1',0,u(),{cwd:'path/private-workspace',agentId:'private-id',attributionAgent:'private-name'});
  const second=a('private2',385,u(16000,0),{cwd:'path/private-workspace',agentId:'private-id',attributionAgent:'private-name'});
  first.message.model=second.message.model='private_model';
  const d=collect([first,second],'private-file.jsonl');
  for(const lang of ['en','zh'])for(const focus of [true,false]){
    const str=R.excerpt(d.rows,focus,0,385000,d.rows[0].t,false,lang);
    assert.doesNotMatch(str,/private|2026-|\/local|\.jsonl|00:06:25|synthetic sample|模拟数据/);
    assert.match(str,/06:25\.000/);assert.match(str,focus?/16,000/:/31,000/);
  }
  assert.equal(R.excerpt([],true,0,0,0,false,'zh'),'');
});
test('packaged fixtures include a synthetic marker without altering physical line numbers',async()=>{
  const temp=[JSON.stringify({...a('record'),branchlightSyntheticFixture:true})];
  const d=await E.parseFiles([new File(temp,'demo.jsonl'),new File([JSON.stringify(a('real'))],'plain.jsonl')]);
  assert.equal(d.stats.fixtures,1);assert.equal(d.stats.files,2);
  assert.ok(d.rows.every(r=>r.line===1));
});


test('all gaps, possible rewrites and modeled calls have different denominators',()=>{
  const duration=[0,299,599,959,1319,1679,5279];
  const d=timed(duration.map((sec,i)=>{
    const usage=i===3?u(250,23750):u(24000);
    if(i===5)delete usage.cache_creation;
    return a('c'+i,sec,usage);
  }),'agent-gap.jsonl');
  assert.deepEqual(E.pauseStats(d.rows),{gaps:5,underHour:4,flagged:3,eligible:2});
  assert.equal(E.scenario(d.rows,75).eligible,48000);
  assert.deepEqual(d.rows.map(x=>x.interval),[null,299000,300000,360000,360000,360000,3600000]);
  assert.deepEqual(E.pauseStats([d.rows[2]]),{gaps:1,underHour:1,flagged:1,eligible:1});
  assert.equal(d.rows[4].prevCache,24000);
});
test('agent gap denominator includes model switches and excludes main-thread intervals',()=>{
  let x=a('a',0),y=a('b',360),z=a('c',0,u(),{agentId:'z'}),w=a('d',360,u(),{agentId:'z'});
  w.message.model='claude-sonnet-5-5';
  const d=timed([x,y,z,w]);
  assert.deepEqual(E.pauseStats(d.rows),{gaps:1,underHour:1,flagged:0,eligible:0});
  assert.equal(d.rows.filter(q=>q.pause).length,1);
  assert.equal(d.rows.filter(q=>q.pause)[0].aid,'');
});
test('tool-to-call links resolve a late stream join and never match an unpriced orphan by time',()=>{
  const head=a('a',5,null,{},[agent('tool-a')]);
  const body=a('b',5,u(),{requestId:'one'},[agent('tool-b')]);
  const extra=a('a',6,u(),{requestId:'one'});
  const lost=a('other',5,null,{},[agent('tool-c')]);
  const d=collect([head,body,extra,lost]);
  assert.equal(d.rows.length,1);
  assert.deepEqual(d.events.map(ev=>ev.callIndex),[0,0,null]);
  assert.ok(d.events.every(e=>!Object.hasOwn(e,'callKey')));
  assert.equal(d.rows[0].w,15000);
});
test('gap and event pointers do not reach JSON exports',()=>{
  const d=fixture(),s=E.defaults(d);
  const text=JSON.stringify(R.pack(d,E.compare(d,s),s,true));
  for(const k of ['prevCache','interval','callIndex','callKey'])assert.ok(!text.includes('"'+k+'"'));
  for(const e of d.events)assert.equal(d.rows[e.callIndex].sid,e.sid);
});
