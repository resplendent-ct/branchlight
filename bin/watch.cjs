'use strict';
// Read-only, opt-in terminal notifications. No Claude subprocess, hooks or settings.
const fs=require('node:fs'),path=require('node:path');
const {StringDecoder}=require('node:string_decoder');
const {setTimeout:delay}=require('node:timers/promises');
const E=require('../src/engine.js');

const usage=`Usage: node <watcher.cjs> [--once] [--json] [--zh] [--logged-only] [--locate] <project-folder | agent-file.jsonl>
Watch new lines in agent-*.jsonl files under a folder, or one explicit JSONL file.
Stop with Ctrl+C. Skips symlinks and hidden children. No network or saved state.
--once         Scan existing calls and exit.
--json         One JSON object per warning. Status messages go to stderr.
--logged-only  Require two linked api-request starts. Otherwise estimates are labeled.
--locate       Reveal the relative filename on stderr. Keep this output private.
--zh           Print Chinese status and warning text.`;

function options(args){
  const result={};
  let literal=false;
  for(const arg of args){
    if(!literal&&arg==='--'){literal=true;continue;}
    if(!literal&&['-h','--help'].includes(arg))return {help:true};
    if(!literal&&['--json','--zh','--once','--logged-only','--locate'].includes(arg)){
      result[arg.slice(2)]=true;continue;
    }
    if(!arg||!literal&&arg.startsWith('-')||result.root)throw new Error(usage);
    result.root=path.resolve(arg);
  }
  if(!result.root)throw new Error(usage);
  return result;
}

function alerts(rows,loggedOnly=false){
  // The token and adjacency rules live in the shared engine. Only the
  // request-to-request clock can turn a rewrite signal into a pause alert.
  return rows.filter(r=>r.aid&&r.rewrite&&r.interval>=5*E.MINUTE&&!(loggedOnly&&r.estimated));
}
function warning(row,file,synthetic){
  return {event:'possible-rewrite',synthetic,file,line:row.line,requestGapMs:row.interval,
    estimated:row.estimated,previousRequestTTL:row.previousTTL||'unknown',
    requestTTL:row.ttl||'unknown',writtenTTL:row.written,
    priorCachedTokens:row.prevCache,readTokens:row.r,writeTokens:row.w};
}
function describe(a,zh){
  const value=x=>x.toLocaleString('en-US');
  const ttl=code=>code==='5m'||code==='1h'?code:code==='mixed'?(zh?'混合':'mixed'):
    code==='conflict'?(zh?'冲突':'conflict'):code==='none'?(zh?'无写入':'none'):'?';
  const gap=(a.estimated?'≈':'')+value(a.requestGapMs/1000)+' s';
  const prefix=(a.synthetic?(zh?'[合成示例] ':'[sample] '):'')+a.file+':'+a.line+'  ';
  return prefix+(zh?
    `疑似重写 · 请求相隔 ${gap} · 上次缓存 ${value(a.priorCachedTokens)} · 读取 ${value(a.readTokens)} · 写入 ${value(a.writeTokens)} · 上次请求 ${ttl(a.previousRequestTTL)} · 本次写入 ${ttl(a.writtenTTL)}`:
    `Possible rewrite · request gap ${gap} · previously cached ${value(a.priorCachedTokens)} · read ${value(a.readTokens)} · wrote ${value(a.writeTokens)} · prior request ${ttl(a.previousRequestTTL)} · write ${ttl(a.writtenTTL)}`);
}

// A changed file is scanned once for context, then only appended bytes are
// parsed. No raw log text is retained beyond a single unfinished line.
class Tail {
  constructor(file){
    this.reader=E.newCollector();this.reader.begin(file);
    this.offset=0;this.decoder=new StringDecoder('utf8');
    this.pending='';this.lines=0;this.skip=false;
  }
  baselineLines(){
    // A record can already be complete when the writer has yet to append
    // its newline. Keep the decoder intact for a half-written last record.
    if(this.pending&&!this.decoder.lastNeed){
      try{JSON.parse(this.pending);return this.lines+1;}
      catch{/* The rest may arrive with the next append. */}
    }
    return this.lines;
  }
  feed(chunk){
    let start=0;
    while(start<chunk.length){
      const end=chunk.indexOf('\n',start);
      if(!this.skip)this.pending+=chunk.slice(start,end<0?chunk.length:end);
      if(this.pending.length>E.LIMIT){this.pending='';this.skip=true;}
      if(end<0)break;
      if(this.skip)this.reader.skipRow();
      else this.reader.accept(this.pending);
      this.skip=false;this.pending='';this.lines++;
      start=end+1;
    }
  }
  read(fd,end,final=false){
    const buf=Buffer.allocUnsafe(64*1024);
    while(this.offset<end){
      const n=fs.readSync(fd,buf,0,Math.min(buf.length,end-this.offset),this.offset);
      if(!n)throw new Error('File changed during read');
      this.feed(this.decoder.write(buf.subarray(0,n)));this.offset+=n;
    }
    if(final){
      this.feed(this.decoder.end());
      if(this.pending||this.skip)this.feed('\n');
    }
  }
}

function newWatch(root,opts={},emit=()=>{},notice=()=>{}){
  const known=new Map();
  let initialized=false,serial=0,priorSkipped=0;
  const once=!!opts.once;
  function inspect(file,stat){
    let state=known.get(file);
    // Truncation, rotation or rewriting a file does not replay its history.
    const reset=state&&(state.dev!==stat.dev||state.ino!==stat.ino||stat.size<state.size||
      stat.size===state.size&&stat.mtimeMs!==state.mtime);
    if(!state||reset){
      const baseline=once||(initialized&&!reset)?0:stat.size;
      state={id:state?.id||'F'+String(++serial).padStart(3,'0'),dev:stat.dev,ino:stat.ino,
        size:baseline,baseline,mtime:stat.mtimeMs,reported:new Set(),active:Date.now()};
      known.set(file,state);
    }
    if(!once&&state.size===stat.size){
      // Inactive lanes can be rebuilt from the file if they resume later.
      if(state.tail&&Date.now()-state.active>120000)state.tail=null;
      return;
    }
    const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
    try{
      const fresh=fs.fstatSync(fd);
      if(!fresh.isFile()||fresh.dev!==state.dev||fresh.ino!==state.ino||fresh.size<stat.size)return;
      if(!state.tail){
        state.tail=new Tail(file);
        state.tail.read(fd,state.baseline);
        state.first=state.tail.baselineLines();
      }
      const tail=state.tail;
      tail.read(fd,stat.size,once);
      state.size=stat.size;state.mtime=stat.mtimeMs;state.active=Date.now();
      const {rows,fixture,mixed}=tail.reader.snapshot();
      const {bad,oversize,invalidTime}=tail.reader.stats;
      if((bad||oversize||invalidTime||mixed)&&!state.incomplete){
        notice('incomplete',state.id);state.incomplete=true;
      }
      if(mixed)return;
      for(const row of alerts(rows,opts['logged-only'])){
        if(row.firstLine<=state.first||state.reported.has(row.firstLine))continue;
        state.reported.add(row.firstLine);
        if(opts.locate)notice('location',{id:state.id,path:path.relative(root,file)||path.basename(file)});
        emit(warning(row,state.id,fixture));
      }
    }catch(err){
      state.tail=null;throw err;
    }finally{
      if(once)known.delete(file);
      fs.closeSync(fd);
    }
  }
  function scan(){
    const found=new Set(),stack=[root];
    let skipped=0;
    while(stack.length){
      const file=stack.pop();
      try{
        const stat=fs.lstatSync(file);
        if(stat.isSymbolicLink()){
          if(file===root)throw new Error(usage);
          continue;
        }
        if(stat.isDirectory()){
          const items=fs.readdirSync(file,{withFileTypes:true});
          for(const entry of items.reverse()){
            if(entry.name.startsWith('.')||entry.isSymbolicLink())continue;
            if(entry.isDirectory()||/^agent-.*\.jsonl$/is.test(entry.name))stack.push(path.join(file,entry.name));
          }
        }else if(stat.isFile()&&/\.jsonl$/i.test(file)){
          found.add(file);inspect(file,stat);
        }else if(file===root)throw new Error(usage);
      }catch(err){
        if(file===root&&(!initialized||err.message===usage))throw err;
        if(err.code!=='ENOENT'||file===root)skipped++;
      }
    }
    if(skipped&&skipped!==priorSkipped)notice('skipped',skipped);
    priorSkipped=skipped;
    if(!skipped)for(const file of known.keys())if(!found.has(file))known.delete(file);
    initialized=true;
    return found.size;
  }
  return {scan};
}

async function main(args){
  const o=options(args);
  if(o.help)return console.log(usage);
  const t=(cn,en)=>o.zh?cn:en;
  const monitor=newWatch(o.root,o,
    a=>console.log(o.json?JSON.stringify(a):describe(a,o.zh)),
    (kind,id)=>{
      if(kind==='location'){
        // Escape terminal controls even when the user requests filenames.
        const label=JSON.stringify(id.path).replace(/[\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g,
          ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'));
        console.error(id.id+'  '+label);
      }else console.error(kind==='incomplete'?id+t(' 有记录缺失或格式异常。',' has malformed, oversized or mixed records.'):
        t('本轮无法读取的项目数 ','Unreadable entries in scan ')+id);
    });
  const files=monitor.scan();
  if(o.once){
    if(!files)console.error(t('没有找到子代理日志。','No agent logs found.'));
    return;
  }
  console.error(t('正在监看新增记录，按 Ctrl+C 结束。','Watching new records. Ctrl+C to stop.')+
    t(' 启动时的文件数 ',' Initial files ')+files+(o['logged-only']?'':t('。≈ 表示估算。','. ≈ marks an estimate.')));
  for(;;){await delay(1000);monitor.scan();}
}
if(require.main===module)main(process.argv.slice(2)).catch(err=>{
  console.error(err.message===usage?usage:'Unable to open the selected file or folder.');
  process.exitCode=1;
});
module.exports={newWatch,alerts,describe,options};
