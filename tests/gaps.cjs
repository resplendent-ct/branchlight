'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const E = require('../src/engine.js'), R = require('../src/report.js');
const fixture = path.resolve(__dirname, '../examples/issue-120261/agent-cache-check.jsonl');
const run = (...args) => spawnSync(process.execPath, [path.resolve(__dirname, '../bin/gaps.cjs'), ...args], {encoding:'utf8'});
const setup = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'branchlight-check-private-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  return dir;
};

test('gaps CLI, browser report and published sample agree on both denominators', () => {
  const cli = run(fixture);
  assert.equal(cli.status, 0);
  assert.equal(cli.stdout, fs.readFileSync(path.join(path.dirname(fixture),'gaps.md'), 'utf8'));
  assert.match(cli.stdout, /3 \/ 4 \(75\.0%\)/);
  assert.match(cli.stdout, /0 \/ 120,250 \(0\.0%\)/);
  const {stdout, status} = run('--json', fixture);
  assert.equal(status, 0);
  const m = JSON.parse(stdout);
  assert.deepEqual([m.synthetic, m.subagentCalls, m.gaps5mOrLonger, m.gaps5mToUnder1h, m.gaps1hOrLonger,
    m.possibleRewrites, m.eligibleEvents, m.candidateWriteTokens, m.priced5mWriteTokens, m.unknownLifetimeOrRateWriteTokens],
    [true, 7, 0, 0, 0, 5, 0, 0, 120250, 24000]);
  assert.equal(run('--zh',fixture).stdout.includes('合成示例'), true);
});

test('CLI accepts only explicit inputs, ignores hidden children and symlinks, avoids path leaks', t => {
  const dir = setup(t);
  const filename = path.join(dir, 'secret_PRIVATE.jsonl');
  const valid = fs.readFileSync(fixture,'utf8').trim().split('\n').map(JSON.parse);
  for (const row of valid) {
    delete row.branchlightSyntheticFixture;
    row.sessionId = 'PRIVATE_SESSION';
    row.cwd = '/PRIVATE_DIRECTORY';
    row.agentId = 'PRIVATE_AGENT';
    row.message.content = [{type:'text',text:'PRIVATE_MESSAGE'}];
  }
  fs.writeFileSync(filename, valid.map(row=>JSON.stringify(row)).join('\n')+'\n{bad\n');
  fs.copyFileSync(fixture, path.join(dir,'.hidden.jsonl'));
  if (process.platform !== 'win32') fs.symlinkSync(fixture, path.join(dir,'link.jsonl'));
  const out = run('--json',dir,filename);
  assert.equal(out.status,0);
  const totals=JSON.parse(out.stdout);
  assert.equal(totals.synthetic,false);
  assert.equal(totals.coverage.files,1);
  assert.equal(totals.coverage.malformed,1);
  assert.equal(totals.possibleRewrites,5);
  const raw=run(dir);
  assert.doesNotMatch([out.stdout,out.stderr,raw.stdout,raw.stderr].join(''),/PRIVATE|branchlight-check-private|2026-12-/);
  const mixed=run(dir,fixture);
  assert.equal(mixed.status,1);assert.equal(mixed.stdout,'');
  for (const args of [[],['--oops'],[path.join(dir,'PRIVATE_missing.jsonl')]]) {
    const result = run(...args);
    assert.equal(result.status,1);assert.equal(result.stdout,'');
    assert.doesNotMatch(result.stderr,/PRIVATE|branchlight-check-private/);
  }
});

test('an empty or main-only group does not imply a measured zero rewrite rate', () => {
  const note = R.gapNote([],false);
  assert.match(note,/0 \/ 0 \(—\)/);
  assert.doesNotMatch(note,/0\.0%|NaN|Infinity/);
  const c=E.newCollector();
  c.begin('session.jsonl');
  for (const line of fs.readFileSync(fixture,'utf8').trim().split('\n')) {
    const row=JSON.parse(line);delete row.agentId;c.accept(row);
  }
  assert.match(R.gapNote(c.finish().rows,true), /0 subagent calls/);
});

test('three-clock CLI example agrees with both offline screens',()=>{
  const dir=path.resolve(__dirname,'../examples/clocks');
  const cli=run(dir);
  assert.equal(cli.status,0);
  assert.equal(cli.stdout,fs.readFileSync(path.join(dir,'gaps.md'),'utf8'));
  const info=JSON.parse(run('--json',dir).stdout);
  assert.equal(info.schema,'branchlight/gaps-2');
  assert.equal(info.possibleRewrites,5);
  assert.equal(info.possibleRewritesInWindow,2);
  assert.equal(info.eligibleEvents,2);
  assert.equal(info.candidateWriteTokens,48000);
  assert.deepEqual(info.clocks,E.clockStats(require('../src/demo.js').clockDemo(E).rows));
  assert.doesNotMatch(JSON.stringify(info)+cli.stdout,/synthetic-clocks|clock-check|2026-12|msg-clock|Explore/);
});

test('CLI strict mode reports its scope and leaves observed evidence intact',()=>{
  const dir=path.resolve(__dirname,'../examples/clocks');
  const a=JSON.parse(run('--json',dir).stdout),b=JSON.parse(run('--json','--logged-only',dir).stdout);
  assert.equal(b.loggedOnly,true);
  assert.deepEqual(b.trackGroups,[{...a.trackGroups[0],candidateWriteTokens:24000,modeledListPriceUSD:b.modeledListPriceUSD}]);
  assert.deepEqual(b,{...a,loggedOnly:true,trackGroups:b.trackGroups,eligibleEvents:1,candidateWriteTokens:24000,clocks:{...a.clocks,eligible:1},
    modeledListPriceUSD:{...a.modeledListPriceUSD,oneHourFullReuse:.7287,breakEvenFraction:Number((.3245625/.1368).toFixed(8))}});
  assert.equal(a.modeledListPriceUSD.oneHourFullReuse,.5919);
  const english=run('--logged-only',dir),chinese=run('--logged-only','--zh',dir);
  assert.match(english.stdout,/Only pairs with two linked/);assert.match(chinese.stdout,/两次请求均有匹配/);
  for(const c of [english,chinese]){
    assert.match(c.stdout,/24,000 \/ 144,250/);assert.equal(c.status,0);
    assert.doesNotMatch(c.stdout,/synthetic-clocks|clock-check|2026-12|msg-clock|Explore/);
  }
});

test('concatenated synthetic and personal usage in one file is rejected in either order',t=>{
  const dir=setup(t),name=path.join(dir,'combined.jsonl');
  const marked=JSON.parse(fs.readFileSync(fixture,'utf8').split('\n')[0]);
  const plain={...marked,branchlightSyntheticFixture:false,sessionId:'PRIVATE'};
  for(const rows of [[marked,plain],[plain,marked]]){
    fs.writeFileSync(name,rows.map(r=>JSON.stringify(r)).join('\n'));
    const out=run('--json',name);
    assert.equal(out.status,1);assert.equal(out.stdout,'');
    assert.match(out.stderr,/synthetic/);assert.doesNotMatch(out.stderr,/PRIVATE|combined/);
  }
});
