
// Same bundled local document as the browser build. Only UI state and explicit user actions cross this bridge.
(()=>{
  'use strict';
  const send=(op,data={})=>window.webkit.messageHandlers.branchlight.postMessage({op,...data});
  document.documentElement.dataset.native='true';
  window.download=(name,text)=>send('save',{name,text});
  window.copy=id=>{
    const text=document.getElementById(id)?.textContent;
    if(text)send('copy',{text});
  };
  window.print=()=>{
    if(!document.querySelector('dialog[open] .paper-preview'))return;
    send('print',{packet:R.review(teamFiles,lang)});
  };
  const states=['trace','home','sessions','cache','guard','team'];
  window.branchHandle=cmd=>{
    const modal=document.querySelector('dialog[open]');
    if(modal){
      if(cmd==='print'&&modal.querySelector('.paper-preview'))window.print();
      if(cmd==='escape')modal.querySelector('[data-action=close]')?.click();
      return;
    }
    if(cmd.startsWith('appearance-')){setAppearance(cmd.slice(11));return;}
    if(cmd==='print'){
      if(document.querySelector('[data-action=team-preview]'))document.querySelector('[data-action=team-preview]').click();
      return;
    }
    if(cmd==='search'){
      if(document.body.dataset.page==='trace'){
        if(!document.querySelector('#pool')?.offsetWidth||studio.focus)traceAction('pool');
        if(!studio.find)traceAction('search');
        document.querySelector('#pool-query')?.focus();return;
      }
      if(document.body.dataset.page!=='sessions')document.querySelector('[data-action=nav-sessions]').click();
      document.querySelector('#search')?.focus();
      return;
    }
    if(cmd==='toggle')cmd=document.body.dataset.page==='trace'?'tr-inspect':'method';
    if(cmd==='clear'&&!document.querySelector('[data-action=clear]')){action('demo');return;}
    const target=document.querySelector(`[data-action="${cmd}"]`);
    if(target&&!target.disabled)target.click();
  };
  document.addEventListener('click',e=>{
    if(e.target instanceof HTMLInputElement&&e.target.type==='file'){
      send('picker',{json:e.target.accept.includes('.json')&&!e.target.accept.includes('.jsonl')});
    }
  },true);
  let sent='';
  const push=()=>{
    const index=states.indexOf(document.body.dataset.page);
    if(index<0)return;
    const modal=document.querySelector('dialog[open]');
    if(modal?.querySelector('.paper-preview')&&!document.getElementById('save-pdf')){
      const print=modal.querySelector('[data-action=team-print]');
      const label=modal.querySelector('.dialog-foot .note');
      label.textContent=t('只输出此页的复核结果。','Only the reviewed totals are included.');
      const group=document.createElement('div');group.className='actions wrap';print.before(group);
      const save=document.createElement('button');save.type='button';save.className='btn primary sm';save.id='save-pdf';
      save.textContent=t('另存为 PDF…','Save PDF…');
      save.onclick=()=>send('pdf',{packet:R.review(teamFiles,lang)});
      print.className='btn sm';group.append(print,save);
    }
    const state={index,skin:document.documentElement.dataset.appearance,en:document.documentElement.lang==='en',busy:!!modal,
      printable:!!(modal?modal.querySelector('.paper-preview'):document.querySelector('[data-action=team-preview]')),
      inspect:document.getElementById('bench')?.dataset.inspector==='true'};
    const next=JSON.stringify(state);if(next===sent)return;
    sent=next;send('state',state);
  };
  const observer=new MutationObserver(push);
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','data-inspector','data-page']});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  push();
})();
