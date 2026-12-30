// Local-only asynchronous worker; deliberately unavailable on the public static Vercel host.
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validateJob} from '../public/ugc.js';
const jobs=new Map();let reserving=false;
const config=()=>process.env.UGC_BACKEND==="diffusers"||Boolean(process.env.UGC_WAN_DIR&&process.env.UGC_MODEL_DIR);
const json=(res,status,value)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(value));
async function readBody(req){let length=0,chunks=[];for await(const c of req){length+=c.length;if(length>29_000_000)throw Error('Job too large');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
async function clean(j){jobs.delete(j.id);await rm(j.dir,{recursive:true,force:true});}
const publicInfo=j=>({id:j.id,status:j.status,progress:j.progress,message:j.message});
export async function ugcApi(req,res,url){
 if(!url.pathname.startsWith('/api/ugc/'))return false;
 // Host and Origin guards prevent a public origin triggering a local render.
 const local=/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||'');
 const origin=req.headers.origin;if(!local||(origin&&origin!=='http://'+req.headers.host)){json(res,403,{error:'Local worker only'});return true;}
 try{
  if(req.method==='GET'&&url.pathname==='/api/ugc/health'){json(res,200,{configured:config(),active:[...jobs.values()].some(j=>j.status==='running')});return true;}
  if(req.method==='POST'&&url.pathname==='/api/ugc/jobs'){
   if(!config()){json(res,503,{error:'Configure the Wan checkpoint and worker paths first.'});return true;}
   if(reserving||[...jobs.values()].some(j=>j.status==='running')){json(res,409,{error:'A render is already running.'});return true;}
   const payload=validateJob(await readBody(req));
   // Recheck after asynchronous body parsing to prevent concurrent submissions.
   if(reserving||[...jobs.values()].some(j=>j.status==='running')){json(res,409,{error:'A render is already running.'});return true;}
   reserving=true;let dir;try{dir=await mkdtemp(join(tmpdir(),'growthops-job-'));}finally{reserving=false;}const j={id:randomUUID(),dir,status:'running',progress:0,message:'Starting GPU worker'};
   jobs.set(j.id,j);
   const source=join(dir,'input.json'),output=join(dir,'result.mp4');j.output=output;
   try{
    await writeFile(source,JSON.stringify(payload),{mode:0o600});
    const backend=process.env.UGC_BACKEND==='diffusers'?['--backend','diffusers','--profile',process.env.UGC_PROFILE||'full']:['--wan-dir',resolve(process.env.UGC_WAN_DIR),'--model-dir',resolve(process.env.UGC_MODEL_DIR)];
    const child=spawn(process.env.UGC_PYTHON||'python3',[resolve('ugc/render.py'),source,output,...backend],{stdio:['ignore','pipe','pipe'],windowsHide:true});
    let buf='',errTail='';
    child.stdout.on('data',c=>{buf+=c;let nl;while((nl=buf.indexOf('\n'))>=0){const line=buf.slice(0,nl);buf=buf.slice(nl+1);const m=/^PROGRESS:(\d+):(.+)$/.exec(line);if(m){j.progress=Math.min(99,+m[1]);j.message=m[2];}}if(buf.length>4096)buf=buf.slice(-4096);});
    child.stderr.on('data',c=>{errTail=(errTail+c).slice(-2000);});
    const fail=()=>{j.status='failed';j.message='GPU render failed. Check installed model, CUDA, voice and FFmpeg in the worker terminal.';};
    child.on('error',fail);
    child.on('close',async code=>{await rm(source,{force:true}).catch(()=>{});if(code===0&&(await stat(output).catch(()=>null))?.size){j.status='completed';j.progress=100;j.message='MP4 ready for review';}else{fail();console.error('UGC worker error:',errTail);}setTimeout(()=>clean(j).catch(()=>{}),3600_000).unref();});
   }catch(e){await clean(j);throw e;}
   json(res,202,publicInfo(j));return true;
  }
  const m=/^\/api\/ugc\/jobs\/([a-f0-9-]{36})(\/video)?$/.exec(url.pathname);const j=m&&jobs.get(m[1]);
  if(req.method==='GET'&&j){if(!m[2])json(res,200,publicInfo(j));else if(j.status!=='completed')json(res,409,{error:'Video not ready'});else{const b=await readFile(j.output);res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':b.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(b);}return true;}
  json(res,404,{error:'Job not found or expired'});
 }catch(e){json(res,400,{error:e.message||'Invalid request'});}
 return true;
}
