export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const emailValid=e=>typeof e==='string'&&e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const interests=['Product details','Pricing','Consultation','Other'];
export const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
export function captureInput(b){
 const name=text(b?.name,101),email=text(b?.email,255).toLowerCase();
 if(!UUID.test(b?.code??'')||!name||name.length>100||!emailValid(email)||!interests.includes(b?.interest)||b?.consent!==true||b?.website)throw Error('Please provide valid contact details and consent.');
 return {p_code:b.code,p_name:name,p_email:email,p_interest:b.interest,p_consent:true};
}
export function approvedLink(state,campaignId){
 if(typeof campaignId!=='string'||campaignId.startsWith('standalone:'))throw Error('Invalid campaign');
 const c=state?.outreach?.campaigns?.find(x=>x.id===campaignId&&x.channel==='Instagram'&&x.status==='Approved');
 const client=state?.clients?.find(x=>x.id===c?.clientId);
 if(!c||!client)throw Error('Approve an Instagram campaign first');
 return {campaign_id:c.id,client_id:client.id,title:text(c.title,100),business:text(client.name,180)};
}
export function sharedReport(state,clientId){
 const c=state?.clients?.find(x=>x.id===clientId);if(!c)return null;
 const n=v=>Number.isFinite(v)&&v>=0?v:0;
 const rows=state.metrics.filter(x=>x.clientId===clientId&&x.currency===c.currency),groups=new Map();
 for(const x of rows){const key=JSON.stringify([x.platform,x.campaign]);const r=groups.get(key)||{platform:text(x.platform,40),campaign:text(x.campaign,180),spend:0,revenue:0,leads:0,impressions:0,clicks:0};for(const k of ['spend','revenue','leads','impressions','clicks'])r[k]+=n(x[k]);groups.set(key,r);}
 const totals={spend:0,revenue:0,leads:0,impressions:0,clicks:0};for(const r of groups.values())for(const k of Object.keys(totals))totals[k]+=r[k];
 return {client:text(c.name,180),currency:c.currency,metricRows:rows.length,latest:rows.map(x=>x.date).sort().at(-1)||null,totals,campaigns:[...groups.values()].sort((a,b)=>b.spend-a.spend).slice(0,100)};
}

export function publicForm(state,link){
 if(link.kind==='standalone'){
  if(!state?.clients?.some(c=>c.id===link.client_id&&c.name===link.business))throw Error('Client unavailable');
 }else if(link.kind!=='instagram'||approvedLink(state,link.campaign_id).client_id!==link.client_id){
  throw Error('Campaign unavailable');
 }
 return {title:link.title,business:link.business};
}

export const roles=['report_viewer','creative_editor','creative_reviewer'];
export function sharedCopy(state,grant){
 const client=state?.clients?.find(c=>c.id===grant.client_id);
 if(!client||!roles.slice(1).includes(grant.role))return null;
 const items=(state.creatives||[]).filter(c=>c.clientId===client.id&&
   (grant.role==='creative_editor'?['Draft','Changes requested'].includes(c.status):c.status==='Review'))
   .map(c=>({id:c.id,title:c.title,version:c.version,hook:c.hook,body:c.body,cta:c.cta,status:c.status,
    note:c.status==='Changes requested'?text(c.history?.at(-1)?.note,500):''}));
 return {id:grant.id,role:grant.role,client:client.name,items};
}
