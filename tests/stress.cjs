
'use strict';
// Optional synthetic browser benchmark. No real logs. Node 20+ and Playwright.
const fs=require('node:fs'),{chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),os=require('node:os'),assert=require('node:assert/strict');
const work=fs.mkdtempSync(path.join(os.tmpdir(),'branchlight-load-'));
const file=path.join(work,'generated.jsonl'),payload='SYNTHETIC'.repeat(260);
const N=40000;
async function test(){
  const fd=fs.openSync(file,'w');
  try{
    for(let i=0;i<N;i++){
      const q={type:'assistant',message:{model:'claude-sonnet-4-6',id:`m_${i}`,usage:{input_tokens:5,output_tokens:12,cache_read_input_tokens:8192,cache_creation_input_tokens:20,cache_creation:{ephemeral_5m_input_tokens:20,ephemeral_1h_input_tokens:0}},content:[{type:'text',text:payload}]},timestamp:new Date(1800000000000+i*4900).toISOString(),sessionId:'sid-'+Math.floor(i/160),cwd:'/synthetic/project-'+Math.floor(i/160)%5,version:i<N/2?'2.1.337':'2.1.346',...((i%4===0)?{agentId:'actor-'+(i%40),isSidechain:true}:{})};
      fs.writeSync(fd,JSON.stringify(q)+'\n');
    }
  }finally{fs.closeSync(fd);}
  const mb=fs.statSync(file).size/1024/1024;
  const b=await chromium.launch(process.env.BROWSERS==='chromium'?{headless:true}:{channel:'chrome',headless:true});
  try{
    const page=await b.newPage();
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    await page.goto(pathToFileURL(path.resolve(process.argv[2]||'Branchlight.html')).href);
    const pick=()=>page.locator('#files').setInputFiles(file,{timeout:60000});
    // Cancel the first read and check that old data survives.
    await page.evaluate(()=>{
        // Cancel synchronously at change so even a very fast CPU tests the cancellation path.
        document.addEventListener('change',()=>{
          const button=document.querySelector('#dialog[open] button[data-action=close]');
          if(button){window.testCancelled=true;button.click();}
        },{once:true});
      });
      await pick();assert.equal(await page.evaluate(()=>window.testCancelled),true);
    assert.equal(await page.locator('.jump-id').textContent(),'S025');
    const start=Date.now();
    await pick();await page.locator('dialog').waitFor({state:'hidden',timeout:65000});
    const duration=Date.now()-start;
    await page.locator('[data-action=nav-home]').first().click();assert.equal(await page.locator('.hero-num').textContent(),'25%');
    await page.locator('[data-action=export]').first().click();
    await page.locator('[data-action=format-json]').click();
    const text=await page.locator('#export-text').textContent();
    const o=JSON.parse(text);
    for(const group of [o.before,o.after]){
      assert.equal(group.main.calls+group.sub.calls,N/2);
      assert.equal(group.sub.w,20*N/8);
      assert.equal(group.main.w,20*N*3/8);
    }
    assert.ok(!/SYNTHETIC|actor-|project-|sid-/.test(text));assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    console.log('PASS',mb.toFixed(2),'MiB',N,'calls',duration,'ms local import. Cancel, re-import, aggregate and privacy assertions passed.');
  }finally{await b.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(work,{force:true,recursive:true,maxRetries:3}));
