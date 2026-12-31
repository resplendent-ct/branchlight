
(function(scope) {
  'use strict';
  const E=typeof module!=='undefined'&&module.exports?require('./engine.js'):scope.BranchEngine;
  const schema='branchlight/2',legacy='branchlight/1';
  const oldFields=['i','o','w','r','calls','priced','five','hour','pauses','approx','candidate','usd','upper'];
  const fields=[...oldFields,'rewrites'];
  const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
  const rounded=r=>Number(r.toFixed(7));
  const select=v=>Object.fromEntries((Object.hasOwn(v,'rewrites')?fields:oldFields).map(k=>[k,rounded(v[k])]));
  const dayOK=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&E.date(Date.parse(d))===d;
  const versionOK=v=>typeof v==='string'&&/^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(v);
  const only=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  function safeGroup(g){
    return {main:select(g.main),sub:select(g.sub),days:g.days,sessions:g.sessions,agents:g.agents,
      models:[...new Set(g.models.map(m=>E.modelKey(m)||'?'))].sort()};
  }

  // Fix the project/model/role mix to the common support of the two samples.
  // The smaller cell count is the weight, not a random sample or a claim of matched tasks.
  function matched(a,b) {
    const cells=new Map();
    for(const [j,rows] of [a,b].entries()){
      for(const r of rows){
        if(!r.model||r.model==='?'||!r.project||r.unknownProject)continue;
        const key=JSON.stringify([r.project,r.model,!!r.fast,!!r.aid]);
        if(!cells.has(key))cells.set(key,[[0,0],[0,0]]);
        const slot=cells.get(key)[j];
        slot[0]++;slot[1]+=r.w;
      }
    }
    let count=0,strata=0,inA=0,inB=0;
    for(const [[an,aw],[bn,bw]] of cells.values()){
      if(!an||!bn)continue;
      const weight=Math.min(an,bn);
      count+=weight;strata++;
      inA+=weight*aw/an;inB+=weight*bw/bn;
    }
    return {count,strata,first:count?rounded(inA/count):0,second:count?rounded(inB/count):0};
  }
  const planSchema='branchlight/pair-1';
  function validateComparison(c) {
    const check=b=>{if(!b)throw new Error('FORMAT');};
    const safeModel=m=>typeof m==='string'&&(m==='?'||E.modelKey(m)===m);
    check(only(c,['mode','before','after','model','projectFiltered'])&&typeof c.projectFiltered==='boolean'&&(c.model==='*'||safeModel(c.model)));
    for(const pair of [c.before,c.after]){
      check(Array.isArray(pair)&&(c.mode==='version'&&pair.length===1&&versionOK(pair[0])||
        c.mode==='date'&&pair.length===2&&pair.every(dayOK)&&pair[0]<=pair[1]||c.mode==='all'&&pair.length===0));
    }
    if(c.mode==='version')check(c.before[0]!==c.after[0]);
    if(c.mode==='date')check(c.before[1]<c.after[0]||c.after[1]<c.before[0]);
    return c;
  }
  function plan(c){
    validateComparison(c);
    if(c.mode==='all'||c.model==='?')throw new Error('PAIR');
    return {schema:planSchema,comparison:{mode:c.mode,before:c.before.slice(),after:c.after.slice(),model:c.model,projectFiltered:c.projectFiltered}};
  }
  function usePlan(data,s,doc){
    if(!only(doc,['schema','comparison'])||doc.schema!==planSchema)throw new Error('FORMAT');
    const c=plan(doc.comparison).comparison;
    const f={...s,mode:c.mode,project:'',model:''};
    if(c.projectFiltered){
      f.project=data.meta.projects.length===1?data.meta.projects[0].id:s.project;
      if(!f.project)throw new Error('PROJECT');
    }
    if(c.model!=='*'){
      const matches=data.models.filter(m=>E.modelKey(m)===c.model);
      f.model=matches.includes(s.model)?s.model:matches.length===1?matches[0]:'';
      if(!f.model)throw new Error('MODEL');
    }
    if(c.mode==='date'){
      [f.a0,f.a1]=c.before;[f.b0,f.b1]=c.after;
    }else{
      [f.a]=c.before;[f.b]=c.after;
    }
    const groups=E.compare(data,f);
    if(!groups.a.length||!groups.b.length)throw new Error('EMPTY');
    return f;
  }
  function median(values){
    const a=values.filter(x=>Number.isFinite(x)).sort((a,b)=>a-b),n=a.length;
    return n?(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2:null;
  }


  function pack(data,c,s,demo){
    const isDate=s.mode==='date',isVersion=s.mode==='version';
    return {
      schema,demo:!!demo,comparison:{mode:s.mode,
        before:isVersion?[s.a]:isDate?[s.a0,s.a1]:[],after:isVersion?[s.b]:isDate?[s.b0,s.b1]:[],
        model:s.model?(E.modelKey(s.model)||'?'):'*',projectFiltered:!!s.project},
      before:safeGroup(c.A),after:safeGroup(c.B),matched:matched(c.a,c.b),
      quality:{duplicates:data.stats.duplicates,badRows:['bad','oversize','invalidTime','noUsage','partial'].reduce((a,k)=>a+data.stats[k],0),
        unkeyed:data.stats.unkeyed,unpaired:data.stats.sideOnly+data.stats.mainWithUnlinked,conflicts:data.stats.inconsistent}
    };
  }
  function validate(v){
    const assert=x=>{if(!x)throw new Error('FORMAT');};
    const natural=x=>Number.isSafeInteger(x)&&x>=0;
    const safeModel=m=>typeof m==='string'&&(m==='?'||E.modelKey(m)===m);
    const hasMatch=!!v&&Object.hasOwn(v,'matched');
    assert(only(v,['schema','demo','comparison','before','after','quality',...(hasMatch?['matched']:[])])&&[schema,legacy].includes(v.schema)&&typeof v.demo==='boolean');
    const c=validateComparison(v.comparison);
    assert(only(v.quality,['duplicates','badRows','unkeyed','unpaired','conflicts'])&&Object.values(v.quality).every(natural));
    for(const g of [v.before,v.after]){
      assert(only(g,['main','sub','days','sessions','agents','models'])&&[g.days,g.sessions,g.agents].every(natural));
      assert(Array.isArray(g.models)&&g.models.length<40&&g.models.every(safeModel));
      for(const part of [g.main,g.sub]){
        const fields=v.schema===legacy?oldFields:[...oldFields,'rewrites'];
        assert(only(part,fields));
        if(v.schema!==legacy)assert(part.pauses<=part.rewrites&&part.rewrites<=part.calls);
        for(const k of fields)assert(['usd','upper'].includes(k)?Number.isFinite(part[k])&&part[k]>=0&&part[k]<1e12:natural(part[k]));
        assert(part.priced<=part.calls&&part.five+part.hour<=part.w&&part.pauses<=part.calls&&part.approx<=part.w&&part.candidate<=part.approx&&part.candidate<=part.five&&part.usd<=part.upper);
        if(!part.calls)assert(Object.values(part).every(n=>!n));
      }
      const n=g.main.calls+g.sub.calls;
      assert(g.days<=n&&g.sessions<=n&&g.agents<=g.sub.calls);
      if(n)assert(g.days&&g.sessions&&g.models.length);
    }
    if(hasMatch){
      const m=v.matched;
      assert(only(m,['count','strata','first','second'])&&natural(m.count)&&natural(m.strata));
      assert(m.strata<=m.count&&!!m.strata===!!m.count);
      for(const [g,k] of [[v.before,'first'],[v.after,'second']]){
        const part=combined(g);
        assert(m.count<=part.calls&&Number.isFinite(m[k])&&m[k]>=0);
        assert(m.count?m[k]<=part.w/m.count+0.00001:m[k]===0);
      }
    }
    return v;
  }
  function combined(g){
    return Object.fromEntries((Object.hasOwn(g.sub,'rewrites')?fields:oldFields).map(k=>[k,g.main[k]+g.sub[k]]));
  }
  function markdown(v,language){
    validate(v);
    const t=(cn,en)=>language==='zh'?cn:en, c=v.comparison;
    const a=combined(v.before), b=combined(v.after);
    const lines=[
      '# Branchlight · '+t('Claude Code 用量复核','Claude Code usage review')+(v.demo?t('（模拟数据）',' (synthetic sample)'):''),
      '',
      c.mode==='all'?t('范围为本次选择的全部日志。','Scope includes all selected logs.'):
        t(c.mode==='version'?'版本对比':'日期对比（UTC）',c.mode==='version'?'Client versions':'Dates (UTC)')+'  '+c.before.join(' – ')+' → '+c.after.join(' – '),
      t('筛选模型','Model filter')+'  '+(c.model==='*'?t('全部','all'):c.model)+
        ' · '+(c.projectFiltered?t('单个项目，名称已隐藏','one project, name withheld'):t('所有项目','all projects')),
      '',
      t('| 指标 | A 基准 | B 观察 |','| Metric | A · baseline | B · observed |'),
      '|:---|---:|---:|'
    ];
    const show=(k,x,y)=>lines.push(`| ${k} | ${x} | ${y} |`);
    const pair=(k,fn)=>show(k,c.mode==='all'?'—':fn(v.before,a),fn(v.after,b));
    pair(t('记录覆盖天数','Active days'),g=>fmt(g.days));
    pair(t('会话数','Sessions'),g=>fmt(g.sessions));
    pair(t('子代理 ID 数','Distinct subagent IDs'),g=>fmt(g.agents));
    pair(t('模型系列','Models'),g=>g.models.join(', ')||'—');
    for(const [k,label] of [['calls',t('模型调用','Model calls')],['i',t('未缓存输入','Uncached input')],['r',t('缓存读取','Cache reads')],['w',t('缓存写入','Cache writes')],['o',t('输出','Output')]]){
      pair(label,(_,tot)=>fmt(tot[k]));
    }
    for(const role of ['main','sub']){
      const name=role==='main'?t('主会话','Main'):t('子代理','Subagents');
      pair(name+' · '+t('调用数','calls'),g=>fmt(g[role].calls));
      pair(name+' · '+t('缓存写入','cache writes'),g=>fmt(g[role].w));
      pair(name+' · '+t('每次调用平均写入','writes/call'),g=>g[role].calls?fmt(g[role].w/g[role].calls):'—');
      pair(name+' · '+t('缓存读取','cache reads'),g=>fmt(g[role].r));
    }
    if(v.schema===legacy)pair(t('旧版按回复间隔统计的写入','Legacy post-gap writes by reply time'),g=>fmt(g.sub.pauses));
    else{
      pair(t('子代理疑似重写（按读写量）','Possible subagent rewrites by token counts'),g=>fmt(g.sub.rewrites));
      pair(t('其中请求间隔 5 至不足 60 分钟','Of those, request gaps in [5 min, 1 h)'),g=>fmt(g.sub.pauses));
    }
    pair(t('其中符合 5 分钟条件的候选 token','5-minute candidate tokens'),g=>fmt(g.sub.candidate));
    pair(t('API 参考价（美元）','List-rate USD'),(_,g)=>g.priced?'$'+g.usd.toFixed(4)+(g.upper-g.usd>1e-7?' – $'+g.upper.toFixed(4):''):'—');
    pair(t('可估价调用数 / 总调用数','Priced calls / all calls'),(_,g)=>`${g.priced} / ${g.calls}`);
    const dx=E.decompose(a,b,'w');
    if(dx){
      lines.push('',t('## 缓存写入变化','## Change in cache writes'),'',
        t(`总变化 ${fmt(dx.delta)} token。按两组算术均值对称分解，调用次数变化贡献 ${fmt(dx.volume)}，单次写入变化贡献 ${fmt(dx.intensity)}。`,
        `Change ${fmt(dx.delta)} tokens. Symmetric decomposition attributes ${fmt(dx.volume)} to call volume and ${fmt(dx.intensity)} to writes per call.`));
    }
    if(v.matched?.count){
      const m=v.matched;
      lines.push('', t('## 对齐工作组合','## Matched mix'),'',
        t(`只保留两组共有的项目、实际模型、速度模式和主会话或子代理角色组合。每组按较少一侧的调用数加权。共 ${m.strata} 个组合，权重之和 ${fmt(m.count)}。每次写入从 ${fmt(m.first)} 变为 ${fmt(m.second)} token。覆盖基准 ${fmt(100*m.count/a.calls)}%，观察组 ${fmt(100*m.count/b.calls)}%。仍未控制任务复杂度。`,
          `Shared projects, logged models, speed flags and roles, weighted by the smaller call count in each group. ${m.strata} shared cells, total weight ${fmt(m.count)}. Writes/call ${fmt(m.first)} → ${fmt(m.second)} tokens. Coverage ${fmt(100*m.count/a.calls)}% baseline and ${fmt(100*m.count/b.calls)}% target. Task difficulty can still differ.`));
    }
    const quality=v.quality;
    lines.push('',t('## 核验范围','## Scope and caveats'),'',
      t(`整批日志合并了 ${quality.duplicates} 条重复调用记录。异常或用量不完整 ${quality.badRows} 条，缺少调用标识 ${quality.unkeyed} 条，计数冲突 ${quality.conflicts} 条，主子记录可能缺配 ${quality.unpaired} 个会话。`,
      `Across all imports, ${quality.duplicates} duplicate records merged, ${quality.badRows} malformed or incomplete-usage records, ${quality.unkeyed} rows without call IDs, ${quality.conflicts} inconsistent counters, ${quality.unpaired} possibly incomplete session pairs.`),'',
      t('仅含本地记录。工作负荷、模型组合、天数及日志缺失都可能影响结果，无法据此确认版本导致异常、服务端配额变化或真实费用。停顿后的写入可能由上下文变化引起。标准 API 参考价按 2026-12-29 的公开单价计算，未知写入时长按区间处理，字段不全、未知模型与 fast 记录不计价。请核对数据再分享。',
      'Local records only. Workload, model mix, observed days and missing files may differ. These totals cannot identify a causal regression, server quota change or actual charges. A change in context may explain a write after a pause. Reference API prices use standard list rates on 2026-12-29, range unknown write lifetimes and omit incomplete records, unrecognized models and flagged fast calls. Review before sharing.'),
      '', 'https://platform.claude.com/docs/en/about-claude/pricing','');
    return lines.join('\n');
  }
  function team(reports){
    const seen=new Set(),valid=[],reject=[];
    let ref='';
    for(let i=0;i<reports.length;i++){
      const r=reports[i];
      try{validate(r);}catch{reject.push([i,'format']);continue;}
      const c=r.comparison;
      if(c.mode==='all'||!r.before.sessions||!r.after.sessions){reject.push([i,'single']);continue;}
      if(c.model==='?'){reject.push([i,'model']);continue;}
      const spec=JSON.stringify([r.schema,r.demo,c.mode,c.before,c.after,c.model,c.projectFiltered]);
      if(!ref)ref=spec;
      if(spec!==ref){reject.push([i,'mismatch']);continue;}
      const key=JSON.stringify([safeGroup(r.before),safeGroup(r.after)]);
      if(seen.has(key)){reject.push([i,'duplicate']);continue;}
      seen.add(key);
      const a=combined(r.before),b=combined(r.after);
      const first=a.w/a.calls,second=b.w/b.calls;
      const m=r.matched;
      const adjusted=m?.count&&m.first>0?m.second/m.first-1:null;
      valid.push({i,before:a,after:b,first,second,change:first>0?second/first-1:null,adjusted,
        overlap:m?.count?m.count/Math.max(a.calls,b.calls):0,
        modelChange:r.before.models.slice().sort().join()!==r.after.models.slice().sort().join(),
        review: !!(r.quality.badRows||r.quality.unpaired||r.quality.conflicts||r.quality.unkeyed)});
    }
    const changes=valid.map(v=>v.change).filter(Number.isFinite);
    const adjusted=valid.map(v=>v.adjusted).filter(Number.isFinite);
    return {valid,reject,increases:valid.filter(v=>v.second>v.first).length,
      median:median(changes),known:changes.length,adjustedMedian:median(adjusted),matchedN:adjusted.length};
  }

// Summaries use equal file weights. Never use account data, source paths or raw identifiers.
function review(reports,language='zh'){
  const zh=language==='zh',t=(cn,en)=>zh?cn:en;
  const result=team(reports),items=result.valid;
  if(!items.length)return null;
  const sample=reports[items[0].i],pair=sample.comparison;
  const pct=(x,sign=false)=>Number.isFinite(x)?(sign&&x>0?'+':'')+(100*x).toFixed(1).replace(/\.0$/,'')+'%':'—';
  const n=x=>x.toLocaleString('en-US',{maximumFractionDigits:1});
  const total=items.length;
  const flags=[],evidence=[];
  const medOverlap=median(items.filter(x=>x.overlap).map(x=>x.overlap));
  const hasBad=items.filter(x=>x.review).length;
  const directional=items.filter(x=>x.adjusted>0).length;
  const driver=items.filter(x=>{
    const p=reports[x.i];
    return x.after.w>x.before.w && (p.after.sub.w-p.before.sub.w)>(p.after.main.w-p.before.main.w);
  }).length;
  const positive=items.filter(x=>x.after.w>x.before.w).length;
  const paused=items.filter(x=>reports[x.i].after.sub.candidate>0).length;
  const more=items.filter(x=>{
    const dx=E.decompose(x.before,x.after,'w');
    return dx&&dx.delta>0&&dx.volume>dx.intensity;
  }).length;
  const opposite=items.filter(x=>x.adjusted!=null&&x.change!=null&&x.change*x.adjusted<0).length;
  const title=t('团队用量复核','Team usage review')+(sample.demo?t('（模拟数据）',' (synthetic sample)'):'');
  const scope=[pair.before.join(' – ')+' → '+pair.after.join(' – '),pair.projectFiltered?t('各自选择一个项目','One project per report'):t('所有项目','All projects'),pair.model==='*'?t('所有模型','All models'):pair.model].join(' · ');
  const mean=t(`每次调用的缓存写入变化率中位数为 ${pct(result.median,true)}（${result.known} 份）。在各设备内对齐项目、模型、速度和角色后，变化率中位数为 ${pct(result.adjustedMedian,true)}（${result.matchedN} 份）。`,
    `Median change in cache writes per call was ${pct(result.median,true)} (${result.known} reports). With project, model, speed and role matched locally it was ${pct(result.adjustedMedian,true)} (${result.matchedN} reports).`);
  const coverage=t(`取每份报告两组覆盖率的较低值，有匹配报告的中位数为 ${pct(medOverlap)}。`,
    `Median coverage among reports with matches was ${pct(medOverlap)}, using the less-covered side of each pair.`);
  if(sample.schema===legacy)flags.push(t('旧版汇总按回复间隔筛选候选。','Legacy reports use reply gaps to select candidates.'));
  if(total<2)flags.push(t('只有一份有效汇总，暂不能判断团队共性。','Only one valid report. Team-wide patterns are unknown.'));
  if(hasBad)flags.push(t(`${hasBad} 份汇总有缺配或数据质量提示，先检查源日志。`,`${hasBad} reports require a local data-quality check.`));
  if(!result.known)flags.push(t('基准组写入为零，无法计算增幅。','Zero baseline writes prevent a relative comparison.'));
  if(result.matchedN<total)flags.push(t(`${total-result.matchedN} 份缺少有效配对或配对基准为零。`,`${total-result.matchedN} reports lack comparable rows or have a zero matched baseline.`));
  if(medOverlap!=null&&medOverlap<.5)flags.push(t('覆盖率中位数不足一半，应先用相似任务复测。','The median lower coverage falls below half. Repeat a comparable task first.'));
  if(opposite)flags.push(t(`${opposite} 份汇总对齐后变化方向反转，工作组合可能影响判断。`,`${opposite} reports reversed direction after matching. Task mix may explain the raw change.`));
  if(result.matchedN)evidence.push(t(`对齐后，有 ${directional} / ${result.matchedN} 份显示每次调用写入上升。`, `Writes per call rose in ${directional} of ${result.matchedN} matched reports.`));
  if(positive){
    evidence.push(t(`总写入上升的 ${positive} 份中，${driver} 份的子代理增量高于主会话，${more} 份的增量主要来自调用次数增加。`,
      `Among ${positive} reports with higher total writes, subagents contributed more than the main thread in ${driver}. More calls were the larger factor in ${more}.`));
  }else evidence.push(t('没有一份报告显示缓存总写入增加。','No report showed an increase in total cache writes.'));
  evidence.push(t(`观察组中 ${paused} / ${total} 份出现符合 5 分钟缓存试算条件的写入。`,`The target group had candidate 5-minute rewrites in ${paused} of ${total} reports.`));
  let action;
  if(hasBad||total<2||!result.known||!result.matchedN)action=t('先选同一模型与一个共同任务。让每位成员补齐主日志和子代理目录，重新导出一对汇总。','Pick one model and comparable task. Include parent and child logs before exporting each pair again.');
  else if(!positive||result.adjustedMedian<=0)action=t('保留当前限制。先核对两段的任务量和新增文件，再决定是否调整。','Keep limits unchanged. Compare workload and added files before changing settings.');
  else if(2*paused>total&&driver*2>positive)action=t('选同一模型和同一测试任务，在各自时间线检查停顿。只缩短一次等待并复测，对比子代理写入、通过率和返工。','Check gaps for one model and test task. Change only the wait time, then compare subagent writes, test results and rework.');
  else if(driver*2>positive)action=t('选一个可重复的任务，只把每轮委派上限调低一次。先回放，再对比调用总数、测试结果和返工。','Replay a lower per-prompt cap for a repeatable task. Compare call count, test results and rework before adopting it.');
  else action=t('选同一模型和同一任务，保持代理配置。只缩小主会话读取的文件范围，再比较每次写入和完成质量。','Keep the same model, task and agent policy. Narrow main-thread file reads only, then compare writes per call and quality.');
  const rows=items.map(x=>({id:'#'+(x.i+1),first:n(x.first),second:n(x.second),raw:pct(x.change,true),adjusted:pct(x.adjusted,true),
    coverage:x.overlap?pct(x.overlap):'—',flag:[x.modelChange?t('模型变化','Models'):null,x.review?t('查日志','Check logs'):null].filter(Boolean).join(' / ')||'—'}));
  const cols=zh?['文件','A 写入 / 次','B 写入 / 次','变化','对齐后','覆盖率','核查']:['File','A writes/call','B writes/call','Change','Matched','Coverage','Check'];
  const label=t(`纳入 ${total} 份，排除 ${result.reject.length} 份。`,`Included ${total} reports. Excluded ${result.reject.length}.`);
  const warning=t('每份汇总权重相同，零基准不计入变化率。无法核验项目或设备身份，也无法确认版本因果关系、配额扣减或实际费用。','Each report has equal weight. Zero baselines are excluded from ratios. Project and device identities, causes, charges and quota consumption are unverified.');
  const formatTitle=t('覆盖与限制','Coverage and limits');
  const reason={format:t('格式','Format'),single:t('缺少一组','One-sided'),model:t('未知模型','Model'),mismatch:t('比较条件、版本或样本类型','Scope, format or sample'),duplicate:t('重复汇总','Duplicate')};
  const omitted=result.reject.map(([i,k])=>'#'+(i+1)+' '+reason[k]).join(', ');
  const md=['# Branchlight · '+title,'',scope,'',label+' '+mean,'',
     '| '+cols.join(' | ')+' |','|---|---:|---:|---:|---:|---:|---|',...rows.map(x=>'| '+Object.values(x).join(' | ')+' |'),
     '',t('## 需要核对的变化','## Observed patterns'),'',...evidence.map(e=>'- '+e),
     '','## '+formatTitle,'',coverage+' '+flags.join(' '),'',warning,'',
     ...(omitted?[t('未纳入　','Excluded  ')+omitted,'']:[]),
     t('## 下一次复测','## Next experiment'),'',action,''].join('\n');
  return {title,scope,rows,cols,mean,coverage,label,evidence,flags,action,warning,omitted,md};
}



// The copyable note for an individual event or time selection is rebuilt from numbers.
function ttlName(code,lang='en'){
  const cn=lang==='zh';
  switch(code){
    case '5m':return cn?'5 分钟':'5 min';
    case '1h':return cn?'1 小时':'1 h';
    case 'mixed':return cn?'混合':'Mixed';
    case 'conflict':return cn?'冲突':'Conflict';
    case 'none':return cn?'无写入':'No write';
    default:return cn?'未知':'Unknown';
  }
}

function inputLabel(relation,lang){
  const zh=lang==='zh';
  return relation==='same'?(zh?'同一轮输入':'Same input'):relation==='different'?(zh?'不同轮输入':'Different inputs'):
    (zh?'输入关系未知':'Unknown input relation');
}

// Only emit numbers, bounded categories and labels. Keep filenames, time of
// day, model, type, IDs and all text from the transcript out of the note.
function launchNote(rows,selected,synthetic=false,lang='en'){
  const prev=E.ttlComparisons(rows).get(selected);
  if(!prev)return '';
  const t=(zh,en)=>lang==='zh'?zh:en;
  const label=code=>ttlName(code,lang);
  const request=(r,name)=>{
    const m=r.controls,counts=m?[m.implicit,m.five,m.hour].map(fmt):['—','—','—'];
    const written=r.presence&8||(r.presence&48)===48?fmt(r.w):'—';
    return '| '+[name,label(r.ttl),...counts,label(r.hint),written,label(r.written)].join(' | ')+' |';
  };
  return [
    '# Branchlight · '+t('子代理首次请求','First subagent requests')+(synthetic?t('（合成示例）',' (synthetic sample)'):''),
    '',
    t('同一会话、项目、代理类型、模型、速度和版本。','Same session, project, agent type, model, speed and version. ')+
      inputLabel(selected.changeInput,lang)+t('。','. ')+
      t('两次请求起点相隔 ','Request starts were ')+fmt(selected.start-prev.start)+t(' 毫秒。',' ms apart.'),
    '',
    t('| 轨道 | 请求 TTL | 默认标记 | 显式 5 分钟 | 显式 1 小时 | promptCacheRequested | 写入 token | 写入 TTL |',
      '| Track | Request TTL | Default markers | Explicit 5m | Explicit 1h | promptCacheRequested | Tokens written | Write TTL |'),
    '|---|---|---:|---:|---:|---|---:|---|',
    request(prev,t('前一条','Earlier')),request(selected,t('后一条','Later')),'',
    t('仅比较两条轨道的首个已记录调用。起点取自 api-request。默认标记是未指定 ttl 的 ephemeral。写入量为零时无法验证写入时长。',
      'First observed calls on two tracks, timed by api-request. Default markers are ephemeral without a ttl. Zero writes cannot confirm a write TTL.'),''
  ].join('\n');
}

function ttlNote(rows,lang='en'){
  const t=(zh,en)=>lang==='zh'?zh:en,q=E.ttlStats(rows);
  if(!q.calls)return [];
  const label=k=>ttlName(k,lang);
  const out=[
    t('### 请求和写入的缓存时长','### Requested and written TTL'), '',
    t('下表按调用次数计。请求时长来自 cacheControl，缺失时参考 promptCacheRequested。写入时长来自 cache_creation。','Counts are calls. Request TTL comes from cacheControl, with promptCacheRequested as a fallback. Write TTL comes from cache_creation.'),
    '',
    '| '+[t('请求 ＼ 写入','Request ＼ Write'),...E.writeKeys.map(label)].join(' | ')+' |',
    '|---|---:|---:|---:|---:|---:|'
  ];
  for(const key of E.requestKeys){
    const m=q.matrix[key];
    if(E.writeKeys.some(w=>m[w]))out.push('| '+[label(key),...E.writeKeys.map(w=>fmt(m[w]))].join(' | ')+' |');
  }
  out.push('',t(`有效请求标记 ${fmt(q.markers)} 次，仅有助手记录 ${fmt(q.hintOnly)} 次，请求记录冲突 ${fmt(q.conflicts)} 次。请求与写入时长不符 ${fmt(q.opposite)} 次。零写入无法验证写入时长。`,
    `Usable request markers · ${fmt(q.markers)}. Assistant field only · ${fmt(q.hintOnly)}. Request conflicts · ${fmt(q.conflicts)}. Mismatches · ${fmt(q.opposite)}. Zero writes cannot confirm a write TTL.`),'');
  const groupsByInput=['same','different','unknown'].filter(k=>q.comparisons[k]);
  if(groupsByInput.length)out.push(
    t('| 相邻轨道的首次请求 | 可比较 | 请求 TTL 变化 |','| First calls on successive tracks | Comparable pairs | Request TTL changed |'),
    '|---|---:|---:|',
    ...groupsByInput.map(k=>`| ${inputLabel(k,lang)} | ${fmt(q.comparisons[k])} | ${fmt(q.changes[k])} |`),'');
  const groups=E.requestKeys.filter(k=>q.prior[k].pairs);
  if(groups.length)out.push(
    t('| 上次请求 TTL | 5 至不足 60 分钟的间隔 | 其中时间为估算 | 其中疑似重写 |',
      '| Prior request TTL | Gaps in [5 min, 1 h) | Estimated gaps | Possible rewrites |'),
    '|---|---:|---:|---:|',
    ...groups.map(k=>{const b=q.prior[k];return `| ${label(k)} | ${fmt(b.pairs)} | ${fmt(b.estimated)} | ${fmt(b.rewrites)} |`;}),'');
  return out;
}

// Never use text from the DOM, a path, a project label or any identifier supplied in a log.
function excerpt(rows,focus,begin,end,origin,isDemo,language='zh',loggedOnly=false){
  if(!Array.isArray(rows)||!rows.length)return '';
  const zh=language==='zh',t=(cn,en)=>zh?cn:en;
  const num=x=>Number.isFinite(x)&&x>=0?x.toLocaleString('en-US',{maximumFractionDigits:0}):'—';
  const at=x=>{
    if(!Number.isFinite(x)||x<0)return '—';
    const secs=Math.floor(x/1000),hours=Math.floor(secs/3600);
    const p=x=>String(x).padStart(2,'0');
    return (hours?hours+':':'')+p(Math.floor(secs/60)%60)+':'+p(secs%60)+'.'+String(Math.floor(x%1000)).padStart(3,'0');
  };
  const displayModel=r=>E.modelKey(r.model)?E.displayModel(r.model):t('未标明','Unlisted');
  const val=(r,k)=>r.presence&(1<<({i:0,o:1,r:2,w:3})[k])||k==='w'&&(r.presence&48)?num(r[k]):'—';
  const out=['# Branchlight · '+t('调用复核','Trace review')+(isDemo?t('（模拟数据）',' (synthetic sample)'):''),''];
  if(focus){
    const selected=rows.at(-1),before=rows.length>1?rows.at(-2):null;
    out.push((selected.aid?t('子代理','Subagent'):t('主会话','Main thread'))+' · '+t('会话开始后 ','Elapsed ')+at(selected.t-origin));
    if(before)out.push(
      '',t('| 同轨间隔 | 时长 |','| Track interval | Duration |'),'|---|---:|',
      '| '+t('请求 → 请求','Request → request')+' | '+at(selected.interval)+(selected.estimated?t('（估算）',' (estimated)'):'')+' |',
      '| '+t('回复 → 请求','Reply → request')+' | '+at(selected.idleGap)+(selected.idleGap!=null&&selected.clock!=='api'?t('（估算）',' (estimated)'):'')+' |',
      '| '+t('回复 → 回复','Reply → reply')+' | '+at(selected.replyGap)+' |');
    if(before&&selected.interval==null)out.push('',t('缺少可用的请求间隔，不计入复用试算。','Request gap unavailable. Excluded from reuse modeling.'));
    out.push('',t('| 记录 | 模型 | 输入 | 读取 | 写入 | 输出 | 请求 TTL | 写入 TTL |','| Event | Model | Input | Read | Write | Output | Request TTL | Write TTL |'),
      '|---|---|---:|---:|---:|---:|---|---|');
    for(const r of rows.slice(-2)){
      out.push('| '+[r===selected?t('本次','Selected'):t('上次','Previous'),displayModel(r),
        val(r,'i'),val(r,'r'),val(r,'w'),val(r,'o'),ttlName(r.ttl,language),ttlName(r.written,language)].join(' | ')+' |');
    }
    if(selected.rewrite)out.push('',t('读写量符合疑似重写条件。','Read and write counts suggest a possible rewrite.')+
      (selected.candidate&&!E.candidateTokens(selected,loggedOnly)?t('已排除估算时间。',' Estimated timing excluded from the model.'):
       selected.candidate&&selected.aid?t(`候选量为 ${num(selected.candidate)} tokens。`,` Candidate volume is ${num(selected.candidate)} tokens.`):''));
  }else{
    const g=E.aggregate(rows);
    out.push(t('相对时间 ','Elapsed ')+at(begin)+' – '+at(end)+' · '+num(g.total.calls)+t(' 次调用',' calls'),
      '',t('| 范围 | 调用 | 输入 | 读取 | 写入 | 输出 | 疑似重写 |','| Scope | Calls | Input | Read | Write | Output | Possible rewrites |'),
      '|---|---:|---:|---:|---:|---:|---:|');
    for(const [role,v] of [[t('主会话','Main'),g.main],[t('子代理','Subagents'),g.sub]]){
      out.push('| '+[role,...[v.calls,v.i,v.r,v.w,v.o,v.rewrites].map(num)].join(' | ')+' |');
    }
    out.push('',t('按范围内所有轨道汇总。间隔根据前一次同轨调用计算，它可能在选区外。','Totals include all tracks in the interval. A preceding call can be outside the selection.'));
  }
  if(rows.some(x=>x.partial||x.conflict))out.push('',t('含字段不全或时长记录冲突的调用，仅汇总已知量。','Some usage counters are missing or conflicting. Only known volumes contribute.'));
  out.push('',t('用量以 token 为单位。仅凭时间和用量无法确认前缀相同、缓存失效、配额扣减或实际费用。','Token counts only. Timing and volumes do not establish prefix identity, cache misses, quota consumption or actual charges.'),'');
  return out.join('\n');
}



// Export aggregate facts only. Do not pass through labels, raw IDs, model strings or dates.

function trackName(key,lang='en'){
  const names={short:['连续运行','All gaps under 5 min'],window:['有 5 至不足 60 分钟间隔','Any 5 to < 60 min'],
    long:['其余有 ≥ 1 小时间隔','Other gaps ≥ 1 h'],unknown:['证据不足','Insufficient timing']};
  return names[key][lang==='zh'?0:1];
}
function gapNote(rows,synthetic=false,lang='en',all=false,filtered=false,loggedOnly=false,track=''){
  const t=(zh,en)=>lang==='zh'?zh:en;
  const total=E.aggregate(rows).sub;
  const s=E.clockStats(rows,loggedOnly),q=E.scenario(rows,75,loggedOnly);
  const segments=E.trackSummary(rows,loggedOnly);
  const bounds=E.reuseBounds(q),usd=v=>v==null?'—':'$'+v.toLocaleString('en-US',{minimumFractionDigits:6,maximumFractionDigits:8,useGrouping:false});
  const ratio=(a,b)=>b?`${fmt(a)} / ${fmt(b)} (${(a/b*100).toFixed(1)}%)`:`${fmt(a)} / 0 (—)`;
  const out=[
    t('# Branchlight · 子代理缓存间隔','# Branchlight · Subagent cache gaps')+
      (synthetic?t('（合成示例）',' (synthetic sample)'):''),
    '',
    t(all?'范围为导入的全部调用。':'范围为选定的会话或观察组。',all?'Scope includes all imported calls.':'Scope covers the selected session or target group.')+' '+
      (filtered?t('已按一种代理类型筛选。','One agent type selected. '):'')+
      (track?trackName(track,lang)+t('组。',' group. '):'')+
      t('共 '+fmt(total.calls)+' 次子代理调用。',fmt(total.calls)+(total.calls===1?' subagent call.':' subagent calls.')),
    '',
    t(`相邻调用 ${fmt(s.pairs)} 对。按用量发现 ${fmt(s.rewrites)} 次疑似重写，其中 ${fmt(s.request.shortRewrites)} 次请求间隔不足 5 分钟，${fmt(s.request.longRewrites)} 次至少 1 小时，${fmt(s.untimedRewrites)} 次缺少请求间隔。`,
      `${fmt(s.pairs)} adjacent ${s.pairs===1?'pair':'pairs'}. Token counts suggest ${fmt(s.rewrites)} possible ${s.rewrites===1?'rewrite':'rewrites'}. By request gap, ${fmt(s.request.shortRewrites)} fell below 5 min, ${fmt(s.request.longRewrites)} at or above 1 h and ${fmt(s.untimedRewrites)} had unknown timing.`),
    '',
    t('| 计时方式 | 可计算 | ≥ 5 分钟 | ≥ 1 小时 | 疑似重写 / 5 至不足 60 分钟 |','| Clock | Known | ≥ 5 min | ≥ 1 h | Possible rewrites / gaps in [5 min, 1 h) |'),
    '|---|---:|---:|---:|---:|',
    ...[[t('请求 → 请求','Request → request'),s.request],[t('回复 → 请求','Reply → request'),s.idle],[t('回复 → 回复','Reply → reply'),s.reply]]
      .map(([name,k])=>`| ${name} | ${fmt(k.known)} | ${fmt(k.window+k.long)} | ${fmt(k.long)} | ${ratio(k.rewrites,k.window)} |`),
    '',
    t(`请求间隔中，${fmt(s.recorded)} 对来自两条匹配的 api-request 记录，${fmt(s.estimated)} 对使用输入或工具返回时间估算。另有 ${fmt(s.missing)} 对无法计算。请求与回复间隔落在不同区间的有 ${fmt(s.disagree)} 对。`,
      `Request gaps from two linked api-request entries · ${fmt(s.recorded)}. Estimated from user or tool-result records · ${fmt(s.estimated)}. Unknown · ${fmt(s.missing)}. Pairs where request and reply gaps fall in different buckets · ${fmt(s.disagree)}.`),
    '',
    ...(loggedOnly?[t('仅将两次请求均有匹配记录的写入纳入试算。估算间隔仍计入上表。','Only pairs with two linked request records qualify for reuse. The table above still includes estimated gaps.'),'']:[]),
    ...ttlNote(rows,lang),
    t('| 按请求间隔试算 | 数量 |','| Reuse model by request gap | Count |'),
    '|---|---:|',
    ...[
      [t('可纳入复用试算的次数','Eligible events'),fmt(s.eligible)],
      [t('候选 token / 已计价的 5 分钟写入 token','Candidate tokens / priced 5-minute write tokens'),ratio(q.eligible,q.w)],
      [t('时长或单价不明的写入 token','Write tokens without a known lifetime or rate'),fmt(q.missing)]
    ].map(([a,b])=>`| ${a} | ${b} |`),
    '',
    ...(bounds?[
      t('| 子代理 5 分钟写入的标价试算 | 美元 |','| List-price model for 5-minute subagent writes | USD |'),
      '|---|---:|',
      `| ${t('当前 5 分钟写入','Current 5 min writes')} | ${usd(bounds.now5m)} |`,
      `| ${t('改为 1 小时，完全不复用','1 h, no reuse')} | ${usd(bounds.oneHourNoReuse)} |`,
      `| ${t('改为 1 小时，候选全部复用','1 h, all candidates reused')} | ${usd(bounds.oneHourFullReuse)} |`,
      '',
      ...(bounds.breakEvenFraction==null?[t('没有符合条件的候选，无法估算复用效果。','No eligible candidates to model reuse.')]:
        [bounds.breakEvenFraction>1?t('即使候选全部复用，1 小时方案的估值仍较高。','Even full reuse of these candidates costs more at 1 h.'):
          t(`按标价持平需复用 ${(100*bounds.breakEvenFraction).toFixed(1)}% 的候选量。`,`Break-even at ${(100*bounds.breakEvenFraction).toFixed(1)}% reuse of candidate tokens.`)]),
      ''
    ]:[]),
    ...(segments.length>1?[
      t('| 轨道分组 | 轨道数 | 5 分钟写入 | 候选量 | 现价 | 1 小时无复用 | 1 小时候选全复用 |','| Track group | Tracks | 5 min writes | Candidates | Current | 1 h, no reuse | 1 h, all candidates reused |'),
      '|---|---:|---:|---:|---:|---:|---:|',
      ...segments.map(item=>{
        const b=item.modeledListPriceUSD;
        return '| '+[trackName(item.key,lang),fmt(item.tracks),fmt(item.priced5mWriteTokens),fmt(item.candidateWriteTokens),
          usd(b?.now5m),usd(b?.oneHourNoReuse),usd(b?.oneHourFullReuse)].join(' | ')+' |';
      }),
      '',
      t('每条轨道只计一次。先取有 5 至不足 60 分钟间隔的轨道，再取有更长间隔的轨道。连续运行要求所有间隔已知且都不足 5 分钟。分组含估算间隔，标价仅覆盖可计价的写入。','Each track counts once. A gap from 5 to under 60 min takes priority over longer gaps. Continuous tracks have known gaps all under 5 min. Grouping includes estimated gaps. Prices cover priced writes only.'),
      ''
    ]:[]),
    t('按后一次调用归组。只用请求间隔筛选试算候选，候选量不超过上次缓存量。请求间隔可能包含上一次响应耗时，缺少时间时不以回复间隔代替。','The later call determines the group. Only request gaps qualify for the model, with candidate tokens capped at the previous cached volume. A request gap may include the previous response time. Missing starts stay unknown.'),
    '',
    t('读写量只能提示可能重写，无法确认前缀相同、缓存失效、配额扣减或实际费用。','Token counts alone cannot establish prefix identity, eviction, quota use or actual charges.')
  ];
  if(rows.some(r=>r.aid&&r.ambiguousStart))out.push('',t('有冲突的请求记录已标为时间未知。','Conflicting request records were treated as unknown timing.'));
  if(rows.some(r=>r.aid&&(r.partial||r.conflict)))out.push('',t('存在字段不全或冲突的记录，汇总仅包含已知用量。','Some records are incomplete or inconsistent. Totals include known volumes only.'));
  return out.join('\n')+'\n';
}

  const api={ttlName,ttlNote,launchNote,trackName,gapNote,excerpt,pack,validate,markdown,combined,team,plan,usePlan,matched,review};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(scope)scope.BranchReport=api;
})(typeof self==='object'?self:globalThis);
