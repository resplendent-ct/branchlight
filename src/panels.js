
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
      [120261,t('请求间隔与缓存写入','Request timing and cache writes'),
       t('作者在一台 Mac 的 24 小时记录中统计到 574 次超过 5 分钟的停顿，称其中 572 次发生了上下文重写。','The author reports 572 context rewrites in 574 subagent gaps over five minutes on one Mac in a day.'),
       t('时间线按用量标出疑似重写。缓存页按请求间隔筛选复用候选，TTL 核对页可以区分同一轮和下一轮派发的子代理。','Token counts flag possible rewrites. Request gaps determine the reuse window. TTL check groups new subagents by input so you can compare turns.')],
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
     <p>${issueAnchor('120261#issuecomment-8194175121',t('作者复算','Recount'))}　${issueAnchor('120261#issuecomment-8255996387',t('三种计时方式','Three clocks'))}　${issueAnchor('120261#issuecomment-8140560680',t('间隔分母','Gap denominator'))}</p>
     <p>${issueAnchor('120261#issuecomment-8177096144',t('连续运行实验','Continuous runs'))}　${t('Tribute 在没有长时间停顿的子代理上测得 1 小时写入的标价估值更高。','Tribute measured higher list-price estimates on uninterrupted subagent runs with 1-hour writes.')}</p>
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
  const cache=page==='cache';
  const days=cache?[...new Set(cacheRows().map(r=>r.day))]:data.days;
  const sessions=cache?new Set(cacheRows().map(r=>r.sid)).size:data.meta.sessions.length;
  const span=days.length?`${days[0]}${days.length>1?' – '+days.at(-1):''}`:'';
  const area=cache&&cacheView==='ttl'?t('子代理请求与写入','Subagent requests and writes'):cache?cacheSession?t('当前会话的子代理写入','Session · subagent writes'):s.mode==='all'?t('子代理写入','Subagent writes'):t('观察组内的子代理写入','Target group · subagent writes'):
    page==='guard'?t('按导入日志回放，运行前核对请求','Replay the recorded requests before running'):
    page==='team'?t('在本机对齐多份汇总','Compare local paired reports'):`${n(data.rows.length)} ${t('次调用',data.rows.length===1?'call':'calls')}`;
  return `<div class="spread titleblock"><div><h1${cache?' class="sr-console"':''}>${where}</h1>
    ${cache?`<div class="cache-views">${segment('cacheview',[['gaps',t('间隔与试算','Gaps & cost')],['ttl',t('TTL 核对','TTL check')]],cacheView)}</div>`:''}
    <div class="subtext"><span>${smallLabel()}</span><span>${area}</span>${page==='team'?'':`<span>${span}</span><span>${n(sessions)} ${t('个会话',sessions===1?'session':'sessions')}</span>`}</div></div>
    ${reportsByPage[page]?button('origins','GitHub　#'+reportsByPage[page],'branch','open-report',`title="${t('对应的用户反馈','Related user reports')}"`):''}
  </div>`;
}

let cacheMode='suspect',cacheStart=0,cacheKind='',cacheTrack='',loggedOnly=false,cacheReturn=null;
const gapAxes=()=>[
  ['request',t('请求 → 请求','Request → request'),'interval',4],
  ['idle',t('回复 → 请求','Reply → request'),'idleGap',6],
  ['reply',t('回复 → 回复','Reply → reply'),'replyGap',5]
];
const gapRanges=()=>[
  ['short',t('< 5 分钟','< 5 min'),'shortRewrites'],
  ['window',t('5 至不足 60 分钟','5 to < 60 min'),'rewrites'],
  ['long',t('≥ 1 小时','≥ 1 h'),'longRewrites']
];
function clockCell(mode){
  const [prefix,name,range]=mode.split('_');
  if(prefix!=='cell')return;
  const axis=gapAxes().find(a=>a[0]===name),bucket=gapRanges().find(b=>b[0]===range);
  if(axis&&bucket)return {label:axis[1]+' · '+bucket[1],column:axis[3],
    test:r=>r.replyGap!=null&&E.windowOf(r[axis[2]])===range};
}
const cacheModes=()=>[
  ['suspect',t('疑似重写','Possible rewrites'),r=>r.rewrite],
  ['every',t('请求 ≥ 5 分钟','Requests ≥ 5 min'),r=>r.interval>=5*E.MINUTE],
  ['short',t('短间隔重写','Short-gap writes'),r=>r.rewrite&&E.windowOf(r.interval)==='short'],
  ['diff',t('计时差异','Clock differences'),r=>r.disagrees],
  ['missing',t('缺少时间','Unknown starts'),r=>r.replyGap!=null&&r.interval==null],
  ['eligible',t('可试算','Eligible'),r=>E.candidateTokens(r,loggedOnly)>0]
];
function cacheLog(){
  const modes=cacheModes(),use=cacheRows().filter(r=>r.aid);
  const cell=clockCell(cacheMode);
  const test=cell?.test||modes.find(([key])=>key===cacheMode)[2],list=use.filter(test);
  if(!cell&&cacheMode!=='diff'&&cacheMode!=='missing')list.sort((a,b)=>b.approx-a.approx||b.w-a.w||b.t-a.t);
  const per=12;cacheStart=clamp(cacheStart,0,Math.max(0,Math.ceil(list.length/per)-1));
  const refs=new Map(data.rows.map((r,i)=>[r,i]));
  const columns=[t('会话','Session'),t('轨道','Track'),t('回复 UTC','Reply UTC'),
    t('请求间隔','Request gap'),t('回复间隔','Reply gap'),t('回复到请求','Reply to req.'),
    t('上次缓存','Prior cache'),t('读取','Read'),t('写入','Write'),t('疑似重写','Rewrite?'),t('试算候选','Eligible'),t('定位','Trace')];
  const lines=list.slice(per*cacheStart,per*(cacheStart+1)).map(r=>{
    const key=refs.get(r),link='look-'+key;
    const label=`${r.sid} · ${r.aid} · ${stampUTC(r.t)} UTC`;
    return `<tr data-open="${r.sid}" data-action="${link}" data-actor="${r.aid}" class="${r.disagrees?'clock-diff':''}">
      <td>${button(link,r.sid,'','',`aria-label="${label}"`)}</td><td>${r.aid}</td>
      <td class="nowrap">${dt(r.day)} ${stampUTC(r.t)}</td>
      <td class="req-value">${clockDuration(r.interval,r.estimated)}</td><td>${clockDuration(r.replyGap)}</td>
      <td>${clockDuration(r.idleGap,r.clock!=='api')}</td><td>${r.prevCache!=null?n(r.prevCache):'—'}</td>
      <td>${readVal(r,'r')}</td><td>${readVal(r,'w')}</td>
      <td>${r.rewrite?`<span class="signal-text">${t('疑似','Possible')}</span>`:'—'}</td>
      <td>${E.candidateTokens(r,loggedOnly)?n(r.candidate):'—'}</td><td class="chev">${icon('next')}</td></tr>`;
  }).join('');
  const empty={
    suspect:t('用量没有符合疑似重写条件的记录。','No calls match the token rule.'),
    short:t('没有在 5 分钟内发生的疑似重写。','No possible rewrites within five minutes.'),
    eligible:loggedOnly&&use.some(r=>r.candidate)?t('所有候选都需要估算请求时间，已从试算排除。','All candidates use estimated timing, excluded by your selection.'):t('没有同时满足请求间隔、用量、时长和价格条件的写入。','No writes meet the timing, token, lifetime and price conditions.'),
    every:t('没有已知的请求间隔达到 5 分钟。','No known request gaps reach five minutes.'),
    missing:t('相邻调用的请求时间齐全。','All adjacent pairs have request timing.'),
    diff:t('没有跨过 5 分钟或 1 小时分界的计时差异。','No known request and reply gaps fall in different buckets.')
  };
  const hint=cell?esc(cell.label)+'　'+t('共 '+n(list.length)+' 对，疑似重写 '+n(list.filter(r=>r.rewrite).length)+' 次。','Pairs '+n(list.length)+' · Possible rewrites '+n(list.filter(r=>r.rewrite).length)):
    cacheMode==='diff'?t('以下调用按请求和回复计时会落入不同区间，分界为 5 分钟和 1 小时。','Request and reply gaps cross different 5 min or 1 h boundaries.'):
    cacheMode==='missing'?t('缺少可用的请求起点，保留读写量。','Request timing unavailable. Token counts are preserved.'):'';
  return `<div class="desk-band"><div class="flat-tabs">${modes.map(([k,v,filter])=>
    button('rangeview-'+k,`${v}<span>${n(use.filter(filter).length)}</span>`,'','',pressed(cacheMode===k))).join('')}</div>
    <div class="band-extra">${link('method',t('判定规则','Rules'),'')}</div></div>
    ${hint?`<p class="quiet-line" role="status">${hint}</p>`:''}
    ${lines?`<div class="scrolltable"><table class="cache-log"${cell?` data-gap="${cell.column}"`:``}><thead><tr>${columns.map(k=>`<th scope="col">${k}</th>`).join('')}</tr></thead><tbody>${lines}</tbody></table></div>
    ${list.length>per?pager(list.length,per,cacheStart,'cachelist-'):''}`:`<div class="no-candidates">${!use.length?t('所选范围没有子代理调用。','No subagent calls in this selection.'):cell?t('这个区间没有相邻调用。','No pairs in this interval.'):empty[cacheMode]}</div>`}`;
}
function clockTable(stats){
  const ranges=gapRanges();
  const headers=[t('同轨间隔','Interval'),t('已知','Known'),...ranges.map(r=>r[1])];
  function part(name,label,[range,caption,field]){
    const v=stats[name][field],total=stats[name][range];
    if(!total)return '—';
    const key='cell_'+name+'_'+range,desc=esc(label+' · '+caption+' · '+
      t('查看 '+n(total)+' 对调用，其中 '+n(v)+' 次疑似重写','View '+n(total)+' pairs, '+n(v)+' possible rewrites'));
    return button('rangeview-'+key,`<b>${n(v)}</b><span> / ${n(total)}</span>`,'','matrix-cell',
      `${pressed(cacheMode===key)} title="${desc}" aria-label="${desc}" aria-controls="cache-log-view"`);
  }
  return `<section class="clock-matrix">
    <div class="desk-band"><h2>${t('疑似重写 / 相邻调用','Possible rewrites / adjacent pairs')}</h2>
      <div class="clock-legend">${t('请求间隔','Request gaps')}　${t('记录','Logged')} <b>${n(stats.recorded)}</b>　${t('估算','Estimated')} <b>${n(stats.estimated)}</b>　${t('未知','Unknown')} <b>${n(stats.missing)}</b></div></div>
    <div class="scrolltable"><table><thead><tr>${headers.map(k=>`<th scope="col">${esc(k)}</th>`).join('')}</tr></thead>
      <tbody>${gapAxes().map(([name,label])=>`<tr><th scope="row">${label}</th>
        <td>${n(stats[name].known)}</td>${ranges.map(range=>`<td>${part(name,label,range)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    </section>`;
}

function watchSource(){
  // Both sections are bundled with the app. Never interpolate a path or
  // any value from the current import into the downloadable program.
  const engine=$('#engine').textContent;
  const watch=$('#watch').textContent;
  return watch.replace("require('../src/engine.js')",()=>
    "(()=>{const module={exports:{}};\n"+engine+"\nreturn module.exports;})()");
}
function watchDialog(){
  const cmd='node "branchlight-watch.cjs" '+t('--zh ','')+'--logged-only ';
  show('watch',t('终端提醒','Terminal alerts'),`
    <p>${t('当同一子代理的读写量符合疑似重写条件，且两次请求起点相隔至少 5 分钟，终端会显示一行提醒。','The terminal prints one line when a subagent’s token counts suggest a rewrite and request starts are at least five minutes apart.')}</p>
    <p class="note">${t('保存脚本，在所在目录打开终端。需要 Node.js 22 以上版本。复制命令，在末尾加上项目日志文件夹的路径，再按回车。','Save the script and open a terminal in that directory. Use Node.js 22 or later. Copy this command and append the path to a project log folder before pressing Enter.')}</p>
    ${codebox('watch-command',cmd)}
    <p class="note">${t('从 ~/.claude/projects/ 选择一个项目。默认忽略已有记录，按 Ctrl+C 停止。加 --once 可复查历史。去掉 --logged-only 会纳入标有 ≈ 的估算间隔。','Choose one folder under ~/.claude/projects/. Existing records are skipped. Press Ctrl+C to stop. Add --once to review history. Remove --logged-only to include estimated gaps marked ≈.')}</p>
    <p class="note">${t('脚本只读指定位置，不启动 Claude，也不改设置。默认只显示临时文件编号和行号。--locate 会额外显示相对路径，仅供本地核对。','The script only reads the selected location. It leaves Claude and its settings alone. File numbers and lines are local to this run. --locate also shows relative paths for private use.')}</p>`,
    '',`<span class="note">branchlight-watch.cjs</span>${button('save-watch',t('保存脚本','Save script'),'down','btn sm primary')}`);
}
function gapPreview(){
  const text=R.gapNote(cacheRows(),demo,lang,false,!!cacheKind,loggedOnly,cacheTrack);
  show('gap-note',t('间隔汇总','Gap summary'),`
    <p class="note">${t('汇总涵盖当前范围、代理类型和轨道分组。下方筛选只用于定位，汇总不含路径、标识、日期或对话。','Summary uses the scope, agent type and track group. Table tabs only change the call list. No paths, identifiers, dates or chat text. Check totals before sharing.')}</p>
    <pre class="report" id="gap-note" tabindex="0">${esc(text)}</pre>`,'large',
    `${button('save-gaps',t('保存 Markdown','Save Markdown'),'down','btn sm')}${button('copy-gap-note',t('复制汇总','Copy summary'),'copy','btn sm primary')}`);
}

function cachePane(){
  cacheSelection=[];
  const scope=cacheScope();if(!scope.length)return noRows();
  const kinds=[...new Set(scope.filter(r=>r.aid).map(actorKind).filter(Boolean))].sort();
  if(!kinds.includes(cacheKind))cacheKind='';
  const base=scope.filter(r=>r.aid&&(!cacheKind||actorKind(r)===cacheKind));
  const groups=E.trackGroups(base),options=Object.entries(groups).filter(([,group])=>group.length);
  if(!groups[cacheTrack]?.length)cacheTrack='';
  cacheSelection=cacheTrack?groups[cacheTrack]:base;
  const countTracks=group=>n(new Set(group.map(r=>r.aid)).size);
  const pickers=`
      <div class="desk-band"><h2>${t('子代理缓存','Subagent cache')}</h2>${link('summary-gaps',t('间隔汇总','Gap summary'),'share')}</div>
      ${kinds.length?`<label class="kind-picker"><span>${t('代理类型','Agent type')}</span>
        <select id="cache-kind"><option value="">${t('全部类型','All types')}</option>
        ${kinds.map(k=>`<option value="${esc(k)}" ${k===cacheKind?'selected':''}>${esc(k)}</option>`).join('')}</select></label>`:''}
      ${options.length?`<label class="kind-picker"><span>${t('轨道分组','Track group')}</span>
        <select id="cache-track"><option value="">${t('全部轨道','All tracks')} (${countTracks(base)})</option>
        ${options.map(([k,group])=>`<option value="${k}" ${k===cacheTrack?'selected':''}>${esc(R.trackName(k,lang))} (${countTracks(group)})</option>`).join('')}</select></label>`:''}`;
  if(cacheView==='ttl')return ttlPane(pickers);
  const use=cacheRows(),q=E.scenario(use,reuse,loggedOnly),stats=E.clockStats(use,loggedOnly);
  const statsRows=[
    [t('相邻调用','Adjacent pairs'),n(stats.pairs)],
    [t('疑似重写','Possible rewrites'),n(stats.rewrites)],
    [t('其中请求间隔 5 至不足 60 分钟','Of those, 5 to < 60 min'),n(stats.request.rewrites)],
    [t('可试算次数','Eligible events'),n(stats.eligible)],
    [t('候选写入','Candidate tokens'),n(q.eligible)],
    [t('时长或单价不明的写入','Unknown TTL or rate'),n(q.missing)]
  ];
  const hint=loggedOnly&&q.estimatedTokens?t(`已排除使用估算时间的 ${n(q.estimatedTokens)} 个候选 token。`,`${n(q.estimatedTokens)} candidate tokens excluded for estimated timing.`):
    stats.missing?t('缺少请求间隔的调用不计入复用候选。','Missing request gaps are excluded from reuse.'):
    t('复用率仅作用于候选写入。','Reuse applies to eligible tokens only.');
  return `<div class="assay-console">
     <section class="variant-editor">
      ${pickers}
      <dl class="kv-grid desk-stats">${statsRows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="reuse-calibration">
         <label class="spread" for="reuse"><strong>${t('假设复用率','Assumed reuse')}</strong><output id="reuseValue" class="range-value">${q.eligible?reuse+'%':'—'}</output></label>
         <input type="range" min="0" max="100" step="1" id="reuse" value="${reuse}" ${q.eligible?'':'disabled'}>
         <div class="spread"><span>0%</span><span>50%</span><span>100%</span></div>
      </div>
      <p class="quiet-line">${hint}</p>
     </section>
     <div class="clock-panel">${clockTable(stats)}
       <p class="quiet-line">${t('点击比值查看对应调用。只有第一行的请求间隔用于试算。','Select a ratio to inspect the calls. Only request gaps feed the model.')}</p>
       <p class="quiet-line">${t('≈ 表示根据用户输入或工具返回估算。横线表示缺少数据。','≈ marks an estimate from user input or a tool result. A dash means unavailable.')}</p>
       ${stats.estimated||loggedOnly?`<label class="clock-strict"><input type="checkbox" id="only-logged" ${loggedOnly?'checked':''}>
         <span>${t('试算排除估算间隔','Exclude estimated gaps from model')}</span>
         <span class="clock-excluded">${n(q.estimatedTokens)} tokens</span></label>`:''}
       <div class="clock-tools">${link('method',t('判定规则','Rules'),'info')}${link('watch-alerts',t('终端提醒','Terminal alerts'),'time')}${demo?link('clockdemo',t('载入 305 秒样例','Load 305 s sample'),'beaker'):''}</div>
     </div>
     <section class="variant-chart"><div class="desk-band"><h2>${t('缓存写入与复用成本','Write and reuse costs')}</h2><span>${t('标准 API 估值','API list rates')}　USD</span></div>
     <div id="cachePrices">${cachePrices()}</div></section>
    </div>
    <section id="cache-log-view">${cacheLog()}</section>
    <details class="tech-fold"><summary>${t('如何复测缓存时长','Retest cache lifetime')}</summary>
      <p class="note">${t('修改代理文件后，可在下一轮输入中派发新子代理，再到「TTL 核对」检查请求标记。仅凭本次零写入无法确认时长。','After editing an agent file, delegate again on a new input and inspect the request markers in TTL check. A zero write has no write TTL.')}</p>
      <p class="note">${t('先确认常用代理是否经常跨过 5 分钟，再选择是否做单次对照。下面的命令可能影响多种子代理，不会沿用页面上的类型筛选。运行 Claude 会消耗正常额度。','Compare one agent type at a time here. The command below can affect other agent types and does not inherit this filter. Running Claude uses your normal allowance.')}</p>
      ${codebox('cachecmd','CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL=1h claude')}
      <div class="spread wrap"><span class="note">macOS / Linux · Claude Code 2.1.242+</span>${link('method',t('查看判定规则与公式','Rules and formulas'))}</div>
    </details>`;
}
function cachePrices(){
  const r=E.scenario(cacheRows(),reuse,loggedOnly),diff=r.after-r.before;
  if(!cacheRows().length)return `<div class="empty">${icon('cache')}<h3>${t('没有子代理调用','No subagent calls')}</h3>${link('quality',t('检查导入','Check import'))}</div>`;
  if(!r.w)return `<div class="empty">${icon('cache')}<h3>${t('没有可估价的 5 分钟写入','No priced 5-minute writes')}</h3><p>${t('导入包含模型和时长明细的子代理日志。','Include subagent logs with model and cache lifetime fields.')}</p>${link('quality',t('检查导入','Check import'))}</div>`;
  if(!r.eligible){
    const coverage=E.clockStats(cacheRows());
    const label=loggedOnly&&r.estimatedTokens?t('可试算的时间均为估算，已按选择排除。','All eligible pairs used estimated timing and were excluded.'):coverage.missing?t('缺少请求间隔的写入无法估算复用量。','Missing request intervals limit the estimate.'):
      t('没有可复用的候选写入。','No writes qualify for modeled reuse.');
    return `<div class="no-model"><div class="desk-stats kv-grid">
      <div><span>${t('5 分钟写入','5 min writes')}</span><b>${money(r.before)}</b></div>
      <div><span>${t('1 小时写入，假设无复用','1 h writes without reuse')}</span><b>${money(r.upper)}</b></div>
      <div><span>${t('假设无复用时多付','Extra without reuse')}</span><b class="signal-text">+${money(r.upper-r.before)}</b></div>
      </div><p class="quiet-line">${label} ${t('这里仅比较相同 token 数按两种时长写入的标价，无法判断订阅扣费。','This compares write rates for the same token volume. Quota effects are unknown.')}</p></div>`;
  }
  const y=v=>100-clamp(100*v/r.upper,0,100);
  const current=y(r.before),est=y(r.after),yEnd=y(r.upper-r.discount);
  const even=r.breakEven!=null&&r.breakEven<=1?r.breakEven*100:null;
  const full=Math.abs(r.fullReuse-r.before)<1e-10?0:r.fullReuse-r.before;
  const fullDelta=(full>0?'+':full<0?'−':'')+money(Math.abs(full));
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
  <div class="curve-notes"><span>${t('候选全部复用时','At 100% reuse')} <b class="full-delta ${full>0?'signal-text':full<0?'cool-text':''}">${fullDelta}</b></span>
    <span>${t('持平所需复用率','Break-even reuse')} <b>${even==null?t('超过 100%','Above 100%'):pct(r.breakEven)}</b></span></div>
  <p class="quiet-line">${n(r.w)} ${t('个 5 分钟写入 token 都按 1 小时重新计价，只有候选部分可能转为读取。订阅额度影响未知。','five-minute write tokens repriced at 1 h. Only candidates can become reads. Quota effects are unknown.')}</p>`;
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
  if(ttlAction(key))return true;
  if(key==='watch-alerts'&&page==='cache'){watchDialog();return true;}
  if(key==='save-watch'&&pop==='watch'){
    download('branchlight-watch.cjs',watchSource(),'text/javascript');
    return true;
  }
  if(key==='summary-gaps'&&page==='cache'){gapPreview();return true;}
  if(key==='save-gaps'&&pop==='gap-note'){
    download('branchlight-'+(demo?'sample-':'')+'gaps.md',$('#gap-note').textContent,'text/markdown');
    return true;
  }
  if(key==='origins'){showReports();return true;}
  const [cmd,k]=key.split('-');
  if(page==='cache'&&(cmd==='rangeview'||cmd==='cachelist')){
    if(cmd==='rangeview'){
      if(!clockCell(k)&&!cacheModes().some(([id])=>id===k))return true;
      cacheMode=k===cacheMode&&clockCell(k)?'suspect':k;cacheStart=0;
      for(const b of $$('.matrix-cell'))b.setAttribute('aria-pressed',String(b.dataset.action==='rangeview-'+cacheMode));
    }
    else cacheStart+=k==='next'?1:-1;
    $('#cache-log-view').innerHTML=cacheLog();
    if(cmd==='rangeview'&&clockCell(k)){
      const table=$('#cache-log-view');
      if(table.getBoundingClientRect().top>innerHeight-150)table.scrollIntoView({block:'start'});
    }else $('#cache-log-view [data-action="'+key+'"]:not(:disabled)')?.focus({preventScroll:true});
    return true;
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
