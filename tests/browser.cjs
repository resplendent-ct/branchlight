
// Optional end-to-end test. Run from the package root with Playwright installed.
'use strict';
const fs=require('node:fs'), {chromium,firefox,webkit}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url'),os=require('node:os'),cp=require('node:child_process');
const E=require('../src/engine.js'),R=require('../src/report.js'),D=require('../src/demo.js');
const website=pathToFileURL(path.resolve(process.argv[2]||'Branchlight.html')).href;
const work=fs.mkdtempSync(path.join(os.tmpdir(),'branchlight-check-'));
const folder=path.join(work,'logs');fs.mkdirSync(folder);
for(const f of D.sampleLogs()){
  const p=path.join(folder,f.name);
  fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,f.lines.map(x=>JSON.stringify(x)).join('\n'));
}
fs.writeFileSync(path.join(folder,'ignore.txt'),'ignore');
const d=D.demoData(E),s=E.defaults(d),m=E.compare(d,s);
const expected=R.pack(d,m,s,false),unsafe='DO_NOT_EXPORT';
const jsonFiles=d.meta.projects.map((p,i)=>{
  let f={...s,project:p.id};
  return {name:`part-${i}.json`,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(R.pack(d,E.compare(d,f),f,false)))};
});
const one=(name,text)=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(text)});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function check(kind){
  const options={headless:true,timeout:100000};
  if(kind==='chrome')options.channel='chrome';
  if(kind==='firefox' && process.platform==='darwin'){
    const h=path.join(work,'firefox-home');
    fs.mkdirSync(path.join(h,'Library/Application Support/Firefox/Profiles'),{recursive:true});
    // macOS may provision the standard folders with a deny-delete ACL if Firefox creates them.
    for (const name of ['Documents','Downloads','Desktop','Pictures','Movies','Music']) fs.mkdirSync(path.join(h,name),{recursive:true});
    options.env={...process.env,HOME:h,CFFIXED_USER_HOME:h,MOZ_LEGACY_PROFILES:'1',MOZ_CRASHREPORTER_DISABLE:'1'};
  }
  const browser=await ({chrome:chromium,webkit,firefox,chromium})[kind].launch(options);
  const errors=[],requests=[];
  const p=await browser.newPage({acceptDownloads:true,viewport:{width:1350,height:920}});
  p.on('pageerror',err=>errors.push(String(err)));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  p.on('console',msg=>{if(msg.type()==='error')console.log(kind,'page console',msg.text().slice(0,180));});
  p.setDefaultTimeout(45000);
  const l=x=>p.locator(x).first(),actual=async x=>l(x).textContent();
  const act=async k=>{
    if(process.env.VERBOSE)console.log(new Date().toISOString(),kind,k);
    const within=p.locator(`dialog[open] [data-action="${k}"]`);
    await (await within.count()?within.first():l(`[data-action="${k}"]`)).click();
  };
  const closed=async()=>{await l('#dialog').waitFor({state:'hidden'});};
  const close=async()=>{await act('close');await closed();};
  const has=async (sel,str)=>assert.ok((await actual(sel)).includes(str),`${kind} missing ${str}, actual ${String(await actual(sel)).slice(0,110)}`);
  const download=async k=>{
    const next=p.waitForEvent('download');await act(k);
    const item=await next;const target=path.join(work,kind+' '+item.suggestedFilename());await item.saveAs(target);return target;
  };
  try{
    await p.goto(website);
    await l('.lane').waitFor();
    await has('.jump-id','S025');
    assert.equal(await p.locator('[data-track]').count(),13);
    assert.equal(await p.locator('[data-row]').count(),185);
    await has('.inspect-identity','A056');
    await has('#trace-source','agent-a56.jsonl:23');
    await act('tr-timeinfo');await has('#dialog','api-request');await has('#dialog','agent-a56.jsonl:22');
    await has('#dialog','05:26.099');await has('#dialog','05:24.899');await close();
    // The library, markers and the review transport share a selection and never edit logs.
    const at=async()=>Number(await l('#scope-plot').getAttribute('aria-valuenow'));
    assert.equal(await at(),157);
    await act('origins');assert.equal(await p.locator('#dialog .issue-document a').count(),10);
    await has('#dialog','120261');await close();
    await act('tr-addmark');await has('#mark-count','1');
    await act('tr-stepback');assert.equal(await at(),156);
    await act('tr-nextflag');assert.equal(await at(),157);
    await act('tr-search');await l('#pool-query').fill('S001');
    assert.equal(await p.locator('.take').count(),1);
    await act('tr-open-S001');await has('.jump-id','S001');
    await act('tr-search');await act('tr-marks');
    await act('tr-goto-S025-156');await has('#trace-source','agent-a56.jsonl:23');
    await act('tr-addmark');await has('#mark-count','0');await act('tr-library');
    await act('tr-loop');assert.equal(await l('[data-action=tr-loop]').getAttribute('aria-pressed'),'true');
    await act('tr-loop');
    await l('#review-rate').selectOption('8');await act('tr-run');
    await p.waitForFunction(()=>Number(document.querySelector('#scope-plot').getAttribute('aria-valuenow'))>157);
    await act('tr-pause');
    const last=await at();assert.ok(last>157);
    await act('tr-reverse');
    await p.waitForFunction(x=>Number(document.querySelector('#scope-plot').getAttribute('aria-valuenow'))<x,last);
    await act('tr-pause');assert.ok(await at()<last);
    await l('#review-rate').selectOption('2');
    const scopeRect=await l('#scope-plot').boundingBox();
    await p.mouse.click(scopeRect.x+scopeRect.width*.5,scopeRect.y+scopeRect.height*.55);
    const halfway=await at();assert.ok(halfway>75&&halfway<110);
    await act('tr-step');assert.equal(await at(),halfway+1);
    await act('tr-height');await act('tr-height');await act('tr-focusbench');
    assert.equal(await l('.monitor').isVisible(),false);
    await p.keyboard.press('Escape');assert.equal(await l('.monitor').isVisible(),true);
    await p.keyboard.press('h');assert.equal(await l('[data-action=tr-hand]').getAttribute('aria-pressed'),'true');
    await p.keyboard.press('a');await act('tr-all');await act('tr-call-156');await act('tr-monitor');
    await has('#trace-source','agent-a56.jsonl:23');
    console.log(kind,'library search, markers, bidirectional playback, scrubbing, hand tool and issue links OK');
    const hasDark=()=>p.evaluate(()=>document.documentElement.classList.contains('night'));
    await act('help');
    await has('#dialog','Lucide Icons and Contributors');await has('#dialog','Cole Bemis');
    await l('#skin-select').selectOption('dark');assert.equal(await hasDark(),true);
    await l('#skin-select').selectOption('light');assert.equal(await hasDark(),false);
    await p.emulateMedia({colorScheme:'dark'});assert.equal(await hasDark(),false);
    await l('#skin-select').selectOption('system');
    await p.waitForFunction(()=>document.documentElement.classList.contains('night'));
    await close();await p.emulateMedia({colorScheme:'light'});
    await p.waitForFunction(()=>!document.documentElement.classList.contains('night'));
    const scroll=l('#trace-viewport'),offset=async()=>Number(await scroll.getAttribute('aria-valuenow'));
    assert.equal(await l('#trace-navigator').isVisible(),false);
    await act('tr-more');
    assert.equal(await scroll.isVisible(),true);
    const initialOffset=await offset();
    const slide=await scroll.boundingBox();
    await p.mouse.move(slide.x+slide.width*.5,slide.y+slide.height/2);await p.mouse.down();
    await p.mouse.move(slide.x+slide.width*.5+120,slide.y+slide.height/2,{steps:8});
    await p.mouse.up();
    await p.waitForFunction(v=>Number(document.querySelector('#trace-viewport').getAttribute('aria-valuenow'))>v+15,initialOffset);
    await has('.hot','43,546');await has('#trace-source','agent-a56.jsonl:23');
    await scroll.press('End');
    await p.waitForFunction(()=>document.querySelector('#trace-viewport').getAttribute('aria-valuenow')==='100');
    await scroll.press('Home');
    await p.waitForFunction(()=>document.querySelector('#trace-viewport').getAttribute('aria-valuenow')==='0');
    await l('.summary-plot').dispatchEvent('wheel',{deltaX:80,deltaY:0,bubbles:true,cancelable:true});
    await p.waitForFunction(()=>Number(document.querySelector('#trace-viewport').getAttribute('aria-valuenow'))>5);
    await l('.summary-plot').dispatchEvent('wheel',{deltaY:-160,altKey:true,clientX:510,bubbles:true,cancelable:true});
    await p.waitForFunction(()=>document.querySelector('#trace-viewport').clientWidth/document.querySelector('.mini-scroll').clientWidth<.36);
    await act('tr-fit');
    assert.equal(await l('#trace-navigator').isVisible(),false);
    await has('.hot','43,546');
    console.log(kind,'system, light, dark, viewport drag, wheel and keyboard OK');


    await has('.gap-check','42,018');
    await has('.hot','43,546');
    await act('tr-note');await has('#trace-note','43,546');await has('#trace-note','41,389');await has('#trace-note','05:26.099');
    assert.doesNotMatch(await actual('#trace-note'),/studio-web|agent-a56|A056|S025|2026-12-19/);
    const note=await download('save-note');assert.equal(fs.readFileSync(note,'utf8'),await actual('#trace-note'));await close();
    await act('tr-tab-session');await has('#inspector','1,082,054');
    await act('tr-tab-call');
    await act('tr-sim');await has('.filters','S025');await has('.kv-grid','19');
    await has('.titleblock','1 个会话');assert.doesNotMatch(await actual('.titleblock'),/28 个会话/);
    await act('nav-trace');
    await l('.raw-usage summary').click();await has('.raw-usage','cache_creation_input_tokens');
    await p.keyboard.press('Escape');assert.equal(await p.locator('.raw-usage[open]').count(),0);
    await act('tr-gaps');assert.equal(await p.locator('[data-row]').count(),19);
    await act('tr-sort-w');await has('[data-row]','48,493');
    await l('[data-row]').first().click();await has('.hot','48,493');await has('.inspect-identity','A065');
    await act('tr-previous');await has('.hot','35,493');
    await act('tr-following');await has('.hot','48,493');
    await act('tr-lane-A055');assert.equal(await p.locator('[data-row]').count(),17);
    await act('tr-all');await act('tr-call-156');await has('.hot','43,546');await has('.inspect-identity','A056');
    await p.keyboard.press('ArrowLeft');await has('.hot','1,468');
    await p.keyboard.press('ArrowRight');await has('.hot','43,546');
    await p.keyboard.press('Shift+ArrowRight');await has('.hot','32,319');
    await act('tr-more');assert.ok(await p.locator('[data-point]').count()<185);
    await act('tr-fit');await act('tr-previous');
    const select=async (sel,a,b)=>{
      const x=await l(sel).boundingBox();await p.mouse.move(x.x+x.width*a,x.y+x.height*.5);await p.mouse.down();
      await p.mouse.move(x.x+x.width*b,x.y+x.height*.5,{steps:7});await p.mouse.up();await p.waitForTimeout(140);
    };
    await select('.summary-plot',.45,.54);
    await l('.range-band').waitFor({state:'attached'});
    assert.equal(await p.locator('[data-row]').count(),m.b.filter(r=>r.sid==='S025'&&r.t>=m.b.find(v=>v.sid==='S025').t+.45*2427557&&r.t<=m.b.find(v=>v.sid==='S025').t+.54*2427557).length);
    await act('tr-note');await has('#trace-note','范围内所有轨道');await close();
    await act('tr-zoom');assert.ok(await p.locator('[data-point]').count()<16);
    await p.keyboard.press('Escape');assert.equal(await p.locator('[data-row]').count(),185);
    await act('tr-inspect');assert.equal(await l('#inspector').isVisible(),false);
    await act('tr-inspect');await has('#inspector','检查器');
    await l('#trace-session').selectOption('S001');await has('.jump-id','S001');await act('tr-prev');await act('tr-next');await has('.jump-id','S001');
    await l('#trace-session').selectOption('S025');
    await l('#trace-divide').focus();await p.keyboard.press('ArrowUp');assert.equal(await l('#trace-divide').getAttribute('aria-valuenow'),'41');
    await p.keyboard.press('ArrowDown');await act('nav-home');await l('#plot .bar').waitFor();
    await l('[data-bar="0"]').click();await has('#focus-rows','2026-12-07');assert.equal(await p.locator('#focus-rows [data-open]').count(),2);
    await l('#focus-rows [data-open] button').click();await has('#dialog-title','2026-12-07');await close();
    await act('metric-r');await has('#focus-rows','2026-12-07');await p.keyboard.press('Escape');
    await act('homegroup-A');await act('homegroup-B');await act('metric-w');
    await l('[data-bar="0"]').focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter');await has('#focus-rows','2026-12-08');await act('bin-clear');


    assert.equal(await p.locator('[data-bar]').count(),14);
    await has('.hero-num','88.8%');
    await act('metric-r');await has('#plot svg','12/07');await act('metric-calls');await act('metric-usd');await act('metric-w');
    await act('swap');await has('.metric-value','1.38M');await act('swap');
    await act('mode-date');assert.equal(await p.locator('input[type=date]').count(),4);
    await l('[data-field="a1"]').fill('2026-12-11');await has('.measure.names','基准');
    await act('mode-all');await has('h1','用量对比');await act('mode-version');
    await l('[data-field="project"]').selectOption({index:1});await act('reset');
    await act('breakdown');await has('#dialog','变化分解');await has('#dialog','对齐后变化');await has('#dialog','424');await close();
    await act('quality');await has('#dialog','38');await close();
    await act('method');await close();
    await act('help');await act('privacy');await close();
    await act('nav-sessions');await act('chip-pause');
    await l('[data-open] button').click();await has('#dialog','逐次请求');
    await l('[data-field="actor"]').selectOption({index:1});await close();
    await l('#search').fill('absentTest');await has('#sessionTable','没有符合条件');await l('#search').fill('');
    await act('chip-all');await act('list-next');await act('list-prev');await act('sort-t');await act('group-A');await act('group-B');
    await act('nav-cache');await has('#cachePrices','1.68');
    await act('watch-alerts');await has('#watch-command','--logged-only');await has('#dialog','Node.js 22');
    const watchFile=await download('save-watch');await close();
    assert.match(watchFile,/branchlight-watch\.cjs$/);
    const program=fs.readFileSync(watchFile,'utf8');
    assert.doesNotMatch(program,/studio-web|agent-a56|cache-probe|require\('\.\.\/src\/engine.js'\)/);
    const cliArgs=['--once','--json','--logged-only',path.resolve(__dirname,'../examples/clocks')];
    const notice=cp.execFileSync(process.execPath,[watchFile,...cliArgs],{encoding:'utf8',cwd:work});
    assert.equal(JSON.parse(notice).requestGapMs,305001);
    assert.equal(notice,cp.execFileSync(process.execPath,[path.resolve(__dirname,'../bin/watch.cjs'),...cliArgs],{encoding:'utf8'}));
    await act('cacheview-ttl');await has('.ttl-console','子代理调用');
    await act('ttllist-next');await has('.paginate','2 / ');
    await p.locator('.ttl-log tbody td:first-child button').first().click();await has('#inspector','请求 TTL');
    await act('nav-cache');await has('.paginate','2 / ');
    assert.equal(await p.locator('.ttl-log button:focus').count(),1);
    await act('ttllist-prev');await act('cacheview-gaps');
    await l('#cache-track').selectOption('short');await has('.no-model','+$1.22');
    assert.equal(await l('#reuse').isDisabled(),true);
    await act('summary-gaps');await has('#gap-note','连续运行');await has('#gap-note','495,912');
    assert.doesNotMatch(await actual('#gap-note'),/2,759,366|A056|Explore|studio-web/);await close();
    await l('#cache-track').selectOption('window');await has('.variant-editor','2,759,366');
    await has('#cachePrices','−$2.90');await l('#cache-track').selectOption('');
    await l('#cache-kind').selectOption('Explore');
    await act('summary-gaps');await has('#gap-note','按一种代理类型筛选');
    assert.doesNotMatch(await actual('#gap-note'),/Explore|general-purpose|Plan|atlas|studio-web/);
    await close();await l('#cache-kind').selectOption('');
    await l('#reuse').focus();await p.keyboard.press('Home');await has('#cachePrices','+$12.15');await p.keyboard.press('End');await has('#cachePrices','−$');
    await l('.scrolltable [data-open] button').click();await has('#inspector','疑似重写');
    await act('nav-guard');await has('#replay','22');await has('#replay','预计提示');
    assert.equal(await p.locator('.replay-log tbody tr').count(),22);
    await act('showlog-every');assert.equal(await p.locator('.replay-log tbody tr').count(),77);
    const orig=await actual('.replay-log .trace-route');
    await l('.replay-log .trace-route').click();await has('.jump-id',orig);
    await act('nav-guard');await act('showlog-hits');
    await act('policy-stop');await has('#replay','预计拦截');
    await l('[data-limit=prompt]').fill('0');await has('#replay','77');await l('#workflow').uncheck();await has('#replay','75');
    await act('show-hits');await has('#dialog','命中记录');await close();
    await l('[data-limit=session]').fill('-1');assert.equal(await p.locator('[data-action=guard-download]').count(),0);
    await l('[data-limit=session]').fill('10');await act('policy-watch');
    await act('guard-view');await has('#guard-src','"observe": True');await close();
    const guard=await download('guard-download');
    const out=cp.execFileSync(process.env.PYTHON||'python3',['-I',guard,'test'],{encoding:'utf8'});assert.match(out,/Branchlight OK/);assert.match(out,/"prompt": 0/);
    await act('nav-team');await act('plan-start');
    const plan=await download('plan-save');
    const planData=JSON.parse(fs.readFileSync(plan,'utf-8'));
    assert.deepEqual(planData,R.plan(expected.comparison));await close();
    await l('#plan-input').setInputFiles(one('bad.json','{"schema":"branchlight/pair-1","extra":1}'));
    await l('#dialog [role=alert]').waitFor();await close();
    await act('nav-home');await act('swap');await act('nav-team');
    await l('#plan-input').setInputFiles(plan);
    await act('plan-apply');await has('.hero-num','88.8%');
    await act('nav-team');await act('sample-team');await has('#app','+88.7%');await has('#app','+45.7%');
    await act('team-preview');await has('.paper-preview','42.9%');
    await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));await has('#review-print','42.9%');
    await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));assert.equal(await p.locator('#review-print').count(),0);
    await close();await act('clear-team');
    await l('input[accept=".json,application/json"]').setInputFiles([...jsonFiles,jsonFiles[0],one('broken.json','{}')]);
    await l('#app .table-numbers').waitFor();await has('#app','3 / 5');await has('#app','汇总值相同');await has('#app','文件不符合格式');
    const teamReport=await download('team-save');assert.match(fs.readFileSync(teamReport,'utf-8'),/88.7%/);
    await act('nav-home');await act('import');
    await l('#files').setInputFiles([one('not.log','invalid')]);await has('#dialog','未找到');
    await l('#files').setInputFiles([one('a.jsonl','{bad\nwrong\n')]);await p.locator('#dialog [role=alert]').waitFor();await has('#dialog','没有找到');
    await l('#folders').setInputFiles(folder);await closed();
    await has('#header .source-chip','本地日志');await act('nav-home');await has('.hero-num','88.8%');
    await act('export');await act('format-json');await has('#export-text','"demo": false');
    const report=await download('save-export');const got=JSON.parse(fs.readFileSync(report,'utf-8'));assert.deepEqual(got,expected);
    await act('format-md');await has('#export-text','5,382,432');await close();
    const privateLog={type:'assistant',message:{role:'assistant',model:'custom-'+unsafe,id:'msg'+unsafe,usage:{input_tokens:50,output_tokens:80,cache_creation_input_tokens:10000},content:[{type:'text',text:unsafe}]},sessionId:unsafe,version:'2.1.339',cwd:'/tmp/'+unsafe,timestamp:'2026-12-03T00:00:00Z'};
    await l('#files').setInputFiles([one('one.jsonl',JSON.stringify(privateLog))]);await closed();
    await has('#footer','1 个会话');await act('tr-note');await has('#trace-note','字段不全');assert.doesNotMatch(await actual('#trace-note'),/DO_NOT_EXPORT|one.jsonl|2026-12-03/);await close();await act('export');assert.doesNotMatch(await actual('#export-text'),/DO_NOT_EXPORT/);await act('format-json');assert.doesNotMatch(await actual('#export-text'),/DO_NOT_EXPORT/);await close();
    await act('clear');await act('reload');await closed();
    // Exercise the files we actually ship, including the guard against accidental mixing.
    const examples=path.resolve(__dirname,'../examples');
    await act('import');
    await l('#files').setInputFiles(path.join(examples,'issue-120261','agent-cache-check.jsonl'));await closed();
    await act('nav-cache');
    const gapCount=async()=>p.locator('.cache-log tbody tr').count();
    await act('summary-gaps');await has('#gap-note','3 / 4 (75.0%)');await has('#gap-note','0 / 120,250');
    const gapText=await actual('#gap-note');assert.doesNotMatch(gapText,/cache-check|S001|2026-12-20|A001/);
    const gapFile=await download('save-gaps');assert.equal(fs.readFileSync(gapFile,'utf8'),gapText);await close();
    await act('rangeview-every');assert.equal(await gapCount(),0);
    await act('rangeview-missing');assert.equal(await gapCount(),6);await has('.cache-log','23,750');
    await act('rangeview-eligible');assert.equal(await gapCount(),0);
    await act('rangeview-suspect');assert.equal(await gapCount(),5);
    assert.equal(await l('#reuse').isDisabled(),true);await has('.no-model','缺少请求间隔');
    await l('.cache-log [data-open] button').click();await has('#trace-source','agent-cache-check.jsonl:');
    await act('import');await act('clockdemo');await closed();
    await has('#trace-source','agent-clock-check.jsonl:4');await has('.gap-slot','16 ms');await has('.reply-slot','05:05.022');
    await act('tr-timeinfo');await has('#dialog','agent-clock-check.jsonl:3');await has('#dialog','16 ms');await close();
    await act('tr-note');await has('#trace-note','00:00.016');await has('#trace-note','05:05.022');
    assert.doesNotMatch(await actual('#trace-note'),/clock-check|2026-12|msg-clock|S001|A001/);await close();
    await act('nav-cache');await act('rangeview-diff');assert.equal(await gapCount(),2);await has('.cache-log','16 ms');
    await has('.cache-log','23,750');await has('.cache-log','05:05.055');await has('.cache-log','49 ms');
    await act('rangeview-short');assert.equal(await gapCount(),1);
    await act('rangeview-suspect');assert.equal(await gapCount(),5);
    await act('rangeview-eligible');assert.equal(await gapCount(),2);await has('.cache-log','≈05:00.000');
    await has('.variant-editor','48,000');await has('.full-delta','+$0.05');
    await l('#only-logged').check();assert.equal(await gapCount(),1);await has('.variant-editor','24,000');
    await has('.full-delta','+$0.19');await act('export');await has('#gap-note','$0.728700');await has('#gap-note','24,000 / 144,250');await has('#gap-note','2 / 3 (66.7%)');
    await has('#gap-note','两次请求均有匹配');await close();
    for(const [axis,sizes] of [['request',[1,3,1]],['idle',[3,2,0]],['reply',[1,4,1]]]){
      for(const [i,range] of ['short','window','long'].entries()){
        const name='rangeview-cell_'+axis+'_'+range;
        if(!sizes[i])continue;
        await act(name);assert.equal(await gapCount(),sizes[i]);
        assert.equal(await l('[data-action="'+name+'"]').getAttribute('aria-pressed'),'true');
      }
    }
    await l('#cache-kind').selectOption('Explore');await l('#cache-track').selectOption('window');
    await act('rangeview-cell_request_window');
    await p.locator('.cache-log tbody button').nth(2).click();await has('#inspector','估算已排除');
    await act('tr-timeinfo');await has('#dialog','排除估算间隔');await close();
    await act('tr-note');await has('#trace-note','已排除估算时间');await close();
    await act('nav-cache');assert.equal(await gapCount(),3);assert.equal(await l('#cache-kind').inputValue(),'Explore');
    assert.equal(await l('#cache-track').inputValue(),'window');assert.equal(await l('#only-logged').isChecked(),true);await has('#cache-log-view','请求 → 请求');
    await l('#only-logged').uncheck();await has('.variant-editor','48,000');
    await act('rangeview-eligible');assert.equal(await gapCount(),2);
    await act('rangeview-missing');assert.equal(await gapCount(),1);
    await act('rangeview-every');assert.equal(await gapCount(),4);
    await act('summary-gaps');await has('#gap-note','2 / 3 (66.7%)');await has('#gap-note','4 / 4 (100.0%)');await close();
    await act('rangeview-diff');await p.locator('.cache-log tbody button').nth(1).click();
    await has('#trace-source','agent-clock-check.jsonl:6');await has('#inspector','23,750');
    assert.equal(await p.locator('#inspector .gap-check').count(),0);
    await act('nav-cache');await act('clockdemo');await has('#trace-source','agent-clock-check.jsonl:4');
    console.log(kind,'three clocks, evidence, demo and eligibility OK');
    await act('import');await act('ttldemo');await closed();
    await has('.ttl-matrix','请求与写入');await has('.ttl-prior','上次请求 TTL');
    assert.equal(await gapCount(),13);
    await act('ttlfilter-input_T001');assert.equal(await gapCount(),3);
    await has('.ttl-log','T001');assert.doesNotMatch(await actual('.ttl-log'),/T002/);
    await act('ttlfilter-clear');assert.equal(await gapCount(),13);
    await act('ttlfilter-pairs');assert.equal(await gapCount(),3);
    await p.locator('.ttl-note-cell button').first().click();
    await has('#launch-note','同一轮输入');await has('#launch-note','4,000 毫秒');await close();
    await act('ttlfilter-change');assert.equal(await gapCount(),1);
    await p.locator('.ttl-note-cell button').click();await has('#launch-note','不同轮输入');
    await has('#launch-note','30 毫秒');await has('#launch-note','无写入');
    const launchFile=await download('save-pair'),launchText=fs.readFileSync(launchFile,'utf8');
    assert.match(launchFile,/branchlight-sample-pair\.md$/);
    assert.equal(launchText,await actual('#launch-note'));
    assert.doesNotMatch(launchText,/cache-probe|T001|A003|A004|2026-12|agent-ttl|probe-3|synthetic-ttl/);await close();
    await has('.ttl-changes','T001');await has('.ttl-changes','T002');await has('.ttl-changes','30 ms');
    await p.locator('.ttl-changes .ttl-prior-track').first().click();await has('#trace-source','agent-ttl-check.jsonl:6');
    await act('nav-cache');await has('.ttl-changes','30 ms');
    await p.locator('.ttl-changes .ttl-prior-track').last().click();await has('#trace-source','agent-ttl-check.jsonl:8');
    await act('nav-cache');await has('.ttl-changes','30 ms');
    for(const [key,count] of [['first',6],['mixed',1],['unknown',1],['conflict',1],['none',4],['opposite',1],['pair_5m_none',3],['pair_1h_none',1],['prior_5m',1],['prior_1h',1],['all',13]]){
      await act('ttlfilter-'+key);assert.equal(await gapCount(),count,key);
    }
    await act('ttlfilter-pair_1h_5m');await has('.ttl-log','800');
    assert.equal(await gapCount(),1);
    await p.locator('.ttl-log tbody td:first-child button').first().click();
    await has('#inspector','请求与写入时长不同');await has('#trace-source','agent-ttl-check.jsonl:20');
    await act('tr-timeinfo');await has('.ttl-lines','promptCacheRequested');await has('.ttl-lines','agent-ttl-check.jsonl:19');
    await has('.ttl-lines','agent-ttl-check.jsonl:20');await has('.ttl-lines','1 × 1h');await close();
    await act('tr-note');await has('#trace-note','写入 TTL');
    assert.doesNotMatch(await actual('#trace-note'),/agent-ttl-check|synthetic-ttl|A006|T003|2026-12/);await close();
    await act('nav-cache');assert.equal(await gapCount(),1);await has('#cache-log-view','请求 1 小时');
    assert.equal(await l('[data-action=ttlfilter-pair_1h_5m]').getAttribute('aria-pressed'),'true');
    await l('#cache-kind').selectOption('cache-probe');assert.equal(await gapCount(),4);
    await has('.ttl-log','无写入');await has('.ttl-log','1 小时');await act('export');
    await has('#gap-note','| 5 分钟 | 0 | 0 | 0 | 3 | 0 |');
    assert.doesNotMatch(await actual('#gap-note'),/cache-probe|T001|A001|2026-12|agent-ttl/);await close();
    await act('lang');await has('.ttl-matrix','Requested vs. written');await has('.ttl-log','No write');
    await l('#cache-kind').selectOption('');await act('ttlfilter-input_T002');assert.equal(await gapCount(),1);
    await act('ttlfilter-input_T002');assert.equal(await gapCount(),13);
    await act('lang');await act('import');await l('#files').setInputFiles(path.join(examples,'ttl','agent-ttl-check.jsonl'));await closed();
    await act('nav-cache');await act('cacheview-ttl');await act('ttlfilter-pair_1h_none');
    assert.equal(await gapCount(),1);await has('.ttl-log','T002');
    await p.locator('.ttl-log tbody td:first-child button').first().click();
    await has('#inspector','无写入');assert.equal(await p.locator('.ttl-warning').count(),0);
    await act('tr-timeinfo');await has('.ttl-lines','agent-ttl-check.jsonl:7');await close();
    console.log(kind,'TTL controls, input filters, source lines, fixture and export OK');
    await act('import');await act('demo');await closed();
    const first=D.sampleLogs()[0];
    await act('import');
    await l('#files').setInputFiles([
      one('marked.jsonl',fs.readFileSync(path.join(examples,'mock-projects',first.name),'utf8')),
      one('untagged.jsonl',JSON.stringify(privateLog))]);
    await p.locator('#dialog [role=alert]').waitFor();await has('#dialog','不能混合');
    await l('#files').setInputFiles([one('combined.jsonl',fs.readFileSync(path.join(examples,'mock-projects',first.name),'utf8')+'\n'+JSON.stringify(privateLog))]);
    await p.locator('#dialog [role=alert]').waitFor();await has('#dialog','不能混合');
    await l('#folders').setInputFiles(path.join(examples,'mock-projects'));await closed();
    await act('nav-home');await has('.hero-num','88.8%');
    await act('export');await act('format-json');
    const packed=JSON.parse(fs.readFileSync(await download('save-export'),'utf8'));
    assert.equal(packed.demo,true);
    assert.deepEqual(packed,JSON.parse(fs.readFileSync(path.join(examples,'full-sample.json'),'utf8')));
    await close();await act('nav-team');
    await l('input[accept=".json,application/json"]').setInputFiles([1,2,3].map(i=>path.join(examples,'team','sample-'+i+'.json')));
    await l('#app .table-numbers').waitFor();await has('#app','+88.7%');await has('#app','+45.7%');
    await act('team-preview');await has('.paper-preview','42.9%');await close();
    await act('import');await act('demo');await act('reload');await closed();
    console.log(kind,'packaged examples and mixed file protection OK');
    await act('lang');await has('h1','Timeline');
    for(const width of [1280,912,768,412,390,320]){
      await p.setViewportSize({width,height:820});await sleep(140);
      for(const page of ['trace','home','sessions','guard','team','cache']){
        await act('nav-'+page);await p.waitForTimeout(30);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(overflow<=1,kind+' '+width+' '+page+' overflow '+overflow);
        if(page==='trace'){
          await l('#tracks').waitFor();await act('tr-inspect');
          if(width<880){await has('#inspector','43,546');await act('tr-hide');}
          else if(!await l('#inspector').isVisible())await act('tr-inspect');
        }
        if(page==='home')assert.equal(await p.locator('[data-bar]').count(),14);
      }
    }
    await act('lang');await act('nav-home');await has('#app','示例数据');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log(kind,'PASS · trace, gaps, keys, drag/zoom, inspector, demo, filters, detail, guard, multi-report, local import/export, redaction, 6 widths, no network.');
  } catch(exc){
    console.log(kind,'errors',errors,requests);
    console.log(kind,'last text', (await p.locator('body').innerText({timeout:3000}).catch(()=>'' )).slice(-640));throw exc;
  }finally{await browser.close();}
}
(async()=>{
  try{for(const kind of (process.env.BROWSERS||'chrome,webkit,firefox').split(','))await check(kind);}
  finally{
    // On macOS Firefox may still be initializing its default Downloads directory.
    for(let i=1;i<=8;i++){
      try{await fs.promises.rm(work,{force:true,recursive:true,maxRetries:2});break;}
      catch(e){if(e.code!=='ENOTEMPTY'||i===8)throw e;await sleep(170*i);}
    }
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
