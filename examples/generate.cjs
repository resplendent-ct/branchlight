
'use strict';
// Emits synthetic inputs only, never scans the user's real log directory.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const E=require('../src/engine.js'),D=require('../src/demo.js'),R=require('../src/report.js');
const out=(name,content)=>{
  const file=path.join(__dirname,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,content,'utf8');
};
const json=(name,body)=>out(name,JSON.stringify(body,null,2)+'\n');
const ttl=D.ttlSample();
out('ttl/'+ttl.name,ttl.lines.map(x=>JSON.stringify(x)).join('\n')+'\n');
const clock=D.clockSample();
out('clocks/'+clock.name,clock.lines.map(x=>JSON.stringify(x)).join('\n')+'\n');
const files=D.sampleLogs();
for(const f of files){
  const tagged=f.lines.map(x=>JSON.stringify({...x,branchlightSyntheticFixture:true}));
  out('mock-projects/'+f.name,tagged.join('\n')+'\n');
}
const data=D.demoData(E),s=E.defaults(data);
const packet=R.pack(data,E.compare(data,s),s,true);
R.validate(packet);
json('full-sample.json',packet);
for(const lang of ['zh','en'])out('local-report-'+lang+'.md',R.markdown(packet,lang));
json('all-projects-template.json',R.plan(packet.comparison));
const reports=data.meta.projects.map((p,i)=>{
  const f={...s,project:p.id};
  const v=R.pack(data,E.compare(data,f),f,true);
  R.validate(v);json('team/sample-'+(i+1)+'.json',v);
  return v;
});
json('one-project-template.json',R.plan(reports[0].comparison));
const team=R.team(reports);
assert.equal(team.valid.length,3);
for(const lang of ['zh','en']){
  const r=R.review(reports,lang);
  assert.equal(r.rows.length,3);
  out('team-report-'+lang+'.md',r.md);
}
console.log(files.length+' fixture files, '+data.rows.length+' calls, '+data.events.length+' tool requests. Synthetic data only.');


const trace=data.rows.filter(row=>row.sid==='S025').sort((a,b)=>a.t-b.t);
const focus=trace.findIndex(row=>row.aid==='A056'&&row.w===43546);
assert.equal(focus,156);
const pair=trace.slice(0,focus+1).filter(row=>row.aid===trace[focus].aid).slice(-2);
for(const lang of ['zh','en']){
  const note=R.excerpt(pair,true,0,0,trace[0].t,true,lang);
  assert.match(note,/19:11.703/);
  assert.match(note,/42,018/);
  assert.doesNotMatch(note,/\.jsonl|2026-12|studio-web|A056|S025/);
  out('trace-note-'+lang+'.md',note);
}
