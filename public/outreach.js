import {parseCSV,uid,ensureClient,log} from './engine.js';
export const AUDIENCE_HEADER='name,email,phone,email_opt_in,whatsapp_opt_in,consent_at,consent_source';
export const CHANNELS=['Gmail','WhatsApp','Instagram'];
const clean=(s,n=300)=>String(s??'').trim().slice(0,n);
const yes=s=>/^(yes|true|1)$/i.test(String(s).trim());
export const emailValid=s=>/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(s)&&s.length<=254;
export const phoneValid=s=>/^\+[1-9]\d{7,14}$/.test(s);
export function init(s){s.outreach??={campaigns:[],suppressed:[]};return s.outreach;}
export function recipientKey(r,channel){return channel==='Gmail'?'email:'+r.email:'phone:'+r.phone;}
export function eligible(r,channel){return !!(r.consentSource&&r.consentAt&&Number.isFinite(Date.parse(r.consentAt))&&Date.parse(r.consentAt)<=Date.now()&&(channel==='Gmail'?r.emailOptIn===true&&emailValid(r.email):channel==='WhatsApp'?r.whatsappOptIn===true&&phoneValid(r.phone):false));}
export function importAudience(csv,channel,suppressed=[]){
 if(!['Gmail','WhatsApp'].includes(channel))throw Error('Choose Gmail or WhatsApp');const rows=parseCSV(csv);if(!rows.length)throw Error('Include at least one audience row');
 const accepted=[],skipped=[],seen=new Set();
 rows.forEach((x,i)=>{const r={name:clean(x.name,80)||'there',email:clean(x.email,254).toLowerCase(),phone:clean(x.phone,25).replace(/[ ()-]/g,''),emailOptIn:yes(x.email_opt_in),whatsappOptIn:yes(x.whatsapp_opt_in),consentAt:clean(x.consent_at,40),consentSource:clean(x.consent_source,200)};
 const k=recipientKey(r,channel);let reason=!eligible(r,channel)?'Missing valid address or documented channel consent':suppressed.includes(k)?'Suppressed / opted out':seen.has(k)?'Duplicate address':'';
 if(reason)skipped.push({row:i+2,reason});else{seen.add(k);accepted.push(r);}
 });return {accepted,skipped,total:rows.length};
}
export function personalize(body,r){return String(body).replaceAll('{{name}}',r.name||'there');}
export function makeCampaign(s,v,audience){
 ensureClient(s,v.clientId);if(!CHANNELS.includes(v.channel))throw Error('Invalid channel');
 const title=clean(v.title,100),subject=clean(v.subject,150),body=clean(v.body,2500),sender=clean(v.sender,150),address=clean(v.address,300),contentSid=clean(v.contentSid,40),keyword=clean(v.keyword,80);
 if(!title||!body)throw Error('Enter a campaign name and message');
 if(v.channel==='Gmail'&&(!subject||!sender||!address||/[\r\n]/.test(subject+sender)))throw Error('Gmail requires a single-line subject, sending business name and postal address');
 if(v.channel==='WhatsApp'&&!/^HX[a-f0-9]{32}$/i.test(contentSid))throw Error('Enter the approved Twilio Content SID (HX followed by 32 characters)');
 if(v.channel==='Instagram'&&!keyword)throw Error('Enter a comment trigger keyword');
 if(v.channel!=='Instagram'&&!audience?.accepted?.length)throw Error('No eligible opt-in contacts');
 const c={id:uid(),clientId:v.clientId,channel:v.channel,title,subject,body,sender,address,contentSid,keyword,templateNameVariable:v.templateNameVariable==='on',status:'Draft',createdAt:new Date().toISOString(),recipients:audience?.accepted??[],skipped:audience?.skipped??[],total:audience?.total??0,results:[]};
 init(s).campaigns.unshift(c);log(s,'Outreach draft','Success',c.title);return c;
}
export function approve(s,id){const c=init(s).campaigns.find(x=>x.id===id);if(!c||c.status!=='Draft')throw Error('Only drafts can be approved');c.status='Approved';c.approvedAt=new Date().toISOString();log(s,'Campaign approval','Success',c.title);return c;}
export function dryRun(s,id){const o=init(s),c=o.campaigns.find(x=>x.id===id);if(!c||c.status!=='Approved'||c.channel==='Instagram')throw Error('Approve a Gmail or WhatsApp campaign first');const rows=c.recipients.map(r=>({key:recipientKey(r,c.channel),status:eligible(r,c.channel)&&!o.suppressed.includes(recipientKey(r,c.channel))?'Simulated':'Skipped'}));c.results=rows;c.simulatedAt=new Date().toISOString();log(s,'Outreach dry run','Success',rows.filter(r=>r.status==='Simulated').length+' simulated; no messages sent');return rows;}
export function instagramPlan(c){if(c.channel!=='Instagram'||c.status!=='Approved')throw Error('Approve the Instagram brief first');return {campaign:c.title,provider:'Manychat',trigger:'Instagram post/reel comment keyword',keyword:c.keyword,firstPrivateReply:c.body,nextStep:'Invite the recipient to reply or tap a quick reply; continue only after interaction and within permitted messaging window.',publishing:'Connect an eligible professional account and configure/publish the trigger in Manychat. Never import a cold DM list.'};}

// Only reserved .test addresses and fictional NANP 555-01xx numbers. Never sent.
export const SAMPLE_AUDIENCE=AUDIENCE_HEADER+'\nAlex,alex@example.test,+12025550101,yes,yes,2026-01-01,Synthetic opt-in fixture\nMorgan,morgan@example.test,+12025550102,yes,yes,2026-01-01,Synthetic opt-in fixture\nCasey,casey@example.test,+12025550103,no,no,,No consent\nAlex duplicate,alex@example.test,+12025550101,yes,yes,2026-01-01,Duplicate synthetic fixture\n';
export function seedDemo(s){
 if(s.outreach||!s.clients.length)return s;
 const cid=s.clients[0].id,second=s.clients[1]?.id??cid;
 const gmail=makeCampaign(s,{clientId:cid,channel:'Gmail',title:'Summer launch · subscriber email',subject:'A first look at our new collection',body:'Hi {{name}}, explore our newest collection and tell us what you think.',sender:'Demo Studio',address:'100 Example Lane, Demo City'},importAudience(SAMPLE_AUDIENCE,'Gmail'));
 approve(s,gmail.id);dryRun(s,gmail.id);
 makeCampaign(s,{clientId:second,channel:'WhatsApp',title:'Sandbox · template test',contentSid:'HX'+'0'.repeat(32),body:'Your appointment is coming up on 15 Jan at 3:00 PM'},importAudience(SAMPLE_AUDIENCE,'WhatsApp'));
 const ig=makeCampaign(s,{clientId:cid,channel:'Instagram',title:'Product launch · comment keyword',keyword:'INFO',body:'Thanks for your interest! Reply “yes” if you would like product details.'},null);approve(s,ig.id);
 return s;
}
