import {METRIC_HEADER, csvCell, importMetrics, ensureClient} from './engine.js';
const integer=(x,label)=>{if(x===null||x===undefined||x==='')throw Error(label+' missing');const n=Number(x);if(!Number.isSafeInteger(n)||n<0||n>1e12)throw Error(label+' must be a nonnegative whole number');return n;};
const decimal=(x,label)=>{if(x===undefined||x===null||x==='')throw Error(label+' missing');const n=Number(x);if(!Number.isFinite(n)||n<0||n>1e10)throw Error(label+' invalid');return n;};
const ids=x=>{x=String(x??'');if(!/^\d{1,30}$/.test(x))throw Error('Invalid provider campaign ID');return x;};
const date=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x)throw Error('Invalid provider report date');return x;};
const amount=(x,label)=>decimal(x,label).toFixed(2);
function picked(rows,type){if(!Array.isArray(rows))return 0;const matches=rows.filter(x=>x.action_type===type);if(matches.length>1)throw Error('Ambiguous Meta action metric');return matches.length?matches[0].value:0;}
export function normalizeAdReport(data,provider,opts){
 if(!opts?.confirm)throw Error('Confirm your lead and attributed revenue definitions');
 if(!['Meta','Google'].includes(provider))throw Error('Unsupported provider');
 if(!/^[A-Z]{3}$/.test(opts.currency))throw Error('Invalid reporting currency');
 const source=provider==='Meta'?data?.data:(Array.isArray(data)?data.flatMap(x=>x.results??[]):data?.results);
 if(!Array.isArray(source)||!source.length||source.length>2000)throw Error('Include 1–2,000 daily campaign rows');
 if(provider==='Meta'&&(!/^[a-zA-Z0-9_.-]{1,100}$/.test(opts.leadAction??'')||!/^[a-zA-Z0-9_.-]{1,100}$/.test(opts.valueAction??'')))throw Error('Select exact Meta action types');
 const seen=new Set(),out=[];
 for(const x of source){
  let r;
  if(provider==='Meta'){
   if(x.date_start!==x.date_stop)throw Error('Use daily Meta insights (time_increment=1)');
   if(x.account_currency!==opts.currency)throw Error('Meta account currency differs from client');
   r={id:ids(x.campaign_id),name:String(x.campaign_name||'Campaign').slice(0,100),date:date(x.date_start),platform:provider,spend:amount(x.spend,'Spend'),impressions:integer(x.impressions,'Impressions'),clicks:integer(x.clicks,'Clicks'),leads:integer(picked(x.actions,opts.leadAction),'Selected lead action'),revenue:amount(picked(x.action_values,opts.valueAction),'Selected attributed value')};
  }else{
   if(x.customer?.currencyCode!==opts.currency)throw Error('Google account currency differs from client');
   const m=x.metrics??{};r={id:ids(x.campaign?.id),name:String(x.campaign?.name||'Campaign').slice(0,100),date:date(x.segments?.date),platform:provider,spend:amount(integer(m.costMicros,'Cost micros')/1e6,'Spend'),impressions:integer(m.impressions,'Impressions'),clicks:integer(m.clicks,'Clicks'),leads:integer(m.conversions,'Conversions (fractional attribution cannot be imported as whole leads)'),revenue:amount(m.conversionsValue,'Attributed conversion value')};
  }
  if(r.clicks>r.impressions)throw Error('Clicks exceed impressions');
  const key=r.id+'|'+r.date;if(seen.has(key))throw Error('Duplicate daily campaign ID in export');seen.add(key);
  r.campaign='['+provider+' '+r.id+'] '+r.name;out.push(r);
 }
 return out;
}
export function importAdReport(state,clientId,data,provider,opts){
 const c=ensureClient(state,clientId),rows=normalizeAdReport(data,provider,{...opts,currency:c.currency});
 // Normalize older labels for the same stable ID, including campaign renames.
 const names=new Map(rows.map(r=>[r.id,r.campaign]));
 for(const r of state.metrics.filter(x=>x.clientId===clientId&&x.platform===provider)){
   const m=r.campaign.match(/^\[(Meta|Google) (\d+)\] /);if(m&&m[1]===provider&&names.has(m[2]))r.campaign=names.get(m[2]);
 }
 const csv=METRIC_HEADER+'\n'+rows.map(r=>[r.date,r.platform,names.get(r.id),r.spend,r.impressions,r.clicks,r.leads,r.revenue].map(csvCell).join(',')).join('\n');
 return importMetrics(state,clientId,csv);
}
