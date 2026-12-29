/* Branchlight · local-only Claude Code transcript analysis
 * Standalone JS. Used unchanged in the browser worker and Node regression tests.
 */
(function (scope) {
  'use strict';
  const DAY=86400000, MINUTE=60000, LIMIT=16*1024*1024;
  const rates = {
    'fable-5-2':[8,.20], 'mythos-5-2':[8,.20], 'fable-5-1':[10,.25], 'mythos-5-1':[10,.25],
    'fable-5':[10,1], 'mythos-5':[10,1], 'opus-5-6':[4,.20], 'opus-5-5':[4,.20], 'opus-5':[5,.5],
    'opus-4-8':[5,.5], 'opus-4-7':[5,.5], 'opus-4-6':[5,.5], 'opus-4-5':[5,.5], 'opus-4-1':[15,1.5],
    'opus-4':[15,1.5], 'sonnet-5-6':[2,.10], 'sonnet-5-5':[2,.10], 'sonnet-5':[2,.20],
    'sonnet-4-6':[3,.30], 'sonnet-4-5':[3,.30], 'sonnet-4':[3,.30], 'haiku-5-5':[.1,.01], 'haiku-4-5':[1,.1]
  };
  const cmpVersions = (a,b) => a.localeCompare(b,'en',{numeric:true});
  function modelKey(model) {
    const key=String(model).toLowerCase().trim().replace(/^claude-/,'').replace(/\[1m\]$/,'').replace(/-\d{8}$/,'').replace(/(\d)\.(\d)/,'$1-$2');
    return Object.prototype.hasOwnProperty.call(rates,key) ? key : null;
  }
  function price(row) {
    const key=modelKey(row.model);
    if (!key || row.fast || row.partial) return null;
    const [input,read]=key==='haiku-5-5' && row.i+row.r+row.w>100000 ? [.5,.05] : rates[key];
    const uncertain=row.w-row.five-row.hour;
    const low=((row.i+row.o*5+1.25*(row.five+uncertain)+2*row.hour)*input+row.r*read)/1e6;
    return {input,read,low,high:low+.75*uncertain*input/1e6};
  }
  const arr=v=>Array.isArray(v)?v:[];
  const str=v=>typeof v==='string'?v.trim().slice(0,512):'';
  const int=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e12;
  const date=ms=>new Date(ms).toISOString().slice(0,10);
  const tag=(l,n)=>l+String(n).padStart(3,'0');
  const displayModel=m=>{
    const key=modelKey(m);
    if(!key)return m==='?'?'?':m.slice(0,60);
    const [a,...ver]=key.split('-');
    return a[0].toUpperCase()+a.slice(1)+' '+ver.join('.');
  };
  function usage(u) {
    if (!u||typeof u!=='object')return null;
    const base=[u.input_tokens,u.output_tokens,u.cache_read_input_tokens,u.cache_creation_input_tokens];
    const splits=[u.cache_creation?.ephemeral_5m_input_tokens,u.cache_creation?.ephemeral_1h_input_tokens];
    const numbers=[...base,...splits].filter(v=>v!==undefined&&v!==null);
    if(!numbers.length||numbers.some(v=>!int(v)))return null;
    const [i,o,r]=base.map(v=>v||0);
    let [five,hour]=splits.map(v=>v||0);
    const w=base[3]??(five+hour);
    const conflict=five+hour>w;
    if(conflict)five=hour=0;
    // A bit mask preserves absent usage fields without retaining any untrusted text.
    const presence=[...base,...splits].reduce((m,x,j)=>x==null?m:m|(1<<j),0);
    const partial=(presence&7)!==7||(!(presence&8)&&(presence&48)!==48);
    return {i,o,r,w,five,hour,conflict,fast:u.speed==='fast',presence,partial};
  }
  function newCollector(){
    const stats={files:0,readFiles:0,ignoredFiles:0,lines:0,bad:0,oversize:0,skipped:0,duplicates:0,unkeyed:0,
      inconsistent:0,partial:0,fixtures:0,noUsage:0,invalidTime:0,fallbackSession:0,undatedVersion:0,missingPrompt:0,bytes:0,sideOnly:0,mainOnly:0,mainWithUnlinked:0};
    const projects=new Map(), sessions=new Map(), agents=new Map(), prompts=new Map(), calls=new Map(), launches=new Map();
    const meta={projects:[],sessions:[],agents:[],files:[]};
    const alias=(map,id,prefix,onFirst)=>{
      if(!map.has(id)){const token=tag(prefix,map.size+1); map.set(id,token); if(onFirst)onFirst(token);}
      return map.get(id);
    };

    // Requests may be present on only a subset of a streamed message's usage rows.
    // Link aliases in either order and fold already-seen snapshots on a late link.
    const aliases=new Map();
    function rootKey(key){
      let root=key;
      while(aliases.has(root))root=aliases.get(root);
      while(aliases.has(key)){
        const next=aliases.get(key);
        aliases.set(key,root);key=next;
      }
      return root;
    }
    function combineCall(current,other){
      stats.duplicates++;
      if(current.w!==other.w||current.r!==other.r||current.i!==other.i||current.o!==other.o)stats.inconsistent++;
      // Avoid mixing counters across snapshots. Metadata can be absent in stream fragments.
      const better=(x,y)=>!x.partial&&y.partial||x.partial===y.partial&&(
        x.o>y.o || x.o===y.o && (
          x.w+x.r+x.i>y.i+y.w+y.r || x.w+x.r+x.i===y.i+y.w+y.r&&(
            x.five+x.hour>y.five+y.hour||x.five+x.hour===y.five+y.hour&&y.conflict&&!x.conflict)));
      const [pick,fallback]=better(other,current)?[other,current]:[current,other];
      pick.pid||=fallback.pid;
      if(pick.model==='?')pick.model=fallback.model;
      if(pick.v==='?')pick.v=fallback.v;
      if(pick.unknownProject&&!fallback.unknownProject){pick.project=fallback.project;pick.unknownProject=false;}
      pick.t=Math.min(current.t,other.t);
      return pick;
    }
    function keyOf(mid,rid,uuid){
      if(!mid&&!rid)return uuid?'u:'+uuid:'line:'+stats.lines;
      const key=rootKey(mid?'m:'+mid:'r:'+rid);
      if(mid&&rid){
        const request=rootKey('r:'+rid);
        if(key!==request){
          aliases.set(request,key);
          const prior=calls.get(request);
          if(prior){
            calls.set(key,calls.has(key)?combineCall(calls.get(key),prior):prior);
            calls.delete(request);
          }
        }
      }
      return key;
    }

    let cur;
    function begin(file,bytes=0){
      const path=String(file).replace(/\\/g,'/').split('/'), fileName=path.at(-1)||'';
      const label=fileName.replace(/\.jsonl$/i,'');
      const parent=path.lastIndexOf('subagents');
      const agent=parent!==-1||/^agent-/.test(label);
      // Only the leaf name is needed to find a selected usage row locally.
      meta.files.push(fileName.slice(-128));
      cur={line:0,fixture:false,path,agent,label,base:parent>0?path[parent-1]:label,project:path[0]||'?',prompt:'',useful:false};
      stats.files++;stats.bytes+=bytes;
    }
    function skipRow(){cur.line++;}
    function accept(line){
      cur.line++;
      if(typeof line==='string'){
        if(!line.trim())return;
        stats.lines++;
        if(line.length>LIMIT){stats.oversize++;return;}
        try{line=JSON.parse(line);}catch{stats.bad++;return;}
      }else stats.lines++;
      const x=line;
      if(!x||typeof x!=='object'||Array.isArray(x)){stats.bad++;return;}
      if(x.branchlightSyntheticFixture===true&&!cur.fixture){cur.fixture=true;stats.fixtures++;}
      if(x.type==='user'){
        const next=str(x.turnPromptId)||str(x.promptId);
        if(next)cur.prompt=next;
        else if(!x.isMeta && (typeof x.message?.content==='string'||arr(x.message?.content).some(z=>z?.type==='text')))cur.prompt='';
        return;
      }
      if(x.type!=='assistant')return;
      const m=x.message;
      if(!m||x.isApiErrorMessage||x.isSynthetic||x.synthetic||m.model==='<synthetic>'||m.model==='synthetic'){stats.skipped++;return;}
      const tm=typeof x.timestamp==='number'?x.timestamp:typeof x.timestamp==='string'?Date.parse(x.timestamp):NaN;
      if(!Number.isFinite(tm)||tm<946684800000||tm>=4102444800000){stats.invalidTime++;return;}
      const u=usage(m.usage);
      const tools=arr(m.content).filter(z=>z&&z.type==='tool_use'&&['Agent','Task','Workflow'].includes(z.name));
      if(!u)stats.noUsage++;
      if(!u&&!tools.length){
        if(str(m.id)&&str(x.requestId||x.requestRef||m.request_id))keyOf(str(m.id),str(x.requestId||x.requestRef||m.request_id),'');
        return;
      }
      const id=str(x.sessionId)||cur.base;
      if(!str(x.sessionId))stats.fallbackSession++;
      const role=!!(cur.agent||str(x.agentId)||x.isSidechain===true);
      const agent=str(x.agentId)||cur.label.replace(/^agent-/,'')||'unknown';
      const sid=alias(sessions,id,'S',s=>meta.sessions.push({id:s,local:id}));
      const project=str(x.cwd)||cur.project;
      const projectId=alias(projects,project,'P',s=>meta.projects.push({id:s,local:project.replace(/[\\/]+$/,'').split(/[\\/]/).at(-1)?.slice(-64)||'?'}));
      const aid=role?alias(agents,sid+'|'+agent,'A',a=>meta.agents.push({id:a,sid,kind:str(x.attributionAgent||x.agentType).slice(0,48),local:agent})):'';
      const rawPrompt=str(x.turnPromptId)||str(x.promptId)||cur.prompt;
      const pid=rawPrompt?alias(prompts,sid+'|'+rawPrompt,'T'):'';
      const v=/^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(str(x.version))?str(x.version):'?';
      const model=str(m.model)||str(x.requestedModel)||'?';
      const mid=str(m.id), rid=str(x.requestId)||str(x.requestRef)||str(m.request_id);

      const key=keyOf(mid,rid,str(x.uuid));
      if(!cur.useful){cur.useful=true;stats.readFiles++;}
      const shared={sid,aid,pid,project:projectId,unknownProject:!str(x.cwd),v,model,t:tm};
      if(u){
        if(u.conflict)stats.inconsistent++;
        const saved={...shared,...u,file:stats.files-1,line:cur.line,usageTime:tm,ttl:['5m','1h'].includes(x.promptCacheRequested)?x.promptCacheRequested:''};
        const prev=calls.get(key);
        if(!prev&&!mid&&!rid)stats.unkeyed++;
        calls.set(key,prev?combineCall(prev,saved):saved);
      }

      // One response can carry multiple, separately actionable tool blocks.
      tools.forEach((tool,i)=>{
        const k=sid+'|'+(str(tool.id)||[key,x.apiBlockIndex??'',i].join(':'));
        if(!launches.has(k))launches.set(k,{...shared,callKey:key,tool:tool.name,serial:launches.size+1});
      });
    }
    function finish(){
      const rows=Array.from(calls.values()).sort((a,b)=>a.t-b.t);
      const events=Array.from(launches.values()).sort((a,b)=>a.t-b.t||a.serial-b.serial);
      const threads=new Map(), incidence=new Map();
      for(const r of rows){
        const key=r.sid+'|'+r.aid;
        if(!incidence.has(r.sid))incidence.set(r.sid,new Set());
        incidence.get(r.sid).add(r.aid?'child':'main');
        if(r.v==='?')stats.undatedVersion++;
        if(r.partial)stats.partial++;
        r.day=date(r.t);r.calls=1;
        const p=price(r); r.usd=p?.low??null; r.upper=p?.high??null;
        const last=threads.get(key);
        // Keep every observed gap separate from the stricter rewrite heuristic.
        // The current call owns the gap, including at a filter boundary.
        r.interval=last?r.t-last.t:null;
        r.prevCache=last&&!last.partial?last.r+last.w:null;
        r.pause=0;r.candidate=0;r.approx=0;
        if(last&&last.model===r.model&&last.model!=='?'&&last.fast===r.fast&&
           !last.partial&&!r.partial&&!last.conflict&&!r.conflict&&last.project===r.project){
          const gap=r.t-last.t, before=last.r+last.w, current=r.r+r.w;
          // This is an observable pattern, not an assertion that the prefix was reusable.
          if(gap>=5*MINUTE && gap<60*MINUTE && before>=8192 && current>=.7*before && current<=1.35*before &&
             r.r<=before*.2 && r.w>=before*.60 && !(last.hour>0&&!last.five) && last.ttl!=='1h'){
            r.pause=gap;
            r.approx=Math.min(before,r.w);
            if(p && r.five>0 && (last.five>0||last.ttl==='5m') && !last.hour)r.candidate=Math.min(before,r.five);
          }
        }
        threads.set(key,r);
      }
      const withTools=new Set(events.filter(e=>e.tool!=='Workflow').map(e=>e.sid));
      for(const [sid,set] of incidence){
        if(!set.has('main'))stats.sideOnly++;
        if(!set.has('child')){stats.mainOnly++; if(withTools.has(sid))stats.mainWithUnlinked++;}
      }
      if(events.length){
        const indices=new Map(rows.map((r,i)=>[r,i]));
        for(const e of events){
          const call=calls.get(rootKey(e.callKey));delete e.callKey;
          e.callIndex=call&&call.sid===e.sid&&call.aid===e.aid?indices.get(call):null;
          e.day=date(e.t);if(!e.pid)stats.missingPrompt++;
        }
      }
      const versions=[...new Set(rows.map(r=>r.v))].sort(cmpVersions);
      const models=[...new Set(rows.map(r=>r.model))].sort();
      const days=[...new Set(rows.map(r=>r.day))];
      return {meta,stats,rows,events,versions,models,days};
    }
    return {begin,accept,skipRow,finish,stats};
  }
  async function parseFiles(files,onProgress=()=>{},cancelled=null){
    const collector=newCollector(), selected=files.filter(f=>/\.jsonl$/i.test(f.name));
    // Make numeric aliases reproducible even when directory enumeration order differs.
    selected.sort((a,b)=>(a.webkitRelativePath||a.name).localeCompare(b.webkitRelativePath||b.name,'en',{numeric:true}));
    collector.stats.ignoredFiles=files.length-selected.length;
    let read=0, last=0; const total=selected.reduce((n,f)=>n+f.size,0);
    for(const f of selected){
      collector.begin(f.webkitRelativePath||f.name,f.size);
      const reader=f.stream().getReader(), decoder=new TextDecoder('utf-8');
      let pending='', skip=false;
      for(;;){
        if(cancelled&&cancelled()){await reader.cancel();throw new Error('cancelled');}
        const {done,value}=await reader.read();
        const text=decoder.decode(value,{stream:!done});
        if(value)read+=value.byteLength;
        let i=0;
        while(i<text.length){
          const end=text.indexOf('\n',i);
          if(!skip)pending+=text.slice(i,end<0?text.length:end);
          if(!skip&&pending.length>LIMIT){skip=true;pending='';collector.skipRow();collector.stats.lines++;collector.stats.oversize++;}
          if(end<0)break;
          if(!skip)collector.accept(pending);
          skip=false;pending='';i=end+1;
        }
        if(Date.now()-last>90){onProgress({read,total,file:collector.stats.files,files:selected.length});last=Date.now();if(cancelled)await new Promise(resolve=>setTimeout(resolve,0));}
        if(done)break;
      }
      if(!skip&&pending)collector.accept(pending);
    }
    return collector.finish();
  }
  const keys=['i','o','r','w','calls','usd','upper','five','hour'];
  function blank(){
    return {i:0,o:0,r:0,w:0,calls:0,usd:0,upper:0,five:0,hour:0,priced:0,pauses:0,approx:0,candidate:0};
  }
  function add(acc,r){
    for(const k of keys)acc[k]+=r[k]||0;
    if(r.usd!==null)acc.priced++;
    if(r.pause)acc.pauses++;
    acc.approx+=r.approx;acc.candidate+=r.candidate;
  }
  function aggregate(rows){
    const total=blank(),main=blank(),sub=blank();
    const sessions=new Set(),agents=new Set(),days=new Set(),versions=new Set(),models=new Set(),projects=new Set();
    for(const r of rows){
      add(total,r);add(r.aid?sub:main,r);sessions.add(r.sid);if(r.aid)agents.add(r.aid);
      days.add(r.day);versions.add(r.v);models.add(r.model);projects.add(r.project);
    }
    return {total,main,sub,sessions:sessions.size,agents:agents.size,days:days.size,versions:[...versions],models:[...models],projects:[...projects]};
  }
  function by(rows,key){
    const map=new Map(); for(const r of rows){const k=key(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r);}return map;
  }
  function defaults(data){
    const vs=data.versions.filter(v=>v!=='?'), d=data.days, half=Math.floor(d.length/2);
    return {mode:vs.length>=2?'version':d.length>=2?'date':'all',a:vs.at(-2)||'',b:vs.at(-1)||'',
      a0:d[0]||'',a1:d[Math.max(0,half-1)]||'',b0:d[half]||'',b1:d.at(-1)||'',project:'',model:''};
  }
  function groupOf(r,s){
    if(s.project&&s.project!==r.project||s.model&&s.model!==r.model)return '';
    if(s.mode==='all')return 'B';
    if(s.mode==='version')return r.v===s.b?'B':r.v===s.a?'A':'';
    if(s.mode==='date')return r.day>=s.b0&&r.day<=s.b1?'B':r.day>=s.a0&&r.day<=s.a1?'A':'';
    return '';
  }
  function compare(data,s){
    const a=[],b=[];
    for(const r of data.rows){const c=groupOf(r,s);if(c==='B')b.push(r);else if(c==='A')a.push(r);}
    const ae=[],be=[];
    for(const e of data.events){const c=groupOf(e,s);if(c==='B')be.push(e);else if(c==='A')ae.push(e);}
    return {a,b,ae,be,A:aggregate(a),B:aggregate(b)};
  }
  function decompose(a,b,k){
    if(!a.calls||!b.calls)return null;
    const meanA=a[k]/a.calls,meanB=b[k]/b.calls;
    // Symmetric two-factor decomposition. Parts add to observed B minus A.
    const volume=(b.calls-a.calls)*(meanA+meanB)/2;
    return {meanA,meanB,volume,intensity:(meanB-meanA)*(b.calls+a.calls)/2,delta:b[k]-a[k]};
  }
  function pauseStats(rows){
    let gaps=0,underHour=0,flagged=0,eligible=0;
    for(const r of rows){
      if(!r.aid||r.interval==null||r.interval<5*MINUTE)continue;
      gaps++;
      if(r.interval>=60*MINUTE)continue;
      underHour++;
      if(r.pause)flagged++;
      if(r.candidate>0)eligible++;
    }
    return {gaps,underHour,flagged,eligible};
  }
  function scenario(rows,percent=75){
    let w=0,eligible=0,before=0,upper=0,discount=0,missing=0,minutes=0;
    for(const r of rows){
      if(!r.aid)continue;
      const p=price(r);
      if(!p){missing+=r.w;continue;}
      missing+=r.w-r.five-r.hour;
      if(!r.five)continue;
      w+=r.five; eligible+=r.candidate;
      if(r.candidate)minutes++;
      before+=p.input*1.25*r.five/1e6;
      upper+=p.input*2*r.five/1e6;
      discount+=(2*p.input-p.read)*r.candidate/1e6;
    }
    return {w,eligible,missing,minutes,before,upper,discount,after:upper-discount*percent/100,breakEven:discount>0?(upper-before)/discount:null};
  }
  function replay(events,policy){
    const session=new Map(),prompt=new Map(),out=[];
    for(const e of events){
      const key=e.sid+'|'+(e.pid||'?');
      const sc=session.get(e.sid)||0, pc=prompt.get(key)||0;
      let reason='';
      if(e.tool==='Workflow'){if(policy.workflow)reason='workflow';}
      else if(sc>=policy.session)reason='session';
      else if(pc>=policy.prompt)reason='prompt';
      else{session.set(e.sid,sc+1);prompt.set(key,pc+1);}
      out.push({e,reason,sc,pc});
    }
    return out;
  }
  const api={DAY,MINUTE,LIMIT,rates,modelKey,displayModel,price,usage,newCollector,parseFiles,aggregate,by,defaults,groupOf,compare,decompose,scenario,pauseStats,replay,date};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(scope)scope.BranchEngine=api;
})(typeof self==='object'?self:globalThis);
