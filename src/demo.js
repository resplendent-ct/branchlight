// Deterministic, fully synthetic fixture. It uses the same transcript reader as real input.
function sampleLogs() {
  let seed=14411,serial=0,tool=0,session=0;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const range=(lo,hi)=>lo+Math.floor(rnd()*(hi-lo+1));
  const files=[];
  const pattern=[2,3,1,3,2,4,2,3,6,4,8,5,12,7];
  const projects=['atlas-api','studio-web','orbit-ios'];
  for(let d=0;d<14;d++){
    const b=d>=7,version=b?'2.1.346':'2.1.337';
    for(let run=0;run<2;run++){
      const start=Date.UTC(2026,11,7+d,run?14:8,range(0,40));
      const count=run?range(0,b?3:2):pattern[d];
      const project=projects[(d+run+1)%3];
      const sid='demo-'+String(++session).padStart(3,'0');
      const base={sessionId:sid,version,cwd:'/example/'+project};
      function thread(aid,n,start,mode,actor=''){
        let t=start,context=range(16000,34000),prompt=sid+'-q1';
        const lines=[], out=[];
        const info={...base,isSidechain:!!aid,...(aid?{agentId:aid,attributionAgent:actor}:{})};
        const push=(type,data)=>lines.push({...info,type,timestamp:new Date(t).toISOString(),...data});
        push('user',{promptId:prompt,message:{role:'user',content:'Synthetic example'}});
        const model=aid&&mode%3===2?'claude-sonnet-5-5':'claude-opus-5-5';
        const ttl=aid?'5m':'1h';
        let left=count;
        for(let i=0;i<n;i++){
          const idle=aid&&b&&mode%4!==2&&(i===4||i===10||i===15);
          t+=idle?range(326000,700000):range(14000,49000);
          if(!aid&&i===9){prompt=sid+'-q2';push('user',{promptId:prompt,message:{role:'user',content:'Next synthetic turn'}});t+=2000;}
          const fresh=range(300,1900), w=i===0?context:idle?context+fresh:fresh;
          const r=i===0||idle?0:context;context=r+w;
          const usage={input_tokens:range(8,120),output_tokens:range(120,1130),cache_read_input_tokens:r,cache_creation_input_tokens:w,cache_creation:{ephemeral_5m_input_tokens:aid?w:0,ephemeral_1h_input_tokens:aid?0:w}};
          const blocks=[];
          if(!aid && left && (i===1||i===4||i===10)){
            const batch=i===1?Math.ceil(count*.55):i===4?Math.min(2,left):left;
            for(let j=0;j<batch;j++){
              const id='toolu_demo_'+(++tool),kind=['Explore','Plan','general-purpose'][tool%3];
              blocks.push({type:'tool_use',id,name:'Agent',input:{subagent_type:kind}});
              out.push({id,kind,start:t+range(500,2500),mode:tool,prompt});
              left--;
            }
          }
          if(!aid&&b&&run===0&&d%3===0&&i===12)blocks.push({type:'tool_use',id:'workflow_'+d,name:'Workflow',input:{}});
          if(!blocks.length)blocks.push({type:'text',text:'Sample'});
          const id='msg_demo_'+(++serial);
          push('api-request',{id:'req_'+id,timestamp:new Date(t-1200).toISOString(),
            cacheControl:[{path:['system',0],value:{type:'ephemeral',...(ttl==='1h'?{ttl}:{})}}]});
          blocks.forEach((block,k)=>push('assistant',{requestRef:'req_'+id,apiBlockIndex:k,promptCacheRequested:ttl,turnPromptId:prompt,
            message:{role:'assistant',id,model,usage,content:[block]}}));
        }
        files.push({name:project+'/'+(aid?sid+'/subagents/agent-'+aid:sid)+'.jsonl',lines});
        return out;
      }
      const tasks=thread('',range(14,22),start,0);
      for(const job of tasks){
        thread('a'+job.mode,range(b?10:6,b?18:11),job.start,job.mode,job.kind);
        for(const rec of files.at(-1).lines){
          if(rec.promptId)rec.promptId=job.prompt;
          if(rec.turnPromptId)rec.turnPromptId=job.prompt;
        }
      }
    }
  }
  return files;
}
function demoData(engine){
  const c=engine.newCollector();
  for(const f of sampleLogs()){c.begin(f.name);for(const row of f.lines)c.accept(row);}
  return c.finish();
}

// Seven synthetic calls with a slow reply, a slow tool and an unknown start.
// Every field is constructed here. The CLI fixture and offline demo are identical.
function clockSample(){
  const start=Date.UTC(2026,11,20,12);
  const iso=ms=>new Date(start+ms).toISOString();
  const base={branchlightSyntheticFixture:true,sessionId:'synthetic-clocks',agentId:'clock-check',
    attributionAgent:'Explore',version:'2.1.346',cwd:'/synthetic/clock-check'};
  const lines=[];
  function call(begin,end,read,source='api'){
    const ref='clock-'+(lines.length+1),write=24000-read;
    if(source==='api')lines.push({...base,type:'api-request',id:ref,timestamp:iso(begin)});
    if(source==='tool')lines.push({...base,type:'user',timestamp:iso(begin),
      message:{role:'user',content:[{type:'tool_result',content:'Synthetic result'}]}});
    const usage={input_tokens:13,output_tokens:11,cache_read_input_tokens:read,cache_creation_input_tokens:write,
      cache_creation:{ephemeral_5m_input_tokens:write,ephemeral_1h_input_tokens:0}};
    lines.push({...base,type:'assistant',timestamp:iso(end),...(source==='api'?{requestRef:ref}:{}),
      message:{role:'assistant',id:'msg-'+ref,model:'claude-sonnet-4-6',usage}});
  }
  call(0,1,0);
  call(16,305023,0);                  // Short request gap, long response
  call(305071,305072,23750);          // Long request gap, read preserved
  call(610072,610090,0);              // Wait before next request, large write
  call(910072,910100,0,'tool');       // Exactly 5 min using an estimate
  call(4510072,4510120,0,'tool');     // Exactly 1 h
  call(null,4815130,0,'missing');     // No request evidence
  return {name:'agent-clock-check.jsonl',lines};
}
function clockDemo(engine){
  const file=clockSample(),c=engine.newCollector();
  c.begin(file.name);
  for(const entry of file.lines)c.accept(entry);
  return c.finish();
}

// Synthetic requests only. The first four children have zero writes.
// The remaining calls exercise mixed, incomplete and conflicting evidence.
function ttlSample(){
  const start=Date.UTC(2026,11,21,12),iso=ms=>new Date(start+ms).toISOString();
  const lines=[],base={branchlightSyntheticFixture:true,sessionId:'synthetic-ttl',version:'2.1.354',
    cwd:'/synthetic/ttl',isSidechain:true};
  function call(ms,agentId,kind,markers,hint,read,five,hour,total=five+hour){
    const promptId=ms<67030?'input-1':ms<80000?'input-2':'input-3';
    const info={...base,agentId,attributionAgent:kind},ref='ttl-'+(lines.length+1);
    const req={...info,type:'api-request',id:ref,timestamp:iso(ms)};
    if(markers)req.cacheControl=markers.map((ttl,i)=>({path:['system',i],value:{type:'ephemeral',...(ttl?{ttl}:{})}}));
    const usage={input_tokens:10,output_tokens:3,cache_read_input_tokens:read,cache_creation_input_tokens:total};
    if(five!=null)usage.cache_creation={ephemeral_5m_input_tokens:five,ephemeral_1h_input_tokens:hour};
    lines.push(req,{...info,promptId,type:'assistant',timestamp:iso(ms+7),requestRef:ref,...(hint?{promptCacheRequested:hint}:{}),
      message:{role:'assistant',id:'msg-'+ref,model:'claude-sonnet-4-6',usage}});
  }
  call(0,'probe-1','cache-probe',['','',''],'5m',0,0,0);
  call(4000,'probe-2','cache-probe',['','',''],'5m',0,0,0);
  call(67000,'probe-3','cache-probe',['','',''],'5m',0,0,0);
  call(67030,'probe-4','cache-probe',['1h','1h','1h'],'1h',0,0,0);
  call(80000,'build','build',[''],'5m',0,24000,0);
  call(87000,'review','review',['1h'],'1h',0,0,16000);
  call(385000,'build','build',['5m'],null,0,24000,0);
  call(393000,'review','review',['1h'],'1h',16000,0,230);
  call(400000,'build','build',['1h',''],'1h',23000,400,600);
  call(410000,'review','review',['1h'],'1h',15000,800,0);
  call(420000,'build','build',[''],'1h',21000,130,0);
  call(430000,'review','review',null,'1h',15000,0,200);
  call(450000,'build','build',null,null,18000,null,null,160);
  return {name:'agent-ttl-check.jsonl',lines};
}
function ttlDemo(engine){
  const file=ttlSample(),c=engine.newCollector();
  c.begin(file.name);
  for(const entry of file.lines)c.accept(entry);
  return c.finish();
}
if(typeof module!=='undefined'&&module.exports)module.exports={sampleLogs,demoData,clockDemo,clockSample,ttlSample,ttlDemo};
