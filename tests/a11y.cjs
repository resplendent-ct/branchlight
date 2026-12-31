
const {chromium}=require('playwright');
const path=require('path'),{pathToFileURL}=require('url');
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await b.newPage({colorScheme:process.env.DARK?'dark':'light',viewport:{width:320,height:850}});
    await p.goto(pathToFileURL(path.resolve(process.argv[2]||'Branchlight.html')).href);
    const act=k=>p.locator(`[data-action="${k}"]`).first().click();
    await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    if(!process.argv[2]){
      await act('help');await p.locator('#skin-select').selectOption(process.env.DARK?'dark':'light');
      await p.keyboard.press('Escape');
      for(const lang of ['zh','en']){
        if(lang==='en')await act('lang');
        for(const page of ['trace','home','sessions','guard','team','cache']){
          await act('nav-'+page);
          console.log(lang,page,await p.evaluate(()=>[document.documentElement.scrollWidth,Array.from(document.querySelectorAll('body *'))
            .filter(el=>el.getBoundingClientRect().right>innerWidth+0.5&&!el.closest('.scrolltable')&&!el.closest('nav'))
            .slice(0,9).map(el=>[el.tagName,el.className,Math.round(el.getBoundingClientRect().right),el.textContent.slice(0,24)])]));
        }
      }
      await act('lang');
    }
    let archived=0; const seen=new Set();
    for(const page of (process.argv[2]?['report']:['trace','zoom','tr-timeinfo','home','sessions','guard','team','cache','watch-alerts','continuous','ttl','sample-ttl','changes','launch-note','mismatch','strict','summary-gaps','origins','import','trace','export','method','help'])){
      if(page==='report'){}
      else if(page==='continuous')await p.locator('#cache-track').selectOption('short');
      else if(page==='ttl')await act('cacheview-ttl');
      else if(page==='sample-ttl')await act('ttldemo');
      else if(page==='changes')await act('ttlfilter-change');
      else if(page==='launch-note')await p.locator('.ttl-note-cell button').click();
      else if(page==='mismatch')await act('ttlfilter-pair_1h_5m');
      else if(page==='strict'){
        await act('cacheview-gaps');
        await act('clockdemo');await act('nav-cache');await p.locator('#only-logged').check();
        await act('rangeview-cell_request_window');
      }
      else if(page==='zoom')await act('tr-more');else if(['import','export','method','help','origins','watch-alerts','summary-gaps','tr-timeinfo'].includes(page))await act(page);else await act('nav-'+page);
      await p.setViewportSize({width:1320,height:890});
      await p.waitForTimeout(100);
      const rr=await p.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}).then(({violations:v})=>v.map(k=>[k.id,k.nodes.map(x=>[x.target[0],x.failureSummary.slice(-220)])])));
      archived+=rr.length;console.log(page,rr.map(([id,arr])=>id+' '+arr.length));
      for(const [id,nodes] of rr){
        for(const [sel,msg] of nodes){
          if(!seen.has(msg)){console.log(id,sel,msg);seen.add(msg);}
        }
      }
      if(['import','export','method','help','origins','watch-alerts','summary-gaps','tr-timeinfo','launch-note'].includes(page))await p.keyboard.press('Escape');
    }
    if(archived)throw Error('Investigate the violations reported above.');
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;})
