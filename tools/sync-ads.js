// Daily batch for a private scheduler. Never store provider credentials in the workspace.
import {importAdReport,normalizeAdReport} from '../public/ad-connectors.js';
import {empty} from '../public/engine.js';
import {Cloud} from '../public/cloud.js';
import {config} from '../public/config.js';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
const run=promisify(execFile);
export function windowFor(now=new Date(),zone='Asia/Kolkata'){
 const end=new Date(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now)+'T00:00:00Z');
 const day=offset=>new Date(end.getTime()-offset*86400000).toISOString().slice(0,10);
 return [day(7),day(1)];
}
export async function sync(workspace,client,batches,opts,range){
 if(!batches.length||new Set(batches.map(b=>b.provider)).size!==batches.length)throw Error('Choose each provider once');
 const original=await workspace.load();
 if(!original?.clients?.some(c=>c.id===client))throw Error('Select an existing client');
 const state=structuredClone(original),results=[];
 for(const {provider,report} of batches){
  if(range){
   const currency=state.clients.find(c=>c.id===client).currency;
   const rows=normalizeAdReport(report,provider,{...opts,currency});
   if(rows.some(row=>row.date<range[0]||row.date>range[1]))throw Error('Outside reporting window');
  }
  const r=importAdReport(state,client,report,provider,opts);
  results.push({provider,...r});
 }
 await workspace.save(state);
 return results;
}
async function live(env){
 if(env.GROWTHOPS_AD_SYNC!=='confirmed'||!env.GROWTHOPS_CLIENT_ID||!env.GROWTHOPS_USER_TOKEN||!env.GROWTHOPS_OWNER_ID)throw Error('Missing private scheduler configuration');
 const token=env.GROWTHOPS_USER_TOKEN;
 const identity=await fetch(config.url+'/auth/v1/user',{headers:{apikey:config.key,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!identity.ok)throw Error('Owner session unavailable');
 const u=await identity.json();
 if(u.id!==env.GROWTHOPS_OWNER_ID||!u.email_confirmed_at||u.is_anonymous)throw Error('Owner mismatch');
 const cloud=new Cloud();cloud.session={user:{id:u.id},access_token:token};
 const range=windowFor(new Date(),env.ADS_REPORT_TIME_ZONE),batches=[],dir=await mkdtemp(join(tmpdir(),'growthops-'));
 try{
  for(const [provider,account] of [['Meta',env.META_ACCOUNT_ID],['Google',env.GOOGLE_ADS_CUSTOMER_ID]]){
   if(!account)continue;
   const out=join(dir,provider+'.json');
   const providerEnv=Object.fromEntries(Object.entries(env).filter(([k])=>k.startsWith(provider==='Meta'?'META_':'GOOGLE_ADS_')));
   await run(process.execPath,[fileURLToPath(new URL('fetch-ad-report.js',import.meta.url)),provider.toLowerCase(),account,...range,out],{env:providerEnv,timeout:130000});
   batches.push({provider,report:JSON.parse(await readFile(out,'utf8'))});
  }
  return await sync(cloud,env.GROWTHOPS_CLIENT_ID,batches,{confirm:true,leadAction:env.META_LEAD_ACTION,valueAction:env.META_VALUE_ACTION},range);
 }finally{await rm(dir,{recursive:true,force:true});}
}
export async function fixtures(){
 let state={...empty(),clients:[{id:'sample',name:'Synthetic',currency:'INR'}]};
 const ws={load:async()=>state,save:async next=>{state=next}};
 const read=async name=>JSON.parse(await readFile(new URL('../examples/'+name+'.json',import.meta.url),'utf8'));
 const providers=[{provider:'Meta',report:await read('meta-insights')},{provider:'Google',report:await read('google-ads')}];
 const opts={confirm:true,leadAction:'lead',valueAction:'purchase'};
 return {first:await sync(ws,'sample',providers,opts),repeat:await sync(ws,'sample',providers,opts),rows:state.metrics.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const mode=process.argv[2];
 if(!['--fixtures','--live'].includes(mode))throw Error('Choose --fixtures or --live');
 try{console.log(JSON.stringify(await (mode==='--fixtures'?fixtures():live(process.env))));}
 catch{console.error('Sync stopped. Check private credentials, scope, date range, conversion mapping and workspace version. No automatic retries.');process.exitCode=1;}
}
