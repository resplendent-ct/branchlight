
// Native-sized top toolbar, shared by every workspace.
Object.assign(icons,{
  traces:'M2 5h6m4 0h8M6 12h6m4 0h6M3 19h4m4 0h5M10 2v20',
  share:'M12 15V2M7 7l5-5 5 5M6 10H4a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 4 21h16a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 20 10h-2',
  panel:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm10 0v16',
  fit:'M3 5v14M21 5v14M6 12h12m-8-4-4 4 4 4m4-8 4 4-4 4',
  plus:'M4 12h16M12 4v16',
  min:'M4 12h16',
  cycle:'m3 9 4-4 4 4M7 5v14m6-4 4 4 4-4M17 19V5',
  steps:'M3 16h6v-5h6V5h6M3 20h18',
  wave:'M2 13h4l3-9 5 16 3-9h5',
  list:'M4 6h1m3 0h12M4 12h1m3 0h12M4 18h1m3 0h12',
  brackets:'M8 3H4v18h4M16 3h4v18h-4M10 8l5 4-5 4',
  focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  dual:'M5 6h14M5 6l4-4M5 6l4 4m10 8H5m14 0-4-4m4 4-4 4',
  node:'M4 12h16M9 7v10m6-7v4',
  pin:'M5 3h14L13 11v7l-2 3V11z',
  bars:'M4 18V9m5 9V5m6 13V9m5 9v-6',
  downsort:'M6 9l6 6 6-6'
});
const smallLabel=()=>demo?t('示例数据','Sample data'):t('本地日志','Local logs');
const clamp=(a,min,max)=>Math.min(max,Math.max(min,a));
const pad2=q=>('0'+q).slice(-2);
const elapsed=(ms,fine=false)=>{
  ms=Math.max(0,Math.round(ms));
  const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,sec=Math.floor(ms/1000)%60;
  return (h?String(h)+':':'')+pad2(m)+':'+pad2(sec)+(fine?'.'+String(ms%1000).padStart(3,'0'):'');
};

const clockDuration=(ms,estimate=false)=>{
  if(ms==null)return '—';
  return (estimate?'≈':'')+(ms<1000?ms+' ms':elapsed(ms,true));
};
const clockOrigin=key=>key==='api'?'api-request':key==='user'?'≈ user':key==='tool'?'≈ tool_result':'—';

// Independent, linear time scale for one pair. A slow reply can span a whole
// bucket even when two adjacent request starts would overlap on the ruler.
function pairStrip(id,detail=false){
  const active=tr.rows[id],priorId=tr.before[id],prior=tr.rows[priorId];
  if(!prior||!active||active.interval==null)return '';
  const origin=prior.start,span=Math.max(1,active.t-origin);
  const pos=v=>100*(v-origin)/span;
  const labels=[t('上次','Previous'),t('本次','Selected')];
  const spans=[[prior,priorId],[active,id]].map(([row,k],j)=>{
    const near=pos(row.start),far=pos(row.t),guess=row.clock!=='api';
    const start=clockDuration(row.start-origin),end=clockDuration(row.t-origin);
    const title=`#${k+1} · ${clockOrigin(row.clock)} ${start} → ${end}`;
    const name=`${labels[j]}　#${k+1}`;
    return `<div class="pair-lane">
      ${detail?`<span>${name}</span>`:button('tr-select-'+k,name,'','jump-pair',`title="${title}"`)}
      <span class="pair-axis" title="${title}"><i class="pair-run${guess?' inferred':''}" style="left:${near}%;width:${far-near}%"></i></span>
      <span class="pair-length">${clockDuration(row.t-row.start,guess)}</span>
    </div>`;
  }).join('');
  const tick=span>60*E.MINUTE?60*E.MINUTE:span>5*E.MINUTE?5*E.MINUTE:null;
  const mark=tick?`<i class="pair-tick" style="left:${100*tick/span}%"></i>`:'';
  const name=t('请求到回复','Request to reply');
  return `<div class="pair-wrap${detail?' in-dialog':''}">
    <div class="pair-title"><strong>${rowLabel(active)}　${name}</strong>
      <span class="pair-keys"><i></i>${t('请求','Request')} <i></i>${t('回复','Reply')}${tick?` <i></i>${tick/60000} min`:''}</span>
      ${detail?'':button('tr-timeinfo',t('计时来源','Timing sources')+icon('next'),'','pair-source')}</div>
    <div class="pair-chart">
      <div class="pair-axis-labels"><span>0</span><span>${clockDuration(span)}</span></div>
      <div class="pair-scale">${mark}</div>${spans}
    </div>
  </div>`;
}
function clockDetail(){
  const i=tr.choice,row=tr.rows[i],prior=tr.rows[tr.before[i]];
  if(!row)return;
  const fileLine=(file,line)=>esc(data.meta.files[file])+':'+line;
  const line=(r,name)=>`<tr><th scope="row">${name}</th><td>${r.ambiguousStart?t('记录冲突','Conflict'):clockOrigin(r.clock)}</td>
      <td data-label="${t('请求','Request')} UTC">${r.start==null?'—':`${E.date(r.start)} ${stampUTC(r.start)}<br><span>${fileLine(r.file,r.startLine)}</span>`}</td>
      <td data-label="${t('回复','Reply')} UTC">${E.date(r.t)} ${stampUTC(r.t)}<br><span>${fileLine(r.replyFile,r.replyLine)}</span></td></tr>`;
  const evidence=(r,label)=>{
    const at=line=>line?`<span>${fileLine(r.file,line)}</span>`:'';
    return `<tr><th scope="row">${label}</th>
      <td>${ttlLabel(r.ttl)}</td>
      <td data-label="cacheControl">${markerText(r)}${at(r.controlLine)}</td>
      <td data-label="promptCacheRequested">${r.hint?ttlShort(r.hint):'—'}${at(r.hintLine)}</td>
      <td data-label="cache_creation">${ttlLabel(r.written)}${at(r.line)}</td></tr>`;
  };
  const pair=prior&&row.replyGap!=null;
  const summary=pair?[
    [t('请求 → 请求','Request → request'),clockDuration(row.interval,row.estimated)],
    [t('回复 → 请求','Reply → request'),clockDuration(row.idleGap,row.clock!=='api')],
    [t('回复 → 回复','Reply → reply'),clockDuration(row.replyGap)]
  ]:[];
  const reason=pair&&(row.ambiguousStart||prior.ambiguousStart)?t('请求时间记录冲突，这对调用未计入试算。','Conflicting request records. This pair is excluded from the model.'):
      row.candidate&&!E.candidateTokens(row,loggedOnly)?t('试算已排除估算间隔。','The model excludes estimated gaps.'):
      row.candidate?t(`其中 ${n(row.candidate)} 个 5 分钟写入 token 纳入试算。`,`${n(row.candidate)} five-minute write tokens qualify for the model.`):
      !row.rewrite?t('读写量未满足疑似重写条件。','Token counts do not meet the rewrite criteria.'):
      !row.aid?t('只对子代理进行试算。','Only subagent calls are modeled.'):
      row.interval==null?t('缺少有效的请求间隔，未计入试算。','Request timing unavailable. Excluded from the model.'):
      row.interval<E.MINUTE*5?t('两次请求相隔不足 5 分钟，未计入试算。','Requests were less than 5 minutes apart. Excluded from the model.'):
      row.interval>=E.MINUTE*60?t('请求间隔达到 1 小时，未计入试算。','Request gap is at least one hour. Excluded from the model.'):
      t('没有符合条件的 5 分钟写入或单价，未计入试算。','No qualifying 5-minute writes or price. Excluded from the model.');
  const note=row.disagrees&&row.interval<5*E.MINUTE?t('只有回复间隔达到 5 分钟。','Only the reply gap reaches five minutes.'):
    row.disagrees&&row.replyGap<5*E.MINUTE?t('回复时间相近，但两次请求至少相隔 5 分钟。','The replies are close together, but the requests are at least five minutes apart.'):'';
  show('timing',`${rowLabel(row)}　#${i+1}　${t('计时来源','Timing sources')}`,`
    ${pairStrip(i,true)}<div class="scrolltable timing-lines"><table><thead><tr><th>${t('调用','Call')}</th><th>${t('来源','Source')}</th><th>${t('请求','Request')} UTC</th><th>${t('回复','Reply')} UTC</th></tr></thead>
    <tbody>${pair?line(prior,t('上次','Previous')):''}${line(row,t('本次','Selected'))}</tbody></table></div>
    ${summary.length?`<div class="timing-measures">${summary.map(([title,value])=>`<div><span>${title}</span><b>${value}</b></div>`).join('')}</div>`:''}
    <div class="scrolltable timing-lines ttl-lines"><table>
      <thead><tr><th>${t('调用','Call')}</th><th>${t('请求 TTL','Request TTL')}</th><th>cacheControl</th><th>promptCacheRequested</th><th>cache_creation</th></tr></thead>
      <tbody>${pair?evidence(prior,t('上次','Previous')):''}${evidence(row,t('本次','Selected'))}</tbody></table></div>
    <p>${note}${note?' ':''}${row.rewrite?t('读写量符合疑似重写条件。','Token counts suggest a possible rewrite.')+' ':''}${reason}</p>
    <p class="note">${t('默认指未写 ttl 的 ephemeral 标记，按 5 分钟计。cache_creation 只显示本次写入时长，零写入无法验证时长。','Default means an ephemeral marker with no ttl (5 min). cache_creation describes new writes only. A zero write cannot confirm a lifetime.')}</p>
    <p class="note">${t('优先使用与 requestRef 匹配的 api-request 时间。≈ 表示用用户输入或工具返回时间估算。时间线按首条有效回复绘制，流式用量可能来自后续行。时间均为客户端记录。','Request times come from api-request entries linked by requestRef. ≈ marks an estimate from user input or a tool result. The timeline uses the first logged reply. Usage may come from a later fragment. Times reflect the client log.')}</p>`,
    'large',`${link('method',t('判定规则','Rules'))}${button('close',t('完成','Done'),'check','btn sm primary')}`);
}

let showInspector=true;
let traceIndex=null, tr=null, drag=null, reflowToken=0;
let inspectorWidth=312, fraction=.45;
const viewTitle=()=>({trace:t('时间线','Timeline'),home:t('用量对比','Compare'),sessions:t('会话','Sessions'),cache:t('缓存试算','Cache'),guard:t('代理限制','Limits'),team:t('团队复核','Team')});
const traceButton=(key,glyph,label,off=false,cls='')=>iButton('tr-'+key,glyph,label,(off?'disabled ':'')+(cls?'data-section="'+cls+'"':''));
function buildSessions(){
  traceIndex=Array.from(E.by(data.rows,r=>r.sid),([sid,rows])=>{
    const total=E.aggregate(rows).total;
    const project=projectMap.get(rows[0].project)||'?';
    const first=rows[0].t,last=rows.at(-1).t;
    return {sid,project,first,last,rows,total};
  }).sort((a,b)=>b.total.w-a.total.w||b.total.calls-a.total.calls||b.last-a.last);
}
function prepareTrace(sid,requested){
  stopReview();studio.focus=studio.drawer=false;
  if(!traceIndex)buildSessions();
  const session=traceIndex.find(x=>x.sid===sid)||traceIndex[0];
  const {first,last,rows}=session;
  const span=Math.max(last-first,1000);
  const laneMap=new Map(), before=[],positions=new Map();
  rows.forEach((r,i)=>{
    if(!laneMap.has(r.aid))laneMap.set(r.aid,{aid:r.aid,ids:[],name:agentMap.get(r.aid)?.kind||'',w:0});
    const lane=laneMap.get(r.aid);
    before.push(r.replyGap==null?undefined:lane.ids.at(-1));
    lane.ids.push(i);lane.w+=r.w;positions.set(r,i);
  });
  const lanes=Array.from(laneMap.values()).sort((a,b)=>!a.aid?-1:!b.aid?1:a.ids[0]-b.ids[0]);
  const pauses=rows.map((r,i)=>r.rewrite?i:-1).filter(i=>i>=0);
  // Examine the largest write just past the 5-minute boundary. Keep endpoints accessible.
  const near=pauses.filter(i=>rows[i].pause&&rows[i].pause<6*E.MINUTE);
  const pool=near.length?near:pauses.length?pauses:rows.map((r,i)=>i);
  const choice=positions.get(requested)??pool.reduce((a,b)=>rows[b].w>rows[a].w?b:a,pool[0]);
  const home={a:0,b:span};
  tr={...session,span,lanes,laneMap,before,choice,pauses,home,view:{...home},range:null,
      scope:'all',inspect:'call',sort:'t',asc:true,start:0,rendered:[],focusId:null};
}
const rowLabel=r=>r.aid||t('主会话','Main');
const stampUTC=ms=>new Date(ms).toISOString().slice(11,23);
function sessionChooser(){
  const current=t('项目与会话','Project and session');
  const option=x=>`${x.project}  ·  ${x.sid}   ${dt(E.date(x.first))} ${time(x.first).slice(0,5)}   ${short(x.total.w)} ${t('写入','writes')}`;
  return `<label class="session-jump" title="${esc(option(tr))}">
    <span class="jump-name">${esc(tr.project)}</span><span class="jump-delim">/</span><span class="jump-id">${tr.sid}</span>${icon('chev')}
    <select id="trace-session" aria-label="${current}">${traceIndex.map(x=>`<option value="${x.sid}"${x.sid===tr.sid?' selected':''}>${esc(option(x))}</option>`).join('')}</select></label>`;
}
const timeAt=i=>tr.rows[i].t-tr.first;
const viewX=ms=>((ms-tr.view.a)/(tr.view.b-tr.view.a))*100;
const inView=ms=>ms>=tr.view.a&&ms<=tr.view.b;
const inRange=ms=>!tr.range||(ms>=tr.range.a&&ms<=tr.range.b);
function den(ms){
  const powers=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,15000,30000,60000,120000,300000,600000,900000,1800000,3600000,7200000,10800000,21600000,43200000,86400000,172800000,604800000,1209600000,2592000000,5184000000,10368000000,31536000000];
  return powers.find(x=>x>=ms)||Math.ceil(ms/31536000000)*31536000000;
}
function shortTime(ms,step){
  if(step>=E.DAY)return String(Math.round(ms/E.DAY))+t('天','d');
  return elapsed(ms,step<1000);
}


function drawTimeline(scrollToChoice=false){
  if(page!=='trace'||!tr||!$('#tracks'))return;
  const body=$('#tracks'), wrap=$('.instrument'), style=getComputedStyle(wrap);
  const left=parseFloat(style.getPropertyValue('--axis')),right=parseFloat(style.getPropertyValue('--eor'))||12;
  const width=Math.max(30,body.clientWidth-left-right);
  const span=tr.view.b-tr.view.a;
  const step=den(span/(width/(span<15000?93:72))), small=step/5;
  const current=tr.choice, r=tr.rows[current], active=r?.aid, pos=r?viewX(timeAt(current)):0;
  const marker=pos>=0&&pos<=100&&r;
  let ruler='',grid='';
  for(let i=Math.ceil(tr.view.a/small); i*small<=tr.view.b; i++){
    const ms=i*small,x=viewX(ms),major=(i%5===0);
    const stamp=shortTime(ms,step);
    const hideText=marker&&Math.abs(pos-x)*width/100<(step<1000?32:19);
    ruler+=`<span style="left:${x}%" class="ruler-tick ${major?'major':''}">${major&&!hideText&&x<98?`<span style="--slide:${x<6?'0%':x>94?'-100%':'-50%'}">${stamp}</span>`:''}</span>`;
    if(major)grid+=`<i style="left:${x}%" class="grid-tick"></i>`;
  }
  const above=marker?`<div class="sight-head" style="left:${pos}%"></div>`:'';
  const zoomed=span<tr.span-1;
  syncNavigator(zoomed,current);
  const inRangeIDs=[];
  const sub=tr.lanes.filter(l=>l.aid).length;
  const rangeName=tr.range?`${elapsed(tr.range.a)} – ${elapsed(tr.range.b)}`:'';
  let rangeTotal=0;
  for(let i=0;i<tr.rows.length;i++){
    if(inRange(timeAt(i))){inRangeIDs.push(i);rangeTotal+=tr.rows[i].w;}
  }
  tr.inRangeIDs=inRangeIDs;
  const dim=tr.range?`<div class="range-band" style="left:${viewX(tr.range.a)}%;width:${(tr.range.b-tr.range.a)/span*100}%"></div>`:'';
  const timeLine=`<div class="grid-layer" aria-hidden="true">${grid}</div><div class="canvas-lines" aria-hidden="true">${dim}${marker?`<i class="sight-line" style="left:${pos}%"></i>`:''}</div>`;
  $('#trace-ruler').innerHTML=headerScale(timeLine,ruler,above,marker);
  const avail=body.clientHeight,h=studio.tall?49:clamp(Math.floor(avail/tr.lanes.length*10)/10,25,41);
  const px=width/span;
  const old=body.scrollTop;
  const laneHtml=(lane,index)=>{
    const id=lane.aid||'main', isSelected=lane.aid===active;
    const title=lane.aid?(lane.name||t('子代理','Subagent')):t('主会话','Main thread');
    const mode=!lane.aid?'root-track':lane.name.toLowerCase().startsWith('explore')?'explore-track':lane.name.toLowerCase().startsWith('plan')?'plan-track':'agent-track';
    let blocks=timelineClips(lane,width,isSelected),arc='',prev=-100;
    for(const i of lane.ids){
      const call=tr.rows[i],ms=timeAt(i),start=ms-(call.replyGap||0);
      if(ms<tr.view.a||ms>tr.view.b+(call.replyGap||0))continue;
      if(call.rewrite&&call.replyGap>=5*E.MINUTE){
        const a=Math.max(tr.view.a,start),b=Math.min(tr.view.b,ms);
        const from=viewX(a),w=(b-a)*100/span;
        const shift=marker&&Math.abs(pos-(from+w*.5))*width/100<23?(pos<from+w*.5?29:-29):0;
        const full=a===start&&b===ms;
        if(w>0&&i===current)arc+=`<span class="idle-gap${i===current?' gap-on':''}" style="left:${from}%;width:${w}%">${full&&(b-a)*px>(shift?167:108)?`<b style="margin-left:${shift}px">${t('回复','Reply')} ${elapsed(call.replyGap)}</b>`:''}</span>`;
      }
      if(ms>tr.view.b)continue;
      const x=(ms-tr.view.a)*px;
      if(x-prev<1.7&&i!==current&&!call.rewrite)continue;
      prev=x;
      const label=`${rowLabel(call)}   ${elapsed(ms,true)}   ${t('写入','Write')} ${n(call.w)}`;
      blocks+=`<button type="button" class="call-mark${call.rewrite?' gap-mark':''}${i===current?' chosen':''}${inRange(ms)?'':' dimmed'}"
        data-point="${i}" data-action="tr-call-${i}" style="left:${viewX(ms)}%" aria-label="${esc(label)}" aria-pressed="${i===current}" tabindex="${i===current?0:-1}"><i></i></button>`;
    }
    return `<div class="lane ${mode}${tr.scope!=='all'&&tr.scope!=='gaps'&&tr.scope!==id?' muted-lane':''}${isSelected?' active-lane':''}" data-track="${id}">
      <button class="track-cap" data-action="tr-lane-${id}" aria-pressed="${tr.scope===id}" title="${esc(title)} · ${n(lane.w)} ${t('写入','writes')}">
        <span class="track-id">${lane.aid?id:t('主轨','MAIN')}</span><span class="lane-name"><span>${esc(lane.aid?title:t('主会话','Main thread'))}</span></span><span class="lane-count">${n(lane.ids.length)}</span>
      </button>
      <div class="lane-axis" data-scale data-lane="${index}">${arc}${blocks}</div>
    </div>`;
  };
  const detail=r&&tr.lanes.length*h+175<avail&&tr.inspect!=='session'?pairStrip(current):'';
  body.innerHTML=`<div class="inside-lanes" style="--lane-h:${h}px;--track-height:${h*tr.lanes.length}px">${tr.lanes.map(laneHtml).join('')}${timeLine}${detail}</div>`;
  // Non-overlay scrollbars reduce the width of the tracks but not the ruler.
  $('#trace-navigator').style.paddingRight=$('#trace-ruler').style.paddingRight=(body.offsetWidth-body.clientWidth)+'px';
  body.scrollTop=old;
  if(scrollToChoice){
    const chosen=$('.active-lane');
    if(chosen&&chosen.offsetTop<body.scrollTop)body.scrollTop=chosen.offsetTop;
    else if(chosen&&chosen.offsetTop+h>body.scrollTop+avail)body.scrollTop=chosen.offsetTop+h-avail;
  }
  $('[data-action=tr-less]').disabled=!zoomed;
  $('[data-action=tr-more]').disabled=span<=Math.min(tr.span,500);
  syncTimelineTools();
  const summary=$('#trace-summary');
  summary.innerHTML=`<span>${tr.rows.length} ${t('次调用',tr.rows.length===1?'call':'calls')}　${sub} ${t('个子代理',sub===1?'agent':'agents')}</span>
    <span class="trace-key"><span><i class="key-norm"></i>${t('模型调用','Model call')}</span><span><i class="key-gap"></i>${t('疑似重写','Possible rewrite')}</span></span>
    <span class="gesture-label">${tr.range?rangeName+' · '+inRangeIDs.length+t(' 次',' calls')+' · '+short(rangeTotal)+' tokens':zoomed?t('横向滚动平移　双击复位','Scroll horizontally to pan · Double-click to fit'):t('拖动框选　← → 切换调用','Drag to select · ← → Step')}</span>`;
}
function traceScopeIDs(){
  const ids=tr.inRangeIDs;
  if(tr.scope==='all')return [...ids];
  if(tr.scope==='gaps')return ids.filter(i=>tr.rows[i].rewrite);
  const aid=tr.scope==='main'?'':tr.scope;
  return ids.filter(i=>tr.rows[i].aid===aid);
}
const dollars=v=>v===null?'—':v>0&&v<.0001?'<$0.0001':'$'+v.toFixed(4);
function orderRows(){
  const k=tr.sort, get=i=>tr.rows[i][k];
  return traceScopeIDs().sort((a,b)=>{
    const x=get(a),y=get(b);
    if(x==null&&y==null)return a-b;
    if(x==null||y==null)return x==null?1:-1;
    return (typeof x==='string'?x.localeCompare(y,'en',{numeric:true}):x-y)*(tr.asc?1:-1)||a-b;
  });
}
const readVal=(r,k)=>r.presence&(1<<({i:0,o:1,r:2,w:3,five:4,hour:5})[k])||k==='w'&&(r.presence&48)?n(r[k]):'—';
function callsTable(focus=true){
  const list=$('#call-list'),ids=orderRows();
  tr.rendered=ids;
  if(list.hidden&&(studio.direction||seeking!==null))return;
  const center=ids.indexOf(tr.choice),cap=300;
  if(focus&&center>=0)tr.start=Math.floor(center/cap)*cap;
  const from=tr.start=clamp(tr.start,0,Math.floor(Math.max(0,ids.length-1)/cap)*cap);
  const rows=ids.slice(from,from+cap);
  const peaks=ids.reduce((m,i)=>Math.max(m,tr.rows[i].w),1);
  const cols=[
    ['t',t('相对时间','Elapsed'),'timing'],['aid',t('轨道','Track'),'role'],['model',t('模型','Model'),'model'],
    ['i',t('输入','Input'),'in'],['r',t('缓存读取','Cache read'),'reads'],['w',t('缓存写入','Cache write'),'writes'],
    ['o',t('输出','Output'),'out'],['interval',t('请求间隔','Req. gap'),'after'],['usd',t('参考价','Est. USD'),'price']
  ];
  const oldY=list.scrollTop,x=list.scrollLeft;
  let usable=0;
  const header=cols.map(([k,title,cls])=>`<th scope="col" class="col-${cls}" ${tr.sort===k?`aria-sort="${tr.asc?'ascending':'descending'}"`:''}>
      ${button('tr-sort-'+k,title+(tr.sort===k?icon(tr.asc?'rise':'fall'):''),'','sort-trace')}</th>`).join('');
  list.innerHTML=`<table class="logtable"><thead><tr>${header}</tr></thead><tbody>${rows.map(i=>{
    const row=tr.rows[i],pause=row.rewrite,key=tr.choice===i;
    if(key)usable++;
    return `<tr data-row="${i}" data-action="tr-row-${i}" class="${key?'hot':''} ${pause?'after-gap':''}"${key?' aria-current="true"':''}>
      <td class="col-timing"><button type="button" class="time-code" tabindex="${key?0:-1}" aria-label="${esc(rowLabel(row))} ${elapsed(timeAt(i),true)}"><i></i>${elapsed(timeAt(i),true)}</button></td>
      <td class="col-role">${rowLabel(row)}</td><td class="col-model" title="${esc(row.model)}">${nameOf(row.model)}</td>
      <td class="col-in">${readVal(row,'i')}</td><td class="col-reads">${readVal(row,'r')}</td>
      <td class="col-writes"><div><span class="volume-line"><i style="width:${row.w/peaks*100}%"></i></span>${readVal(row,'w')}</div></td>
      <td class="col-out">${readVal(row,'o')}</td><td class="col-after">${row.interval==null?'—':(row.estimated?'≈':'')+(row.interval<1000?row.interval+' ms':elapsed(row.interval))}</td>
      <td class="col-price">${esc(dollars(row.usd))}${row.upper!==row.usd?'*':''}</td>
    </tr>`;
  }).join('')}</tbody></table>${ids.length?'':`<div class="none-trace">${t('该范围内没有符合条件的调用。','No matching calls in this range.')} ${button('tr-reset',t('显示全部','Show all'),'','link')}</div>`}
    ${ids.length>cap?`<div class="mini-pager">${traceButton('backpage','prev',t('上一页','Previous page'),from===0)}${from+1}–${from+rows.length} / ${n(ids.length)}${traceButton('nextpage','next',t('下一页','Next page'),from+cap>=ids.length)}</div>`:''}`;
  list.scrollLeft=x;
  if(!usable)list.querySelector('.time-code')?.setAttribute('tabindex','0');
  const target=list.querySelector('.hot');
  if(!focus)list.scrollTop=oldY;
  else if(target){
    const h=target.offsetHeight;
    list.scrollTop=Math.max(0,Math.round((target.offsetTop-list.clientHeight*.44)/h)*h);
  }
}



function traceNote(){
  const focus=tr.inspect!=='session',i=tr.choice;
  const rows=focus?[tr.rows[tr.before[i]],tr.rows[i]].filter(Boolean):tr.inRangeIDs.map(id=>tr.rows[id]);
  const text=R.excerpt(rows,focus,tr.range?.a||0,tr.range?.b??(tr.last-tr.first),tr.first,demo,lang,loggedOnly);
  if(!text)return;
  const title=focus?t('本次与上次调用','Selected and previous calls'):tr.range?t('选区内的所有轨道','All tracks in selection'):t('完整会话','Entire session');
  show('trace-note',title,`
    <p class="note">${t('将复制下方 Markdown。已移除原始时间、文件名、路径、项目名、标识和对话。用量与相对时间仍可能被识别，请核对后再分享。','Review the Markdown below. Timestamps, file names, paths, project names, IDs and chat content are excluded. Volumes and relative times may still identify a run.')}</p>
    <pre class="report" id="trace-note" tabindex="0">${esc(text)}</pre>`,'large',
    `${button('save-note',t('保存 Markdown','Save Markdown'),'down','btn sm')}${button('copy-trace-note',t('复制诊断摘要','Copy note'),'copy','btn sm primary')}`);
}


function inspector(){
  const i=tr.choice,r=tr.rows[i],before=tr.before[i],prev=tr.rows[before],ag=agentMap.get(r?.aid);
  const oldPosition=$('.inspect-body')?.scrollTop||0;
  const preserve=!!$('#inspector')?.querySelector('.inspect-body')&&!floatingInspect();
  const item=(k,v,cls='')=>`<div class="attribute ${cls}"><dt>${k}</dt><dd>${v}</dd></div>`;
  const section=(title,body,extra='')=>`<div class="property-set"><h3>${title}${extra}</h3>${body}</div>`;
  const whole=tr.inspect==='session';
  const rawOpen=!!$('#inspector .raw-usage[open]');
  let origin='';
  const using=tr.inRangeIDs,all=tr.range?E.aggregate(using.map(i=>tr.rows[i])).total:tr.total;
  const source=tr.range?t('选区','Selection'):t('会话','Session');
  let content='';
  if(!whole&&r){
    const raw=[
      ['input_tokens',r.i],['output_tokens',r.o],['cache_read_input_tokens',r.r],['cache_creation_input_tokens',r.w],
      ['ephemeral_5m_input_tokens',r.five],['ephemeral_1h_input_tokens',r.hour]
    ].filter((v,i)=>(r.presence&(1<<i))&&!(i>=4&&r.conflict));
    const price=r.usd===null?t('未知','Unknown'):esc(dollars(r.usd))+(r.upper!==r.usd?' – '+esc(dollars(r.upper)):'');
    const agent=r.aid?`${r.aid}　${esc(ag?.kind||t('子代理','Subagent'))}`:t('主会话','Main thread');
    const prevLink=prev?button('tr-select-'+before,clockDuration(r.interval,r.estimated)+icon('prev'),'','step-back',`title="${t('定位同轨上一次调用','Go to previous call on this track')}" aria-label="${t('同轨上次调用','Previous call on track')} ${clockDuration(r.interval,r.estimated)}"`):'—';
    content+=`<div class="inspect-identity"><strong>${agent}</strong><span>#${String(i+1).padStart(String(tr.rows.length).length,'0')}</span></div>`;
    content+=`<dl class="properties pair-grid">
      ${item(t('回复 UTC','Reply UTC'),stampUTC(r.t),'tnum utc-slot')}
      ${item(t('版本','Version'),esc(r.v),'tnum version-slot')}
      ${item(t('模型','Model'),nameOf(r.model)+(r.fast?' · Fast':''),'model-slot')}
      ${item(t('写入 TTL','Write TTL'),ttlShort(r.written),'tnum ttl-slot')}
      ${item(t('请求 TTL','Request TTL')+iButton('tr-timeinfo','info',t('请求与写入来源','Request and write sources')),
          `<span class="ttl-origin">${ttlRequestSource(r)}</span>　${ttlShort(r.ttl)}`,'tnum ttl-source')}
      ${item(t('请求间隔','Request gap')+(r.estimated?t(' · 估算',' · est.'):'')+iButton('tr-timeinfo','info',t('计时来源','Timing sources')),prevLink,'tnum gap-slot')}
      ${prev?item(t('回复间隔','Reply gap'),clockDuration(r.replyGap),'tnum gap-slot reply-slot'):''}
    </dl>`;
    const stats=[['i',t('未缓存输入','Input')],['r',t('缓存读取','Cache read')],['w',t('缓存写入','Cache write')],['o',t('输出','Output')]];
    content+=`<div class="property-set usage-block"><table class="inspect-diff">
      <thead><tr><th>Tokens</th><th>${t('上次','Previous')}</th><th>${t('本次','Selected')}</th></tr></thead>
      <tbody>${stats.map(([key,label])=>`<tr class="${key==='w'&&r.rewrite?'watch':''}"><td>${label}</td><td>${prev?readVal(prev,key):'—'}</td><td>${readVal(r,key)}</td></tr>`).join('')}</tbody>
      </table><dl>${item(t('API 参考价','List price')+iButton('method','info',t('单价与字段说明','Prices and calculation')),price,'tnum')}</dl></div>`;
    if(E.ttlMismatch(r)||r.ttl==='conflict'){
      const why=E.ttlMismatch(r)?t('请求与写入时长不同','Request and write TTLs differ'):t('请求时长记录冲突','Request TTL conflict');
      content+=button('tr-timeinfo',why+icon('next'),'','time-caution ttl-warning');
    }
    if(r.rewrite){
      const fits=r.aid&&E.candidateTokens(r,loggedOnly);
      content+=`<div class="gap-check" title="${t('时间与用量只能筛出可疑写入，无法确认前缀相同。','Timing and usage do not establish prefix identity.')}">
         <div><i class="key-gap"></i><span>${t('疑似重写','Possible rewrite')}</span>
         ${fits?button('tr-sim',`<span>${t('可试算','Eligible')} <b>${n(r.candidate)}</b></span><span>${t('试算','Model')}${icon('next')}</span>`,'','inspect-link',`title="${t('按此会话试算','Model this session')}" aria-label="${t('按此会话试算','Model this session')}"`):`<span>${r.candidate?t('估算已排除','Estimate excluded'):r.interval==null?t('时间未知','Unknown gap'):r.interval<5*E.MINUTE?t('不足 5 分钟','Under 5 min'):r.interval>=60*E.MINUTE?t('至少 1 小时','At least 1 h'):t('不计入试算','Excluded')}</span>`}</div></div>`;
    }
    if(prev&&!r.rewrite&&(r.disagrees||r.interval==null)){
      const text=r.interval==null?t('请求时间不足，无法试算','Request gap unavailable'):
        r.interval<5*E.MINUTE?t('仅回复间隔达到 5 分钟','Only replies are ≥5 min apart'):
        r.replyGap<5*E.MINUTE?t('仅请求间隔达到 5 分钟','Only requests are ≥5 min apart'):t('两种计时跨过 1 小时分界','Clocks differ at the 1 h boundary');
      content+=button('tr-timeinfo',text+icon('next'),'','time-caution');
    }
    if(r.partial)content+='<p class="err-note">'+t('用量字段不完整，缺失值显示为横线。本次不计价，也不据此判断缓存重写。','Usage fields are missing. Dashes mark gaps. This call is excluded from pricing and rewrite detection.')+'</p>';
    if(r.conflict)content+=`<p class="err-note">${t('时长细分与总写入冲突，只使用总量。','TTL counts conflict with total writes. Only the total is used.')}</p>`;
    const loc=esc(data.meta.files[r.file])+':'+r.line;
    origin=`<div class="source-bar">
      <details class="raw-usage" ${rawOpen?'open':''}>
        <summary title="${loc} · message.usage">${icon('next')}<code id="trace-source">${loc}</code></summary>
        <div class="source-sheet">
          <div class="raw-title"><strong>message.usage</strong><span>#${i+1}</span></div>
          <p class="source-time">${E.date(r.usageTime)}　${stampUTC(r.usageTime)} UTC</p>
          <dl>${raw.map(([key,v])=>item(key,n(v))).join('')||'<div class="none-trace">—</div>'}</dl>
        </div>
      </details>
      ${iButton('copy-trace-source','copy',t('复制文件名与行号','Copy file and line'))}
      ${traceButton('note','share',t('复制诊断摘要…','Copy diagnostic note…'))}
    </div>`;
  }else if(whole){
    const ids=tr.inRangeIDs.map(i=>tr.rows[i]),aggs=E.aggregate(ids);
    const labels=aggs.models.map(nameOf).join(', ');
    const sessionName=esc(sessionMap.get(tr.sid));
    content+=`<div class="inspect-identity"><strong>${esc(tr.project)}</strong><span>${tr.sid}</span></div>
     <dl class="properties">
      ${item(t('日期','Date'),E.date(tr.first))}
      ${item(t('开始','Start'),time(tr.first+(tr.range?.a||0))+' UTC','tnum')}
      ${item(t('跨度','Span'),elapsed(tr.range?tr.range.b-tr.range.a:tr.last-tr.first,true),'tnum')}
      ${item(t('调用','Calls'),n(all.calls))}
      ${item(t('子代理','Agents'),n(aggs.agents))}
      ${item(t('模型','Models'),labels||'—')}
     </dl>`;
    content+=section(t('用量','Usage'),`<table class="inspect-diff"><thead><tr><th>Tokens</th><th>${t('主会话','Main')}</th><th>${t('子代理','Agents')}</th></tr></thead><tbody>
      ${['i','r','w','o'].map(k=>`<tr><td>${idName(k)}</td><td>${n(aggs.main[k])}</td><td>${n(aggs.sub[k])}</td></tr>`).join('')}</tbody></table>
      <dl>${item(t('疑似重写','Possible rewrites'),n(all.rewrites)+t(' 次',''))}
      ${item(t('API 参考价','List value'),rangeMoney(all),'tnum')}</dl>`);
    content+=section(t('本地会话 ID','Local session ID'),`<div class="logloc"><code id="trace-id">${sessionName}</code>${iButton('copy-trace-id','copy',t('复制会话 ID','Copy session ID'))}</div>`);
    content+=`<div class="scope-link">${button('tr-sim',t('按此会话试算','Model this session')+icon('next'),'','inspect-link')}</div>`;
  }else content+=`<div class="none-trace">${t('选择一次调用查看详细信息。','Select a call to inspect it.')}</div>`;
  if(whole&&using.length){
    content+='<div class="share-note">'+button('tr-note',t('复制诊断摘要…','Copy diagnostic note…'),'share','inspect-link')+'</div>';
  }
  const pane=$('#inspector');
  pane.innerHTML=`<div class="inspect-head">${icon('panel')}<b>${t('检查器','Inspector')}</b><div class="inspect-tab">
     ${button('tr-tab-call',t('调用','Call'),'','',`aria-pressed="${!whole}"`)}
     ${button('tr-tab-session',source,'','',`aria-pressed="${whole}"`)}</div>
     ${traceButton('hide','x',t('关闭检查器','Hide inspector'))}</div>
      <div class="inspect-body">${content}</div>${origin}`;
  pane.querySelector('.raw-usage')?.addEventListener('toggle',e=>{
    const body=pane.querySelector('.inspect-body');
    if(body)body.inert=!!e.currentTarget.open;
  });
  if(preserve&&pane.dataset.tab===tr.inspect) $('.inspect-body').scrollTop=oldPosition;
  pane.dataset.tab=tr.inspect;
}
function renderTrace(){
  setBenchSize();renderLibrary(true);drawTimeline(true);detailTools();callsTable();inspector();
  $('#tracks').addEventListener('scroll',hidePreview,{passive:true});
}
function reloadTrace(){
  if(!tr||page!=='trace')return;
  drawNav();root.innerHTML=tracePane();renderTrace();
}
const floatingInspect=()=>matchMedia('(max-width: 879px)').matches;
function visibleInspector(on){
  const mobile=floatingInspect();
  if(on){studio.drawer=false;if(studio.focus)toggleFocus(false);}
  if(!mobile)showInspector=on;
  $('#bench').classList.toggle('slide-on',mobile&&on);
  setBenchSize();drawTimeline();hidePreview();
  if(on&&mobile)$('#inspector').querySelector('[data-action="tr-hide"]')?.focus({preventScroll:true});
}
function setView(length,center,anchor=.5){
  length=clamp(length,Math.min(500,tr.span),tr.span);
  const a=clamp(center-length*anchor,0,tr.span-length);
  tr.view={a,b:a+length};
}
function selectCall(id,fromList=false,reveal=true,scroll=true){
  if(!tr.rows[id])return;
  tr.choice=id;tr.inspect='call';
  const ms=timeAt(id);
  if(!inView(ms))setView(tr.view.b-tr.view.a,ms);
  if(!inRange(ms)){tr.range=null;tr.scope='all';}
  if(tr.scope!=='all'&&!tr.rendered.includes(id))tr.scope='all';
  hidePreview();
  drawTimeline(scroll);detailTools();callsTable(!fromList);inspector();
  if(reveal&&(floatingInspect()?!$('#bench').classList.contains('slide-on'):!showInspector))visibleInspector(true);
}
function applySelection(){
  const ids=orderRows();
  tr.start=0;
  if(!ids.includes(tr.choice))tr.choice=ids[0]??-1;
  tr.inspect=tr.choice<0||tr.range?'session':'call';
  hidePreview();drawTimeline(true);detailTools();callsTable();inspector();
}
function changeScope(name){
  tr.scope=name;applySelection();
}
function traceAction(cmd,el){
  if(page!=='trace'||!tr)return;
  if(studioAction(cmd))return;
  if(cmd==='note')return traceNote();
  if(cmd==='timeinfo')return clockDetail();
  if(cmd==='inspect')return visibleInspector(floatingInspect()?!$('#bench').classList.contains('slide-on'):!showInspector);
  if(cmd==='hide'){visibleInspector(false);$('[data-action=tr-inspect]').focus({preventScroll:true});return;}
  if(cmd==='sim'){
    cacheSession=tr.sid;jump('cache');return;
  }

  if(cmd==='prev'||cmd==='next'){
    const index=traceIndex.findIndex(x=>x.sid===tr.sid)+(cmd==='prev'?-1:1);
    if(traceIndex[index]){prepareTrace(traceIndex[index].sid);reloadTrace();}
    return;
  }
  if(cmd==='backpage'||cmd==='nextpage'){
    tr.start+=cmd==='backpage'?-300:300;
    callsTable(false);$('#call-list').scrollTop=0;return;
  }
  const [verb,key]=cmd.split('-');
  if(verb==='tab'){
    tr.inspect=key;drawTimeline();inspector();return;
  }
  if(verb==='sort'){
    tr.asc=key===tr.sort?!tr.asc:['t','aid','model'].includes(key);
    tr.sort=key;tr.start=0;
    callsTable(false);$('#call-list').scrollTop=0;return;
  }
  if(verb==='lane'){
    studio.display='list';changeScope(tr.scope===key?'all':key);return;
  }
  if(['call','row','select'].includes(verb)){
    selectCall(Number(key),verb==='row',true,verb!=='call');return;
  }
  if(cmd==='following'||cmd==='previous'){
    const ids=tr.pauses,found=cmd==='following'?ids.find(i=>i>tr.choice)??ids[0]:ids.findLast(i=>i<tr.choice)??ids.at(-1);
    if(found!=null)selectCall(found,false,false);
    return;
  }
  if(cmd==='more'||cmd==='less'){
    const center=tr.choice<0||!inView(timeAt(tr.choice))?(tr.view.a+tr.view.b)/2:timeAt(tr.choice);
    setView((tr.view.b-tr.view.a)*(cmd==='more'?.5:2),center);drawTimeline();return;
  }
  if(cmd==='zoom'&&tr.range){
    const {a,b}=tr.range;setView(b-a,(b+a)/2);drawTimeline();return;
  }
  if(cmd==='fit'||cmd==='deselect'||cmd==='reset'){
    if(cmd!=='deselect')tr.view={...tr.home};
    tr.range=null;if(cmd==='reset')tr.scope='all';
    drawTimeline();applySelection();return;
  }
}


let cacheSession='', suppressClick=false;
const cacheScope=()=>cacheSession?data.rows.filter(v=>v.sid===cacheSession):c.b;
const actorKind=r=>agentMap.get(r.aid)?.kind||'';
let cacheSelection=[];
const cacheRows=()=>cacheSelection;
const hidePreview=()=>{const h=$('#call-preview');if(h)h.hidden=true;};
function previewPoint(point){
  if(!tr||drag||floatingInspect())return;
  const i=Number(point.dataset.point), r=tr.rows[i], tip=$('#call-preview');
  if(!r||!tip)return;
  const a=point.getBoundingClientRect(),pane=$('.instrument').getBoundingClientRect();
  tip.innerHTML=`<b>${rowLabel(r)}　${elapsed(timeAt(i),true)}</b>
    <span>${t('读取','Read')} ${readVal(r,'r')}　${t('写入','Write')} ${readVal(r,'w')}</span>
    ${r.replyGap!=null?`<span>${t('请求间隔','Req. gap')} ${clockDuration(r.interval,r.estimated)}　${t('回复间隔','Reply gap')} ${clockDuration(r.replyGap)}</span>`:''}`;
  tip.hidden=false;
  tip.style.left=clamp(a.right-pane.left+6,6,pane.width-tip.offsetWidth-7)+'px';
  tip.style.top=(a.y-pane.y>tip.offsetHeight+7?a.y-pane.y-tip.offsetHeight-5:a.bottom-pane.y+6)+'px';
}
function jumpTrace(row){
  closeModal();prepareTrace(row.sid,row);jump('trace');
  if(floatingInspect())visibleInspector(true);
}
function nearestCall(ids,ms){
  if(!ids.length)return -1;
  let lo=0,hi=ids.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(timeAt(ids[mid])<ms)lo=mid+1;else hi=mid;}
  const first=ids[lo]??ids.at(-1), last=ids[lo-1]??ids[0];
  return Math.abs(timeAt(first)-ms)<Math.abs(timeAt(last)-ms)?first:last;
}
function setSize(kind,amt){
  if(kind==='y'){
    fraction=clamp(amt,.23,.80);
    $('#trace-divide').setAttribute('aria-valuenow',String(Math.round(fraction*100)));
  }else{
    inspectorWidth=clamp(Math.round(amt),246,Math.min(460,Math.max(246,innerWidth*.37)));
    $('#side-divide').setAttribute('aria-valuenow',String(inspectorWidth));
  }
  setBenchSize();cancelAnimationFrame(reflowToken);
  reflowToken=requestAnimationFrame(()=>drawTimeline(false));
}

// A session-wide histogram stays fixed as the local scale changes. This row lives outside
// the redrawn ruler so an active pointer does not lose capture while dragging the viewport.
function syncNavigator(zoomed,current){
  const dock=$('#trace-navigator');
  dock.hidden=!zoomed;
  if(!zoomed)return;
  const slider=$('#trace-viewport'),strip=$('#trace-strip');
  if(!tr.mini || !strip.childElementCount){
    const bins=new Float64Array(220);
    tr.rows.forEach(row=>{
      const k=Math.min(bins.length-1,Math.floor((row.t-tr.first)/tr.span*bins.length));
      bins[k]+=row.w;
    });
    if(!bins.some(Number))tr.rows.forEach(row=>{
      const k=Math.min(bins.length-1,Math.floor((row.t-tr.first)/tr.span*bins.length));bins[k]++;
    });
    const max=Math.max(1,...bins);
    tr.mini=Array.from(bins,(v,i)=>{
      if(!v)return '';
      const y=15-Math.max(1,14*v/max);
      return `<path d="M${i*3} ${y}v${15-y}h2.5V${y}z"/>`;
    }).join('');
    strip.innerHTML=tr.mini;
  }
  const a=tr.view.a,b=tr.view.b;

  const bar=slider.parentElement;
  const label=elapsed(a,true)+' – '+elapsed(b,true);
  const l=100*a/tr.span,r=100*b/tr.span;
  bar.style.setProperty('--from',l+'%');
  bar.style.setProperty('--to',r+'%');
  bar.style.setProperty('--now',current<0?'-4px':(100*timeAt(current)/tr.span)+'%');
  slider.setAttribute('aria-valuenow',String(Math.round(1000*a/(tr.span-(b-a)))/10));
  slider.setAttribute('aria-valuetext',label);
  slider.title=t('拖动平移，点空白跳转。','Drag to pan, click to jump. ')+label;
  const size=$('#trace-extent');
  size.textContent=elapsed(b-a,(b-a)<10000);
  size.title=label;

}
function moveViewport(start){
  if(!tr||page!=='trace'||tr.span-(tr.view.b-tr.view.a)<1)return;
  const size=tr.view.b-tr.view.a, a=clamp(start,0,tr.span-size);
  tr.view={a,b:a+size};
  hidePreview();
  cancelAnimationFrame(reflowToken);
  reflowToken=requestAnimationFrame(()=>drawTimeline(false));
}
function panWithPointer(e){
  const x=clamp((e.clientX-drag.rect.left)/drag.rect.width,0,1);
  moveViewport(x*tr.span-drag.offset);
}
document.addEventListener('wheel',e=>{
  if(page!=='trace'||!tr||dialog.open||drag||e.ctrlKey||e.metaKey)return;
  const canvas=e.target.closest('[data-scale],#trace-navigator');
  if(!canvas)return;
  const box=canvas.getBoundingClientRect();
  const size=tr.view.b-tr.view.a;
  const unit=e.deltaMode===1?16:e.deltaMode===2?box.width:1;
  if(e.altKey&&e.deltaY&&canvas.hasAttribute('data-scale')){
    e.preventDefault();
    const anchor=clamp((e.clientX-box.left)/box.width,0,1);
    setView(size*Math.exp(clamp(e.deltaY*unit*.004,-1,1)),tr.view.a+size*anchor,anchor);
    hidePreview();cancelAnimationFrame(reflowToken);
    reflowToken=requestAnimationFrame(()=>drawTimeline(false));
    return;
  }
  if(size>=tr.span-1)return;
  const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.shiftKey?e.deltaY:0;
  if(!d)return;
  e.preventDefault();
  moveViewport(tr.view.a+d*unit*size/Math.max(30,box.width));
},{passive:false});


const dragTime=(e,d)=>clamp((e.clientX-d.rect.left)/d.rect.width,0,1)*(d.view.b-d.view.a)+d.view.a;
document.addEventListener('pointerdown',e=>{
  if(page!=='trace'||!tr||dialog.open||e.button!==0)return;
  hidePreview();
  const bar=e.target.closest('.mini-scroll');
  if(bar){
    const slider=$('#trace-viewport'),rect=bar.getBoundingClientRect();
    const hit=e.target.closest('#trace-viewport');
    const offset=hit?(e.clientX-rect.left)/rect.width*tr.span-tr.view.a:(tr.view.b-tr.view.a)/2;
    drag={kind:'navigator',el:bar,id:e.pointerId,rect,offset};
    e.preventDefault();bar.setPointerCapture(e.pointerId);bar.classList.add('is-sizing');
    slider.focus({preventScroll:true});panWithPointer(e);return;
  }
  const el=e.target.closest('[data-scale],#trace-divide,#side-divide');
  if(!el)return;
  const kind=el.id==='trace-divide'?'y':el.id==='side-divide'?'x':studio.mode==='pan'?'pan':'selection';
  if(kind==='y'&&studio.focus)return;
  drag={kind,el,id:e.pointerId,rect:el.getBoundingClientRect(),x:e.clientX,y:e.clientY,view:{...tr.view},did:false,point:e.target.closest('[data-point]')};
  if(kind!=='selection'){
    e.preventDefault();if(kind==='pan')drag.el=$('.instrument');
    drag.el.setPointerCapture(e.pointerId);if(kind!=='pan')drag.el.classList.add('is-sizing');
    document.body.style.cursor=kind==='y'?'row-resize':kind==='pan'?'grabbing':'col-resize';
  }
});
document.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!tr||page!=='trace')return;
  if(drag.kind==='navigator'){panWithPointer(e);return;}
  if(drag.kind==='pan'){
    drag.did=true;
    moveViewport(drag.view.a-(e.clientX-drag.x)/drag.rect.width*(drag.view.b-drag.view.a));return;
  }
  const box=$('#bench').getBoundingClientRect();
  if(drag.kind==='y'){setSize('y',(e.clientY-box.top)/box.height);return;}
  if(drag.kind==='x'){setSize('x',box.right-e.clientX);return;}
  if(!drag.did&&Math.abs(e.clientX-drag.x)<4)return;
  if(!drag.did){drag.did=true;drag.el.setPointerCapture(e.pointerId);}
  const a=dragTime({clientX:drag.x},drag),b=dragTime(e,drag);
  const from=Math.min(a,b),to=Math.max(a,b);
  $$('.canvas-lines').forEach(el=>{
    let box=el.querySelector('.temp-select');
    if(!box){box=document.createElement('div');box.className='temp-select';el.appendChild(box);}
    box.style.left=viewX(from)+'%';box.style.width=(viewX(to)-viewX(from))+'%';
  });
});
function endPointer(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.kind==='navigator'&&e.type!=='pointercancel'&&tr&&page==='trace')panWithPointer(e);
  const d=drag;drag=null;document.body.style.cursor='';
  d.el.classList.remove('is-sizing');$$('.temp-select').forEach(n=>n.remove());
  if(d.kind==='pan'&&d.did){suppressClick=true;setTimeout(()=>suppressClick=false,100);}
  if(d.kind!=='selection'||e.type==='pointercancel'||page!=='trace'||!tr)return;
  const a=dragTime({clientX:d.x},d),b=dragTime(e,d);
  if(d.did){
    suppressClick=true;setTimeout(()=>suppressClick=false,100);
    if(Math.abs(b-a)<1)return;
    tr.range={a:Math.min(a,b),b:Math.max(a,b)};
    tr.scope='all';drawTimeline();applySelection();
    return;
  }
  if(!d.point){
    const lane=tr.lanes[Number(d.el.dataset.lane)];
    const ids=lane?.ids||tr.rows.map((_,i)=>i);
    const id=nearestCall(ids,b);
    if(id!==-1)selectCall(id,false,false);
  }
}
for(const key of ['pointerup','pointercancel'])document.addEventListener(key,endPointer);
document.addEventListener('click',e=>{
  if(suppressClick&&e.target.closest('.instrument')){e.stopImmediatePropagation();e.preventDefault();suppressClick=false;return;}
  if(page==='trace'&&floatingInspect()&&$('#bench')?.classList.contains('slide-on')&&e.target.closest('.slide-on')&&!e.target.closest('#inspector')){e.stopImmediatePropagation();visibleInspector(false);}
},true);
document.addEventListener('change',e=>{
  if(e.target.id==='trace-session'){prepareTrace(e.target.value);reloadTrace();}
});
document.addEventListener('dblclick',e=>{
  if(page==='trace'&&e.target.closest('[data-scale]')&&!e.target.closest('[data-point]'))traceAction('fit');
});
document.addEventListener('pointerover',e=>{
  const el=e.target.closest('[data-point]');if(el)previewPoint(el);
});
document.addEventListener('pointerout',e=>{if(e.target.closest('[data-point]'))hidePreview();});
document.addEventListener('keydown',e=>{
  if(page!=='trace'||!tr||dialog.open||e.metaKey||e.altKey||e.ctrlKey||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
  const k=e.key;
  if(k==='Escape'){
    const raw=$('#inspector .raw-usage[open]');
    if(raw){raw.open=false;raw.querySelector('summary')?.focus({preventScroll:true});return;}
    if($('#bench').classList.contains('slide-on'))visibleInspector(false);
    else if(tr.range||tr.scope!=='all')traceAction('reset');
    else traceAction('fit');
    return;
  }
  if(e.target.id==='trace-viewport'){
    const size=tr.view.b-tr.view.a;
    const delta={ArrowLeft:-.1,ArrowUp:-.1,ArrowRight:.1,ArrowDown:.1,PageUp:-.9,PageDown:.9};
    if(k==='Home'||k==='End'||Object.hasOwn(delta,k)){
      e.preventDefault();
      moveViewport(k==='Home'?0:k==='End'?tr.span:tr.view.a+delta[k]*size);return;
    }
  }
  if(e.target.id==='trace-divide'&&['ArrowUp','ArrowDown'].includes(k)){
    e.preventDefault();setSize('y',fraction+(k==='ArrowUp'?-.04:.04));return;
  }
  if(e.target.id==='side-divide'&&['ArrowLeft','ArrowRight'].includes(k)){
    e.preventDefault();setSize('x',inspectorWidth+(k==='ArrowLeft'?12:-12));return;
  }
  if(['=','+','-','0'].includes(k)){
    e.preventDefault();traceAction(k==='0'?'fit':k==='-'?'less':'more');return;
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))return;
  if(e.target.closest('.inspect-body')&&['ArrowUp','ArrowDown'].includes(k))return;
  e.preventDefault();
  const back=k==='ArrowLeft'||k==='ArrowUp', tabular=['ArrowUp','ArrowDown'].includes(k);
  if(e.shiftKey){traceAction(back?'previous':'following');return;}
  const ids=tabular?tr.rendered:traceScopeIDs();
  const next=ids[clamp(ids.indexOf(tr.choice)+(back?-1:1),0,ids.length-1)];
  if(next==null)return;
  selectCall(next,false,false);
  if(e.target.id==='scope-plot')return;
  const focus=tabular&&studio.display==='list'?$('.hot .time-code'):$('.chosen.call-mark');
  focus?.focus({preventScroll:true});
});
