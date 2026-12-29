'use strict';
// One inspectable counterexample for each boundary. No model, account or input path required.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const E=require('../src/engine.js');

const file=path.join(__dirname,'../examples/issue-120261/agent-cache-check.jsonl');
const data=E.newCollector();
data.begin(path.basename(file));
const lines=fs.readFileSync(file,'utf8').trim().split('\n');
for(const line of lines)data.accept(line);
const {rows,stats}=data.finish();
assert.equal(rows.length,7);
assert.equal(stats.fixtures,1);
assert.deepEqual(E.pauseStats(rows),{gaps:5,underHour:4,flagged:3,eligible:2});
assert.deepEqual(rows.filter(r=>r.pause).map(r=>r.line),[3,5,6]);
assert.deepEqual(rows.filter(r=>r.candidate).map(r=>r.line),[3,5]);
assert.equal(rows[1].interval,299000);
assert.equal(rows[2].interval,300000);
assert.equal(rows[3].r,23750);
assert.equal(rows[5].five,0);
assert.equal(rows[6].interval,3600000);
const scenario=E.scenario(rows,75);
assert.equal(scenario.w,120250);
assert.equal(scenario.eligible,48000);
assert.equal(scenario.missing,24000);
assert.equal(scenario.minutes,2);
assert.ok(Math.abs(scenario.after-.6812)<1e-8);
assert.ok(Math.abs(scenario.before-.60125)<1e-8);
console.log('Synthetic subagent transcript for anthropics/claude-code#120261');
console.log('line   gap(s)    read   write   flag   candidate');
for(const r of rows){
  const a=[r.line,r.interval==null?'-':r.interval/1000,r.r,r.w,r.pause?'yes':'-',r.candidate||'-'];
  console.log(a.map((x,i)=>String(x).padStart([4,9,8,8,7,12][i])).join(''));
}
console.log('5 gaps >= 5 minutes, 4 under an hour, 3 flagged, 2 eligible for the cost model.');
console.log('PASS. Synthetic counters only. No cache service or account was contacted.');
