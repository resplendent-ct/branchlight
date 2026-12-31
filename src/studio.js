
// Console layout and per-session UI. Imported names and markers never leave memory.
Object.assign(icons,{
  pool:'M2.5 4.5h19v15h-19zM9 5v14M5.5 8h.5m-.5 3H6m6.5-2.5h6v3h-6zm0 6h6v1h-6z',
  logbook:'M4 4h16v16H4zM4 9h16M4 14h16M10 9v11',
  chart:'M3 3v18h18M7 16v-6M11.5 16V5M16 16v-4m4 4V7',
  timeline:'M2 5h7v4H2zm12 0h8v4h-8zM5 14h4v4H5zm9 0h5v4h-5zM10 2h3l-1.5 2zM11.5 4v18',
  ratio:'M2 4h20v16H2zM4 16l5-6 4 4 3-4 4 4M5 7h3m6 0h4',
  bins:'M2 6h8l2 2h10v12H2zM4 3h8l2 2h6M2 11h20M6 15h4',
  cacheMeter:'M4 6a8 3 0 1 1 16 0 8 3 0 1 1-16 0Zm0 0v12a8 3 0 0 0 16 0V6M4 12c.5 4 15.5 4 16 0',
  mixer:'M5 3v10m0 4v4M3 13h4v4H3zM12 3v3m0 4v11M10 6h4v4h-4zM19 3v7m0 4v7m-2-11h4v4h-4z',
  meters:'M2 15h3V9h3v9h3V5h3v8h3V8h3v7h2',
  play:'M6.5 4.5 19.5 12l-13 7.5z',
  reverse:'M17.5 4.5 4.5 12l13 7.5z',
  stopRun:'M5.5 5.5h13v13h-13z',
  toLast:'M19.5 5v14M4.5 5.5 15.5 12l-11 6.5z',
  toFirst:'M4.5 5v14M19.5 5.5 8.5 12l11 6.5z',
  stepL:'M6 5v14M18 5l-8 7 8 7',
  stepR:'M18 5v14M6 5l8 7-8 7',
  loop:'M17 6H7a5.5 5.5 0 0 0-5 5.5M7 18h10a5.5 5.5 0 0 0 5-5.5M14 3l4 3-4 3M10 15l-4 3 4 3',
  flag:'M5 21V3m0 1c6-3 8 3 15 0v10c-7 3-9-3-15 0',
  timeMark:'M6 4h12v10l-6 6-6-6z',
  cursor:'M5 3l14 9-6 1.5-3.5 6z',
  grip:'M7 12V6a1.5 1.5 0 0 1 3 0v5m0-5V4a1.5 1.5 0 0 1 3 0v7m0-5a1.5 1.5 0 0 1 3 0v6m0-4a1.5 1.5 0 0 1 3 0v7l-3 6H9l-5.5-8a1.6 1.6 0 0 1 2.4-2z',
  wide:'M3 3v18m18-18v18M6 8h12v8H6z',
  trim:'M8 4H4v16h4m8-16h4v16h-4M8 12h8m-5-3-3 3 3 3m2-6 3 3-3 3',
  rowsize:'M3 4h18M3 20h18M12 7v10m-3-7 3-3 3 3m-6 4 3 3 3-3',
  projects:'M2 5h8l2.5 2.5H22v12H2z',
  settings:'M10 3h4l1 2.5 2 .7 2.5-1 2 3.5-2 2v2.6l2 2-2 3.5-2.5-1-2 .7L14 21h-4l-1-2.5-2-.7-2.5 1-2-3.5 2-2v-2.6l-2-2 2-3.5 2.5 1 2-.7zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  stamp:'M2 6h7m5 0h7M5 12h4m5 0h4M2 18h7m5 0h7M11.5 2v20',
  linkjump:'M3 9h13m-4-4 4 4-4 4M21 4v16M3 15v4h11',
  topGrid:'M3 5h18v14H3zM3 13h18M8 5v8m8-8v8',
  dropIn:'M12 2v13m-5-5 5 5 5-5M4 14v6h16v-6'
});
const pageGlyph={trace:'timeline',home:'ratio',sessions:'bins',cache:'cacheMeter',guard:'mixer',team:'people'};
const studio={
  library:true,drawer:false,find:false,filter:'',showMarks:false,
  fold:new Set(),flags:new Map(),order:'w',display:'meters',select:'r',mode:'select',tall:false,
  rate:4,direction:0,playId:null,loop:false,focus:false,details:new Set()
};
function initConsole(){
  stopReview();studio.drawer=studio.find=studio.showMarks=false;studio.filter='';
  studio.fold.clear();studio.flags.clear();studio.display='meters';studio.mode='select';studio.focus=false;
}
const pressed=v=>`aria-pressed="${!!v}"`;
const studioBtn=(cmd,ico,label,state,part='')=>iButton('tr-'+cmd,ico,label,(state==null?'':pressed(state))+' '+part);
const consoleCode=ms=>{
  const value=elapsed(ms,true);
  return (ms<3600000?'00:':ms<36000000?'0':'')+value;
};
const isSmallPool=()=>matchMedia('(max-width: 959px)').matches;
function drawNav(){
  const keys=viewTitle(),here=page==='trace';
  if(here&&!tr)prepareTrace();
  const tab=(k,label,key,extra='',cls='')=>button(k,`<span>${label}</span>`,key,'tool-label '+cls,`title="${label}" aria-label="${label}" ${extra}`);
  const idx=here?traceIndex.findIndex(x=>x.sid===tr.sid):-1;
  const mid=here?`${traceButton('prev','prev',t('上一会话','Previous session'),idx===0)}${sessionChooser()}${traceButton('next','next',t('下一会话','Next session'),idx===traceIndex.length-1)}`:
    `<span class="module-label">Branchlight<span>　/　Claude Code</span></span>`;
  $('#header').innerHTML=`<div class="console-bar">
    <div class="desk-leading">${tab('import',t('导入日志','Import logs'),'dropIn','','open-files')}
    <i class="tool-edge"></i>${here?tab('tr-pool',t('会话库','Library'),'pool',pressed(isSmallPool()?studio.drawer:studio.library)):''
    }${tab('quality',smallLabel(),demo?'beaker':'file','','source-chip')}${demo?'':iButton('clear','x',t('清除导入数据','Clear local import'))}</div>
    <div class="desk-title">${mid}</div>
    <div class="desk-trailing">${tab('export',t('导出','Export'),'share','','save-report')}${here?tab('tr-inspect',t('检查器','Inspector'),'panel',pressed(showInspector)):''}
      <i class="tool-edge"></i>${button('lang',t('EN','中文'),'','language-mode',`aria-label="${t('Switch to English','切换中文')}"`)}</div></div>`;
  $('#footer').innerHTML=`<div class="console-foot">
    <div class="app-signature">${icon('stamp')}<span>Branchlight</span><span class="app-version">1.2</span></div>
    <nav class="workspace-tabs" aria-label="${t('工作区','Workspace')}">${Object.entries(keys).map(([k,v])=>button('nav-'+k,`<span>${v}</span>`,pageGlyph[k],'page-tab',`aria-label="${v}" title="${v}${document.documentElement.dataset.native?'　⌘'+(Object.keys(keys).indexOf(k)+1):''}"  ${page===k?'aria-current="page"':''}`)).join('')}</nav>
    <div class="app-end">${button('privacy',`<span>${t('本机解析','Local only')}</span>`,'lock','status-privacy',`aria-label="${t('本机解析与隐私','Privacy')}"`)}
    ${iButton('origins','branch',t('对应的 GitHub Issue','Related GitHub issues'))}${iButton('method','info',t('计算方法','Method'))}${iButton('help','settings',t('使用帮助与外观','Settings and help'))}</div>
    <div class="sr-console">${n(data.meta.sessions.length)} ${t('个会话',data.meta.sessions.length===1?'session':'sessions')}<span id="trace-summary"></span></div>
    </div>`;
  document.documentElement.lang=t('zh-CN','en');
  document.title=keys[page]+' — Branchlight';
  $('#dropcover').textContent=t('松开以导入 Claude Code 日志','Drop Claude Code logs here');
}


const hasMissingLogs=()=>{
  const s=data.stats;return !demo&&(s.mainWithUnlinked||s.sideOnly||s.invalidTime||s.bad||s.noUsage||s.partial||s.inconsistent||s.oversize||s.unkeyed||!data.rows.some(r=>r.aid));
};
function tracePane(){
  if(!tr)prepareTrace();
  const inspectorName=t('检查器','Inspector');
  const b=studioBtn;
  const library=`<aside id="pool" aria-label="${t('会话库','Session library')}">
    <div class="pool-top"><div class="pool-tabs">
     ${button('tr-library',t('项目','Projects'),'','',pressed(!studio.showMarks))}
     ${button('tr-marks',`${t('标记','Flags')} <span id="mark-count">${studio.flags.size}</span>`,'','',pressed(studio.showMarks))}
    </div><div>${b('sortpool','cycle',t('按写入量或日期排序','Sort by writes or date'),studio.order==='date')}${b('search','search',t('搜索项目或会话','Find project or session'),studio.find)}</div></div>
    <div id="pool-filter"${studio.find?'':' hidden'}>${icon('search')}<input type="search" id="pool-query" spellcheck="false" autocomplete="off" placeholder="${t('项目、会话或日期','Project, session or date')}" aria-label="${t('搜索会话库','Search library')}" value="${esc(studio.filter)}"></div>
    <div id="library-tree"></div>
    <div class="pool-foot">${button('quality',`<span>${n(data.meta.projects.length)} ${t('个项目',data.meta.projects.length===1?'project':'projects')}</span> · <span>${n(data.meta.sessions.length)} ${t('个会话',data.meta.sessions.length===1?'session':'sessions')}</span>`,hasMissingLogs()?'warn':'','mini-status'+(hasMissingLogs()?' log-warning':''))}${iButton('nav-sessions','linkjump',t('打开会话表','Open sessions table'))}</div>
  </aside>`;
  const player=`<div class="transport">
    <div class="tr-time" id="viewer-stamp"></div>
    <div class="play-cluster">
      ${b('previous','toFirst',t('上一次疑似重写　⇧ ←','Previous possible rewrite  ⇧ ←'),null,!tr.pauses.length?'disabled':'')}
      ${b('stepback','stepL',t('上一条　←','Previous call  ←'))}
      ${b('reverse','reverse',t('向前回看　J','Review backwards  J'),false)}
      ${b('pause','stopRun',t('停止　K','Stop  K'))}
      ${b('run','play',t('顺序回放　L / 空格','Play through calls  L / Space'),false)}
      ${b('step','stepR',t('下一条　→','Next call  →'))}
      ${b('following','toLast',t('下一次疑似重写　⇧ →','Next possible rewrite  ⇧ →'),null,!tr.pauses.length?'disabled':'')}
    </div>
    <div class="play-options">${b('loop','loop',t('循环回放','Loop review'),studio.loop)}
      <label class="rate-pick" title="${t('按调用条数回放','Advance by call count')}"><select id="review-rate" aria-label="${t('回放速度，每秒调用数','Review rate in calls per second')}">${[1,2,4,8].map(x=>`<option value="${x}" ${studio.rate===x?'selected':''}>${x}${t(' 条/秒',' calls/s')}</option>`).join('')}</select>${icon('chev')}</label>
    </div></div>`;
  const view=`<section class="monitor" aria-label="${t('用量监看与调用记录','Usage viewer and call log')}">
    <div id="detail-tools"></div>
    <div class="view-stage"><div id="scope-screen"><div id="scope-legend"></div>
      <div class="plot-casing"><div id="scope-plot" role="slider" aria-label="${t('按序号定位调用','Go to call number')}" aria-valuemin="1" aria-valuemax="${tr.rows.length}" tabindex="0"></div>
      <div id="scope-tip" hidden></div></div></div>
      <div id="call-list" hidden></div>
    </div>${player}</section>`;
  const tools=`<div class="timeline-tools">
    <div class="track-format">
     ${b('focusbench','topGrid',t('展开时间线　⇧ F','Expand timeline  ⇧ F'),studio.focus)}
     <i class="tool-edge"></i>${b('height','rowsize',t('切换轨道高度','Change track height'),studio.tall)}
     <span id="track-caption"></span>
    </div>
    <div class="edit-commands">
      ${b('pointer','cursor',t('选择和框选　A','Select calls or a range  A'),studio.mode==='select')}
      ${b('hand','grip',t('抓手平移　H','Hand tool  H'),studio.mode==='pan')}
      <i class="tool-edge"></i>
      ${b('addmark','flag',t('添加或取消标记　M','Toggle flag  M'),false)}
      ${b('prevflag','prev',t('上一标记　⇧ M','Previous flag  ⇧ M'))}
      ${b('nextflag','next',t('下一标记　⌥ M','Next flag  ⌥ M'))}
      <i class="tool-edge"></i>
      ${b('zoom','trim',t('缩放至选区　Z','Zoom to range  Z'))}
      ${b('deselect','x',t('清除选区　Esc','Clear selection  Esc'))}
    </div>
    <div class="zoom-console">
      ${b('fit','wide',t('适应会话宽度　0','Fit session  0'))}<i class="tool-edge"></i>
      ${b('less','min',t('缩小　−','Zoom out  −'))}
      <input id="zoom-wheel" type="range" min="0" max="1000" step="1" aria-label="${t('时间线缩放','Timeline scale')}">
      ${b('more','plus',t('放大　+','Zoom in  +'))}
    </div>
  </div>`;
  return `<h1 class="sr-console">${viewTitle().trace}</h1>
    <div class="bench" id="bench" data-inspector="${showInspector}">
      <div class="viewer-desk">${library}${view}
        <div id="side-divide" class="divide-x" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${t('调整检查器宽度','Resize inspector')}" aria-valuemin="246" aria-valuemax="460" aria-valuenow="${inspectorWidth}"></div>
        <aside id="inspector" aria-label="${inspectorName}"></aside>
      </div>
      <div id="trace-divide" class="divide-y" role="separator" aria-orientation="horizontal" tabindex="0" aria-label="${t('调整监看区高度','Resize viewer')}" aria-valuemin="23" aria-valuemax="80" aria-valuenow="${Math.round(fraction*100)}"></div>
      <div class="workviews">
       ${tools}
       <section class="instrument" aria-label="${t('按代理分轨的会话时间线','Session timeline')}">
        <div id="trace-navigator" hidden>
          <div class="mini-scale"><span>${t('可视时长','View')}</span><b id="trace-extent"></b></div>
          <div class="mini-scroll">
            <svg id="trace-strip" aria-hidden="true" viewBox="0 0 660 15" preserveAspectRatio="none"></svg>
            <div id="trace-viewport" tabindex="0" role="slider" aria-label="${t('平移可视时间段','Pan visible interval')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
            <i aria-hidden="true"></i>
          </div>
        </div>
        <div id="trace-ruler"></div><div id="tracks"></div>
        <div class="float-help" hidden id="call-preview"></div>
       </section>
      </div>
    </div>`;
}
function setBenchSize(){
  const bench=$('#bench');
  if(!bench)return;
  const small=isSmallPool(),mobile=floatingInspect();
  if(!mobile)bench.classList.remove('slide-on');
  if(!small)studio.drawer=false;
  const inspect=mobile?bench.classList.contains('slide-on'):showInspector;
  const pool=small?studio.drawer:studio.library;
  bench.dataset.inspector=inspect;
  bench.dataset.library=pool;
  bench.dataset.mode=studio.mode;
  bench.dataset.focus=studio.focus;
  $('[data-action=tr-inspect]')?.setAttribute('aria-pressed',String(inspect&&!studio.focus));
  $('[data-action=tr-pool]')?.setAttribute('aria-pressed',String(pool&&!studio.focus));
  bench.style.setProperty('--ins',clamp(inspectorWidth,246,Math.max(246,Math.floor(innerWidth*.37)))+'px');
  bench.style.setProperty('--portion',(fraction*100)+'%');
  if(studio.focus&&mobile)bench.classList.remove('slide-on');
  $('#trace-divide').setAttribute('aria-disabled',String(studio.focus));
}


function miniHistogram(session){
  if(session.swatch)return session.swatch;
  const bins=new Float64Array(25);
  for(let i=0;i<session.rows.length;i++)
    bins[Math.floor(25*i/session.rows.length)]+=session.rows[i].w;
  const peak=Math.max(1,...bins);
  const bars=Array.from(bins,(v,i)=>v?`M${i*3} 16v-${Math.max(1,Math.round(15*v/peak))}h2V16z`:'').join('');
  return session.swatch=`<svg class="reel" width="75" height="16" preserveAspectRatio="none" viewBox="0 0 75 16" aria-hidden="true"><path d="${bars}" fill="currentColor"/></svg>`;
}
function renderLibrary(reveal=false){
  const deck=$('#library-tree');if(!deck||!tr)return;
  const search=studio.filter.toLocaleLowerCase().trim();
  const match=(x,more='')=>!search||`${x.project} ${x.sid} ${E.date(x.first)} ${sessionMap.get(x.sid)} ${more}`.toLocaleLowerCase().includes(search);
  const sort=(a,b)=>studio.order==='date'?b.first-a.first:b.total.w-a.total.w||b.first-a.first;
  const caption=studio.order==='date'?t('日期','Date'):t('写入','Writes');
  const pos=deck.scrollTop;
  if(studio.showMarks){
    const list=Array.from(studio.flags.values()).filter(x=>match(x.session,rowLabel(x.row))).sort((a,b)=>studio.order==='date'?b.row.t-a.row.t:b.row.w-a.row.w);
    deck.innerHTML=list.map(({session:x,id,row})=>button(`tr-goto-${x.sid}-${id}`,`<span class="flag-path">${esc(x.project)}　${x.sid} / ${esc(rowLabel(row))}</span><span>${elapsed(row.t-x.first,true)}</span><span>${short(row.w)}</span>`,'timeMark','flagged-row',`aria-current="${tr.sid===x.sid&&tr.choice===id}"`)).join('');
  }else{
    // Use the opaque project ID as the key. Two distinct paths may share their display name.
    const groups=Array.from(E.by(traceIndex,x=>x.rows[0].project),([pid,sessions])=>({pid,sessions:sessions.filter(x=>match(x)).sort(sort)})).filter(g=>g.sessions.length);
    const active=tr.rows[0].project;
    if(reveal)studio.fold.delete(active);
    deck.innerHTML=groups.map(({pid,sessions})=>{
      const collapsed=!search&&studio.fold.has(pid);
      const name=esc(sessions[0].project);
      return `<div class="project-branch">${button(`tr-bin-${pid}`,`${icon(collapsed?'next':'chev')}${icon('projects')}<span>${name}</span><span>${sessions.length}</span>`,'','project-fold',`aria-expanded="${!collapsed}" title="${name}" ${search?'disabled':''}`)}
        ${collapsed?'':`<div class="library-cols"><span>${t('会话','Session')}</span><span>${t('日期','Date')}</span><span>${t('缓存写入','Cache writes')}</span></div>`+
         sessions.map(x=>{
           const title=`${x.sid}　${E.date(x.first)} ${time(x.first)} UTC　${n(x.total.w)} ${t('写入','writes')}`;
           return button('tr-open-'+x.sid,`<span>${x.sid}</span><span>${dt(E.date(x.first))}</span>${miniHistogram(x)}<span>${short(x.total.w,1)}</span>`,'','take',`title="${title}" aria-label="${title}" aria-current="${x.sid===tr.sid}"`);
         }).join('')}
        </div>`;
    }).join('');
  }
  if(!deck.childElementCount)deck.innerHTML=`<div class="pool-empty">${search?t('无匹配项','No matches'):t('选中调用，按 M 添加标记。','Select a call and press M to flag it.')}</div>`;
  $('#mark-count').textContent=studio.flags.size;
  $('[data-action=tr-library]').setAttribute('aria-pressed',String(!studio.showMarks));
  $('[data-action=tr-marks]').setAttribute('aria-pressed',String(studio.showMarks));
  const order=$('[data-action=tr-sortpool]');
  order.setAttribute('aria-pressed',String(studio.order==='date'));
  order.title=t('当前排序 · ','Sorted by ')+caption;
  deck.scrollTop=pos;
  if(reveal){
    const now=deck.querySelector('[aria-current=true]');
    if(now){
      const a=now.getBoundingClientRect(),rect=deck.getBoundingClientRect();
      if(a.top<rect.top||a.bottom>rect.bottom)deck.scrollTop+=a.top-rect.top-rect.height*.25;
    }
  }
}
function detailTools(){
  const total=tr.inRangeIDs.length,gaps=tr.inRangeIDs.filter(i=>tr.rows[i].rewrite).length;
  const only=tr.scope!=='all'&&tr.scope!=='gaps';
  const table=studio.display==='list';
  const action=(key,title,ico,qty,selected,off=false)=>button('tr-'+key,`<span>${title}</span>${qty!=null?`<span class="num-tab">${qty}</span>`:''}`,ico,'monitor-tab',`${pressed(selected)} ${off?'disabled':''}`);
  $('#detail-tools').innerHTML=`<div class="monitor-tabs">
  ${action('monitor',t('用量监看','Monitor'),'meters',null,!table)}
  ${action('all',t('调用记录','Calls'),'logbook',n(total),table&&!only&&tr.scope==='all')}
  ${action('gaps',t('疑似重写','Possible rewrites'),'',n(gaps),table&&tr.scope==='gaps',!gaps&&tr.scope!=='gaps')}
  </div>
  <div class="scope-source">${only?button('tr-all',`${tr.scope==='main'?t('主会话','Main'):tr.scope} ${icon('x')}`,'','isolated'):tr.range?`<span class="range-time">${elapsed(tr.range.a)} – ${elapsed(tr.range.b)}</span>`:`<span>${E.date(tr.first)}</span> <span>${time(tr.first)} UTC</span>`}</div>`;
  $('#call-list').hidden=!table;
  $('#scope-screen').hidden=table;
  if(!table)renderScope();
  syncReview();
}
function scopeModel(width){
  // Keep the monitor indexed by call. For very large logs the tallest value in each
  // pixel bucket is kept, without adding up calls into a misleading synthetic sample.
  const rows=tr.rows,total=rows.length,cap=Math.max(8,Math.floor(width/1.75));
  const size=Math.min(total,cap),field=studio.select;
  const id=field+'/'+size;
  if(tr.scopeData?.id===id)return tr.scopeData;
  const low=new Float64Array(size),high=new Float64Array(size),gaps=new Uint8Array(size);
  let max=1;
  for(let i=0;i<rows.length;i++){
    const row=rows[i],k=Math.min(size-1,Math.floor((i+.5)*size/total));
    low[k]=Math.max(low[k],row.w);
    high[k]=Math.max(high[k],row[field]);
    max=Math.max(max,row.w,row[field]);
    if(row.rewrite)gaps[k]=1;
  }
  const unit=10**Math.floor(Math.log10(max));
  let ceiling=Math.ceil(max/(unit/2))*unit/2;
  if(ceiling>10)ceiling=Math.ceil(ceiling/4)*4;
  return tr.scopeData={id,low,high,gaps,ceiling,size};
}
function renderScope(){
  const plot=$('#scope-plot');
  if(!plot||studio.display!=='meters'||studio.focus)return;
  const width=plot.clientWidth,height=plot.clientHeight;
  if(width<3||height<3)return;
  const {id,low,high,gaps,ceiling,size}=scopeModel(width);
  const total=tr.rows.length,dx=width/size,cur=tr.choice,choice=tr.rows[cur];
  const pairs={r:t('缓存读取','Cache read'),o:t('输出','Output'),i:t('未缓存输入','Uncached input')};
  const field=studio.select;
  const legend=$('#scope-legend');
  if(legend.dataset.mode!==field){
    legend.innerHTML=`<label class="channel-pick"><i></i><select id="viewer-field" aria-label="${t('与缓存写入比较的字段','Compare cache writes with')}">${Object.entries(pairs).map(([k,v])=>`<option value="${k}" ${field===k?'selected':''}>${v}</option>`).join('')}</select>${icon('chev')}<b id="meter-a"></b></label>
      <span class="channel-w"><i></i>${t('缓存写入','Cache write')}<b id="meter-b"></b></span>
      <span class="scope-unit">${size<total?t('分组峰值','Peak per bin')+' · ':''}tokens</span>`;
    legend.dataset.mode=field;
  }
  $('#meter-a').textContent=choice?readVal(choice,field):'—';
  $('#meter-b').textContent=choice?readVal(choice,'w'):'—';
  const stamp=`${id}/${width}/${height}/${lang}`;
  if(plot.dataset.key!==stamp){
    // Positive and negative-looking halves both start at the centre zero line.
    // Y is a token count, not a synthetic waveform or a run-time estimate.
    const mid=Math.round(height/2),h=mid-3;
    const x=i=>(i+.5)*dx;
    let upper='',lower='',alerts='';
    const barWidth=clamp(dx*.81,.8,14);
    for(let i=0;i<size;i++){
      const left=+(x(i)-barWidth/2).toFixed(2);
      const a=+(h*high[i]/ceiling).toFixed(2),b=+(h*low[i]/ceiling).toFixed(2);
      if(a>0)upper+=`M${left} ${mid-1}v-${Math.max(.7,a)}h${barWidth.toFixed(2)}V${mid-1}Z`;
      if(b>0)lower+=`M${left} ${mid+1}v${Math.max(.7,b)}h${barWidth.toFixed(2)}V${mid+1}Z`;
      if(gaps[i])alerts+=`M${x(i).toFixed(2)} ${mid+1}l-2.5 -4h5Z`;
    }
    const tickCount=height<118?1:height<190?2:4;
    let grid='',scales='';
    for(let i=-tickCount;i<=tickCount;i++){
      const y=Math.round(mid+i*h/tickCount);
      grid+=`M0 ${y+.5}H${width}`;
      scales+=`<span class="meter-label" style="top:${y}px">${short(Math.abs(i)*ceiling/tickCount,1)}</span>`;
    }
    const stepTarget=total/Math.max(2,Math.floor(width/62)),inc=10**Math.floor(Math.log10(stepTarget));
    const step=[1,2,5,10].map(k=>Math.max(1,Math.round(k*inc))).find(v=>v>=stepTarget);
    for(let i=step;i<=total;i+=step){
      if(i===1)continue;
      const left=(i-.5)/total*width;
      if(left<29||left>width-12)continue;
      grid+=`M${Math.round(left)+.5} 0V${height}`;
      scales+=`<span class="meter-order" style="left:${left}px">${i}</span>`;
    }
    plot.innerHTML=`<svg aria-hidden="true" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" width="100%" height="100%">
      <path d="${grid}" class="scope-grid" fill="none" stroke-width="1"/>
      <path d="${upper}" class="scope-a"/><path d="${lower}" class="scope-b"/>
      <path d="M0 ${mid}.5h${width}" class="scope-center"/><path d="${alerts}" class="scope-alerts"/>
      </svg>${scales}<span class="meter-order first-order">#1</span>
      <div class="scope-range" hidden></div><div class="scope-playhead" hidden></div>
      <div class="scope-hover" hidden></div>`;
    plot.dataset.key=stamp;
  }
  const line=plot.querySelector('.scope-playhead');
  line.hidden=!choice;
  if(choice)line.style.left=(cur+.5)/total*100+'%';
  const range=plot.querySelector('.scope-range');
  range.hidden=!tr.range||!tr.inRangeIDs.length;
  if(!range.hidden){range.style.left=tr.inRangeIDs[0]/total*100+'%';range.style.width=tr.inRangeIDs.length/total*100+'%';}
  plot.setAttribute('aria-valuenow',String(Math.max(1,cur+1)));
  plot.setAttribute('aria-valuetext',choice?`#${cur+1} · ${pairs[field]} ${readVal(choice,field)} · ${idName('w')} ${readVal(choice,'w')}`:t('选区内无调用','No calls in selection'));
}


const flagKey=(sid,id)=>sid+'/'+id;
const clipGap=90000;
function timelineClips(lane,width,selected){
  const max=tr.clipPeak||(tr.clipPeak=tr.rows.reduce((m,r)=>Math.max(m,r.r,r.w),1));
  if(!lane.runs){
    const runs=[];
    for(const i of lane.ids){
      const ms=timeAt(i),end=runs.at(-1);
      if(!end||ms-end.b>clipGap||tr.rows[i].rewrite)runs.push({a:ms,b:ms,ids:[i]});
      else{end.b=ms;end.ids.push(i);}
    }
    lane.runs=runs;
  }
  let html='';
  for(const run of lane.runs){
    if(run.a>tr.view.b||run.b<tr.view.a)continue;
    const start=Math.max(run.a,tr.view.a),end=Math.min(run.b,tr.view.b);
    const x=viewX(start),w=viewX(end)-x,pixels=w*width/100;
    const solo=run.a===run.b,chosen=selected&&run.ids.includes(tr.choice);
    const side=run.a<tr.view.a?' open-left':run.b>tr.view.b?' open-right':'';
    const shade=tr.range&&(run.b<tr.range.a||run.a>tr.range.b);
    const title=pixels>83?`${nameOf(tr.rows[run.ids[0]].model)}${pixels>135?' · '+run.ids.length:''}`:'';
    const tag=title?`<span class="clip-label">${title}</span>`:'';
    const at=n=>+((timeAt(n)-start)/(end-start||1)*pixels).toFixed(2);
    let contour='',created='';
    // Sample and hold is constrained to the observed run. Exact positions are
    // indicated separately by event notches in the header of each strip.
    if(pixels>=4){
      let prev=-2;
      for(let j=0;j<run.ids.length;j++){
        const i=run.ids[j],r=tr.rows[i];
        const a=at(i),b=j+1<run.ids.length?at(run.ids[j+1]):pixels;
        const left=clamp(j?(a+at(run.ids[j-1]))/2:0,0,pixels);
        const right=clamp((a+b)/2,0,pixels);
        if(right<=left||right-prev<.55)continue;
        prev=right;
        const h=Math.round(95*r.r/max),stream=Math.round(95*r.w/max);
        const segment=height=>`M${left.toFixed(2)} 100V${100-height}H${right.toFixed(2)}V100z`;
        if(h)contour+=segment(h);
        if(stream)created+=segment(stream);
      }
    }
    html+=`<span aria-hidden="true" class="run-clip${chosen?' is-current':''}${solo?' single-call':''}${side}${shade?' out':''}" style="left:${x}%;width:${w}%">${tag}${pixels>=4?`<svg viewBox="0 0 ${pixels.toFixed(2)} 100" width="100%" preserveAspectRatio="none"><path d="${contour}" class="clip-reads"/><path d="${created}" class="clip-writes"/></svg>`:''}</span>`;
  }
  return html;
}
function headerScale(timeLine,ruler,above,marker){
  const at=tr.choice<0?'—':consoleCode(timeAt(tr.choice));
  let flags='';
  for(const mark of studio.flags.values()){
    if(mark.session.sid!==tr.sid||!inView(timeAt(mark.id)))continue;
    flags+=`<i class="scale-flag" style="left:${viewX(timeAt(mark.id))}%"></i>`;
  }
  return `<div class="rule-row">
    <button class="rule-label" data-action="tr-reset" title="${t('复位筛选与缩放','Reset filter and zoom')}">
      <span class="timeline-clock">${at}</span>
      <span class="clock-out">${icon('time')}${elapsed(tr.last-tr.first)}</span>
    </button>
    <div class="rule-scale summary-plot" data-scale data-overview title="${t('拖动框选时间段，双击复位','Drag to select a time window. Double-click to reset.')}">${timeLine}${ruler}${flags}${marker?above:''}</div>
  </div>`;
}
function syncTimelineTools(){
  const range=tr.range,span=tr.view.b-tr.view.a;
  const ids=tr.inRangeIDs;
  const member=tr.choice>=0?studio.flags.has(flagKey(tr.sid,tr.choice)):false;
  const any=Array.from(studio.flags.values()).some(m=>m.session.sid===tr.sid);
  $('[data-action=tr-addmark]').setAttribute('aria-pressed',String(member));
  $('[data-action=tr-addmark]').disabled=tr.choice<0;
  for(const cmd of ['prevflag','nextflag'])$('[data-action=tr-'+cmd+']').disabled=!any;
  const zoom=$('#zoom-wheel'),max=Math.log2(tr.span/500);
  zoom.value=String(max>0?Math.round(1000*Math.log2(tr.span/span)/max):0);
  zoom.setAttribute('aria-valuetext',String(+(tr.span/span).toFixed(2))+'×');
  zoom.title=(tr.span/span).toFixed(2)+'×';
  zoom.disabled=max<=0;
  for(const cmd of ['zoom','deselect'])$('[data-action=tr-'+cmd+']').disabled=!range;
  $('#track-caption').innerHTML=range?`<span>${elapsed(range.a)} – ${elapsed(range.b)}</span><i class="dotsep">/</i><span>${n(ids.length)} ${t('次调用',ids.length===1?'call':'calls')}</span>`:`<span>${n(tr.lanes.length)} ${t('条轨道',tr.lanes.length===1?'track':'tracks')}</span><i class="dotsep">/</i><span>${n(tr.rows.length)} ${t('次调用',tr.rows.length===1?'call':'calls')}</span>`;
  const selected=tr.rows[tr.choice];
  $('#viewer-stamp').innerHTML=selected?`<span class="transport-id">#${tr.choice+1}</span><span>${stampUTC(selected.t)}</span>`:'—';
  if(studio.showMarks)$$('.flagged-row').forEach(b=>b.setAttribute('aria-current',String(b.dataset.action===`tr-goto-${tr.sid}-${tr.choice}`)));
  renderScope();
}
function syncReview(){
  if(page!=='trace'||!tr||!$('#bench'))return;
  const ids=traceScopeIDs(),idx=ids.indexOf(tr.choice);
  const toggle=(cmd,off,active)=>{
    const btn=$('[data-action=tr-'+cmd+']');
    btn.disabled=off;
    if(active!==undefined)btn.setAttribute('aria-pressed',String(active));
  };
  toggle('stepback',idx<=0);toggle('step',idx<0||idx===ids.length-1);
  toggle('run',ids.length<2,studio.direction===1);toggle('reverse',ids.length<2,studio.direction===-1);
  toggle('loop',false,studio.loop);toggle('pause',studio.direction===0);
}
function stopReview(){
  if(!studio.direction)return;
  clearInterval(studio.playId);studio.playId=null;studio.direction=0;
  syncReview();
}
function startReview(direction){
  if(studio.direction===direction){stopReview();return;}
  stopReview();
  const ids=traceScopeIDs();
  if(ids.length<2)return;
  studio.direction=direction;
  syncReview();
  const play=()=>{
    if(!tr||page!=='trace'||dialog.open||document.hidden){stopReview();return;}
    let step=ids.indexOf(tr.choice)+direction;
    if(step<0||step>=ids.length){
      if(!studio.loop&&!atStart){stopReview();return;}
      step=direction>0?0:ids.length-1;
    }
    atStart=false;
    selectCall(ids[step],false,false);
    if((step===0&&direction<0||step===ids.length-1&&direction>0)&&!studio.loop)stopReview();
  };
  let atStart=true;
  studio.playId=setInterval(play,1000/studio.rate);
  play();
}
function toggleFocus(on){
  studio.focus=on;
  $('[data-action=tr-focusbench]').setAttribute('aria-pressed',String(studio.focus));
  if(on)studio.drawer=false;
  setBenchSize();drawTimeline(true);
}
function openTake(sid,id){
  const session=traceIndex.find(x=>x.sid===sid);if(!session)return;
  studio.drawer=false;
  prepareTrace(session.sid,session.rows[id]);
  reloadTrace();
}
function studioAction(cmd){
  const toggle=key=>$('[data-action=tr-'+key+']');
  if(!['loop','run','reverse'].includes(cmd))stopReview();
  if(['inspect','pool'].includes(cmd)&&studio.focus){toggleFocus(false);if(cmd==='inspect'&&showInspector&&!floatingInspect())return true;if(cmd==='pool'&&studio.library&&!isSmallPool())return true;}
  switch(cmd){
    case 'monitor':
      studio.display='meters';
      if(tr.scope!=='all')changeScope('all');
      else detailTools();
      break;
    case 'all':case 'gaps':
      studio.display='list';changeScope(cmd);break;
    case 'pool':
      if(isSmallPool()){
        if($('#bench').classList.contains('slide-on'))visibleInspector(false);
        studio.drawer=!studio.drawer;
      }else studio.library=!studio.library;
      setBenchSize();renderLibrary(true);renderScope();break;
    case 'library':case 'marks':
      studio.showMarks=cmd==='marks';renderLibrary(true);break;
    case 'sortpool':studio.order=studio.order==='date'?'w':'date';renderLibrary();break;
    case 'search':
      studio.find=!studio.find;
      $('#pool-filter').hidden=!studio.find;
      toggle('search').setAttribute('aria-pressed',String(studio.find));
      if(studio.find)$('#pool-query').focus();
      else{studio.filter='';$('#pool-query').value='';renderLibrary(true);}
      break;
    case 'height':
      studio.tall=!studio.tall;
      toggle(cmd).setAttribute('aria-pressed',String(studio.tall));
      drawTimeline(true);break;
    case 'focusbench':toggleFocus(!studio.focus);break;
    case 'pointer':case 'hand':
      studio.mode=cmd==='hand'?'pan':'select';
      toggle('pointer').setAttribute('aria-pressed',String(studio.mode==='select'));
      toggle('hand').setAttribute('aria-pressed',String(studio.mode==='pan'));
      setBenchSize();break;
    case 'run':case 'reverse':startReview(cmd==='run'?1:-1);break;
    case 'pause':stopReview();break;
    case 'loop':studio.loop=!studio.loop;syncReview();break;
    case 'step':case 'stepback':{
      const ids=traceScopeIDs(),index=ids.indexOf(tr.choice);
      const next=ids[index+(cmd==='step'?1:-1)];
      if(next!==undefined)selectCall(next,false,false);
      break;
    }
    case 'addmark':{
      if(tr.choice<0)break;
      const key=flagKey(tr.sid,tr.choice);
      if(studio.flags.has(key))studio.flags.delete(key);
      else studio.flags.set(key,{session:traceIndex.find(x=>x.sid===tr.sid),row:tr.rows[tr.choice],id:tr.choice});
      renderLibrary();drawTimeline();break;
    }
    case 'nextflag':case 'prevflag':{
      const list=Array.from(studio.flags.values()).filter(x=>x.session.sid===tr.sid).map(x=>x.id).sort((a,b)=>a-b);
      const next=cmd==='nextflag'?list.find(i=>i>tr.choice)??list[0]:list.findLast(i=>i<tr.choice)??list.at(-1);
      if(next!==undefined)selectCall(next,false,false);break;
    }
    default:{
      const [word,key,index]=cmd.split('-');
      if(word==='bin'){
        if(studio.fold.has(key))studio.fold.delete(key);else studio.fold.add(key);
        renderLibrary();toggle(cmd)?.focus({preventScroll:true});
      }else if(word==='open'||word==='goto')openTake(key,index==null?undefined:Number(index));
      else return false;
    }
  }
  return true;
}


let seeking=null;
function scrubScope(e,pick=false){
  const plot=$('#scope-plot');
  if(!plot||!tr||studio.display!=='meters')return;
  const rect=plot.getBoundingClientRect();
  const i=clamp(Math.floor((e.clientX-rect.left)/rect.width*tr.rows.length),0,tr.rows.length-1);
  if(pick&&i!==tr.choice)selectCall(i,false,false);
  const line=plot.querySelector('.scope-hover'),tip=$('#scope-tip');
  if(!line||!tip)return;
  tip.hidden=pick;line.hidden=pick;
  if(pick)return;
  const row=tr.rows[i];
  line.style.left=(i+.5)/tr.rows.length*100+'%';
  tip.innerHTML=`<b>#${i+1}　${esc(rowLabel(row))}</b><span>${elapsed(timeAt(i),true)}</span>
    <span>${idName(studio.select)}　${readVal(row,studio.select)}</span><span>${idName('w')}　${readVal(row,'w')}</span>`;
  const pos=plot.parentElement.getBoundingClientRect(),right=e.clientX-pos.left+13;
  tip.style.left=clamp(right+tip.offsetWidth>pos.width?right-tip.offsetWidth-24:right,0,pos.width-tip.offsetWidth)+'px';
  tip.style.top=clamp(e.clientY-pos.top-48,0,Math.max(0,pos.height-tip.offsetHeight))+'px';
}
document.addEventListener('pointerdown',e=>{
  if(page!=='trace'||!tr||dialog.open||e.button!==0)return;
  const btn=e.target.closest('[data-action]')?.dataset.action;
  if(!['tr-run','tr-reverse','tr-loop','tr-pause'].includes(btn)&&e.target.id!=='review-rate')stopReview();
  const plot=e.target.closest('#scope-plot');
  if(plot){
    e.preventDefault();plot.focus({preventScroll:true});plot.setPointerCapture(e.pointerId);seeking=e.pointerId;scrubScope(e,true);
  }
  if(studio.drawer&&!e.target.closest('#pool')&&btn!=='tr-pool'){
    studio.drawer=false;setBenchSize();
  }
},true);
document.addEventListener('pointermove',e=>{
  if(page!=='trace'||!tr||drag||dialog.open)return;
  if(seeking===e.pointerId||e.target.closest('#scope-plot'))scrubScope(e,seeking===e.pointerId);
  else if($('#scope-tip')&&!$('#scope-tip').hidden){
    $('#scope-tip').hidden=true;
    const line=$('.scope-hover');if(line)line.hidden=true;
  }
});
for(const key of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(key,e=>{if(seeking===e.pointerId)seeking=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopReview();});
document.addEventListener('input',e=>{
  if(page!=='trace'||!tr)return;
  if(e.target.id==='pool-query'){studio.filter=e.target.value;renderLibrary();}
  if(e.target.id==='zoom-wheel'){
    const ms=tr.choice<0||!inView(timeAt(tr.choice))?(tr.view.a+tr.view.b)/2:timeAt(tr.choice);
    setView(tr.span/((tr.span/500)**(Number(e.target.value)/1000)),ms);
    drawTimeline();
  }
});
document.addEventListener('change',e=>{
  if(page!=='trace'||!tr)return;
  if(e.target.id==='review-rate'){
    const dir=studio.direction;stopReview();
    studio.rate=Number(e.target.value);if(dir)startReview(dir);
  }
  if(e.target.id==='viewer-field'){
    studio.select=e.target.value;renderScope();$('#viewer-field')?.focus({preventScroll:true});
  }
});
document.addEventListener('keydown',e=>{
  if(page!=='trace'||!tr||dialog.open||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(e.target.id==='pool-query'&&k==='escape'&&!e.target.value){e.preventDefault();studioAction('search');return;}
  if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.target.isContentEditable)return;
  if(e.altKey&&e.code!=='KeyM')return;
  if(['arrowleft','arrowright','arrowdown','arrowup','escape','0','+','-','='].includes(k))stopReview();
  if(k==='escape'&&(studio.drawer||studio.focus)){
    e.preventDefault();e.stopImmediatePropagation();studio.drawer=false;toggleFocus(false);return;
  }
  if(k===' '&&(e.target.closest('button,summary,a')&&!e.target.closest('.call-mark,.time-code')))return;
  const cmd=e.altKey?'nextflag':e.shiftKey?({m:'prevflag',f:'focusbench'})[k]:
    ({a:'pointer',h:'hand',m:'addmark',j:'reverse',k:'pause',l:'run',z:'zoom',' ':studio.direction?'pause':'run'})[k];
  if(!cmd)return;
  e.preventDefault();
  if(!e.repeat)traceAction(cmd);
},true);
