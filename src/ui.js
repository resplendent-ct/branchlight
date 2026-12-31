
'use strict';
const E=window.BranchEngine, R=window.BranchReport;
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const root=$('#app'), dialog=$('#dialog');
const icons={
  home:'M3 3v18h18M8 16V9m5 7V4m5 12v-5',
  layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  shield:'M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6zM8.5 12l2.5 2.5 4.5-5',
  cache:'M20 6c0 2-3.6 3.5-8 3.5S4 8 4 6s3.6-3.5 8-3.5S20 4 20 6ZM4 6v12c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5V6M4 12c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.83c-.9.38-1 1.17-1 2.17M12 17h.01',
  lock:'M7 10V7a5 5 0 1 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM12 14v3',
  folder:'M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v2M3 7v11a2 2 0 0 0 2 2h14l3-10H6l-3 9',
  up:'M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  down:'M12 3v13m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  file:'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10L13 3v7h7M8 14h8M8 17h5',
  swap:'M3 8h17l-4-4M21 16H4l4 4',
  chev:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  branch:'M6 5a2.5 2.5 0 1 1 0 .01M6 19a2.5 2.5 0 1 1 0 .01M18 5a2.5 2.5 0 1 1 0 .01M6 7.5v9M18 7.5c0 7-12 3-12 9',
  write:'M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-5M16 4l4 4M9 15l1-4 8-8a2.8 2.8 0 0 1 4 4l-8 8-5 1z',
  read:'M12 6C9 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Zm0 0v15',
  coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM15.5 8H11a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H8.5M12 6v2m0 8v2',
  check:'m5 12 4 4L19 6',
  tick:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-14 0 3 3 5-6',
  x:'M6 6l12 12M6 18 18 6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9h.01',
  people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM17 3a4 4 0 0 1 0 8m1 3a5 5 0 0 1 4 5v2',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5 6 6',
  copy:'M10 8h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2',
  filter:'M4 6h16M7 12h10m-7 6h4',
  minus:'M5 12h14',rise:'M12 19V5m-6 6 6-6 6 6',fall:'M12 5v14m-6-6 6 6 6-6',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c5 4 5 16 0 20-5-4-5-16 0-20Z',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  warn:'M10.4 4a1.8 1.8 0 0 1 3.2 0L22 19a1.4 1.4 0 0 1-1.2 2H3.2A1.4 1.4 0 0 1 2 19ZM12 9v5m0 3h.01',
  beaker:'M8 3h8m-6 0v7l-6 9a1.3 1.3 0 0 0 1 2h14a1.3 1.3 0 0 0 1-2l-6-9V3M8 14h8',
  back:'M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5M12 7v5l3 2'
};
const icon=(k,cls='')=>`<svg class="ico ${cls}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]||icons.info}"/></svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let lang='zh', page='trace', metric='w',demo=true, data=demoData(E), s=E.defaults(data), c=E.compare(data,s);
let sessionFilter='all', group='B', query='', sortedBy='', descending=true, index=0, focusSID='', actor='', actorPage=0;
let pop='', worker=null, workerUrl=null, loadTicket=0, cachedBuckets=[], teamFiles=[], runPolicy={prompt:3,session:8,workflow:true,observe:true}, reuse=75;
let timer=null, dragging=0, projectMap, sessionMap, agentMap;
const t=(zh,en)=>lang==='zh'?zh:en;
const idName=k=>({w:t('缓存写入','Cache writes'),r:t('缓存读取','Cache reads'),i:t('未缓存输入','Uncached input'),o:t('输出','Output'),calls:t('模型调用','Model calls'),usd:t('API 参考价','API estimate')})[k];
const n=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:1});
const money=x=>x>0&&x<.01?'<$0.01':'$'+x.toFixed(2);
const short=(v,d=2)=>{
  if(v==null||!Number.isFinite(v))return '—';
  const x=Math.abs(v),[scale,unit]=x>=1e9?[1e9,'B']:x>=1e6?[1e6,'M']:x>=1000?[1000,'K']:[1,''];
  return (scale===1?n(v):String(+(v/scale).toFixed(d)))+unit;
};
const amount=(v,k=metric)=>v===null?'—':k==='usd'?money(v):short(v);
const calc=(g,k=metric)=>k==='usd'&&(!g.priced)?null:g[k];
const fmtGroup=(g,k=metric)=>amount(calc(g,k),k);
const pct=(v,d=1)=>!Number.isFinite(v)?'—':(v*100).toFixed(d).replace(/\.0$/,'')+'%';
const delta=(a,b)=>!a||b===null?null:(b-a)/a;
const dt=day=>day?day.slice(5).replace('-','/'):'—';
const time=ms=>new Date(ms).toISOString().slice(11,19);
const duration=ms=>ms<60000?t('小于 1 分钟','<1 min'):n(Math.round(ms/60000))+t(' 分钟',' min');
const button=(action,label,ico='',cls='btn',extra='')=>`<button type="button" data-action="${action}" class="${cls}" ${extra}>${ico?icon(ico):''}${label}</button>`;
const link=(action,label,ic='arrow')=>button(action,label+(ic?icon(ic):''),'','link');
const iButton=(action,ic,title,extra='')=>button(action,'',ic,action==='swap'?'iconbtn swap':'iconbtn',`aria-label="${esc(title)}" title="${esc(title)}" ${extra}`);
const tag=(label,type='')=>`<span class="tag ${type}">${label}</span>`;
const dot=(label,orange=false)=>`<span class="dot-label"><i class="dot ${orange?'amber':''}"></i>${label}</span>`;
const labelAB=(a)=>`<span class="circle ${a==='A'?'':'b'}">${a}</span>`;
const miniStat=(label,value)=>`<div><div class="label">${label}</div><div class="num">${value}</div></div>`;
const nameOf=(s)=>esc(E.displayModel(s));
const paired=()=>s.mode!=='all';
function onData(){
  initConsole();cacheView='gaps';resetTTL();loggedOnly=false;cacheReturn=null;cacheSelection=[];cacheKind=cacheTrack='';cacheStart=guardPage=0;cacheMode='suspect';flagView='hits';
  tr=null;traceIndex=null;cacheSession='';drag=null;
  sessionMap=new Map(data.meta.sessions.map(x=>[x.id,x.local]));
  projectMap=new Map(data.meta.projects.map(x=>[x.id,x.local]));
  agentMap=new Map(data.meta.agents.map(x=>[x.id,x]));
}
function choose(id,label,opts,value,pre='',cl=''){
  return `<label class="selectbox ${pre?'':'no-pre'} ${cl}">${pre?`<span class="pre">${pre}</span>`:''}<select data-field="${id}" aria-label="${esc(label)}">${opts.map(([val,title])=>`<option value="${esc(val)}" ${val===value?'selected':''}>${esc(title)}</option>`).join('')}</select>${icon('chev','down')}</label>`;
}
function segment(key,opts,value){
  return `<div class="seg">${opts.map(([v,l,off])=>button(key+'-'+v,l,'','',`aria-pressed="${value===v}" ${off?'disabled':''}`)).join('')}</div>`;
}
function change(value){
  if(value===null)return '';
  const flat=Math.abs(value)<.0005;
  return `<span class="change ${flat?'flat':value<0?'down':''}">${flat?'0%':(value>0?'+':'−')+pct(Math.abs(value),Math.abs(value)>=1?0:1)}</span>`;
}
function cohortLabel(which){
  const a=which==='A';
  if(s.mode==='version')return 'v'+(a?s.a:s.b);
  if(s.mode==='date')return a?dt(s.a0)+' – '+dt(s.a1):dt(s.b0)+' – '+dt(s.b1);
  return t('全部记录','All records');
}
function filters(){
  const vs=data.versions.filter(x=>x!=='?').map(x=>[x,'v'+x]);
  const datebox=k=>`<span class="datebox">${labelAB(k.toUpperCase())}${['0','1'].map(j=>`<input type="date" data-field="${k+j}" aria-label="${k.toUpperCase()} ${j==='0'?t('开始日','start'):t('结束日','end')}" value="${s[k+j]}" min="2000-01-01" max="2099-12-31">`).join('<span class="muted">–</span>')}</span>`;
  return `<section class="filters" aria-label="${t('筛选','Filters')}">
  <div class="filter-in">${segment('mode',[['version',t('按版本','Version'),vs.length<2],['date',t('按日期','Dates'),data.days.length<2],['all',t('全部','All')]],s.mode)}
  ${s.mode==='version'?choose('a',t('基准版本','Baseline version'),vs,s.a,labelAB('A'))+iButton('swap','swap',t('交换对比组','Swap groups'))+choose('b',t('观察版本','Target version'),vs,s.b,labelAB('B')):s.mode==='date'?datebox('a')+datebox('b'):''}</div>
  <div class="filter-in">
  ${choose('project',t('项目','Project'),[['',t('全部项目','All projects')],...data.meta.projects.map(x=>[x.id,x.local+' · '+x.id])],s.project,icon('folder'))}
  ${choose('model',t('模型','Model'),[['',t('全部模型','All models')],...data.models.map(x=>[x,E.displayModel(x)])],s.model,icon('cube'))}
  ${s.project||s.model?iButton('reset','back',t('重置筛选','Reset filters')):''}</div></section>`;
}



let selectedBin=null,homeGroup='B';
const chartColor={main:'var(--main)',sub:'var(--subagent)'};
const appearanceQuery=matchMedia('(prefers-color-scheme: dark)');
let appearanceMode='system';
function setAppearance(value){
  if(!['light','dark','system'].includes(value))return;
  appearanceMode=value;
  document.documentElement.dataset.appearance=value;
  document.documentElement.classList.toggle('night',value==='system'?appearanceQuery.matches:value==='dark');
  if($('#skin-select'))$('#skin-select').value=value;
}
appearanceQuery.addEventListener('change',()=>{if(appearanceMode==='system')setAppearance('system');});
setAppearance('dark');
document.addEventListener('change',e=>{if(e.target.id==='skin-select')setAppearance(e.target.value);});
function skinControl(){
  const entries=[['system',t('跟随系统','System')],['light',t('浅色','Light')],['dark',t('深色','Dark')]];
  return `<label class="skin-line"><span>${t('窗口外观','Appearance')}</span><select id="skin-select" class="skin-select">${entries.map(([v,label])=>`<option value="${v}" ${appearanceMode===v?'selected':''}>${label}</option>`).join('')}</select></label>`;
}
/* TRACE_CONTROLLER */

function qualityBox(){
  if(demo||page==='team')return '';
  const q=data.stats,bad=q.bad+q.invalidTime+q.noUsage+q.partial+q.oversize+q.inconsistent;
  const missing=q.sideOnly+q.mainWithUnlinked;
  const status=[`${n(q.readFiles)} / ${n(q.files)} ${t('份有效日志','usable logs')}`,t(`合并 ${n(q.duplicates)} 条重复记录`,`${n(q.duplicates)} duplicate rows merged`)];
  if(missing)status.push(t(`${n(missing)} 个会话可能缺少主记录或子代理日志`,`${n(missing)} sessions may be missing companion logs`));
  if(bad)status.push(t(`${n(bad)} 条记录需核对`,`${n(bad)} records to review`));
  if(q.unkeyed)status.push(t(`${n(q.unkeyed)} 条记录缺调用 ID`,`${n(q.unkeyed)} rows missing call IDs`));
  if(!data.rows.some(r=>r.aid)&&!missing)status.push(t('未发现子代理日志','No subagent records found'));
  return `<div class="checkline ${bad||missing||q.unkeyed?'warn':''}">${icon(bad||missing||q.unkeyed?'warn':'tick')}<p>${status.join(' · ')}</p>${link('quality',t('详情','Details'),'')}${link('clear',t('清除','Clear'),'')}</div>`;
}

const hasPair=()=>paired()&&!!c.a.length;
function stats(){
  const a=c.A.total,b=c.B.total,two=hasPair();
  const row=k=>{
    const low=calc(a,k),high=calc(b,k);
    const partial=g=>k==='usd'&&(g.priced!==g.calls||g.upper-g.usd>.00001);
    const d=(!two||partial(a)||partial(b))?null:delta(low,high);
    const value=(v,r)=>amount(v,k)+(partial(r)?'*':'');
    const label=idName(k);
    return `<button type="button" class="measure" data-action="metric-${k}" aria-pressed="${metric===k}" title="${esc(label)} · ${k==='usd'?rangeMoney(b):n(b[k])}">
      <span>${label}</span><span class="prior">${two?value(low,a):'—'}</span><span class="metric-value">${value(high,b)}</span><span>${change(d)||'—'}</span></button>`;
  };
  return `<section class="metrics" aria-label="${t('选择图表指标','Select a chart metric')}">
    <div class="measure names"><span>${t('指标','Metric')}</span><span>${two?'A '+t('基准','Base'):'A'}</span><span>${paired()?'B '+t('观察','Target'):t('合计','Total')}</span><span>${t('变化','Change')}</span></div>
    ${['w','r','i','o','calls','usd'].map(row).join('')}
    <div class="measure-foot"><span>${t('API 参考价非账单','List price only')}</span>${link('breakdown',t('变化分解','Breakdown'),'next')}</div></section>`;
}
const metricHeading=()=>idName(metric)+(metric==='calls'?'':` <span class="unit">${metric==='usd'?'USD':'tokens'}</span>`);
function chartPanel(){
  return `<section class="chart"><div class="spread wrap"><h2>${metricHeading()}</h2>
    <div class="legend">${dot(t('主会话','Main'))}${dot(t('子代理','Subagents'),true)}</div></div>
    <div id="plot" class="plot"></div>
    <div class="chart-foot"><span><span id="bin-label"></span> · UTC</span><span>${t('点击柱形筛选会话','Click a bar to filter sessions')}</span></div></section>`;
}
const niceMax=val=>{
  if(!val||val<=0)return 4;
  const step=10**Math.floor(Math.log10(val/4));
  return ([1,1.25,1.5,2,2.5,3,4,5,6,7.5,8,10].find(x=>x*step*4>=val)||10)*4*step;
};
function buckets(rows,width,label){
  if(!rows.length)return [];
  const a=rows[0].t,z=rows.at(-1).t;
  const groups=paired()&&c.a.length?[c.a,c.b]:[c.b];
  const hours=groups.every(g=>g.length&&E.date(g[0].t)===E.date(g.at(-1).t)), unit=hours?3600000:E.DAY;
  const start=Math.floor(a/unit),diff=Math.floor(z/unit)-start+1;
  const maxSpan=Math.max(...groups.map(g=>Math.floor(g.at(-1).t/unit)-Math.floor(g[0].t/unit)+1));
  const stride=Math.max(1,Math.ceil(maxSpan/(groups.length===1?28:14)));
  if($('#bin-label'))$('#bin-label').textContent=t('每格 '+stride+(hours?' 小时':' 天'),stride+(hours?'h':'d')+' per bar');
  const bins=Array.from({length:Math.ceil(diff/stride)},(_,i)=>{
    const f=(start+i*stride)*unit,l=(start+Math.min(diff,(i+1)*stride))*unit-1;
    const shortLabel=hours?time(f).slice(0,5):dt(E.date(f));
    const full=hours?E.date(f)+' '+shortLabel+' – '+time(l).slice(0,5):E.date(f)+(E.date(f)!==E.date(l)?' – '+E.date(l):'');
    return {f,l,shortLabel,full,main:0,sub:0,mainN:0,subN:0,mainP:0,subP:0,label,count:0,priced:0};
  });
  for(const r of rows){
    const b=bins[Math.floor((Math.floor(r.t/unit)-start)/stride)];
    const role=r.aid?'sub':'main';
    b[role]+=r[metric]||0;b[role+'N']++;b.count++;if(r.usd!==null){b.priced++;b[role+'P']++;}
  }
  return bins;
}
const binAmount=(b,role,exact=false)=>{
  if(metric!=='usd')return exact?n(b[role]):amount(b[role]);
  if(!b[role+'P']&&b[role+'N'])return '—';
  return money(b[role])+(b[role+'P']<b[role+'N']?'*':'');
};

function drawPlot(){
  const target=$('#plot');if(!target)return;
  const w=target.clientWidth,h=target.clientHeight;
  if(w<100||h<100)return;
  const left=metric==='usd'?57:48, right=9, bottom=29, base=h-bottom;
  const both=hasPair()&&c.b.length>0, top=both?44:20, H=base-top,W=w-left-right;
  const gap=both?(w<400?17:26):0, size=(W-gap)/(both?2:1);
  const series=both?[buckets(c.a,size,'A'),buckets(c.b,size,'B')]:[buckets(c.b,size,'B')];
  cachedBuckets=series.flat();
  if(selectedBin)selectedBin=cachedBuckets.find(b=>selectedBin.f===b.f&&selectedBin.label===b.label)||null;
  const max=Math.max(0,...cachedBuckets.map(b=>b.main+b.sub));
  const peak=metric==='calls'?Math.max(4,Math.ceil(niceMax(max)/4)*4):niceMax(max);
  let out='',index=0;
  for(let i=0;i<=4;i++){
    const y=base-i*H/4, price=peak*i/4;
    const axis=metric==='usd'?(price?'$'+(price>=1000?short(price,1):+price.toPrecision(3)):'$0'):short(price,2);
    out+=`<path d="M${left} ${y}H${w-right}" class="${i===0?'xaxis':'guide'}"/><text x="${left-9}" y="${y+3.5}" text-anchor="end">${axis}</text>`;
  }
  if(both){
    const mid=left+size+gap/2;
    out+=`<path d="M${mid} 6V${base}" class="divider"/>`;
  }
  series.forEach((arr,i)=>{
    const unit=size/arr.length, offset=left+i*(size+gap),tag=arr[0]?.label;
    const bw=Math.min(42,Math.max(2,unit*.64)),every=Math.max(1,Math.ceil(40/unit));
    if(both){
      const raw=cohortLabel(tag);
      const label=raw.length*6.3+32>size?(s.mode==='date'?t('日期','Dates'):size<82?'':raw.slice(0,Math.floor((size-35)/6.4))+'…'):raw;
      const sum=fmtGroup(tag==='A'?c.A.total:c.B.total);
      out+=`<text x="${offset+2}" y="17" class="plot-ver"><tspan font-weight="660">${tag}</tspan><tspan dx="8">${esc(label)}</tspan></text>`;
      if(size>=175&&size>label.length*6+sum.length*9+50)out+=`<text x="${offset+size-2}" y="17" text-anchor="end" class="plot-amount">${sum}</text>`;
    }
    arr.forEach((b,k)=>{
      const cx=offset+unit*(k+.5),x=cx-bw/2;
      const m=b.main*H/peak, s=b.sub*H/peak;
      const label=`${b.label}, ${b.full}, ${t('主会话','Main')} ${binAmount(b,'main')}, ${t('子代理','Subagents')} ${binAmount(b,'sub')}`;
      const topBox=(y,height,color,rad)=>height>0?`<path d="M${x} ${y+height}V${y+rad}q0 ${-rad} ${rad} ${-rad}h${bw-2*rad}q${rad} 0 ${rad} ${rad}V${y+height}Z" fill="${color}"/>`:'';
      const pressed=selectedBin===b;
      out+=`<g class="bar ${selectedBin&&!pressed?'faint':''}" data-bar="${index}" data-action="pin-${index++}" role="button" aria-label="${esc(label)}" aria-pressed="${pressed}" tabindex="0">
      <rect class="hoverbg" x="${cx-unit/2+.5}" y="${top-6}" width="${Math.max(1,unit-1)}" height="${H+7}" rx="3"/>
      <g class="shape">${topBox(base-m,m,chartColor.main,s?0:Math.min(m,2,bw/3))}${topBox(base-m-s,s,chartColor.sub,Math.min(s,2,bw/3))}</g>
      <rect x="${cx-unit/2}" y="${top-6}" width="${unit}" height="${H+26}" fill="transparent"/>
      ${k%every===0&&!(i===series.length-1&&arr.length>1&&cx>w-14)?`<text x="${cx}" y="${base+19}" text-anchor="middle">${b.shortLabel}</text>`:''}</g>`;
    });
  });
  target.innerHTML=`<svg role="group" aria-label="${idName(metric)}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
}
function showTip(elem){
  const b=cachedBuckets[Number(elem.dataset.bar)];if(!b)return;
  const tip=$('#tip');
  tip.innerHTML=`<b>${paired()?b.label+' · ':''}${b.full}</b>
    <div class="spread">${dot(t('主会话','Main'))}<b>${binAmount(b,'main',true)}</b></div><div class="spread">${dot(t('子代理','Subagents'),true)}<b>${binAmount(b,'sub',true)}</b></div>
    <div class="spread"><span>${t('模型调用','Calls')}</span><b>${n(b.count)}</b></div>`;
  tip.hidden=false;const rect=elem.getBoundingClientRect();
  tip.style.top=Math.max(5,Math.min(window.innerHeight-tip.offsetHeight-8,rect.top+4))+'px';
  const right=rect.right+4;
  tip.style.left=Math.max(10,right+tip.offsetWidth>innerWidth-12?rect.left-tip.offsetWidth-4:right)+'px';
}

function insight(){
  const {A,B}=c;
  const has=hasPair(),p=B.total[metric]?B.sub[metric]/B.total[metric]:NaN;
  const diff=B.sub[metric]-A.sub[metric],rest=B.main[metric]-A.main[metric];
  const incomplete=metric==='usd'&&[A,B].some(g=>g.total.priced!==g.total.calls||g.total.upper-g.total.usd>.00001);
  let message='';
  if(incomplete){
    message=t(`观察组 ${B.total.priced} / ${B.total.calls} 次调用可计价，图中按低端值显示。`,`Target prices cover ${B.total.priced} of ${B.total.calls} calls. The chart shows the lower estimate.`);
  }else if(!B.total[metric]){
    message=t('当前范围内没有这项用量。','No recorded usage for this metric.');
  }else if(has){
    const isSub=Math.abs(diff)>=Math.abs(rest),count=isSub?diff:rest;
    const role=isSub?t('子代理','Subagents'):t('主会话','Main');
    const ds=amount(Math.abs(count))+(metric==='usd'?'':metric==='calls'?t(' 次',' calls'):' tokens');
    message=count?t(`${role}较基准组${count>0?'增加':'减少'} <b>${ds}</b>`,`${role} · <b>${ds}</b> ${count>0?'more':'less'} than baseline`):t('两组没有变化','No change from baseline');
  }else message=t(`${n(B.agents)} 个子代理，共 ${n(B.sub.calls)} 次调用`,`${n(B.agents)} subagents, ${n(B.sub.calls)} calls`);
  const linkTo=metric==='w'&&B.sub.rewrites?'nav-cache':B.sub.calls?'sub-list':'nav-sessions';
  const subject=metric==='calls'?t('子代理调用占比','Subagent share'):t(`子代理占${idName(metric)}`,'Subagent share');
  return `<div class="finding">
    <span class="finding-ratio">${icon('branch')}${subject} <strong class="hero-num">${pct(p)}</strong></span>
    <span class="finding-detail">${message}</span>
    ${link(linkTo,linkTo==='nav-cache'?t(`${n(B.sub.rewrites)} 次疑似重写`,`${n(B.sub.rewrites)} possible rewrites`):linkTo==='sub-list'?t('查看代理会话','Agent sessions'):t('会话','Sessions'),'next')}
  </div>`;
}
function homeTable(){
  const which=selectedBin?.label||(hasPair()?homeGroup:'B');
  const list=sessionRows(which).sort((a,b)=>b[metric]-a[metric]||b.t-a.t);
  const subtitle=selectedBin?`${which} · ${selectedBin.full} UTC`:paired()?`${which} · ${cohortLabel(which)}`:cohortLabel(which);
  return `<div class="spread focus-head wrap">
    <div class="flex wrap"><h2>${t('会话','Sessions')}<span class="table-count">${n(list.length)}</span></h2>
    ${selectedBin?button('bin-clear',esc(subtitle)+icon('x'),'','op-clear',`title="${t('取消时间筛选','Clear time filter')}"`):
        hasPair()?segment('homegroup',[['A','A '+t('基准组','Baseline')],['B','B '+t('观察组','Target')]],which):''}
    </div>
    <div class="actions">${link('all-sessions',t('查看全部','All sessions'),'next')}</div>
    </div>
    ${list.length?sessionTable(list.slice(0,selectedBin?40:6),true):`<p class="empty-range">${t('这段时间没有调用。点击其他柱形或清除时间筛选。','No calls during this period. Select another bar or clear the time filter.')}</p>`}
    ${selectedBin&&list.length>40?`<p class="note">${t('显示此时段排名前 40 的会话。','Top 40 sessions in this time range.')}</p>`:''}`;
}
function sessionRows(which){
  const source=which==='A'?c.a:c.b;
  const enters=r=>page!=='home'||!selectedBin||(r.t>=selectedBin.f&&r.t<=selectedBin.l);
  const rows=source.filter(enters);
  const all=E.by(rows,r=>r.sid);
  const events=E.by((which==='A'?c.ae:c.be).filter(enters),e=>e.sid);
  return Array.from(all,([sid,rr])=>{
    const sum=E.aggregate(rr),length=rr.at(-1).t-rr[0].t,project=projectMap.get(rr[0].project)||'?';
    const labels=sum.models.map(E.displayModel);
    return {sid,rows:rr,sum,length,project,models:labels,local:sessionMap.get(sid),t:rr[0].t,
      agents:sum.agents,portion:sum.total[metric]?sum.sub[metric]/sum.total[metric]:0,
      launches:events.get(sid)||[],...sum.total};
  });
}
function sessionTable(list,overview){
  const column=(k,title,cls='')=>`<th scope="col" class="${cls}">${overview?title:button('sort-'+k,title+icon(sortedBy===k?(descending?'fall':'rise'):'chev'),'',`sort ${sortedBy===k?'active':''}`)}</th>`;
  const share=t('用量 / 子代理占比','Volume / Agent share');
  const metricName=idName(metric);
  const peak=list.reduce((v,r)=>Math.max(v,r[metric]||0),0);
  return `<div class="scrolltable"><table class="table-main"><thead><tr>${column('project',t('项目 / 会话','Project / Session'))}${column('t',t('首次调用','First call'),'narrow')}${column('models',t('模型','Model'),'secondary')}${column('agents',t('子代理','Agents'),'right')}${metric==='calls'?'':column('calls',t('调用','Calls'),'right optional')}${column('portion',share,'right narrow')}${column(metric,metricName,'right last')}<th class="chev" aria-label="${t('查看','Open')}"></th></tr></thead><tbody>
  ${list.map(row=>{
    const {sid,t:ms,local,agents,models,portion,project}=row;
    const shortID=demo?sid:local.length>=9?local.slice(0,8)+'…':local;
    return `<tr data-open="${sid}"><td><button class="project" data-action="open-${sid}" title="${esc(project)} · ${esc(local)}">${esc(project)}</button>
      <span class="pmark">${esc(shortID)}</span></td>
      <td class="narrow nowrap">${dt(E.date(ms))} <span class="muted">${time(ms).slice(0,5)}</span></td>
      <td class="secondary" title="${esc(models.join(', '))}">${esc(models[0].slice(0,23))} ${models.length>1?tag('+'+(models.length-1),'mini'):''}</td>
      <td class="right">${n(agents)}</td>${metric==='calls'?'':'<td class="right optional">'+n(row.calls)+'</td>'}
      <td class="narrow right"><div class="barcell"><span class="quantity" aria-hidden="true"><span class="track" style="width:${peak?row[metric]/peak*100:0}%"><i style="width:${(1-portion)*100}%"></i></span></span><span class="amount">${row[metric]?pct(portion,0):'—'}</span></div></td>
      <td class="right last" title="${idName(metric)} · ${n(row[metric])}"><strong class="num">${fmtGroup(row)}</strong></td><td class="chev">${icon('next')}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function pager(count,per,number,prefix){
  const pages=Math.max(1,Math.ceil(count/per));
  return `<div class="spread paginate"><span>${t(`共 ${n(count)} 项`,`${n(count)} entries`)}</span><div class="actions">${iButton(prefix+'prev','prev',t('上一页','Previous page'),!number?'disabled':'')}<span>${number+1} / ${pages}</span>${iButton(prefix+'next','next',t('下一页','Next page'),number+1>=pages?'disabled':'')}</div></div>`;
}
function noRows(info){
  return `<div class="empty panel">${icon('search')}<h3>${t('没有符合条件的调用','No matching calls')}</h3><p>${info||t('调整日期、版本或项目筛选，或切换至全部记录。','Change your filters or open the full data set.')}</p><div class="actions">${button('show-all',t('显示全部记录','View all data'),'back','btn sm')}${button('import',t('重新导入','Import again'),'up','btn sm')}</div></div>`;
}
function dashboard(){
  if(!c.b.length)return noRows();
  const stat=c.B.total,incomplete=stat.priced<stat.calls||stat.upper-stat.usd>.00001;
  return (paired()&&!c.a.length?`<div class="checkline warn">${icon('info')}${t('基准组无记录，仅显示观察组数据。','No baseline records. Only the target is shown.')}</div>`:'')+
    `<div class="dashboard">${chartPanel()}${stats()}</div>`+insight()+
    `<section class="focus-rows" id="focus-rows">${homeTable()}</section>`+
    (incomplete?`<p class="note overhang">* ${t('参考价覆盖','Price coverage')} ${stat.priced} / ${stat.calls} · ${stat.priced?money(stat.usd)+' – '+money(stat.upper):'—'} · ${link('method',t('查看计算方法','Method'),'')}</p>`:'');
}
function pinBar(i){
  const b=cachedBuckets[i];
  selectedBin=b&&!(selectedBin&&b.label===selectedBin.label&&b.f===selectedBin.f)?b:null;
  if(selectedBin)homeGroup=selectedBin.label;
  $('#tip').hidden=true;
  $$('#plot .bar').forEach((node,j)=>{
    const selected=selectedBin&&selectedBin===cachedBuckets[j];
    node.setAttribute('aria-pressed',String(!!selected));
    node.classList.toggle('faint',!!selectedBin&&!selected);
  });
  $('#focus-rows').innerHTML=homeTable();
}

function sessionsPane(){
  const chips=[['all',t('全部','All')],['sub',t('含子代理','With agents')],['pause',t('疑似重写','Possible rewrites')],['tools',t('代理请求','Delegation')]];
  return `<section class="panel"><div class="spread section-head"><div class="flex wrap">
    ${paired()?segment('group',[['A','A '+t('基准','Baseline')],['B','B '+t('观察','Target')]],group):''}
    ${choose('metric',t('排序指标','Metric'),['w','r','o','i','usd','calls'].map(k=>[k,idName(k)]),metric,icon('filter'))}</div>
    <label class="inputbox">${icon('search')}<input type="search" id="search" value="${esc(query)}" autocomplete="off" placeholder="${t('搜索项目、会话 ID','Project or session ID')}" aria-label="${t('搜索会话','Search sessions')}"></label>
    </div><div class="chips" style="padding:0 17px 15px">${chips.map(([k,l])=>button('chip-'+k,l,'','chip',`aria-pressed="${k===sessionFilter}"`)).join('')}</div><div id="sessionTable">${sessionsBody()}</div></section>
    <p class="note overhang">${t('每行仅统计当前筛选范围内的调用。子代理占比按右侧所选指标计算。点开会话可查原始 ID 和逐次用量。','Rows reflect calls within the filters. Subagent share uses the last column. Open a session to see its local ID and individual calls.')}</p>`;
}
function sessionsBody(){
  const term=query.trim().toLowerCase(),k=sortedBy||metric;
  const list=sessionRows(group).filter(r=>(
    (sessionFilter==='all'||sessionFilter==='sub'&&r.agents||sessionFilter==='pause'&&r.rewrites||sessionFilter==='tools'&&r.launches.length)&&(!term||[r.sid,r.local,r.project,...r.models].join(' ').toLowerCase().includes(term))));
  list.sort((a,b)=> (typeof a[k]==='number'?a[k]-b[k]:String(a[k]).localeCompare(String(b[k])))*(descending?-1:1));
  const per=12;index=Math.min(index,Math.max(0,Math.ceil(list.length/per)-1));
  return list.length?sessionTable(list.slice(index*per,index*per+per),false)+pager(list.length,per,index,'list-'):noRows();
}


const codebox=(id,str)=>`<div class="codebox"><code id="${id}">${esc(str)}</code>${iButton('copy-'+id,'copy',t('复制','Copy'))}</div>`;
const guardName=()=>`branchlight_${runPolicy.observe?'observe':'guard'}_${runPolicy.prompt}_${runPolicy.session}${runPolicy.workflow?'_wf':''}.py`;
function guardSource(){
  const p=runPolicy;
  if(![p.prompt,p.session].every(k=>Number.isInteger(k)&&k>=0&&k<=10000))throw Error('policy');
  const policy=`POLICY = {"prompt": ${p.prompt}, "session": ${p.session}, "workflow": ${p.workflow?'True':'False'}, "observe": ${p.observe?'True':'False'}}`;
  const raw=$('#guard').textContent;
  if(!/^POLICY = .*$/m.test(raw))throw Error('launcher');
  return raw.replace(/^POLICY = .*$/m,policy);
}


function guardPane(){
  const p=runPolicy;
  const row=(k,title,note)=>`<label class="formrow"><span><strong>${title}</strong><span class="note" style="display:block">${note}</span></span><input type="number" min="0" max="10000" step="1" required data-limit="${k}" value="${p[k]}" aria-label="${title}"></label>`;
  return `<div class="room"><section class="panel pad"><div class="spread wrap"><h2>${t('启动规则','Launch policy')}</h2>${button('reset-policy',t('恢复默认','Reset'),'back','link')}</div>
    ${row('prompt',t('每轮请求上限','Per user prompt'),t('每条用户提示下的 Agent / Task 请求数。','Agent and Task requests for a user prompt.'))}
    ${row('session',t('每个会话上限','Per session'),t('本次启动中，同一个会话 ID 的累计上限。','Total within one session ID in this run.'))}
    <label class="formrow"><span><strong>${t('单独限制 Workflow','Gate Workflow separately')}</strong><span class="note" style="display:block">${t('内部派发数量不可见，命中时整次处理。','Internal agents may be invisible. Gate the outer request as one.')}</span></span><input id="workflow" type="checkbox" ${p.workflow?'checked':''}></label>
    <div class="formrow wrap"><strong>${t('超限处理','On limit')}</strong>${segment('policy',[['watch',t('仅提示','Observe')],['stop',t('拦截','Block')]],p.observe?'watch':'stop')}</div>
    <p class="note overhang">${t('设为 0 会命中所有相应请求。这里只限制发起次数，不限制单个代理的运行时长、工具重试或已产生的费用。','Zero matches every corresponding request. Counts launches, without bounding a running agent’s duration, tool retries or incurred cost.')}</p></section>
    <section class="panel results-panel"><div id="replay" aria-live="polite">${replayBlock()}</div></section></div>
    <div id="install" class="overhang">${installBlock()}</div>
    <details class="tech-fold"><summary>${t('边界与恢复','Scope and recovery')}</summary>
    <p>${t('回放按时间和工具块顺序处理已记录的 Agent、旧版 Task 和 Workflow 请求。日志可能缺失，实际并发顺序和后续任务可能改变，命中条数不等于成功启动数或省下的金额。无提示 ID 的记录归入该会话的同一个未知轮次。','Replay processes logged Agent, legacy Task and Workflow requests in time and block order. Missing logs, concurrency and future tasks can change the outcome. Matches do not represent successful launches or money saved. Missing prompt IDs share one unknown prompt per session.')}</p>
    <p>${t('只处理触发 PreToolUse 的匹配请求。其他入口、内部调用、远程执行、禁用的钩子或策略覆盖都可能不受限。拦截不会停掉已运行的代理。退出该 CLI 进程即结束，重新直接运行 claude 即恢复原状。','Only matching PreToolUse events are covered. Other paths, internal calls, remote runs, disabled hooks or policy overrides may not be covered. Running agents are unaffected. Exit the CLI and start claude normally to remove the temporary policy.')}</p></details>`;
}
function installBlock(){
  const name=guardName(),cmd='python3 -I "/path/to/'+name+'" ';
  return `<div class="panel pad col"><div class="spread wrap"><div><h2>${t('仅为下一次运行启用','Use for one CLI run')}</h2><p class="subtext">Python 3.9+ · Claude Code CLI 2.1.346+ · ${t('无需安装包','No package install')}</p></div>
  <div class="actions wrap">${button('guard-view',t('查看源码','View source'),'file','btn sm')}${button('guard-download',t('下载启动器','Save launcher'),'down','btn primary')}</div></div>
  <div class="infobox">${icon('shield')}${runPolicy.observe?t('仅提示模式会记录命中次数并继续正常权限检查。','Observe mode reports matches and preserves normal permission checks.'):t('拦截模式会拒绝超限请求。若计数器异常，匹配的调用将被拒绝。','Block mode denies excess requests. Counter failures also block matching calls.')}${t(' 下载不会自动执行或改写配置。',' Saving does not run the script or change settings.')}</div>
  <p class="note">${t('将路径替换为下载文件的实际路径。在目标项目目录中先自检，再按需要启动。Windows 可将 python3 换为 py -3。','Replace the path with the saved file path. From your project folder, test first and then run when ready. On Windows use py -3 instead of python3.')}</p>
  ${codebox('testcmd',cmd+'test')}${codebox('runcmd',cmd+'run')}
  <p class="note">${t('test 只做本机自检。run 会启动使用你正常账号的 Claude Code。先用 /hooks 核对 PreToolUse，退出后清除临时计数。不要搭配 --bare。','test is local only. run invokes Claude Code under your normal account. Verify PreToolUse with /hooks. Temporary counters are removed on normal exit. Avoid --bare.')}</p></div>`;
}

const signPct=d=>!Number.isFinite(d)?'—':(d>0?'+':'')+pct(d);
function matchedBox(){
  if(!paired()||!c.a.length||!c.b.length)return '';
  const m=R.matched(c.a,c.b);
  if(!m.count)return `<div class="warnbox">${t('未找到两组共有且已标注工作目录和模型的组合，无法对齐工作组合。','No shared combinations with known working directories and models were found.')}</div>`;
  const raw=delta(c.A.total.w/c.a.length,c.B.total.w/c.b.length),after=delta(m.first,m.second);
  const caution=raw!==null&&after!==null&&raw*after<0;
  return `<section class="balanced">
    <h3>${t('按相同工作组合比较','Compare a fixed workload mix')}</h3>
    <div class="kv-grid">${miniStat(t('每次写入变化','Raw writes/call'),signPct(raw))}${miniStat(t('对齐后变化','After matching'),signPct(after))}${miniStat(t('覆盖 A / B','Coverage A / B'),pct(m.count/c.a.length,0)+' / '+pct(m.count/c.b.length,0))}</div>
    <p class="note">${t(`对齐后每次写入从 ${n(m.first)} 变为 ${n(m.second)} token。按同一工作目录、日志模型、快速模式标记和主会话或子代理角色分组，仅取两侧共有的 ${m.strata} 组。每组按两侧较小的调用数加权，权重之和为 ${n(m.count)}。`,
    `Matched writes/call: ${n(m.first)} → ${n(m.second)} tokens. We group by working directory, model string, fast flag and main/subagent role. Each of ${m.strata} shared groups receives the smaller call count as its weight. Total weight ${n(m.count)}.`)}</p>
    ${caution?`<strong class="small gold">${t('对齐后变化方向反转。请优先检查工作组合。','The direction reversed. Review changes to the workload mix first.')}</strong>`:''}
  </section>`;
}

function planHelp(){
  const ready=paired()&&c.a.length&&c.b.length&&(!s.model||E.modelKey(s.model));
  return `<div class="team-files">
      <div class="option-row">
         <div><strong>${t('发起复核','Start review')}</strong>
           <p class="note">${ready?`${cohortLabel('A')} → ${cohortLabel('B')}　${t('只导出条件，不含用量。','Only filter settings will be included.')}`:t('先在用量对比中选择两个有数据的区间或版本。','Set two populated periods or versions in Compare first.')}</p></div>
         ${button('plan-start',t('导出模板','Save template'),'down','btn sm',ready?'':'disabled')}
      </div>
      <div class="option-row"><div><strong>${t('按模板生成汇总','Prepare a paired summary')}</strong>
        <p class="note">${t('在本机导入日志，应用收到的模板，再导出 JSON。','Open local logs, apply the template and export JSON.')}</p></div>
        <div class="actions wrap">${button('plan-read',t('载入模板','Open template'),'file','btn sm')}${button('export',t('导出本机汇总','Export local JSON'),'down','btn sm')}</div></div>
    </div>`;
}

function showPlan(){
  let doc;
  try{doc=R.plan(snapshot().comparison);}catch{return;}
  show('plan',t('导出复核模板','Save a comparison template'),`<p class="note">${t('只含对比条件，不含日志和用量。发给成员后，各自在本机载入。单项目模式需要手动指定本机对应的项目。','Only comparison settings. No logs or usage totals. Send this file to teammates, who select their own project when applicable.')}</p>
    <pre id="plan-source" class="report" tabindex="0">${esc(JSON.stringify(doc,null,2))}</pre>`,'',
    button('plan-save',t('下载模板','Download template'),'down','btn primary sm'));
}
const planInput=document.createElement('input');
planInput.type='file';planInput.id='plan-input';planInput.accept='.json';planInput.hidden=true;document.body.append(planInput);
let pendingPlan=null;
planInput.addEventListener('change',async()=>{
  const f=planInput.files[0];planInput.value='';if(!f)return;
  const token=++loadTicket;pendingPlan=null;
  try{
    if(f.size>8192)throw Error('FORMAT');
    const doc=JSON.parse(await f.text());
    if(token!==loadTicket||page!=='team')return;
    const next=R.usePlan(data,s,doc),v=doc.comparison,comp=E.compare(data,next);
    pendingPlan=next;
    show('pending-plan',t('确认本机筛选','Check local filters'),`<p class="note">${t('只会更改筛选，所有原始记录仍保留在本页。','Only filters will change. All imported records stay on this page.')}</p>
      <h3>${esc(v.before.join(' – '))} → ${esc(v.after.join(' – '))}</h3>
      <p>${esc(next.project?projectMap.get(next.project):t('全部项目','All projects'))} · ${esc(next.model||t('全部模型','All models'))}</p>
      <div class="kv-grid">${miniStat(t('A 调用','A calls'),n(comp.a.length))}${miniStat(t('B 调用','B calls'),n(comp.b.length))}</div>
      ${demo?`<div class="warnbox">${t('当前是模拟数据。分析真实使用情况前请先导入自己的日志。','These are sample logs. Import your own logs for a real review.')}</div>`:''}`,'',
      button('close',t('取消','Cancel'),'','btn sm')+button('plan-apply',t('应用并查看结果','Apply and review'),'check','btn primary sm'));
  }catch(ex){
    if(token!==loadTicket)return;
    const reason=({PROJECT:t('模板需要单个项目，请先在用量对比页选择项目。','Choose one project in Compare first.'),MODEL:t('本机未匹配到唯一模型。请检查或手动选择对应模型。','No unique model match. Check the logs or choose a matching model.'),EMPTY:t('本机日志无法同时覆盖两组，请核对版本或时间范围。','Your logs do not cover both groups. Check versions or dates.')})[ex.message]||t('请选择 Branchlight 复核模板 JSON。','Choose a Branchlight comparison template.');
    show('bad-plan',t('无法应用模板','Cannot apply template'),`<div class="warnbox" role="alert">${esc(reason)}</div>`,'',button('nav-home',t('返回对比','Back to Compare'),'back','btn sm'));
  }
});



function teamPane(){
  return `<div class="team-work">
    <div class="team-menu">
      ${planHelp()}
      <div class="option-row">
        <div><strong>${t('成员汇总','Member reports')}</strong><p class="note">${t('选择多份经同意分享的 JSON 汇总。每次选择将替换本页上次结果。','Select consented JSON reports. Each batch replaces the previous review.')}</p></div>
        <div class="actions wrap">${teamFiles.length?button('clear-team',t('清空汇总','Clear reports'),'x','btn sm'):button('sample-team',t('载入 3 份示例','Try 3 samples'),'beaker','btn sm')}${button('team-import',t('选择汇总文件','Open reports'),'folder','btn primary sm')}</div>
      </div>
    </div>
    <div class="review-stage">
    ${teamFiles.length?teamResult():`<div class="desk-band"><h2>${t('对比结果','Comparison')}</h2><span>0 ${t('份汇总','reports')}</span></div>
      <div class="waiting-summaries">
        ${button('team-import',t('将汇总文件拖到这里，或选取文件','Drop JSON reports here or select files'),'dropIn','load-summaries')}
        <p>${t('选择两份以上的独立汇总，比较每次调用写入量。','Compare writes per call across two or more independent reports.')}</p>
        ${button('sample-team',t('查看三份示例','Compare three samples'),'beaker','link')}
      </div>`}
    <div class="team-foot">
      <p>${t('仅接受 Branchlight 汇总。程序会核对版本或日期、模型筛选、是否单项目和样本类型。相同汇总只算一次。','Only Branchlight reports are accepted. Compares version or date pair, model, project scope and sample type. Identical totals count once.')}</p>
      <p>${t('汇总没有项目名，无法验证成员身份或是否同一项目。请另行核对。原始日志可保留在成员设备上。','Names are withheld. Verify identity and project scope separately. Original logs can remain on each device.')}</p>
    </div></div>
  </div>`;
}
function teamResult(){
  const result=R.team(teamFiles),packet=R.review(teamFiles,lang);
  const why={single:t('两组都需有记录','Both groups required'),mismatch:t('对比条件、汇总版本或样本类型不同','Different cohort, report version or sample'),format:t('文件不符合格式','Unsupported file'),model:t('模型不明确','Unrecognized model'),duplicate:t('汇总值相同','Duplicate totals')};
  const reject=result.reject.length?`<div class="reject note">${t('未纳入','Excluded')}　${result.reject.map(([i,k])=>`#${i+1} ${why[k]}`).join(' / ')}</div>`:'';
  if(!packet)return `<p class="none-trace">${t('没有可以比较的成对样本。请检查文件格式和比较条件。','No comparable pairs. Check file formats and group settings.')}</p>${reject}`;
  return `<section class="team-results">
     <div class="spread wrap review-heading"><div><h2>${packet.title}</h2><p class="note">${esc(packet.scope)}</p></div>
       <div class="actions wrap">${button('team-preview',t('打印预览','Print preview'),'file','btn sm')}${button('team-save',t('导出 Markdown','Save Markdown'),'down','btn sm')}</div>
     </div>
     <div class="totals-strip">
       <span>${t('纳入','Used')} <b>${result.valid.length} / ${teamFiles.length}</b></span>
       <span>${t('每次调用写入量上升','Higher writes/call')} <b>${result.increases} / ${result.valid.length}</b></span>
       <span>${t('变化率中位数','Median change')} <b>${signPct(result.median)}</b></span>
       <span>${t('对齐后中位数','Matched median')} <b>${signPct(result.adjustedMedian)}</b></span>
     </div>
     ${teamPlot(result,packet)}
     <div class="scrolltable"><table class="table-numbers">
     <thead><tr>${packet.cols.slice(0,-1).map(x=>`<th>${x}</th>`).join('')}<th>${t('子代理写入占比','Agent write share')}</th><th>${packet.cols.at(-1)}</th></tr></thead>
     <tbody>${result.valid.map((item,i)=>{
       const row=packet.rows[i];
       return `<tr><td>${row.id}</td><td>${row.first}</td><td>${row.second}</td>
        <td>${change(item.change)||'—'}</td><td>${change(item.adjusted)||'—'}</td>
        <td>${row.coverage}</td><td>${pct(teamFiles[item.i].before.sub.w/item.before.w)} → ${pct(teamFiles[item.i].after.sub.w/item.after.w)}</td><td>${row.flag}</td></tr>`;
     }).join('')}</tbody></table></div>${reject}
     <div class="test-suggestion">
      <h3>${t('复核要点','Check')}</h3><div>${packet.evidence.join(' ')}</div>
      <h3>${t('覆盖范围','Coverage')}</h3><div>${packet.coverage} ${packet.flags.join(' ')}</div>
      <h3>${t('下次复测','Next test')}</h3><div>${packet.action}</div>
     </div>
  </section>`;
}
function teamPreview(){
  const v=R.review(teamFiles,lang);if(!v)return;
  show('review',t('团队复核预览','Team review preview'),`
    <article class="paper-preview">
      <div class="paper-name">Branchlight　/　Claude Code</div>
      <h2>${v.title}</h2><p class="paper-range">${esc(v.scope)}</p>
      <p>${v.label} ${v.mean}</p>
      <div class="scrolltable"><table class="table-numbers"><thead><tr>${v.cols.map(x=>`<th>${x}</th>`).join('')}</tr></thead>
        <tbody>${v.rows.map(row=>`<tr>${Object.values(row).map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <h3>${t('需要核对的变化','Observed patterns')}</h3>
      <ul>${v.evidence.map(x=>`<li>${x}</li>`).join('')}</ul>
      <h3>${t('覆盖与限制','Coverage and limits')}</h3>
      <p>${v.coverage} ${v.flags.join(' ')}</p>
      ${v.omitted?`<p>${t('未纳入','Excluded')}　${v.omitted}</p>`:''}
      <p>${v.warning}</p>
      <h3>${t('下一次复测','Next experiment')}</h3>
      <p>${v.action}</p>
    </article>`,'large',`<span class="note">${t('打印时可选择另存为 PDF。','Use Print to save a PDF.')}</span>${button('team-print',t('打印','Print'),'file','btn primary sm')}`);
}

function sampleTeam(){
  const set=demoData(E),f=E.defaults(set);
  return set.meta.projects.map(p=>{let scoped={...f,project:p.id};return R.pack(set,E.compare(set,scoped),scoped,true);});
}
// Put the report in the document flow for browser printing, independent of the modal's scroll offset.
function dropPaper(){document.getElementById('review-print')?.remove();}
window.addEventListener('beforeprint',()=>{
  dropPaper();
  const paper=dialog.open&&pop==='review'&&dialog.querySelector('.paper-preview');
  if(paper){const copy=paper.cloneNode(true);copy.id='review-print';document.body.appendChild(copy);}
});
window.addEventListener('afterprint',dropPaper);
dialog.addEventListener('close',dropPaper);
function teamText(){return R.review(teamFiles,lang)?.md||'';}
function show(name,title,body,cls='',foot=''){
  stopReview();
  const same=dialog.open&&pop===name,previous=same?dialog.scrollTop:0;
  pop=name;dialog.className=cls;
  dialog.innerHTML=`<div class="spread dialog-head"><h2 id="dialog-title">${title}</h2>${iButton('close','x',t('关闭','Close'))}</div>
  <div class="dialog-in col">${body}</div>${foot?`<div class="dialog-foot spread">${foot}</div>`:''}`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=previous;$('#tip').hidden=true;
}
function closeModal(){
  if(pop==='loading')cancelJob();
  if(pop==='pending-plan')pendingPlan=null;
  if(dialog.open)dialog.close();
  pop='';
}
function openSession(sid,aid=''){
  const pool=page==='sessions'?group:page==='home'?(selectedBin?.label||(hasPair()?homeGroup:'B')):'B';
  const x=sessionRows(pool).find(v=>v.sid===sid);if(!x)return;
  if(focusSID!==sid||pop!=='session'){actor=aid;actorPage=0;focusSID=sid;}
  const threads=Array.from(E.by(x.rows,r=>r.aid),([id,list])=>({id,tot:E.aggregate(list).total})).sort((a,b)=>b.tot.w-a.tot.w);
  const subset=actor===''?x.rows:x.rows.filter(r=>r.aid===(actor==='main'?'':actor));
  const a=E.aggregate(subset);
  const localId=x.local;
  const typeOf=id=>agentMap.get(id)?.kind||'';
  const row=([k,v])=>`<div class="spread"><span class="note">${k}</span><strong>${v}</strong></div>`;
  const per=15;
  const sl=subset.slice(actorPage*per,actorPage*per+per);
  const jumpRow=subset.find(r=>r.rewrite)||subset[0];
  const opts=threads.map(u=>[u.id||'main',u.id?`${u.id} · ${typeOf(u.id)||t('子代理','Subagent')} · ${short(u.tot.w)}`:t('主会话','Main')+' · '+short(u.tot.w)]);
  const groupKey=actor&&actor!=='main'?agentMap.get(actor):null;
  const selectAgent=choose('actor',t('按代理筛选','Filter by agent'),[['',t('全部调用','All calls')],...opts],actor,icon('branch'));
  const list=threads.filter(u=>u.id);
  show('session',t('会话明细','Session details')+` · ${x.sid}`+(selectedBin&&page==='home'?' · '+esc(selectedBin.full):''),`
    <div><div class="spread wrap"><span class="name">${esc(x.project)}</span>${tag((paired()?pool+' · ':'')+cohortLabel(pool),'data')}</div>
    <div class="subtext">${E.date(x.t)} ${time(x.t)} UTC · ${duration(x.length)} · ${x.sum.versions.map(esc).join(' / ')}</div></div>
    <div class="spread wrap">${button('look-'+data.rows.indexOf(jumpRow),t('在时间线中检查','Inspect in timeline'),'traces','btn sm primary')}<span class="note">${t('打开完整会话','Full session')}</span></div>
    <div class="codebox"><code id="localSid">${esc(localId)}</code>${iButton('copy-localSid','copy',t('复制本地会话 ID','Copy local session ID'))}</div>
    <div class="flex wrap"><p class="note grow">${t(`共 ${x.agents} 个子代理，记录到 ${x.launches.length} 次代理工具请求。` ,`${x.agents} subagents and ${x.launches.length} delegation requests in this selection.`)}</p>${selectAgent}</div>
    ${groupKey?`<div class="note break">${t('本地代理 ID','Local agent ID')} · ${esc(groupKey.local)}</div>`:''}
    <div class="panel pad kv-grid">
      ${miniStat(idName('calls'),n(a.total.calls))}${miniStat(idName('w'),short(a.total.w))}${miniStat(idName('r'),short(a.total.r))}
      ${miniStat(idName('i'),short(a.total.i))}${miniStat(idName('o'),short(a.total.o))}${miniStat(idName('usd'),rangeMoney(a.total))}</div>
    ${actor===''&&list.length?`<div class="panel"><div class="section-head spread"><h3>${t('按缓存写入排列的子代理','Top subagents by cache writes')}</h3><span class="note">${Math.min(list.length,6)} / ${list.length}</span></div>
    <div class="scrolltable"><table class="table-numbers"><thead><tr><th>${t('子代理','Agent')}</th><th>${idName('calls')}</th><th>${idName('w')}</th><th>${idName('r')}</th><th>${t('疑似重写','Possible rewrites')}</th></tr></thead>
    <tbody>${list.slice(0,6).map(u=>`<tr><td>${button('agent-'+u.id,u.id+' '+esc(typeOf(u.id)),'','link')}</td><td>${u.tot.calls}</td><td>${n(u.tot.w)}</td><td>${n(u.tot.r)}</td><td>${u.tot.rewrites}</td></tr>`).join('')}</tbody></table></div></div>`:''}
    <div class="panel"><div class="section-head spread"><h3>${t('逐次请求','Model calls')}</h3><span class="note">UTC · tokens</span></div>
    <div class="scrolltable"><table class="table-numbers"><thead><tr><th>${t('时间 / 来源','Time / source')}</th><th>${t('模型','Model')}</th><th>${t('输入','Input')}</th><th>${t('读取','Read')}</th><th>${t('写入','Write')}</th><th>${t('输出','Out')}</th><th>${t('请求 TTL','Request TTL')}</th><th>${t('写入 TTL','Write TTL')}</th></tr></thead>
    <tbody>${sl.map(r=>`<tr><td class="nowrap"><div>${button('look-'+data.rows.indexOf(r),dt(r.day)+' '+time(r.t),'','link')}</div><span class="muted">${r.aid||t('主会话','Main')}</span></td><td class="nowrap">${nameOf(r.model)}</td><td>${n(r.i)}</td><td>${n(r.r)}</td><td>${n(r.w)}${r.rewrite?`<br>${tag(t('疑似重写','Possible rewrite'),'risk mini')}`:''}</td><td>${n(r.o)}</td><td>${ttlShort(r.ttl)}</td><td>${ttlShort(r.written)}</td></tr>`).join('')}</tbody></table></div>
    ${pager(subset.length,per,actorPage,'actor-')}</div>
    <details><summary>${t('单价覆盖与写入时长','Price coverage and write life')}</summary><div class="col">
    ${[[t('5 分钟写入','5-minute writes'),n(a.total.five)],[t('1 小时写入','1-hour writes'),n(a.total.hour)],[t('时长不明','Unknown TTL'),n(a.total.w-a.total.hour-a.total.five)],[t('已估价请求数','Priced requests'),n(a.total.priced)]].map(row).join('')}</div></details>
    <p class="note">${t('原始 ID 和项目名仅用于在本机定位日志，导出时会移除。未纳入未选择的版本或日期。','Original identifiers and project names stay on this device and are excluded from exports. Only selected versions or dates are shown.')}</p>`,
    'drawer',`<span class="note">${t('仅显示统计字段','Usage fields only')}</span>${button('close',t('完成','Done'),'check','btn sm primary')}`);
}
function rangeMoney(a){
  if(!a.priced)return '—';
  return money(a.usd)+(a.upper-a.usd>.00001?' – '+money(a.upper):'')+(a.priced<a.calls?'*':'');
}
function breakdown(){
  const {A,B}=c,k=metric,unit=k==='usd'?'USD':k==='calls'?t('次','calls'):'tokens';
  const lines=[],showRow=(title,a,b)=>lines.push(`<tr><td>${title}</td><td>${paired()?a:'—'}</td><td>${b}</td></tr>`);
  const full=(v,k)=>k==='usd'?money(v):n(v);
  const norm=(p)=>p.calls?full(p[k]/p.calls,k):'—';
  showRow(t('活跃天数','Active days'),A.days,B.days);showRow(t('会话数','Sessions'),A.sessions,B.sessions);
  showRow(t('子代理数','Distinct subagents'),A.agents,B.agents);
  for(const [id,title] of [['main',t('主会话','Main')],['sub',t('子代理','Subagents')],['total',t('合计','Total')]]){
    showRow(title+' · '+t('调用数','calls'),n(A[id].calls),n(B[id].calls));
    if(k!=='calls'){
      showRow(title+' · '+idName(k),k==='usd'?rangeMoney(A[id]):n(A[id][k]),k==='usd'?rangeMoney(B[id]):n(B[id][k]));
      showRow(title+' · '+t('每次调用','per call'),norm(A[id]),norm(B[id]));
    }
  }
  const dx=E.decompose(A.total,B.total,k);
  const pricesOk=![A,B].some(g=>g.total.priced!==g.total.calls||g.total.upper-g.total.usd>.00001);
  const valid=dx&&k!=='calls'&&(k!=='usd'||pricesOk);
  const signed=v=>(v<0?'−':v>0?'+':'')+full(Math.abs(v),k);
  show('breakdown',t('变化分解','Change breakdown')+' · '+idName(k),`
    ${valid?`<div class="kv-grid">${miniStat(t('合计变化','Total change'),signed(dx.delta))}${miniStat(t('调用次数的影响','Call volume'),signed(dx.volume))}${miniStat(t('单次用量的影响','Usage per call'),signed(dx.intensity))}</div>
    <p class="note">${unit} · ${t('调用次数差 × 两组单次用量的均值，加上单次用量差 × 两组调用次数的均值，等于总变化。各项可正可负。','The difference in counts times average per-call usage, plus the difference in per-call usage times average counts, equals total change. Either part can be negative.')}</p>`:''}
    ${k==='w'?matchedBox():''}
    <div class="panel scrolltable"><table class="table-numbers"><thead><tr><th>${t('口径','Measure')}</th><th>${paired()?cohortLabel('A'):'—'}</th><th>${cohortLabel('B')}</th></tr></thead><tbody>${lines.join('')}</tbody></table></div>
    <div class="warnbox">${t('任务难度、活跃天数、模型、项目和记录完整度可能同时变化。即使每次调用的用量增加，也无法由这些数字确认版本回归或配额变化。','Task complexity, active days, models, projects and log coverage can all change. Higher usage per request cannot prove a regression or quota change.')}</div>
    <div class="note">${t('原始调用数不作二次分解。金额估算不完整时，表中均值按可计价下限除以全部调用数，仅作参考。','Call counts are not decomposed further. For incomplete prices the mean divides the priced lower bound by all calls.')}</div>`,'large');
}
function showHits(){
  const list=E.replay(data.events,runPolicy).filter(r=>r.reason);
  const labels={prompt:t('单轮','Prompt'),session:t('会话','Session'),workflow:'Workflow'};
  show('hits',t('命中记录','Policy matches'),`<p class="note">${t('按全部日志回放。仅显示前 200 次命中，顺序可能受并发影响。','All imported logs. First 200 matches shown. Concurrency may change order.')}</p>
    <div class="scrolltable panel"><table><thead><tr><th>UTC</th><th>${t('会话','Session')}</th><th>${t('轮次','Prompt')}</th><th>${t('工具','Tool')}</th><th>${t('触发项','Limit')}</th></tr></thead><tbody>
    ${list.slice(0,200).map(({e,reason})=>`<tr><td class="nowrap">${dt(e.day)} ${time(e.t)}</td><td>${e.sid}</td><td>${e.pid||'?'}</td><td>${e.tool}</td><td>${tag(labels[reason],'risk')}</td></tr>`).join('')}</tbody></table></div>`,'large');
}


function qualityModal(){
  const st=data.stats,clocks=E.clockStats(data.rows);
  const defs=[
    [t('子代理相邻调用','Adjacent subagent pairs'),n(clocks.pairs)],[t('两端均有请求记录','Both starts logged'),n(clocks.recorded)],
    [t('请求间隔含估算','Estimated request gaps'),n(clocks.estimated)],[t('请求间隔未知','Unknown request gaps'),n(clocks.missing)],
    [t('请求时间记录冲突','Conflicting request records'),n(st.ambiguousStarts)],
    [t('有效 / 选中 JSONL','Usable / selected JSONL'),`${st.readFiles} / ${st.files}`],[t('非空行数','Non-empty lines'),n(st.lines)],
    [t('去重后模型调用','Distinct model calls'),n(data.rows.length)],[t('合并的重复记录','Merged rows'),n(st.duplicates)],
    [t('无效 JSON 或行','Malformed JSON or row'),n(st.bad)],[t('超过行大小限制','Oversize lines'),n(st.oversize)],
    [t('缺少用量或格式错误','Missing or invalid usage'),n(st.noUsage)],[t('无有效时间戳','Invalid timestamps'),n(st.invalidTime)],
    [t('合成或 API 错误记录','Synthetic or API error rows'),n(st.skipped)],[t('缺模型调用标识','Missing call IDs'),n(st.unkeyed)],
    [t('计数冲突或流式变化','Inconsistent or streaming counters'),n(st.inconsistent)],[t('版本缺失或不规范','Unknown client version'),n(st.undatedVersion)],
    [t('用量字段不全的调用','Partial usage calls'),n(st.partial)],[t('模拟日志文件','Synthetic files'),n(st.fixtures)],
    [t('缺主会话的会话组','Missing parent logs'),n(st.sideOnly)],[t('有代理请求但无子日志','Requests without child logs'),n(st.mainWithUnlinked)],
    [t('使用文件名补足会话的行','Fallback session IDs'),n(st.fallbackSession)],[t('缺提示 ID 的代理请求','Delegation with no prompt ID'),n(st.missingPrompt)]
  ];
  show('quality',t('导入检查','Import checks'),`
    ${demo?`<div class="warnbox">${t('当前是按真实日志结构生成的模拟案例。数字和项目均为示例，与真实用户的用量无关。','The current fixture is synthetic. Numbers and projects are examples, unrelated to real user usage.')}</div>`:''}
    <div class="panel pad kv-grid two">${defs.map(([k,v])=>miniStat(k,v)).join('')}</div>
    <p class="note">${t('只统计 assistant 用量。字段不全时仅累加已知量，缺失部分可能使均值偏低，这些调用不计价、不判定疑似重写。部分异常计数可重叠。没有子代理日志也可能是未实际启动、被拒绝或被清理。仅导入主文件可能低估用量。','Only assistant usage counts. Incomplete calls contribute known values only and may lower averages. They are excluded from pricing and pause detection. Some warnings overlap. Missing child logs can also mean denied or pruned requests. Main files alone may undercount usage.')}</p>
    ${link('method',t('了解计算方法','Inspect method'))}`,'',
    `${!demo?button('clear',t('清空本地结果','Clear local results'),'x','btn sm danger'):'<span></span>'}${button('import',t('导入日志','Import logs'),'up','btn sm primary')}`);
}
function openHelp(mode){
  const title=mode==='privacy'?t('本机与隐私','Privacy'):mode==='method'?t('计算方法','Calculation method'):t('使用帮助','Quick start');
  const part=(h,z,en)=>`<h3>${h}</h3><p>${t(z,en)}</p>`;
  const privacy=part(t('文件只在内存处理','Files stay in memory'),
    '该 HTML 自带所有代码，不使用联网脚本、遥测、站点存储或后端。浏览器会读取你选择的文件并解析 JSON。分析表只留用量、时间、项目末级名称、会话和代理标识、日志文件名和行号等定位字段，提示、回答和工具参数不进入汇总。清空或刷新即移除结果。',
    'This self-contained HTML uses no network scripts, telemetry, site storage or backend. Selected files are parsed in the browser. The analysis retains counters, time, project basename, session and agent identifiers, filenames, line numbers and related metadata. Prompts, answers and tool inputs are excluded from summaries. Clear or reload to drop results.')+
    part(t('导出前先检查','Review before sharing'),
    'Markdown 和 JSON 仅输出预定的汇总字段。不会写出项目名、原始 ID、提示词或路径。真实日期区间、版本、模型类别和用量也可能识别小团队的活动，请自行检查。文件下载后由你保管。页面不自动发送任何内容。',
    'Markdown and JSON use allowlisted aggregates. They omit project names, original IDs, prompts and paths. Date windows, client versions, model families and usage can still identify activity in small teams. Review before sharing. Downloads remain on disk. Nothing is sent automatically.')+
    part(t('可选启动器','Optional launcher'),
    '仅当你另行运行下载的 Python 文件时才启用。临时数据库只记录会话、轮次与工具请求标识、工具名与判定结果。退出后按正常清理流程删除计数。Claude Code 本身仍按其账户和网络设置工作。',
    'The guard is optional. Its temporary database contains session, prompt and tool IDs, tool names and decisions only. Normal process exit removes it. Claude Code itself follows its usual account and network settings.');
  const help=part(t('1　选择完整的项目文件夹','1　Select a complete project folder'),
    '从 ~/.claude/projects/ 选择一个项目文件夹，连同 subagents 子目录一起导入。若配置了 CLAUDE_CONFIG_DIR，则选择该目录下的 projects。macOS 文件窗口可按 ⌘⇧G 输入路径，Windows 可从 %USERPROFILE%&#92;.claude&#92;projects 进入。',
    'Choose one project under ~/.claude/projects/ including its subagents. With CLAUDE_CONFIG_DIR, open projects under that folder. On macOS use ⌘⇧G in the picker. Windows users can start at %USERPROFILE%&#92;.claude&#92;projects.')+
    part(t('2　定位一次调用','2　Inspect a call'),
    '时间线打开写入量最高的会话，优先定位五分钟阈值附近的大额写入。上图按调用序号排列，向上为读取或你选择的字段，向下为写入，均为正数。密集时每组显示各字段峰值。下图按实际时间排列，短竖线表示调用时刻，90 秒内的相邻调用归成一段。片段长度只表示首末记录的跨度。',
    'The timeline opens the highest-write session near a large write at the five-minute boundary. The viewer shows call order. Both sides are positive counts, with writes below and the chosen field above. Dense logs show per-channel peaks. The timeline uses elapsed time. Ticks mark calls, with neighbors up to 90 seconds apart joined from first to last timestamp.')+
    part(t('3　回放、标记与选区','3　Review controls'),
    'J、K、L 倒放、停止、顺放，按每秒条数推进。M 添加或取消标记，标记随重新导入或关闭清空。← → 按时间切换，↑ ↓ 沿表格顺序切换，Shift 加方向键跳转疑似重写。A 框选，Z 放大选区，H 拖动画面。+ 和 − 缩放，0 复位，Esc 取消选区，Shift + F 展开时间线。点检查器底部的文件行号可展开用量字段，箭头按钮可预览脱敏摘要。',
    'J, K, L reverse, stop and play by call count. M toggles a flag. Reimport or close to clear flags. Left and right step through time. Up and down follow the table. Shift with arrows jumps between possible rewrites. A selects, Z zooms to a range, H pans. + and − zoom, 0 fits, Esc clears a range. Shift + F expands the timeline. Open the inspector file location for usage fields or use Share for the redacted note.')+
    part(t('4　确认比较范围','4　Check the cohorts'),
    'A 是基准，B 是观察组。默认选择日志中版本号最高的两版，或把有记录的日期分成两段。可按模型和项目过滤。图表以 UTC 日或小时展示，点击指标行可切换显示。选择会话可定位到代理与具体请求。',
    'A is the baseline, B the target. Defaults use the two highest observed versions or split active dates. Filter by model and project. Charts show UTC days or hours. Choose a metric row to change the chart and open a session to find an agent or call.')+
    part(t('5　核对线索后再设限','5　Confirm a pattern before acting'),
    '缓存试算里，点表格中的比值查看相关调用。用“TTL 核对 → 时长变化”比较同类子代理的首次请求。输入编号只在本次导入有效。可排除按输入时间估算的候选。“间隔汇总”会导出当前范围的数字和标价试算。代理限制先回放完整历史，再生成只对一次启动生效的 Python 脚本。首次建议先用仅提示模式。团队复核只接受本工具生成的 JSON 汇总。',
    'In Cache, click a ratio to inspect the calls. Use TTL check → TTL changes to compare first requests across similar agents. Input IDs are local to this import. You can exclude estimated gaps from the model. Gap summary saves counts and list-price bounds. Limits replays the entire history and generates a Python script for a single CLI launch. Start in observe mode when unsure. Team review accepts only Branchlight JSON summaries.');
  const method=part(t('计数与范围','Counting and scope'),
    '只读取 JSONL。按 message.id 或请求 ID 合并重复调用，同一流式调用的多个块仅保留较完整的用量快照。若缺标识，依次用 uuid 和行序号，可能重复。工具请求按 tool_use.id 单独计数。子代理由子目录、agentId、agent- 文件名或 isSidechain 识别，旧记录可能误归类。每次调用以最早记录时间归组。',
    'JSONL only. Model calls merge by message.id or request ID using the most complete usage snapshot. Missing IDs fall back to UUID and line number, which may overcount. Tool requests count by tool_use.id separately. Subagents are inferred from directory, agentId, agent- filename or isSidechain. Legacy logs may be misclassified. The earliest fragment sets the group.')+
    part(t('时间、用量与变化','Time, tokens and change'),
    '时间统一为 UTC。只认 2000–2099 年的可解析时间，单行上限约 1600 万字符。缓存写入取 cache_creation_input_tokens，缺失时用 5m 和 1h 之和。读取、未缓存输入与输出分别保留。展示中的 K、M、B 分别代表千、百万和十亿。每次调用平均写入量等于组内总写入除以调用数。',
    'Times use UTC. Parsable timestamps from 2000–2099, with a per-line cap near 16 million characters. Writes use cache_creation_input_tokens or the sum of 5m and 1h writes. Reads, uncached input and output remain separate. K, M and B denote thousand, million and billion. Mean writes equal group writes divided by calls.')+
    part(t('API 参考价 · 2026-12-29','API equivalent · 2026-12-29'),
    '按标准全球 API 公开单价逐次计算，单位为美元。未计地区、批量、工具、折扣、长上下文特殊合同或其他加价。用量字段不全、明确标注 fast 的调用和未知型号不估价。时长不明的缓存写入按 5 分钟至 1 小时给区间，趋势取低端。Haiku 5.5 的输入总量超过 100,000 时使用较高一档。这些数值无法还原订阅账单和剩余额度。',
    'Standard global list prices in USD per request. Regional rates, tools, batch, discounts, special contracts and other adjustments are excluded. Unrecognized models, incomplete and flagged fast calls are unpriced. Unknown write lifetimes range from the 5-minute to 1-hour rate. Charts show the lower end. Haiku 5.5 uses the higher tier when total input exceeds 100,000. Estimates do not recover a bill or quota.')+
    `<details class="overhang"><summary>${t('查看每百万 token 单价','View prices per million tokens')}</summary><div class="scrolltable"><table class="table-numbers"><thead><tr><th>Model</th><th>Input</th><th>Output</th><th>5m</th><th>1h</th><th>Read</th></tr></thead><tbody>${[...Object.entries(E.rates),['Haiku 5.5 > 100k',[.5,.05]]].map(([k,[i,r]])=>`<tr><td>${nameOf(k)}</td><td>${i}</td><td>${+(i*5).toFixed(3)}</td><td>${i*1.25}</td><td>${i*2}</td><td>${r}</td></tr>`).join('')}</tbody></table></div></details>`+
    part(t('读写量与疑似重写','Token rule'),
    '在同一文件和轨道内比较相邻调用。项目、模型和速度模式相同，用量完整且无冲突。上次缓存读取与写入之和至少 8,192 tokens。本次缓存总量为上次的 70%–135%，读取不超过上次总量的 20%，写入至少为 60%。这条规则不使用时间，不能确认两次请求的前缀相同。',
    'Compare consecutive calls on the same track in one file, with the same project, model and speed and complete, consistent usage. Prior reads plus writes must reach 8,192 tokens. Current cache volume must be 70–135% of that total, with reads at most 20% and writes at least 60% of the prior total. This rule ignores timing and cannot prove identical prefixes.')+
    part(t('请求间隔与回复间隔','Request and reply timing'),
    '用 requestRef 关联同轨 api-request 的时间。没有对应记录时，用该次回复前最后一条用户输入或工具返回估算，标为 ≈。缺失、顺序异常或重叠时留空。按后一次调用归组。时间线按回复绘制，虚线是两条回复之间的间隔。请求间隔包含上次的响应耗时，回复间隔包含本次的响应耗时。两者都不等于空闲时长。',
    'Link requestRef to the api-request record on the same track. If absent, estimate from the last user input or tool result before that reply (≈). Unavailable or overlapping starts leave an unknown gap. The later call sets the group. The timeline and dashed spans follow replies. Request gaps include the prior response time. Reply gaps include the current one. Neither measures inactivity.')+
    part(t('请求和写入的 TTL','Requested and written TTL'),
    '请求时长取自 requestRef 对应的 api-request.cacheControl。ephemeral 未写 ttl 时默认 5 分钟。没有该字段时读取助手的 promptCacheRequested。输入编号来自同一会话中的 turnPromptId 或 promptId，编号只在本次导入内有效。两种时长同时出现标为混合，单一时长记录互相矛盾标为冲突。读取 cache_creation 中的 5 分钟和 1 小时 token 核对写入。零写入和缺失数据分开显示。只有单一 5 分钟和单一 1 小时不一致才标为时长不符，无法单凭记录断定配置失效。',
    'Request TTL comes from api-request.cacheControl linked by requestRef. An ephemeral marker without ttl defaults to 5 min. Missing fields fall back to promptCacheRequested. Input IDs group matching turnPromptId or promptId values within a session. These aliases only apply to this import. Multiple TTLs are mixed. Conflicting single lifetimes are flagged separately. Write TTL comes from the breakdown in cache_creation. Mismatches count only 5 min versus 1 h in either direction. Zero writes and missing counters are separate. None of these observations establishes a configuration failure.')+
    part(t('轨道分组','Track groups'),
    '按所选范围内的请求间隔分组。只要有一次 5 至不足 60 分钟的间隔，就把该轨道归入这一组。其余轨道中，有一小时以上间隔的单列。所有间隔已知且都不足五分钟时归为连续运行。没有可比较的调用或仍缺时间时归为证据不足。分组包含估算间隔，开关只影响复用候选。每组保留所选轨道内的全部写入。',
    'Group tracks by the request gaps in scope. A gap from 5 to under 60 minutes takes priority, followed by any gap of an hour or more. Continuous tracks have at least one gap and all gaps are known and under five minutes. Other tracks have insufficient timing. Estimated gaps count for grouping even when excluded from reuse. All writes in each selected track stay in the model. ')+
    part(t('复用候选','Reuse candidates'),
    '只考虑请求间隔至少 5 分钟、不足 1 小时的疑似重写。任一次含 1 小时写入、1 小时请求、混合标记或冲突标记时排除。未知起点不会用回复时间补齐。勾选“试算排除估算间隔”后，两次请求均需有匹配的 api-request 记录。切换时长会同时提高其他 5 分钟写入的标价。',
    'Only possible rewrites with request gaps from 5 to under 60 minutes qualify. Both calls must be free of one-hour writes, one-hour requests, mixed markers or conflicting markers. Missing request starts are never replaced with reply times. With estimated gaps excluded, both calls require linked api-request records. Extending lifetime also raises the list rate for the other five-minute writes.')+
    `<p>${t('只试算明确的子代理 5 分钟写入 W。候选量 C 取本次 5 分钟写入和之前缓存量中较小者，并要求上次有 5 分钟写入或对应请求标记、无 1 小时写入。若假设复用率为 p，每个型号按自己的单价求和。当前成本为 W × 5 分钟写入价，模拟成本为 (W − pC) × 1 小时写入价 + pC × 读取价。不模拟额外请求及行为变化。','Only explicit 5-minute subagent writes W are modeled. Candidate C is the smaller of current 5-minute writes and prior cached volume, requiring a prior 5-minute write or request flag and no 1-hour writes. At reuse p, compare W × 5m price to (W − pC) × 1h price + pC × read price per model. Other requests and behavior changes are omitted.')}</p>`+
    `<p><a href="https://platform.claude.com/docs/en/about-claude/pricing" target="_blank" rel="noreferrer">${t('官方单价','Official rates')} ↗</a> · <a href="https://code.claude.com/docs/en/prompt-caching" target="_blank" rel="noreferrer">${t('缓存文档','Cache docs')} ↗</a> · <a href="https://code.claude.com/docs/en/hooks" target="_blank" rel="noreferrer">${t('钩子文档','Hooks')} ↗</a></p>`;
  const notices=`<details class="overhang"><summary>${t('图标许可','Icon licenses')} · Lucide / Feather</summary><pre class="report" tabindex="0">${esc($('#notices').textContent.trim())}</pre></details>`;
  show(mode,title,`<div class="helptext">${mode==='method'?method:mode==='privacy'?privacy:skinControl()+help+button('origins',t('查看对应的 GitHub Issue','Related GitHub issues'),'branch','link')+notices}</div>`,mode==='method'?'large':'',
    `${mode==='privacy'?link('help',t('使用帮助','Quick start')):link('privacy',t('隐私说明','Privacy'))}${mode==='help'?button('import',t('导入日志','Import logs'),'up','btn sm primary'):button('close',t('完成','Done'),'check','btn sm primary')}`);
}


function showImport(error=''){
  show('import',t('导入 Claude Code 日志','Import Claude Code logs'),`
    ${error?`<div class="warnbox" role="alert">${esc(error)}</div>`:''}
    <div class="drop"><div class="big-icon">${icon('folder')}</div>
    <h3>${t('拖入项目文件夹或 JSONL 文件','Drop a project folder or JSONL files')}</h3>
    <p class="note">${t('包含 subagents 子目录，才能看到独立的代理用量。','Include the subagents folder to measure their own calls.')}</p>
    <div class="actions">${button('pick-folder',t('选择文件夹','Choose folder'),'folder','btn primary')}${button('pick-files',t('选择文件','Choose files'),'file')}</div></div>
    <div><p class="note">${t('macOS 在文件选择窗口按 ⌘⇧G，输入下方位置，选中一个项目。','On macOS press ⌘⇧G in the picker, enter this path and choose a project.')}</p>
    <div style="margin-top:8px">${codebox('projectpath','~/.claude/projects/')}</div>
    <p class="note" style="margin-top:8px">Windows · <code>%USERPROFILE%&#92;.claude&#92;projects</code></p></div>
    <p class="note icontext">${icon('lock')}<span>${t('只在此页面内处理，不会上传。成功导入将替换当前日志。大目录建议按项目拆分，支持多选 .jsonl。','Processed inside this page with no uploads. A successful import replaces current logs. Choose individual projects for large directories. Multiple .jsonl files are supported.')}</span></p>`,'',
    `${link('privacy',t('隐私说明','Privacy'),'')}${button('ttldemo',t('TTL 样例','TTL sample'),'','btn sm')}${button('clockdemo',t('305 秒样例','305 s sample'),'','btn sm')}${button('demo',t('载入示例','Load sample'),'beaker','btn sm')}`);
}
function snapshot(){return R.pack(data,c,s,demo);}
let exportFormat='md';
function showExport(){
  const v=snapshot(),json=exportFormat==='json',doc=json?JSON.stringify(v,null,2):R.markdown(v,lang);
  const scope=t('导出按「用量对比」的版本、日期、项目和模型汇总。时间线选区及单个会话不会改变导出范围。原始 ID、路径、项目名称和对话内容均已移除。请检查汇总后再分享。','Uses Compare filters, independent of the timeline, session and plot selection. Conversation text, project names, original IDs and paths are removed. Review aggregates before sharing.');
  show('export',t('导出脱敏报告','Export redacted report'),`
    <div class="spread wrap">${segment('format',[['md',t('Markdown 报告','Markdown report')],['json',t('JSON 团队汇总','Team JSON')]],exportFormat)}
    ${demo?tag(t('模拟数据','Sample data'),'demo'):tag(cohortLabel('B'),'data')}</div>
    <p class="note">${scope}</p>
    ${json&&(!paired()||!c.a.length||!c.b.length)?`<div class="warnbox">${t('此汇总缺少完整的两组记录，不能用于团队复核。请先选择有数据的两版或两段日期。','Team review requires paired groups. Choose two versions or periods containing data before sharing.')}</div>`:''}
    <pre id="export-text" class="report" tabindex="0">${esc(doc)}</pre>`,'large',
    `${button('copy-export-text',t('复制内容','Copy'),'copy','link')}<div class="actions">${button('save-export',json?t('下载汇总','Save JSON'):t('下载报告','Save Markdown'),'down','btn primary')}</div>`);
}
function download(name,content,type='text/plain'){
  const url=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;(dialog.open?dialog:document.body).append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function copy(id){
  const text=document.getElementById(id)?.textContent;
  if(!text)return;
  try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(text);}
  catch{
    const tx=document.createElement('textarea');tx.value=text;tx.style.cssText='position:fixed;top:0;opacity:0';(dialog.open?dialog:document.body).append(tx);tx.select();
    let ok=false;try{ok=document.execCommand('copy');}catch{}tx.remove();
    if(!ok){notify(t('无法访问剪贴板，请手动选中文字复制。','Select and copy the text manually.'));return;}
  }
  notify(t('已复制到剪贴板','Copied to clipboard'));
}
function notify(msg){
  clearTimeout(timer);
  let el=$('#toast');
  if(dialog.open){
    el=dialog.querySelector('.localtoast')||document.createElement('div');el.className='localtoast';el.setAttribute('role','status');dialog.append(el);
  }
  el.textContent=msg;el.hidden=false;timer=setTimeout(()=>{el.hidden=true;},3000);
}
function cancelJob(){
  loadTicket++;
  if(worker){worker.terminate();worker=null;}
  if(workerUrl){ URL.revokeObjectURL(workerUrl);workerUrl=null; }
  $('#files').value='';$('#folders').value='';
}
function useData(loaded,isDemo){
  data=loaded;demo=isDemo;s=E.defaults(data);page='trace';metric='w';group='B';query='';sessionFilter='all';index=0;sortedBy='';descending=true;actor='';focusSID='';reuse=75;
  teamFiles=[];pendingPlan=null;runPolicy={prompt:3,session:8,workflow:true,observe:true};
  cancelJob();closeModal();onData();render(true);
}
function beginLoad(){
  cancelJob();
  show('loading',t('本机解析中','Processing locally'),`
    <div class="progress"><i id="progress" style="width:0"></i></div>
    <p class="note" id="readstatus" role="status">${t('正在检查文件…','Inspecting files…')}</p>`,'',
    `<span class="note">${t('可以随时取消','Cancel at any time')}</span>${button('close',t('取消','Cancel'),'x','btn sm')}`);
  return loadTicket;
}
async function parseInput(files,token){
  if(token===undefined)token=beginLoad();
  if(token!==loadTicket||!dialog.open)return;
  const selected=Array.from(files).filter(f=>/\.jsonl$/i.test(f.name));
  if(!selected.length){showImport(t('未找到 .jsonl 日志。请选择解压后的项目文件夹或文件。','No .jsonl files found. Select an extracted project folder or files.'));return;}
  const update=({read,total,file,files})=>{
    if(token!==loadTicket||!$('#progress'))return;
    $('#progress').style.width=(total?Math.round(100*read/total):0)+'%';
    $('#readstatus').textContent=`${file} / ${files} ${t('个文件','files')} · ${short(read)}B / ${short(total)}B`;
  };
  const end=loaded=>{
    if(token!==loadTicket||!dialog.open)return;
    cancelJob();
    if(!loaded.rows.length){
      showImport(t(`没有找到可计量的 assistant 调用。已扫描 ${n(loaded.stats.lines)} 行，${n(loaded.stats.bad)} 行格式异常，${n(loaded.stats.invalidTime)} 行时间无效。原数据已保留。`,`No measurable assistant calls in ${n(loaded.stats.lines)} lines. ${n(loaded.stats.bad)} malformed, ${n(loaded.stats.invalidTime)} invalid timestamps. Previous data kept.`));return;
    }
    if(loaded.stats.mixedFixtures||loaded.stats.fixtures&&loaded.stats.fixtures!==loaded.stats.files){
      showImport(t('示例和其他日志不能混合分析，请分开选择文件。','Keep sample files separate from other logs. Select one type at a time.'));return;
    }
    useData(loaded,loaded.stats.fixtures>0);
    notify(t(`导入完成 · ${n(loaded.rows.length)} 次调用`,`Imported ${n(loaded.rows.length)} calls`));
  };
  const fail=()=>{if(token===loadTicket){cancelJob();showImport(t('日志读取失败。请检查文件是否可读，或选择更小的项目目录。','Could not read logs. Check access or choose a smaller project directory.'));}};
  const code=$('#engine').textContent+`\nself.onmessage=async function(e){try{const data=await self.BranchEngine.parseFiles(e.data,p=>postMessage({progress:p}));postMessage({result:data});}catch{postMessage({failure:true});}}`;
  const fallback=async()=>{
    if(token!==loadTicket||!dialog.open)return;
    if(worker){worker.terminate();worker=null;}
    if(workerUrl){URL.revokeObjectURL(workerUrl);workerUrl=null;}
    try{end(await E.parseFiles(selected,update,()=>token!==loadTicket));}catch{fail();}
  };
  try{
    // Under file:// WebKit can open a Worker but cannot read cloned File handles in it.
    if(location.protocol==='file:'&&/AppleWebKit/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg\//.test(navigator.userAgent))return fallback();
    // Keep the blob alive until the worker finishes, including under file:// in WebKit.
    workerUrl=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    worker=new Worker(workerUrl);
    worker.onmessage=e=>{const m=e.data;if(m.progress)update(m.progress);else if(m.result)end(m.result);else fallback();};
    worker.onerror=e=>{e.preventDefault();fallback();};worker.postMessage(selected);
  }catch{await fallback();}
}
async function filesFromDrop(transfer){
  const items=Array.from(transfer.items||[]),entries=items.map(i=>i.webkitGetAsEntry?.()).filter(Boolean),fallback=Array.from(transfer.files||[]);
  if(!entries.length)return fallback;
  const list=[];
  async function visit(e,path=''){
    if(e.isFile){
      if(!/\.jsonl$/i.test(e.name))return;
      const f=await new Promise((resolve,reject)=>e.file(resolve,reject));
      if(path)list.push(new File([f],path+f.name,{type:f.type,lastModified:f.lastModified}));
      else list.push(f);
      return;
    }
    if(!e.isDirectory)return;
    const reader=e.createReader();
    for(;;){
      const children=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
      if(!children.length)break;
      for(const child of children)await visit(child,path+e.name+'/');
    }
  }
  for(const item of entries)await visit(item);
  return list;
}
const teamInput=document.createElement('input');teamInput.type='file';teamInput.multiple=true;teamInput.hidden=true;teamInput.accept='.json,application/json';document.body.append(teamInput);
teamInput.addEventListener('change',async()=>{
  const files=[...teamInput.files];teamInput.value='';
  await readTeamFiles(files);
});
async function readTeamFiles(files){
  if(!files.length)return;
  if(files.length>200){notify(t('每批至多 200 份汇总。','Choose up to 200 summaries at a time.'));return;}
  const token=++loadTicket;
  const records=await Promise.all(files.map(async f=>{
    if(f.size>64*1024)return null;
    try{return R.validate(JSON.parse(await f.text()));}catch{return null;}
  }));
  if(token!==loadTicket||page!=='team')return;
  teamFiles=records;render();
}
function render(top=false){
  stopReview();
  selectedBin=null;homeGroup='B';
  document.body.dataset.page=page;
  if(!paired())group='B';
  c=E.compare(data,s);$('#tip').hidden=true;
  drawNav();
  if(page==='trace'){
    root.innerHTML=tracePane();
    renderTrace();
    if(top)window.scrollTo(0,0);
    return;
  }
  const filterable=['home','cache','sessions'].includes(page);
  const tools=page==='cache'&&cacheSession?'<div class="filters"><span>'+t('仅此完整会话','Full session')+'　'+cacheSession+'　'+esc(projectMap.get(cacheScope()[0].project))+'</span><div class="actions">'+button('nav-trace',t('返回时间线','Timeline'),'traces','link')+button('cache-back',t('按观察组试算','Use target group'),'x','btn sm')+'</div></div>':filterable?filters():'';
  const body=({home:dashboard,sessions:sessionsPane,cache:cachePane,guard:guardPane,team:teamPane})[page]();
  root.innerHTML=titleblock()+qualityBox()+tools+body;
  if(top)window.scrollTo(0,0);
  drawPlot();
}
function jump(where,chip='all'){
  if(where!=='cache')cacheSession='';
  if(where==='cache'){
    cacheView='gaps';resetTTL();cacheKind=cacheTrack='';cacheMode='suspect';cacheStart=0;
  }
  if(where!=='trace')cacheReturn=null;
  if(where==='guard')guardPage=0;
  closeModal();page=where;sessionFilter=chip;group='B';query='';index=0;sortedBy=metric;descending=true;render(true);
}


function action(k,btn){
  if(panelAction(k))return;
  if(k==='close'){closeModal();return;}
  if(k.startsWith('tr-'))return traceAction(k.slice(3),btn);
  if(k==='cache-back'){resetTTL();cacheKind=cacheTrack='';cacheStart=0;cacheMode='suspect';cacheSession='';render();return;}
  if(k.startsWith('look-')){
    const row=data.rows[Number(k.slice(5))];
    if(row){
      cacheReturn=page==='cache'?{where:cacheSession,kind:cacheKind,track:cacheTrack,mode:cacheMode,start:cacheStart,view:cacheView,ttlFilter,ttlPage,link:k}:null;
      jumpTrace(row);
    }
    return;
  }
  if(k.startsWith('pin-'))return pinBar(Number(k.slice(4)));
  if(k==='bin-clear')return pinBar(-1);
  if(k==='all-sessions'){
    const g=selectedBin?.label||homeGroup;
    jump('sessions');if(g==='A'){group='A';render();}return;
  }
  if(k.startsWith('homegroup-')){
    homeGroup=k.slice(-1);pinBar(-1);
    document.querySelector('[data-action="'+k+'"]')?.focus({preventScroll:true});
    return;
  }
  if(k==='lang'){lang=t('en','zh');render();return;}
  if(k==='nav-cache'&&page==='trace'&&cacheReturn){
    ({where:cacheSession,kind:cacheKind,track:cacheTrack,mode:cacheMode,start:cacheStart,view:cacheView,ttlFilter,ttlPage}=cacheReturn);
    const link=cacheReturn.link;cacheReturn=null;page='cache';closeModal();render();
    const back=$('.cache-log button[data-action="'+link+'"]');
    back?.scrollIntoView({block:'nearest'});back?.focus({preventScroll:true});return;
  }
  if(k.startsWith('nav-')){cacheSession='';return jump(k.slice(4));}
  if(k==='sub-list'||k==='pause-list')return jump('sessions',k==='sub-list'?'sub':'pause');
  if(k.startsWith('metric-')){
    const old=selectedBin,previous=homeGroup;metric=k.slice(7);render();
    homeGroup=previous;
    pinBar(old?cachedBuckets.findIndex(b=>b.label===old.label&&b.f===old.f):-1);
    document.querySelector('[data-action="'+k+'"]')?.focus({preventScroll:true});return;
  }
  if(k==='swap'){[s.a,s.b]=[s.b,s.a];index=0;render();return;}
  if(k==='reset'||k==='show-all'){resetTTL();s=E.defaults(data);if(k==='show-all')s.mode='all';index=0;query='';sessionFilter='all';group='B';render();return;}
  if(k.startsWith('mode-')){resetTTL();s.mode=k.slice(5);index=0;cacheStart=0;group='B';render();return;}
  if(k==='breakdown')return breakdown();
  if(k==='quality')return qualityModal();
  if(['help','method','privacy'].includes(k))return openHelp(k);
  if(k==='import')return showImport();
  if(k==='pick-files')return $('#files').click();
  if(k==='pick-folder')return $('#folders').click();
  if(k==='ttldemo'||k==='loadttl'){
    if(k==='ttldemo'&&(!demo||teamFiles.length))return show('confirm',t('载入 TTL 样例？','Load TTL sample?'),
      `<p>${t('这会替换内存中的分析和团队汇总。磁盘上的文件不会改变。','This replaces in-memory results and team reports. Files on disk stay unchanged.')}</p>`,'',
      button('close',t('取消','Cancel'),'','btn sm')+button('loadttl',t('载入样例','Load sample'),'beaker','btn primary sm'));
    useData(ttlDemo(E),true);cacheView='ttl';page='cache';render(true);return;
  }
  if(k==='clockdemo'||k==='loadclock'){
    if(k==='clockdemo'&&(!demo||teamFiles.length))return show('confirm',t('载入 305 秒样例？','Load 305 s sample?'),
      `<p>${t('这会替换内存中的分析和团队汇总。磁盘上的文件不会改变。','This replaces in-memory results and team reports. Files on disk stay unchanged.')}</p>`,'',
      button('close',t('取消','Cancel'),'','btn sm')+button('loadclock',t('载入样例','Load sample'),'beaker','btn primary sm'));
    const sample=clockDemo(E);
    useData(sample,true);prepareTrace(sample.rows[1].sid,sample.rows[1]);render(true);
    if(floatingInspect())visibleInspector(true);
    return;
  }
  if(k==='clear'||k==='demo'){
    if(!demo||teamFiles.length)return show('confirm',t('替换内存中的结果？','Replace in-memory results?'),`<p class="helptext">${t('当前分析和团队汇总将被清除，并重新载入模拟数据。磁盘上的文件不会被修改。','Current analysis and team summaries will be cleared and replaced with sample logs. Files on disk stay unchanged.')}</p>`,'',
      button('close',t('取消','Cancel'),'','btn sm')+button('reload',t('清空并载入示例','Clear and load sample'),'back','btn primary sm'));
    return useData(demoData(E),true);
  }
  if(k==='reload'){useData(demoData(E),true);notify(t('已清空本地结果','Local results cleared'));return;}
  if(k==='export'&&page==='cache'&&cacheScope().length)return gapPreview();
  if(k==='export'){exportFormat=page==='team'?'json':'md';return showExport();}
  if(k.startsWith('format-')){exportFormat=k.slice(7);return showExport();}
  if(k==='save-note'&&pop==='trace-note')return download('branchlight-'+(demo?'sample-':'')+'trace.md',$('#trace-note').textContent,'text/markdown');
  if(k==='save-export'){
    const content=$('#export-text').textContent;
    download('branchlight-'+(demo?'sample-':'')+(exportFormat==='md'?'review.md':'summary.json'),content,exportFormat==='md'?'text/markdown':'application/json');return;
  }
  if(k.startsWith('copy-'))return copy(k.slice(5));
  if(k.startsWith('open-'))return openSession(k.slice(5),btn.closest('[data-actor]')?.dataset.actor||'');
  if(k.startsWith('agent-')){actor=k.slice(6);actorPage=0;return openSession(focusSID);}
  if(k.startsWith('actor-')){actorPage+=k.endsWith('next')?1:-1;return openSession(focusSID);}
  if(k.startsWith('list-')){index+=k.endsWith('next')?1:-1;render();return;}
  if(k.startsWith('chip-')){sessionFilter=k.slice(5);index=0;render();return;}
  if(k.startsWith('group-')){group=k.slice(6);index=0;render();return;}
  if(k.startsWith('sort-')){
    const name=k.slice(5);descending=sortedBy===name?!descending:!['project','models'].includes(name);sortedBy=name;index=0;render();return;
  }
  if(k==='reset-policy'){runPolicy={prompt:3,session:8,workflow:true,observe:true};render();return;}
  if(k.startsWith('policy-')){runPolicy.observe=k==='policy-watch';render();return;}
  if(k==='show-hits')return showHits();
  if(k==='guard-view')return show('source',t('启动器源码','Launcher source'),`<p class="note">${guardName()} · ${t('下载后先用 test 自检。','Run test after saving.')}</p><pre class="report" tabindex="0" id="guard-src">${esc(guardSource())}</pre>`,'large',button('copy-guard-src',t('复制源码','Copy source'),'copy','link')+button('guard-download',t('下载启动器','Save launcher'),'down','btn primary'));
  if(k==='guard-download'){download(guardName(),guardSource(),'text/x-python');return;}
  if(k==='plan-start')return showPlan();
  if(k==='plan-read')return planInput.click();
  if(k==='plan-save')return download('branchlight-pair.json',$('#plan-source').textContent,'application/json');
  if(k==='plan-apply'&&pendingPlan){s=pendingPlan;pendingPlan=null;metric='w';jump('home');notify(t('已应用模板，可在导出窗口中下载 JSON 汇总。','Filters applied. Export a JSON summary from Compare.'));return;}
  if(k==='team-import')return teamInput.click();
  if(k==='team-preview')return teamPreview();
  if(k==='team-print'&&pop==='review')return window.print();
  if(k==='team-save'){download('branchlight-team.md',teamText(),'text/markdown');return;}
  if(k==='clear-team'){teamFiles=[];render();return;}
  if(k==='sample-team'){teamFiles=sampleTeam();render();return;}
}
document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-action]');
  if(el){action(el.dataset.action,el);return;}
  const row=ev.target.closest('[data-open]');if(row)openSession(row.dataset.open,row.dataset.actor||'');
  if(ev.target===dialog){
    const b=dialog.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)closeModal();
  }
});
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  if(pop==='loading')cancelJob();
  if(pop==='pending-plan')pendingPlan=null;
  dialog.innerHTML='';pop='';
});
document.addEventListener('input',ev=>{
  const el=ev.target;
  if(el.id==='search'){query=el.value;index=0;$('#sessionTable').innerHTML=sessionsBody();return;}
  if(el.id==='reuse'){reuse=Number(el.value);$('#reuseValue').textContent=reuse+'%';$('#cachePrices').innerHTML=cachePrices();return;}
  if(el.dataset.limit){
    const numbers=$$('[data-limit]');
    if(!numbers.every(x=>x.validity.valid)){
      $('#replay').innerHTML=`<div class="warnbox">${t('上限必须是 0 到 10,000 之间的整数。','Enter whole numbers from 0 to 10,000.')}</div>`;$('#install').innerHTML='';return;
    }
    guardPage=0;
    for(const num of numbers)runPolicy[num.dataset.limit]=num.valueAsNumber;
    $('#replay').innerHTML=replayBlock();$('#install').innerHTML=installBlock();
  }
});
document.addEventListener('change',ev=>{
  const el=ev.target;
  if(el.id==='files'||el.id==='folders'){if(el.files.length)parseInput([...el.files]);return;}
  if(el.id==='only-logged'){
    loggedOnly=el.checked;cacheStart=0;render();$('#only-logged')?.focus({preventScroll:true});return;
  }
  if(el.id==='cache-track'){
    resetTTL();
    cacheTrack=el.value;cacheMode='suspect';cacheStart=0;render();$('#cache-track')?.focus({preventScroll:true});return;
  }
  if(el.id==='cache-kind'){
    resetTTL();
    cacheTrack='';cacheKind=el.value;cacheStart=0;render();$('#cache-kind')?.focus({preventScroll:true});return;
  }
  if(el.id==='workflow'){runPolicy.workflow=el.checked;render();return;}
  const k=el.dataset.field;if(!k)return;
  if(k==='metric'){metric=el.value;sortedBy=metric;descending=true;}
  else if(k==='actor'){actor=el.value;actorPage=0;openSession(focusSID);return;}
  else if(Object.hasOwn(s,k)){
    const old=s[k];s[k]=el.value;
    if(k==='a'&&s.a===s.b)s.b=old;
    if(k==='b'&&s.a===s.b)s.a=old;
    if(s.mode==='date'&&(!el.value&&/[01]$/.test(k)||!el.validity.valid||s.a0>s.a1||s.b0>s.b1||!(s.a1<s.b0||s.b1<s.a0))){
      s[k]=old;el.value=old;notify(t('请选择有效且不重叠的两个日期区间。','Choose two valid, non-overlapping date windows.'));return;
    }
  }
  index=0;resetTTL();cacheStart=0;render();
});
function isDrag(ev){return (ev.dataTransfer?.types||[]).includes('Files');}
function dragView(show){
  if(page==='team')$('#dropcover').textContent=t('松开以读入 JSON 汇总或 JSONL 日志','Drop JSON reports or JSONL logs');
  $('#dropcover').hidden=!show||dialog.open;
  $('.drop')?.classList.toggle('dragging',!!show);
}
document.addEventListener('dragenter',ev=>{
  if(!isDrag(ev))return;ev.preventDefault();dragging++;dragView(true);
});
document.addEventListener('dragleave',ev=>{if(dragging>0)dragging--;if(!dragging)dragView(false);});
document.addEventListener('dragover',ev=>{if(isDrag(ev)){ev.preventDefault();ev.dataTransfer.dropEffect='copy';}});
document.addEventListener('drop',async ev=>{
  ev.preventDefault();dragging=0;dragView(false);
  if(!isDrag(ev))return;
  if(dialog.open&&pop!=='import'){notify(t('请先关闭当前对话框。','Close this dialog before dropping files.'));return;}
  const dropped=Array.from(ev.dataTransfer.files||[]);
  if(!dialog.open&&page==='team'&&dropped.length&&dropped.every(f=>/\.json$/i.test(f.name))){
    await readTeamFiles(dropped);return;
  }
  const promise=filesFromDrop(ev.dataTransfer);
  const token=beginLoad();
  try{const list=await promise;await parseInput(list,token);}
  catch{if(token===loadTicket)showImport(t('文件夹读取失败，请用选择文件夹按钮。','Unable to read dropped folder. Use the folder picker.'));}
});
document.addEventListener('keydown',ev=>{
  if(dialog.open)return;
  const el=ev.target.closest?.('[data-bar]');
  if(el){
    if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();pinBar(Number(el.dataset.bar));return;}
    if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){
      ev.preventDefault();const next=Number(el.dataset.bar)+(ev.key==='ArrowRight'?1:-1);
      document.querySelector('[data-bar="'+next+'"]')?.focus();return;
    }
  }
  if(ev.key==='Escape'&&selectedBin){pinBar(-1);return;}
  if(ev.key==='/'&&!ev.metaKey&&!ev.ctrlKey&&!ev.altKey&&!['INPUT','TEXTAREA','SELECT'].includes(ev.target.tagName)){
    ev.preventDefault();
    if(page==='trace'){
      if(!$('#pool')?.offsetWidth||studio.focus)traceAction('pool');
      if(!studio.find)traceAction('search');
      $('#pool-query')?.focus();return;
    }
    if(page!=='sessions')jump('sessions');$('#search')?.focus();
  }
});
document.addEventListener('pointerover',e=>{const el=e.target.closest('[data-bar]');if(el)showTip(el);});
document.addEventListener('focusin',e=>{const el=e.target.closest('[data-bar]');if(el)showTip(el);});
for(const k of ['pointerout','focusout'])document.addEventListener(k,e=>{if(e.target.closest('[data-bar]'))$('#tip').hidden=true;});
window.addEventListener('scroll',()=>$('#tip').hidden=true,{passive:true});
let redraw;
window.addEventListener('resize',()=>{clearTimeout(redraw);redraw=setTimeout(()=>{if(page==='trace'){setBenchSize();drawTimeline(true);hidePreview();}else drawPlot();},65);});
window.addEventListener('error',()=>{const el=$('#err');el.textContent=t('操作未完成，请重试或重新载入页面。','Action failed. Retry or reload this page.');el.hidden=false;setTimeout(()=>el.hidden=true,3800);});
onData();render();
