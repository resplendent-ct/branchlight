// Cache → TTL. Only the bottom table is narrowed by matrix selections.
let cacheView='gaps',ttlFilter='all',ttlPage=0;
const ttlLabel=k=>R.ttlName(k,lang);
const ttlShort=k=>k==='1h'?'1h':k==='5m'?'5m':ttlLabel(k);
const markerText=r=>{
  const m=r.controls;
  if(r.marked==='none')return t('无标记','Unmarked');
  if(r.marked==='invalid')return t('格式未知','Unsupported');
  if(!m||r.marked==='conflict')return r.marked?ttlLabel('conflict'):'—';
  return [m.implicit&&`${n(m.implicit)} × ${t('默认','default')}`,m.five&&`${n(m.five)} × 5m`,m.hour&&`${n(m.hour)} × 1h`].filter(Boolean).join(' · ');
};
const ttlRequestSource=r=>r.ttl==='conflict'?ttlLabel('conflict'):r.marked?markerText(r):
  r.hint?t('仅助手记录','Assistant only'):'—';
const ttlCode=r=>r.ttl||'unknown';
const ttlTabs=pairs=>[
  ['all',t('全部调用','All calls'),()=>true],
  ['first',t('各轨首条','First on track'),r=>r.firstOnTrack],
  ['pairs',t('启动对照','Launch pairs'),r=>pairs.has(r)],
  ['change',t('时长变化','TTL changes'),r=>pairs.has(r)&&pairs.get(r).ttl!==r.ttl],
  ['opposite',t('时长不符','Mismatches'),E.ttlMismatch],
  ['conflict',t('请求记录冲突','Conflicts'),r=>r.ttl==='conflict'],
  ['mixed',t('混合时长','Mixed'),r=>r.ttl==='mixed'||r.written==='mixed'],
  ['none',t('无写入','No write'),r=>r.written==='none'],
  ['unknown',t('缺少时长','Unknown'),r=>!r.ttl||r.written==='unknown']
];
function ttlSlice(key){
  const [mode,a,b]=key.split('_');
  if(mode==='pair'&&E.requestKeys.includes(a)&&E.writeKeys.includes(b)){
    const label=t('请求 ','Requested ')+ttlLabel(a)+'　→　'+t('写入 ','Written ')+ttlLabel(b);
    return {label,test:r=>ttlCode(r)===a&&r.written===b};
  }
  if(mode==='input'&&/^T[0-9]+$/.test(a)){
    return {label:t('同一轮输入 ','Same input ')+a,test:r=>r.pid===a};
  }
  if(mode==='prior'&&E.requestKeys.includes(a)){
    return {label:t('上次请求 ','Prior request ')+ttlLabel(a)+'　·　'+t('间隔 5 至不足 60 分钟','Gap of 5 to < 60 min'),
      test:r=>E.windowOf(r.interval)==='window'&&(r.previousTTL||'unknown')===a};
  }
}
function ttlCell(key,count,content){
  if(!count)return '<span class="ttl-zero">—</span>';
  const title=esc(ttlSlice(key).label+' · '+n(count));
  return button('ttlfilter-'+key,content||n(count),'','ttl-cell',
    `aria-pressed="${ttlFilter===key}" aria-label="${title}" title="${title}" aria-controls="cache-log-view"`);
}
function ttlMatrix(q){
  return `<section class="ttl-matrix">
    <div class="desk-band"><h2>${t('请求与写入','Requested vs. written')}</h2><span>${t('单位为调用次数','Calls')}</span></div>
    <div class="scrolltable"><table><thead><tr><th scope="col">${t('请求 ↓　写入 →','Request ↓　Write →')}</th>
    ${E.writeKeys.map(k=>`<th scope="col">${ttlLabel(k)}</th>`).join('')}</tr></thead>
    <tbody>${E.requestKeys.map(a=>`<tr><th scope="row">${ttlLabel(a)}</th>${E.writeKeys.map(b=>{
      const flag=(a==='1h'&&b==='5m')||(a==='5m'&&b==='1h');
      return `<td${flag?' class="ttl-opposite"':''}>${ttlCell('pair_'+a+'_'+b,q.matrix[a][b])}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="quiet-line">${t('点击次数查看调用。点击输入编号，查看同一轮派发的子代理。','Select a count to see its calls. Select an input ID to group agents from one prompt.')}</p>
  </section>`;
}
function priorMatrix(q){
  return `<section class="ttl-prior">
    <div class="desk-band"><h2>${t('停顿后的疑似重写','Possible rewrites after a pause')}</h2><span>${t('5 至不足 60 分钟','5 to < 60 min')}</span></div>
    <div class="scrolltable"><table><thead><tr>${[t('上次请求 TTL','Prior request TTL'),t('含估算','Estimated'),t('重写 / 间隔','Rewrites / gaps'),t('占比','Rate')].map(k=>`<th scope="col">${k}</th>`).join('')}</tr></thead>
    <tbody>${E.requestKeys.map(k=>{
      const b=q.prior[k];
      const rate=b.pairs?b.rewrites/b.pairs:null;
      return `<tr><th scope="row">${ttlLabel(k)}</th><td>${b.pairs?n(b.estimated):'—'}</td>
        <td>${ttlCell('prior_'+k,b.pairs,`${n(b.rewrites)} <span>/ ${n(b.pairs)}</span>`)}</td>
        <td class="ttl-rate">${rate==null?'—':`<i aria-hidden="true" style="width:${rate*100}%"></i>${n(rate*100)}%`}</td></tr>`;
    }).join('')}</tbody></table></div>
    <p class="quiet-line">${t('按同轨上一次请求的时长归组。不同代理执行的任务可能不同，不能据此判断改设置能省多少。','Grouped by the prior request on the same track. Workloads can differ, so these rates cannot predict savings.')}</p>
  </section>`;
}
function ttlLog(){
  const rows=cacheRows(),pairs=E.ttlComparisons(rows),tabs=ttlTabs(pairs),slice=ttlSlice(ttlFilter);
  const test=slice?.test||tabs.find(([k])=>k===ttlFilter)?.[2]||tabs[0][2];
  const list=rows.filter(test),per=14;
  const comparing=ttlFilter==='change'||ttlFilter==='pairs';
  if(comparing)list.sort((a,b)=>a.start-b.start);
  // Other tabs preserve the timeline's reply order.
  ttlPage=clamp(ttlPage,0,Math.max(0,Math.ceil(list.length/per)-1));
  const refs=new Map(data.rows.map((r,i)=>[r,i]));
  const headers=comparing?
    [t('会话','Session'),t('代理类型','Agent type'),t('上次输入','Prior input'),t('上条轨道','Prior track'),
      t('上次请求 UTC','Prior start UTC'),t('上次 TTL','Prior TTL'),t('本次输入','Input'),t('本次轨道','Track'),
      t('本次请求 UTC','Start UTC'),t('本次 TTL','Request TTL'),t('两次起点相隔','Start delta'),t('写入 TTL','Write TTL'),t('摘要','Note')]:
    [t('会话','Session'),t('输入','Input'),t('轨道','Track'),t('代理类型','Agent type'),t('回复 UTC','Reply UTC'),
    t('请求 TTL','Request TTL'),t('请求标记','Request markers'),t('写入 TTL','Write TTL'),t('5 分钟写入','5 min tokens'),t('1 小时写入','1 h tokens'),
    t('总写入','Written'),t('读取','Read'),t('请求间隔','Req. gap'),t('定位','Trace')];
  const lines=list.slice(per*ttlPage,per*(ttlPage+1)).map(r=>{
    const jump='look-'+refs.get(r),kind=esc(actorKind(r))||'—',warn=E.ttlMismatch(r)||r.ttl==='conflict';
    const format=ms=>`${dt(E.date(ms))} ${stampUTC(ms)}`;
    const time=format(comparing?r.start:r.t),prev=comparing?pairs.get(r):null;
    const inputLink=pid=>pid?button('ttlfilter-input_'+pid,pid,'','ttl-prompt',
      `${pressed(ttlFilter==='input_'+pid)} title="${t('只看同一轮输入','Filter by input')} ${pid}"`):'—';
    const prompt=inputLink(r.pid);
    if(prev){
      const trackLink=v=>button('look-'+refs.get(v),v.aid,'','ttl-prior-track',`aria-label="${t('查看轨道','Inspect track')} ${v.aid}"`);
      return `<tr data-open="${r.sid}" data-action="${jump}" data-actor="${r.aid}">
        <td>${r.sid}</td><td class="ttl-kind" title="${kind}">${kind}</td><td>${inputLink(prev.pid)}</td>
        <td>${trackLink(prev)}</td><td>${format(prev.start)}</td><td>${ttlLabel(prev.ttl)}</td>
        <td>${prompt}</td><td>${trackLink(r)}</td><td>${time}</td>
        <td class="ttl-request">${ttlLabel(r.ttl)}</td><td>${clockDuration(r.start-prev.start)}</td>
        <td>${ttlLabel(r.written)}</td><td class="ttl-note-cell">${iButton('ttlpair-'+refs.get(r),'share',
          t('预览脱敏对照','Preview redacted pair')+' '+prev.aid+' → '+r.aid)}</td></tr>`;
    }
    const split=(bit,v)=>!r.conflict&&r.presence&bit?n(v):'—';
    return `<tr data-open="${r.sid}" data-actor="${r.aid}" data-action="${jump}" class="${warn?'ttl-watch':''}">
      <td>${button(jump,r.sid,'','',`aria-label="${r.sid} · ${r.aid} · ${time} UTC"`)}</td><td>${prompt}</td><td>${r.aid}</td>
      <td class="ttl-kind" title="${kind}">${kind}</td><td>${time}</td>
      <td class="ttl-request">${ttlLabel(r.ttl)}</td><td class="ttl-markers">${ttlRequestSource(r)}</td><td class="ttl-written">${ttlLabel(r.written)}</td>
      <td>${split(16,r.five)}</td><td>${split(32,r.hour)}</td><td>${readVal(r,'w')}</td><td>${readVal(r,'r')}</td>
      <td>${clockDuration(r.interval,r.estimated)}</td><td class="chev">${icon('next')}</td></tr>`;
  }).join('');
  const hint=slice?`${slice.label}　·　${n(list.length)} ${t('次调用',list.length===1?'call':'calls')}`:
    comparing?t('比较同一会话、项目、类型、模型、速度和版本下相邻两条轨道的首次请求。点轨道看原始位置，点摘要预览脱敏对照。',
      'First requests on successive tracks with the same session, project, type, model, speed and version. Select a track to inspect it, or Note to preview a redacted pair.'):
    ttlFilter==='first'?t('每条轨道在导入日志中的首次调用。日志可能不完整。','First observed call on each track. Earlier calls may be missing from the logs.'):
    ttlFilter==='opposite'?t('请求标记和写入细分不同。先检查来源，不能据此确认设置被忽略。','Compare the original fields. A difference alone cannot prove a setting was ignored.'):
    ttlFilter==='none'?t('本次记录的缓存写入为零，无法从写入判断 TTL。','The recorded write count is zero. There is no write TTL to verify.'):
    ttlFilter==='conflict'?t('同一请求的多个来源给出了不同值。','Request fields disagree on the same call.'):'';
  return `<div class="desk-band"><div class="flat-tabs">${tabs.map(([k,label,filter])=>button('ttlfilter-'+k,
    `${label}<span>${n(rows.filter(filter).length)}</span>`,'','',pressed(ttlFilter===k))).join('')}</div>
    <div class="band-extra">${slice?link('ttlfilter-clear',t('清除筛选','Clear filter'),'x'):link('method',t('判定规则','Rules'),'')}</div></div>
    ${hint?`<p role="status" class="quiet-line">${esc(hint)}</p>`:''}
    ${lines?`<div class="scrolltable"><table class="cache-log ttl-log${comparing?' ttl-changes':''}"><thead><tr>${headers.map(k=>`<th scope="col">${k}</th>`).join('')}</tr></thead><tbody>${lines}</tbody></table></div>
    ${list.length>per?pager(list.length,per,ttlPage,'ttllist-'):''}`:`<div class="no-candidates">${!rows.length?t('当前范围没有子代理调用。','No subagent calls in this scope.'):t('没有符合条件的调用。','No calls match this filter.')}</div>`}`;
}
function ttlPane(pickers){
  const q=E.ttlStats(cacheRows());
  const summary=[
    [t('子代理调用','Subagent calls'),q.calls],
    [t('有效请求标记','Usable request markers'),q.markers],
    [t('仅有助手记录','Assistant field only'),q.hintOnly],
    [t('请求记录冲突','Request conflicts'),q.conflicts],
    [t('时长不符','Mismatches'),q.opposite]
  ];
  return `<div class="assay-console ttl-console"><section class="variant-editor">${pickers}
      <dl class="kv-grid desk-stats">${summary.map(([title,v])=>`<div><dt>${title}</dt><dd>${n(v)}</dd></div>`).join('')}</dl>
      <div class="clock-tools">${link('method',t('字段说明','Fields'),'info')}${demo?link('ttldemo',t('载入 TTL 样例','Load TTL sample'),'beaker'):''}</div>
    </section>${ttlMatrix(q)}${priorMatrix(q)}</div>
    <section id="cache-log-view" class="ttl-area">${ttlLog()}</section>`;
}
function ttlAction(key){
  if(key==='ttlfilter-clear')key='ttlfilter-all';
  const [cmd,k]=key.split('-');
  if(page!=='cache')return false;
  if(cmd==='cacheview'&&['ttl','gaps'].includes(k)){
    cacheView=k;render();$('[data-action="'+key+'"]')?.focus({preventScroll:true});return true;
  }
  if(cacheView!=='ttl')return false;
  if(cmd==='ttlpair'){
    const note=R.launchNote(cacheRows(),data.rows[Number(k)],demo,lang);
    if(note)show('launch-note',t('启动对照','Launch pair'),`
      <p class="note">${t('只含这一对调用。没有路径、日期、标识、代理名或对话。分享前请检查下方内容。','This pair only. No paths, dates, IDs, agent names or chat text. Review before sharing.')}</p>
      <pre class="report" id="launch-note" tabindex="0">${esc(note)}</pre>`,'large',
      `${button('save-pair',t('保存 Markdown','Save Markdown'),'down','btn sm')}${button('copy-launch-note',t('复制摘要','Copy note'),'copy','btn sm primary')}`);
    return true;
  }
  if(key==='save-pair'&&pop==='launch-note'){
    download('branchlight-'+(demo?'sample-':'')+'pair.md',$('#launch-note').textContent,'text/markdown');
    return true;
  }
  if(!['ttlfilter','ttllist'].includes(cmd))return false;
  if(cmd==='ttlfilter'){
    if(!ttlSlice(k)&&!ttlTabs(null).some(([id])=>id===k))return true;
    ttlFilter=k===ttlFilter&&ttlSlice(k)?'all':k;ttlPage=0;
    for(const b of $$('.ttl-cell'))b.setAttribute('aria-pressed',String(b.dataset.action==='ttlfilter-'+ttlFilter));
  }else ttlPage+=k==='next'?1:-1;
  const log=$('#cache-log-view');
  log.innerHTML=ttlLog();
  if(cmd==='ttlfilter'&&ttlSlice(k)){
    if(log.getBoundingClientRect().top>innerHeight-150)log.scrollIntoView({block:'start'});
    if(k.startsWith('input_'))log.querySelector('[data-action="'+key+'"]')?.focus({preventScroll:true});
  }else{
    const btn=log.querySelector(`[data-action="${key}"]:not(:disabled)`)||log.querySelector('.paginate button:enabled');
    btn?.focus({preventScroll:true});
  }
  return true;
}
function resetTTL(){ttlFilter='all';ttlPage=0;}
