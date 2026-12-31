'use strict';
// Both examples are synthetic. No Claude CLI, model, account or input path needed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const E=require('../src/engine.js'),D=require('../src/demo.js');

function load(name){
  const file=path.join(__dirname,'../examples/',name),c=E.newCollector();
  c.begin(path.basename(file));
  for(const line of fs.readFileSync(file,'utf8').trim().split('\n'))c.accept(line);
  const {rows,stats}=c.finish();
  assert.equal(rows.length,7);assert.equal(stats.fixtures,1);
  return rows;
}
const old=load('issue-120261/agent-cache-check.jsonl');
assert.deepEqual(old.map(x=>x.replyGap),[null,299000,300000,360000,360000,360000,3600000]);
assert.equal(old[3].r,23750);
assert.equal(old[5].five,0);
assert.equal(E.clockStats(old).reply.rewrites,3);
assert.equal(E.clockStats(old).missing,6);
assert.deepEqual(old.filter(r=>r.rewrite).map(r=>r.line),[2,3,5,6,7]);
assert.deepEqual(E.pauseStats(old),{gaps:0,underHour:0,flagged:0,eligible:0});
assert.equal(E.scenario(old).w,120250);
assert.equal(E.scenario(old).eligible,0);
assert.equal(E.scenario(old).missing,24000);
console.log('Original reply-only fixture · 5 possible rewrites, 6 unknown request gaps, 0 modeled events.');

const rows=load('clocks/agent-clock-check.jsonl');
assert.deepEqual(rows,D.clockDemo(E).rows);
assert.deepEqual(E.pauseStats(rows),{gaps:4,underHour:3,flagged:2,eligible:2});
assert.deepEqual(rows.filter(r=>r.disagrees).map(r=>r.line),[4,6]);
assert.deepEqual(rows.filter(r=>r.rewrite).map(r=>r.line),[4,8,10,12,13]);
assert.deepEqual(rows.filter(r=>r.candidate).map(r=>r.line),[8,10]);
const scenario=E.scenario(rows,75);
assert.equal(scenario.w,144250);
assert.equal(scenario.eligible,48000);
assert.equal(scenario.missing,0);
assert.equal(scenario.minutes,2);
assert.ok(Math.abs(scenario.before-.5409375)<1e-8);
assert.ok(Math.abs(scenario.after-.6603)<1e-8);
console.log('Synthetic clock fixture for anthropics/claude-code#120261 · milliseconds');
console.log('line  source   req-req   rep-req   rep-rep     read   write   rewrite   candidate');
for(const r of rows){
  const a=[r.line,r.clock,r.interval,r.idleGap,r.replyGap,r.r,r.w,r.rewrite?'possible':'-',r.candidate||'-'];
  console.log(a.map((x,i)=>String(x??'-').padStart([4,8,10,10,10,9,8,10,12][i])).join(''));
}
console.log('PASS · 5 possible rewrites, 2 in the request window, 2 modeled events.');
