import {UUID,emailValid,captureInput,approvedLink,publicForm,sharedReport,roles,sharedCopy} from './logic.mjs';
const root=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default;
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(status:number,v:unknown)=>new Response(JSON.stringify(v),{status,headers:{...cors,'Content-Type':'application/json'}});
const eq=(s:string)=>encodeURIComponent(s), id=(v:unknown):v is string=>typeof v==='string'&&UUID.test(v);
async function db(path:string,method='GET',body?:unknown,prefer='return=representation'){
 const r=await fetch(root+'/rest/v1/'+path,{method,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Database operation failed');const t=await r.text();return t?JSON.parse(t):null;
}
async function verified(req:Request){const auth=req.headers.get('authorization');if(!auth?.startsWith('Bearer '))return null;
 const r=await fetch(root+'/auth/v1/user',{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(10000)});if(!r.ok)return null;
 const u=await r.json();return id(u.id)&&u.email_confirmed_at&&!u.is_anonymous&&emailValid(u.email)?{id:u.id,email:u.email.toLowerCase()}:null;
}
async function body(req:Request){const length=Number(req.headers.get('content-length')||0);if(length>8192)throw Error('Request too large');const reader=req.body?.getReader();if(!reader)throw Error('Invalid request');let bytes=0,parts=[];while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>8192){await reader.cancel();throw Error('Request too large');}parts.push(value);}const all=new Uint8Array(bytes);let off=0;for(const a of parts){all.set(a,off);off+=a.length;}return JSON.parse(new TextDecoder().decode(all));}
async function workspace(owner:string){const [w]=await db('agency_workspaces?owner_id=eq.'+eq(owner)+'&select=state');return w?.state??null;}
Deno.serve(async req=>{
 try{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const u=new URL(req.url),path=u.pathname.split('/').filter(Boolean).at(-1),code=u.searchParams.get('code');
 if(path==='health'&&req.method==='GET')return json(200,{service:'growthops-connections',version:3});
 if(path==='form'&&req.method==='GET'){
  if(!id(code))return json(404,{error:'Link unavailable'});
  const [l]=await db('growthops_social_links?code=eq.'+eq(code)+'&enabled=eq.true&select=owner_id,campaign_id,client_id,title,business,kind');
  if(!l)return json(404,{error:'Link unavailable'});
  try{return json(200,publicForm(await workspace(l.owner_id),l));}catch{return json(404,{error:'Link unavailable'});}
 }
 if(path==='submit'&&req.method==='POST'){
  let v;try{v=captureInput(await body(req));}catch{return json(400,{error:'Valid contact details and explicit consent are required'});}
  const result=await db('rpc/growthops_receive_social','POST',v);
  return result==='accepted'?json(200,{accepted:true}):result==='limited'?json(429,{error:'This form is busy; try again later'}):json(404,{error:'Link unavailable'});
 }
 const actor=await verified(req);if(!actor)return json(403,{error:'Verified account required'});
 const owner=actor.id;
 if(path==='social'&&req.method==='GET'){
   const links=await db('growthops_social_links?owner_id=eq.'+eq(owner)+'&select=code,campaign_id,client_id,title,business,kind,enabled,created_at&order=created_at.desc&limit=100');
   let inbox=[];if(links.length){const codes=links.map((x:{code:string})=>x.code).join(',');inbox=await db('growthops_social_inbox?code=in.('+codes+')&select=id,code,name,email,interest,consent_at,status&order=consent_at.desc&limit=200');}
   return json(200,{links,inbox});
 }
 if(path==='link'&&req.method==='POST'){
  const b=await body(req);if(b.confirm!==true||typeof b.campaignId!=='string')return json(400,{error:'Confirm approved campaign'});
  let v;try{v=approvedLink(await workspace(owner),b.campaignId);}catch{return json(400,{error:'Approve an Instagram campaign first'});}
  const rows=await db('growthops_social_links?on_conflict=owner_id,campaign_id','POST',{...v,owner_id:owner,enabled:true},'resolution=merge-duplicates,return=representation');
  return json(200,{code:rows[0].code});
 }
 if(path==='resume-standalone'&&req.method==='POST'){
  const b=await body(req);if(!id(b.code))return json(400,{error:'Invalid link'});
  const filter='growthops_social_links?owner_id=eq.'+eq(owner)+'&kind=eq.standalone&code=eq.'+eq(b.code);
  const [link]=await db(filter);
  if(!link)return json(404,{error:'Not found'});
  try{publicForm(await workspace(owner),link);}catch{return json(409,{error:'Check the client name before resuming'});}
  const rows=await db(filter,'PATCH',{enabled:true});
  return rows.length?json(200,{enabled:true}):json(404,{error:'Not found'});
 }
 if(path==='pause'&&req.method==='POST'){
  const b=await body(req);if(!id(b.code))return json(400,{error:'Invalid link'});
  const rows=await db('growthops_social_links?owner_id=eq.'+eq(owner)+'&code=eq.'+eq(b.code),'PATCH',{enabled:false});return rows.length?json(200,{paused:true}):json(404,{error:'Not found'});
 }
 if(path==='inbox-status'&&req.method==='POST'){
  const b=await body(req);if(!id(b.id)||!id(b.code)||!['Imported','Closed'].includes(b.status))return json(400,{error:'Invalid update'});
  const [l]=await db('growthops_social_links?owner_id=eq.'+eq(owner)+'&code=eq.'+eq(b.code)+'&select=code');if(!l)return json(404,{error:'Not found'});
  const rows=await db('growthops_social_inbox?code=eq.'+eq(b.code)+'&id=eq.'+eq(b.id)+'&status=eq.New','PATCH',{status:b.status});return rows.length?json(200,{updated:true}):json(404,{error:'Not found or already processed'});
 }
 if(path==='team'&&req.method==='GET'){
  const grants=await db('growthops_team_grants?owner_id=eq.'+eq(owner)+'&select=id,client_id,viewer_email,role,enabled,created_at&limit=100');
  const shared=await db('growthops_team_grants?viewer_email=eq.'+eq(actor.email)+'&enabled=eq.true&select=id,owner_id,client_id,role&limit=100');
  const reports=[],assignments=[];
  for(const g of shared){
   const state=await workspace(g.owner_id);
   if(g.role==='report_viewer'){
    const report=sharedReport(state,g.client_id);if(report)reports.push({id:g.id,...report});
   }else{
    const task=sharedCopy(state,g);if(task)assignments.push(task);
   }
  }
  return json(200,{grants,reports,assignments});
 }
 if(path==='creative-action'&&req.method==='POST'){
  const b=await body(req);
  if(!id(b.grant)||typeof b.id!=='string'||!b.id||!Number.isSafeInteger(b.version)||b.version<1||
    !['submit','edit','approve','changes'].includes(b.action))return json(400,{error:'Invalid creative action'});
  const fields:Record<string,string>={};
  for(const k of ['title','hook','body','cta','note'])if(typeof b[k]==='string')fields[k]=b[k].trim();
  const ok=await db('rpc/growthops_creative_action','POST',{p_actor:actor.email,p_grant:b.grant,p_id:b.id,p_version:b.version,p_action:b.action,p_fields:fields});
  return ok?json(200,{updated:true}):json(409,{error:'Check your access, version and required fields. Refresh Team access.'});
 }
 if(path==='grant'&&req.method==='POST'){
  const b=await body(req);const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';
  const role=b.role??'report_viewer';
  if(!roles.includes(role)||b.confirm!==true||!emailValid(email)||email===actor.email||typeof b.clientId!=='string'||
    !(await workspace(owner))?.clients?.some((c:{id:string})=>c.id===b.clientId))return json(400,{error:'Confirm the client, role and a different verified email'});
  await db('growthops_team_grants?on_conflict=owner_id,viewer_email,client_id','POST',{owner_id:owner,viewer_email:email,client_id:b.clientId,role,enabled:true},'resolution=merge-duplicates,return=representation');return json(200,{granted:true});
 }
 if(path==='revoke'&&req.method==='POST'){
  const b=await body(req);if(!id(b.id))return json(400,{error:'Invalid grant'});
  const rows=await db('growthops_team_grants?id=eq.'+eq(b.id)+'&owner_id=eq.'+eq(owner),'PATCH',{enabled:false});return rows.length?json(200,{revoked:true}):json(404,{error:'Not found'});
 }
 return json(404,{error:'Unknown endpoint'});
 }catch{return json(500,{error:'Connection operation failed'});}
});
