
// All controls on these pages read the same filtered data as the offline report.
// Nothing is posted. References to public reports are ordinary, user-initiated links.
const ccIssues='https://github.com/anthropics/claude-code/issues/';
const reportsByPage={
  trace:120261,home:117010,sessions:114899,cache:120261,guard:113510
};

const issueAnchor=(id,text)=>`<a class="ref-external" href="${ccIssues+id}" target="_blank" rel="noopener noreferrer">${text||'#'+id} ↗</a>`;
function issueReferences(){
  return `<div class="issue-document"><div class="issue-head">${icon('branch')} anthropics / claude-code</div>
     <p>${t('以下是用户在 Claude Code 官方仓库提交的反馈。链接需要联网，程序不会上传本地日志。','These are user reports in the Claude Code repository. Opening a link requires a connection. Local logs are never attached.')}</p>
     ${[
      [120261,t('停顿后的缓存写入','Cache writes after pauses'),
       t('作者在一台 Mac 的 24 小时记录中统计到 574 次超过 5 分钟的停顿，称其中 572 次发生了上下文重写。','The author reports 572 context rewrites in 574 subagent gaps over five minutes on one Mac in a day.'),
       t('时间线标出符合条件的调用。试算页区分时间间隔、疑似重写、可计价候选。单凭用量字段无法验证前缀相同。','The timeline flags calls. Cache separates gaps, possible rewrites and priced candidates. Counters cannot establish prefix identity.')],
      [113510,t('单轮发起几十个子代理','Dozens of subagents per request'),
       t('用户报告一次普通提示拉起了大量代理，希望得到提醒或设置上限。','The user describes a large, unexpected fan-out and asks for a warning or cap.'),
       t('代理限制页可先回放历史，再按需要下载单次启动脚本。它只能处理触发对应钩子的请求。','Replay a policy in Limits, then optionally save a one-run launcher. It only sees matching hook events.')],
      [117010,t('版本变化后更快触顶','Faster limit exhaustion after an update'),
       t('用户报告从 2.1.337 更新到 2.1.346 后更快达到限额，三次另外购买用量。','The author reported reaching caps sooner after moving from 2.1.337 to 2.1.346 and buying extra credits three times.'),
       t('对比每次写入与调用数，再检查项目、模型、速度和角色。版本对照无法单独证明因果。','Compare writes per call and call counts. Check project, model, speed and role mix. Versions alone do not establish cause.')],
      [114899,t('按项目查看用量','Usage per project'),
       t('用户想知道哪些项目消耗最多，便于决定先改哪里。','The user wants to see where the most usage occurred to prioritize changes.'),
       t('会话页按项目和模型过滤，在本机追溯到具体调用。','Filter Sessions by project or model, then follow the local records down to individual calls.')]
     ].map(([id,title,request,response])=>`<section><h3>${issueAnchor(id)} ${title}</h3><p>${request}</p><p>${response}</p></section>`).join('')}
     <p>${t('统计疑似重写时，分母只包括至少 5 分钟、不足 1 小时的间隔。','The denominator counts gaps from five minutes up to, but excluding, one hour.')} ${issueAnchor('120261#issuecomment-8140560680',t('分母讨论','Gap denominator'))}</p>
     <p>${issueAnchor('120261#issuecomment-8077188708',t('作者的后续更正','Author follow-up'))}　${t('作者撤回了全员默认使用 1 小时缓存的建议。','The author withdrew the suggestion to make one-hour cache universal.')}
     ${issueAnchor('120261#issuecomment-8062338498',t('另一份样本','Another sample'))}　${t('复用量不足时，延长时长反而更贵。','Longer retention can cost more at lower reuse.')}</p>
     <p>${t('内置示例为合成记录，未导入任何发帖者的私有日志。','All sample records are synthetic. No private logs from the reporters were used.')}</p></div>`;
}
function showReports(){
  show('origins',t('GitHub 上的用户反馈','GitHub reports'),issueReferences(),'large',
    `${link('method',t('计算方法','Method'))}${button('close',t('完成','Done'),'check','btn sm primary')}`);
}
function titleblock(){
  const where=viewTitle()[page];
  const span=data.days.length?`${data.days[0]}${data.days.length>1?' – '+data.days.at(-1):''}`:'';
  const area=page==='cache'?cacheSession?t('完整会话内的子代理写入','All subagent writes in this session'):t('观察组内的子代理写入','Target group · subagent writes'):
    page==='guard'?t('按导入日志回放，运行前核对请求','Replay the recorded requests before running'):
    page==='team'?t('在本机对齐多份汇总','Compare local paired reports'):`${n(data.rows.length)} ${t('次调用',data.rows.length===1?'call':'calls')}`;
  return `<div class="spread titleblock"><div><h1>${where}</h1>
    <div class="subtext"><span>${smallLabel()}</span><span>${area}</span>${page==='team'?'':`<span>${span}</span><span>${n(data.meta.sessions.length)} ${t('个会话',data.meta.sessions.length===1?'session':'sessions')}</span>`}</div></div>
    ${reportsByPage[page]?button('origins','GitHub　#'+reportsByPage[page],'branch','open-report',`title="${t('对应的用户反馈','Related user reports')}"`):''}
  </div>`;
}
let cacheMode='suspect',cacheStart=0;
const cacheColumns=()=>[
  t('会话','Session'),t('子代理','Track'),'UTC',t('间隔','Gap'),
  t('上次上下文','Previous context'),t('读取','Read'),t('本次写入','Write'),
  t('试算候选','Eligible'),t('定位','Trace')
];
function cacheLog(){
  const list=cacheRows().filter(r=>r.aid&&(
    cacheMode==='every'?r.interval>=E.MINUTE*5:cacheMode==='eligible'?r.candidate>0:!!r.pause));
  list.sort((a,b)=>b.approx-a.approx||b.w-a.w||b.t-a.t);
  const per=12;cacheStart=clamp(cacheStart,0,Math.max(0,Math.ceil(list.length/per)-1));
  const refs=new Map(data.rows.map((r,i)=>[r,i]));
  const lines=list.slice(per*cacheStart,per*(cacheStart+1)).map(r=>{
    const key=refs.get(r),link='look-'+key;
    return `<tr data-open="${r.sid}" data-action="${link}" data-actor="${r.aid}">
    <td><button data-action="${link}">${r.sid}</button></td><td>${r.aid}</td>
    <td class="nowrap">${dt(r.day)} ${time(r.t)}</td>
    <td class="${r.pause?'signal-text':''}">${elapsed(r.interval,true)}</td><td>${r.prevCache!=null?n(r.prevCache):'—'}</td>
    <td>${readVal(r,'r')}</td><td>${readVal(r,'w')}</td><td>${r.candidate?n(r.candidate):'—'}</td>
    <td class="chev">${icon('next')}</td></tr>`;
  }).join('');
  return `<div class="desk-band"><div class="flat-tabs">
    ${[['suspect',t('疑似重写','Possible rewrites')],['every',t('全部长间隔','All long gaps')],['eligible',t('可试算','Eligible')]].map(([k,v])=>button('rangeview-'+k,v,'','',pressed(cacheMode===k))).join('')}
    </div><div class="band-extra">${list.length} ${t('次','calls')}　${link('method',t('判定规则','Rules'),'')}</div></div>
    ${lines?`<div class="scrolltable"><table class="cache-log"><thead><tr>${cacheColumns().map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${lines}</tbody></table></div>
    ${list.length>per?pager(list.length,per,cacheStart,'cachelist-'):''}`:`<div class="no-candidates">${t('这组日志没有符合条件的记录。可切换到全部长间隔。','No matching records in this group. Check all long gaps.')}</div>`}`;
}

function gapPreview(){
  const text=R.gapNote(cacheRows(),demo,lang);
  show('gap-note',t('间隔汇总','Gap summary'),`
    <p class="note">${t('仅包含所选范围的汇总数字，不含路径、标识、日期或对话。用量仍可能被识别，请检查后再分享。','Counts only. No paths, identifiers, dates or chat text. Review the totals for identifying information before sharing.')}</p>
    <pre class="report" id="gap-note" tabindex="0">${esc(text)}</pre>`,'large',
    `${button('save-gaps',t('保存 Markdown','Save Markdown'),'down','btn sm')}${button('copy-gap-note',t('复制汇总','Copy summary'),'copy','btn sm primary')}`);
}

function cachePane(){
  const use=cacheRows();if(!use.length)return noRows();
  const q=E.scenario(use,reuse),stats=E.pauseStats(use);
  const statsRows=[
    [t('同轨间隔 ≥ 5 分钟','Track gap ≥ 5 min'),n(stats.gaps)],
    [t('其中小于 1 小时','Of those, under 1 hour'),n(stats.underHour)],
    [t('疑似重写 / 5 至不足 60 分钟','Flagged / gaps in [5, 60) min'),n(stats.flagged)+' / '+n(stats.underHour)],
    [t('符合试算','Priced candidates'),n(stats.eligible)],
    [t('候选写入','Candidate writes'),n(q.eligible)],
    [t('时长或单价缺失','Unknown TTL or rate'),n(q.missing)]
  ];
  return `<div class="assay-console">
     <section class="variant-editor">
      <div class="desk-band"><h2>${t('子代理缓存','Subagent cache')}</h2>${link('summary-gaps',t('间隔汇总','Gap summary'),'share')}</div>
      <dl class="kv-grid desk-stats">${statsRows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="reuse-calibration">
         <label class="spread" for="reuse"><strong>${t('假设复用率','Assumed reuse')}</strong><output id="reuseValue" class="range-value">${reuse}%</output></label>
         <input type="range" min="0" max="100" step="1" id="reuse" value="${reuse}" ${q.eligible?'':'disabled'}>
         <div class="spread"><span>0%</span><span>50%</span><span>100%</span></div>
      </div>
      <p class="quiet-line">${t('间隔可能包含等待响应的时间。仅凭计数无法确认缓存失效。','Gaps may include response time. Counters alone cannot confirm cache eviction.')}</p>
     </section>
     <section class="variant-chart"><div class="desk-band"><h2>${t('缓存写入与复用成本','Cost of writes and reuse')}</h2><span>${t('标准 API 估值','API list rates')}　USD</span></div>
     <div id="cachePrices">${cachePrices()}</div></section>
    </div>
    <section id="cache-log-view">${cacheLog()}</section>
    <details class="tech-fold"><summary>${t('如何复测缓存时长','Retest cache lifetime')}</summary>
      <p class="note">${t('优先缩短等待，再单次测试较长的缓存时长。该设置还可能影响其他非主会话请求。运行 Claude 会消耗正常额度。','Check long waits first. When testing a longer cache in a single run, other non-main requests may also be affected. Running Claude will use your normal allowance.')}</p>
      ${codebox('cachecmd','CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL=1h claude')}
      <div class="spread wrap"><span class="note">macOS / Linux · Claude Code 2.1.242+</span>${link('method',t('查看判定规则与公式','Rules and formulas'))}</div>
    </details>`;
}
function cachePrices(){
  const r=E.scenario(cacheRows(),reuse),diff=r.after-r.before;
  if(!r.w)return `<div class="empty">${icon('cache')}<h3>${t('没有可估价的 5 分钟写入','No priced 5-minute writes')}</h3><p>${t('导入包含模型和时长明细的子代理日志。','Include subagent logs with model and cache lifetime fields.')}</p>${link('quality',t('检查导入','Check import'))}</div>`;
  const y=v=>100-clamp(100*v/r.upper,0,100);
  const current=y(r.before),est=y(r.after),yEnd=y(r.upper-r.discount);
  const even=r.breakEven!=null&&r.breakEven<=1?r.breakEven*100:null;
  const point=t('估计差额','Est. change');
  const tone=diff>0?'signal-text':'cool-text';
  const label=t('当前 5 分钟','Current 5 min'),variant=t('模拟 1 小时','Modeled 1 hour');
  return `<div class="curve-keys" aria-live="polite">
   <div><i></i>${label}<b>${money(r.before)}</b></div><div><i></i>${variant}<b>${money(r.after)}</b></div>
   <div>${point} <b class="${tone}">${diff>0?'+':diff<0?'−':''}${money(Math.abs(diff))}</b></div>
  </div>
  <div class="curve-casing">
    <div class="cost-curve">
      ${Array.from({length:5},(_,i)=>`<span class="curve-y" style="top:${i*25}%">${money(r.upper*(4-i)/4)}</span><span class="curve-x" style="left:${i*25}%">${i*25}%</span>`).join('')}
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
       <path class="curve-grid" d="M0 0H100V100H0ZM0 25H100M0 50H100M0 75H100M25 0V100M50 0V100M75 0V100"/>
       <path class="curve-savings" d="M0 0L100 ${yEnd}V${current}H0Z"/>
       <path class="curve-base" d="M0 ${current}H100"/>
       <path class="curve-modeled" d="M0 0L100 ${yEnd}"/>
      </svg>
      ${even==null?'':`<span class="even-marker" style="left:${even}%;top:${current}%" title="${pct(r.breakEven)}"></span>`}
      <span class="sensitivity-cursor" style="left:${reuse}%"><i style="top:${est}%"></i></span>
    </div>
  </div>
  <div class="curve-notes"><span>${t('持平所需复用率','Break-even reuse')} <b>${even==null?t('超过 100% 或无候选','Above 100% or no candidates'):pct(r.breakEven)}</b></span><span>${short(r.w)} ${t('计价写入 tokens','priced write tokens')}</span></div>
  <p class="quiet-line">${t('仅对有计价信息的 5 分钟子代理写入建模。无法据此计算订阅扣费或剩余额度。','Model covers priced 5-minute subagent writes only. It cannot predict charges or remaining quota.')}</p>`;
}


let flagView='hits',guardPage=0;
function replayBlock(){
  const rows=E.replay(data.events,runPolicy),hits=rows.filter(x=>x.reason);
  const sessions=new Set(hits.map(x=>x.e.sid)).size;
  const allAgents=rows.filter(x=>x.e.tool!=='Workflow').length;
  const labels={prompt:t('单轮上限','Prompt cap'),session:t('会话上限','Session cap'),workflow:'Workflow'};
  const use=flagView==='hits'?hits:rows;
  const per=150;guardPage=clamp(guardPage,0,Math.max(0,Math.ceil(use.length/per)-1));
  const heading=runPolicy.observe?t('预计提示','Would flag'):t('预计拦截','Would block');
  const columnTitles=['UTC',t('会话','Session'),t('轮次','Turn'),t('工具','Tool'),t('本轮已通过','In turn'),t('会话已通过','In session'),t('触发项','Limit')];
  const compact=use.slice(guardPage*per,(guardPage+1)*per).map(({e,reason,sc,pc})=>{
    const attrs=e.callIndex==null?'':` data-action="look-${e.callIndex}"`;
    return `<tr${attrs}><td>${dt(e.day)} ${time(e.t)}</td>
      <td>${attrs?button('look-'+e.callIndex,e.sid,'','trace-route',`title="${t('返回这条请求所在的调用','Locate the call behind this request')}"`):e.sid}</td>
      <td>${e.pid||'—'}</td><td>${e.tool}</td>
      <td>${e.tool==='Workflow'?'—':n(pc)}</td><td>${e.tool==='Workflow'?'—':n(sc)}</td>
      <td class="${reason?'signal-text':''}">${labels[reason]||'—'}</td></tr>`;
  }).join('');
  const buckets=Array.from({length:Math.min(300,rows.length)},()=>({n:0,h:0}));
  rows.forEach(({reason},i)=>{const bin=buckets[Math.floor(i*buckets.length/rows.length)];bin.n++;if(reason)bin.h++;});
  const strip=buckets.map(bin=>`<i style="--hit:${100*bin.h/bin.n}%"></i>`).join('');
  return `<div class="replay-overview">
   <div class="desk-band"><h2>${t('历史回放','Historical replay')}</h2>${hits.length?link('show-hits',t('查看命中记录','Inspect matches')):''}</div>
   <div class="replay-state"><strong>${heading}　${n(hits.length)} / ${n(rows.length)}</strong><span>${t('涉及会话','Sessions')}　${n(sessions)}</span><span>Agent / Task　${n(allAgents)}</span>
   <span>Workflow　${n(rows.length-allAgents)}</span></div>
   ${strip?`<div class="event-strip" role="img" aria-label="${t('按时间先后排列，橙色为命中','Requests in time order. Orange shows matches.')}">${strip}</div>`:''}
   <div class="replay-state reason-meter">${Object.entries(labels).map(([k,v])=>`<span>${v}　<b>${n(hits.filter(r=>r.reason===k).length)}</b></span>`).join('')}<span class="flag-explain"><i></i>${t('命中','Matched')}</span></div>
  </div>
  ${data.stats.missingPrompt?`<p class="quiet-line">${t(`${data.stats.missingPrompt} 条请求缺提示 ID，各会话分别并入一个未知轮次。`,`${data.stats.missingPrompt} records without turn IDs share one fallback turn per session.`)}</p>`:''}
  <div class="desk-band"><div class="flat-tabs">
   ${button('showlog-hits',t('命中请求','Matches'),'','',pressed(flagView==='hits'))}
   ${button('showlog-every',t('全部请求','All requests'),'','',pressed(flagView==='every'))}
   </div><span>${n(use.length)} ${t('条请求','requests')}</span></div>
  ${compact?`<div class="scrolltable replay-scroll"><table class="replay-log"><thead><tr>${columnTitles.map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${compact}</tbody></table></div>
    ${use.length>per?pager(use.length,per,guardPage,'guardlist-'):''}`:`<div class="no-candidates">${t(rows.length?'没有请求命中。':'未发现可回放的请求。',rows.length?'No matching requests.':'No requests available to replay.')}</div>`}`;
}
function panelAction(key){
  if(key==='summary-gaps'&&page==='cache'){gapPreview();return true;}
  if(key==='save-gaps'&&pop==='gap-note'){
    download('branchlight-'+(demo?'sample-':'')+'gaps.md',$('#gap-note').textContent,'text/markdown');
    return true;
  }
  if(key==='origins'){showReports();return true;}
  const [cmd,k]=key.split('-');
  if(page==='cache'&&(cmd==='rangeview'||cmd==='cachelist')){
    if(cmd==='rangeview'){cacheMode=k;cacheStart=0;}
    else cacheStart+=k==='next'?1:-1;
    $('#cache-log-view').innerHTML=cacheLog();return true;
  }
  if(page==='guard'&&(cmd==='showlog'||cmd==='guardlist')){
    if(!$$('[data-limit]').every(x=>x.validity.valid))return true;
    if(cmd==='showlog'){flagView=k;guardPage=0;}
    else guardPage+=k==='next'?1:-1;
    $('#replay').innerHTML=replayBlock();return true;
  }
  return false;
}
function teamPlot(result,packet){
  const valid=result.valid,values=valid.flatMap(x=>[x.change,x.adjusted]).filter(Number.isFinite);
  if(!values.length)return '';
  const low=Math.min(0,...values),high=Math.max(0,...values);
  const floor=low<0?Math.floor(low*10)/10:0,ceil=high>0?Math.ceil(high*10)/10:low===0?.1:0;
  const x=v=>(v-floor)/(ceil-floor)*100;
  const row=(entry,i)=>{
    const values=[entry.change,entry.adjusted],xs=values.filter(Number.isFinite).map(x);
    if(!xs.length)return '';
    return `<div class="review-line">
      <span>${packet.rows[i].id}</span>
      <div class="review-ruler">
        <i class="zero" style="left:${x(0)}%"></i>
        ${xs.length===2?`<b style="left:${Math.min(...xs)}%;width:${Math.abs(xs[1]-xs[0])}%"></b>`:''}
        ${values.map((v,j)=>Number.isFinite(v)?`<i class="review-pin v${j}" style="left:${x(v)}%" title="${j?t('对齐后','Matched'):t('原始变化','Raw')}　${signPct(v)}"></i>`:'').join('')}
      </div>
      <span>${packet.rows[i].coverage}</span>
    </div>`;
  };
  return `<section class="review-plot" aria-label="${t('各文件的原始与对齐后变化率','Observed and matched change per report')}">
    <div class="plot-intro"><strong>${t('每次调用写入量的变化','Writes per call')}</strong><span><i class="review-pin v0"></i>${t('原始','Observed')}</span><span><i class="review-pin v1"></i>${t('对齐后','Matched')}</span><span>${t('覆盖率','Coverage')}</span></div>
    <div class="review-scroll">${valid.map(row).join('')}</div>
    <div class="review-line summary-ticks"><span></span><div class="review-ruler">${[0,.25,.5,.75,1].map(v=>`<span style="left:${v*100}%">${signPct(floor+(ceil-floor)*v)}</span>`).join('')}</div><span></span></div>
  </section>`;
}
