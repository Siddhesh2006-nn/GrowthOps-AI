// Owner authenticated controls plus one-use scheduled-worker capabilities.
import {buildMime,validEmail} from './digest.mjs';
const root=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default;
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
const respond=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const validToken=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
async function db(path:string,method='GET',body?:unknown){
 const r=await fetch(root+'/rest/v1/'+path,{method,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database request failed');const text=await r.text();return text?JSON.parse(text):null;
}
async function owner(req:Request){
 const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return null;
 const r=await fetch(root+'/auth/v1/user',{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(10000)});if(!r.ok)return null;
 const u=await r.json();if(!u.email_confirmed_at||u.is_anonymous||!validEmail(u.email))return null;
 const [c]=await db('outreach_configuration?select=owner_email,gmail_enabled,gmail_sender&id=eq.true');
 return c&&typeof c.owner_email==='string'&&u.email.toLowerCase()===c.owner_email.toLowerCase()?{user:u,configured:c}:null;
}
Deno.serve(async(req:Request)=>{
 try{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const path=new URL(req.url).pathname.split('/').filter(Boolean).at(-1);
  if(path==='health'&&req.method==='GET')return respond(200,{service:'growthops-reporting',version:1,ownerOnly:true});
  if(path==='redeem'&&req.method==='POST'){
   const b=await req.json();if(!validToken(b.ticket))return respond(403,{error:'Invalid report ticket'});
   const ack=token(),payload=await db('rpc/growthops_claim_digest','POST',{p_hash:await hash(b.ticket),p_ack_hash:await hash(ack)});
   if(!payload)return respond(403,{error:'Expired, disabled or previously used report ticket'});
   if(typeof payload.ownerId!=='string'||! /^[0-9a-f-]{36}$/i.test(payload.ownerId))return respond(403,{error:'Invalid report owner'});
   const check=await fetch(root+'/auth/v1/admin/users/'+payload.ownerId,{headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key})},signal:AbortSignal.timeout(10000)});
   if(!check.ok)return respond(403,{error:'Report owner no longer verified'});
   const verified=await check.json();
   if(!verified.email_confirmed_at||verified.is_anonymous||!validEmail(verified.email)||verified.email.toLowerCase()!==String(payload.recipient).toLowerCase())return respond(403,{error:'Report owner no longer verified'});
   return respond(200,{sender:payload.recipient,raw:buildMime(payload.recipient,payload.date,payload.summary),ack});
  }
  if(path==='ack'&&req.method==='POST'){
   const b=await req.json();if(!validToken(b.ack)||!['accepted','failed','uncertain'].includes(b.status))return respond(403,{error:'Invalid report acknowledgement'});
   const ok=await db('rpc/growthops_ack_digest','POST',{p_hash:await hash(b.ack),p_status:b.status});
   return ok?respond(200,{status:b.status}):respond(403,{error:'Expired or used acknowledgement'});
  }
  const o=await owner(req);if(!o)return respond(403,{error:'Owner access required'});
  const [d]=await db('growthops_report_delivery?select=enabled,schedule_ist,webhook_url&id=eq.true');
  const ready=!!(o.configured.gmail_enabled&&o.configured.gmail_sender?.toLowerCase()===o.user.email.toLowerCase()&&d?.webhook_url==='https://siddhesh.n8ns.host/webhook/growthops-owner-digest-v1');
  if(path==='status'&&req.method==='GET')return respond(200,{enabled:!!d?.enabled,ready,scheduleIst:d?.schedule_ist??'20:00',recipient:o.user.email});
  if(path==='toggle'&&req.method==='POST'){
   const b=await req.json();if(typeof b.enabled!=='boolean'||b.confirm!==true||b.enabled&&!ready)return respond(400,{error:'Confirm owner-only scheduling and verify Gmail first'});
   await db('growthops_report_delivery?id=eq.true','PATCH',{enabled:b.enabled});
   return respond(200,{enabled:b.enabled});
  }
  return respond(404,{error:'Unknown endpoint'});
 }catch{return respond(500,{error:'Report operation failed'});}
});
