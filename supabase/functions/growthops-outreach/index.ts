// Deno/Supabase Edge Function. The gateway JWT check is deliberately disabled:
// owner routes use /auth/v1/user; worker routes require a single-use random ticket;
// unsubscribe uses a dedicated unguessable capability. No secrets in the frontend.
const root=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default;
const endpoint=root+'/functions/v1/growthops-outreach';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
const response=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
const uuid=(x:unknown)=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const validEmail=(s:unknown)=>typeof s==='string'&&s.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(s);
const validPhone=(s:unknown)=>typeof s==='string'&&/^\+[1-9]\d{7,14}$/.test(s);
const validTicket=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
const b64=(s:string)=>btoa(Array.from(new TextEncoder().encode(s),b=>String.fromCharCode(b)).join(''));
const b64url=(s:string)=>b64(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
type R=Record<string,any>;
async function db(path:string,method='GET',body?:unknown,prefer?:string){
  const r=await fetch(root+'/rest/v1/'+path,{method,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('Database operation failed');if(r.status===204)return null;const text=await r.text();return text?JSON.parse(text):null;
}
async function user(req:Request){
  const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return null;
  const r=await fetch(root+'/auth/v1/user',{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(10000)});
  if(!r.ok)return null;const u=await r.json();return u.email_confirmed_at&&!u.is_anonymous&&uuid(u.id)&&typeof u.email==='string'?u:null;
}
const contactKey=(r:R,ch:string)=>ch==='Gmail'?'email:'+String(r.email).trim().toLowerCase():'phone:'+r.phone;
function eligible(r:R,ch:string){
  return typeof r.name==='string'&&r.name.length<=80&&typeof r.consentSource==='string'&&r.consentSource.trim()&&typeof r.consentAt==='string'&&Number.isFinite(Date.parse(r.consentAt))&&Date.parse(r.consentAt)<=Date.now()&&(ch==='Gmail'?r.emailOptIn===true&&validEmail(r.email):ch==='WhatsApp'?r.whatsappOptIn===true&&validPhone(r.phone):false);
}
const providerReady=(cfg:R)=>({gmail:!!(cfg.gmail_enabled&&validEmail(cfg.gmail_sender)&&safeWebhook(cfg.gmail_webhook)),whatsapp:!!(cfg.whatsapp_enabled&&/^AC[a-f0-9]{32}$/i.test(cfg.twilio_account_sid??'')&&/^HX[a-f0-9]{32}$/i.test(cfg.sandbox_template_sid??'')&&cfg.sandbox_recipients?.length&&safeWebhook(cfg.whatsapp_webhook)),sandbox:true,instagram:'Manychat setup required',sandboxTemplate:cfg.sandbox_template_sid?{sid:cfg.sandbox_template_sid,preview:cfg.sandbox_template_preview}:null});
function safeWebhook(value:unknown){try{const u=new URL(String(value));return u.protocol==='https:'&&u.pathname.startsWith('/webhook/')&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}}
function mime(c:R,r:R,from:string,link:string){
  if(!validEmail(from)||!validEmail(r.email)||typeof c.subject!=='string'||!c.subject.trim()||c.subject.length>150||typeof c.sender!=='string'||!c.sender.trim()||c.sender.length>150||/[\r\n]/.test(c.subject+c.sender)||typeof c.address!=='string'||!c.address.trim()||c.address.length>300||typeof c.body!=='string'||!c.body.trim()||c.body.length>2500)throw Error('Invalid campaign content');
  const text=c.body.replaceAll('{{name}}',r.name||'there')+'\r\n\r\n'+c.sender+'\r\n'+c.address+'\r\nUnsubscribe: '+link;
  const enc=(s:string)=>'=?UTF-8?B?'+b64(s)+'?=';
  return b64url(['From: '+enc(c.sender)+' <'+from+'>','To: '+r.email,'Subject: '+enc(c.subject),'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','List-Unsubscribe: <'+link+'>','List-Unsubscribe-Post: List-Unsubscribe=One-Click','',b64(text).match(/.{1,76}/g)?.join('\r\n')??''].join('\r\n'));
}
Deno.serve(async(req:Request)=>{
 try{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const url=new URL(req.url),path=url.pathname.split('/').filter(Boolean).at(-1);
  if(path==='health'&&req.method==='GET')return response(200,{service:'growthops-outreach',version:3,liveSendRequiresOwner:true});
  if(path==='redeem'&&req.method==='POST'){
   const b=await req.json();if(!validTicket(b.ticket)||!['Gmail','WhatsApp'].includes(b.channel))return response(403,{error:'Invalid or expired dispatch ticket'});
   const payload=await db('rpc/claim_outreach_ticket','POST',{p_hash:await hash(b.ticket),p_channel:b.channel});
   return payload?response(200,payload):response(403,{error:'Invalid, used, suppressed or expired dispatch ticket'});
  }
  if(path==='unsubscribe'){
   const t=url.searchParams.get('t');if(!validTicket(t))return response(400,{error:'Invalid unsubscribe link'});
   const [rec]=await db('outreach_unsubscribe_tokens?select=owner_id,recipient_key&token_hash=eq.'+await hash(t!));
   if(!rec)return response(404,{error:'Invalid unsubscribe link'});
   if(req.method==='GET')return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Unsubscribe · GrowthOps</title><main style="font:16px system-ui;max-width:420px;margin:70px auto;padding:24px"><h1>Unsubscribe</h1><p>Stop receiving marketing email from this sender.</p><form method="post"><button type="submit" style="padding:12px 20px">Confirm unsubscribe</button></form></main>',{headers:{...cors,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'"}});
   if(req.method!=='POST')return response(405,{error:'Method not allowed'});
   await db('outreach_suppression','POST',rec,'resolution=ignore-duplicates,return=minimal');
   return new Response('Unsubscribed. You will no longer receive campaigns from this sender.',{headers:{...cors,'Content-Type':'text/plain'}});
  }
  if(!['GET','POST'].includes(req.method))return response(405,{error:'Method not allowed'});
  const u=await user(req),[cfg]=await db('outreach_configuration?select=*&id=eq.true');if(!u||!cfg?.owner_email||u.email.toLowerCase()!==cfg.owner_email.toLowerCase())return response(403,{error:'Live delivery and connection controls are restricted to the verified agency owner.'});
  const ready=providerReady(cfg);
  if(path==='status'&&req.method==='GET')return response(200,{...ready,gmailSender:cfg.gmail_sender??'',twilioCredentialVerified:!!cfg.twilio_account_sid,sandboxRecipientCount:cfg.sandbox_recipients?.length??0});
  if(path==='configure-gmail'&&req.method==='POST'){
   const b=await req.json();if(b.confirm!==true||!validEmail(b.sender)||!safeWebhook(cfg.gmail_webhook))return response(400,{error:'Reconnect your authorized Gmail credential in n8n and confirm its exact sender email.'});
   await db('outreach_configuration?id=eq.true','PATCH',{gmail_sender:b.sender.trim().toLowerCase(),gmail_enabled:true},'return=minimal');
   return response(200,{ok:true});
  }
  if(path==='configure-sandbox'&&req.method==='POST'){
   const b=await req.json(),phones=[...new Set(String(b.recipients??'').split(/[\s,]+/).filter(Boolean))];
   if(b.confirm!==true||!phones.length||phones.length>3||!phones.every(validPhone)||!/^HX[a-f0-9]{32}$/i.test(b.sid??'')||!cfg.twilio_account_sid||!safeWebhook(cfg.whatsapp_webhook))return response(400,{error:'Enter 1–3 joined test numbers and the pre-approved Sandbox Content SID.'});
   const sets:Record<string,string[]>={appointment:['date','time'],order:['store','product','delivery date','details'],verification:['service','sample code']};
   const fields=sets[b.template];if(!fields)return response(400,{error:'Select a pre-approved Sandbox template'});
   const values=fields.map((_,i)=>String(b.variables?.[String(i+1)]??'').trim());
   if(values.some(v=>!v||v.length>100||/[\r\n]/.test(v)))return response(400,{error:'Enter all test template variables (max 100 characters each).'});
   const variables=Object.fromEntries(values.map((v,i)=>[String(i+1),v]));
   const preview=b.template==='appointment'?'Your appointment is coming up on '+values[0]+' at '+values[1]+'. If you need to change it, please reply back and let us know.':b.template==='order'?'Your '+values[0]+' order of '+values[1]+' has shipped and should be delivered on '+values[2]+'. Details: '+values[3]:'Your '+values[0]+' code is '+values[1];
   await db('outreach_configuration?id=eq.true','PATCH',{sandbox_recipients:phones,sandbox_template_sid:b.sid,sandbox_template_preview:preview,sandbox_template_variables:variables,whatsapp_enabled:true},'return=minimal');
   return response(200,{ok:true});
  }
  if(path==='disable'&&req.method==='POST'){
   const b=await req.json();if(!['Gmail','WhatsApp'].includes(b.channel))return response(400,{error:'Invalid channel'});
   await db('outreach_configuration?id=eq.true','PATCH',b.channel==='Gmail'?{gmail_enabled:false}:{whatsapp_enabled:false},'return=minimal');return response(200,{ok:true});
  }
  if(path==='ledger'&&req.method==='GET'){
    const id=url.searchParams.get('campaignId');if(!uuid(id))return response(400,{error:'Invalid campaign'});
    const ledger=await db('outreach_delivery_log?select=recipient_key,status,provider_id,created_at&owner_id=eq.'+u.id+'&campaign_id=eq.'+id+'&order=created_at.desc&limit=2000');return response(200,{ledger});
  }
  if(path==='suppress'&&req.method==='POST'){
   const b=await req.json(),v=String(b.address??'').trim().toLowerCase(),ch=b.channel;
   if(!(ch==='Gmail'?validEmail(v):ch==='WhatsApp'?validPhone(v):false))return response(400,{error:'Invalid contact address'});
   await db('outreach_suppression','POST',{owner_id:u.id,recipient_key:await hash((ch==='Gmail'?'email:':'phone:')+v)},'resolution=ignore-duplicates,return=minimal');return response(200,{ok:true});
  }
  if(path!=='send'||req.method!=='POST')return response(404,{error:'Unknown endpoint'});
  const input=await req.json();if(!uuid(input.campaignId)||input.confirm!=='SEND APPROVED BATCH')return response(400,{error:'Approve and explicitly confirm this campaign'});
  const [w]=await db('agency_workspaces?select=state&owner_id=eq.'+u.id);const s=w?.state,c=s?.outreach?.campaigns?.find((x:R)=>x.id===input.campaignId);
  if(!c||c.status!=='Approved'||!['Gmail','WhatsApp'].includes(c.channel)||!s.clients?.some((x:R)=>x.id===c.clientId)||!Array.isArray(c.recipients))return response(400,{error:'Approved campaign missing'});
  const gmail=c.channel==='Gmail';if(!(gmail?ready.gmail:ready.whatsapp))return response(409,{error:'Provider is not enabled or configured'});
  if(!gmail&&(c.contentSid!==cfg.sandbox_template_sid||c.body!==cfg.sandbox_template_preview))return response(400,{error:'Use the configured pre-approved Sandbox template and exact preview. Sandbox is test-only.'});
  const existing=await db('outreach_delivery_log?select=recipient_key,status,provider_id,created_at&owner_id=eq.'+u.id+'&campaign_id=eq.'+c.id+'&limit=2000'),suppression=await db('outreach_suppression?select=recipient_key&owner_id=eq.'+u.id+'&limit=10000');
  const used=new Set(existing.map((x:R)=>x.recipient_key)),blocked=new Set(suppression.map((x:R)=>x.recipient_key)),seen=new Set(),pending=[];
  for(const r of c.recipients.slice(0,2000)){
   if(!eligible(r,c.channel)||(!gmail&&!cfg.sandbox_recipients.includes(r.phone)))continue;
   const k=contactKey(r,c.channel),h=await hash(k);if(used.has(h)||blocked.has(h)||seen.has(h)||s.outreach.suppressed?.includes(k))continue;
   seen.add(h);pending.push({r,h});
  }
  if(!pending.length)return response(200,{status:'No eligible unsent contacts',remaining:0,ledger:existing});
  // WhatsApp Sandbox is limited to joined test devices; only one contact per click.
  const results=[];await db('outreach_dispatch_tickets?expires_at=lt.'+encodeURIComponent(new Date().toISOString()),'DELETE',undefined,'return=minimal');
  for(const {r,h} of pending.slice(0,gmail?5:1)){
   // Build payload first so invalid campaign content never reserves a row.
   const payload:R={};
   let unsubscribe:string|null=null;
   if(gmail){
    unsubscribe=token();const link=endpoint+'/unsubscribe?t='+unsubscribe;payload.raw=mime(c,r,cfg.gmail_sender,link);payload.sender=cfg.gmail_sender;
   }else{
    payload.accountSid=cfg.twilio_account_sid;payload.form=new URLSearchParams({From:'whatsapp:+14155238886',To:'whatsapp:'+r.phone,ContentSid:cfg.sandbox_template_sid,ContentVariables:JSON.stringify(cfg.sandbox_template_variables??{})}).toString();
   }
   const reserved=await db('rpc/reserve_outreach','POST',{p_owner:u.id,p_campaign:c.id,p_key:h,p_channel:c.channel});
   if(!reserved){results.push({recipient_key:h,status:'blocked'});continue;}
   let status='uncertain',providerId=null,ticketHash:string|null=null;
   try{
    if(unsubscribe)await db('outreach_unsubscribe_tokens','POST',{owner_id:u.id,recipient_key:h,token_hash:await hash(unsubscribe)},'return=minimal');
    const t=token();ticketHash=await hash(t);await db('outreach_dispatch_tickets','POST',{token_hash:ticketHash,owner_id:u.id,campaign_id:c.id,recipient_key:h,channel:c.channel,payload},'return=minimal');
    const result=await fetch(gmail?cfg.gmail_webhook:cfg.whatsapp_webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:t}),redirect:'error',signal:AbortSignal.timeout(18000)});
    if(result.ok){const x=await result.json();if(x.status==='accepted'&&typeof x.providerId==='string'&&x.providerId.length<=200){status='accepted';providerId=x.providerId;}else if(x.status==='failed')status='failed';}
   }catch{/* No blind retry on timeout or ambiguity. */}
   if(ticketHash)try{await db('outreach_dispatch_tickets?token_hash=eq.'+ticketHash,'DELETE',undefined,'return=minimal');}catch{/* expires and is purged on next batch */}
   await db('outreach_delivery_log?owner_id=eq.'+u.id+'&campaign_id=eq.'+c.id+'&recipient_key=eq.'+h,'PATCH',{status,provider_id:providerId},'return=minimal');
   results.push({recipient_key:h,status,provider_id:providerId,created_at:new Date().toISOString()});
  }
  return response(200,{status:results.filter(x=>x.status==='accepted').length+' accepted by provider; see ledger',remaining:Math.max(0,pending.length-results.filter(x=>x.status!=='blocked').length),ledger:[...existing,...results]});
 }catch{return response(500,{error:'Operation failed safely. Review the delivery ledger before attempting another batch.'});}
});
