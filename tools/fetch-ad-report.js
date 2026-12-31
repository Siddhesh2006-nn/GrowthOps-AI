// Explicit read-only CLI: no mutation endpoints and no credential logging.
// Node 22+: provide tokens through an authorized environment, not command arguments.
import {writeFile} from 'node:fs/promises';
const [provider,account,start,end,out]=process.argv.slice(2),env=process.env;
const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s??'')&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
if(!['meta','google'].includes(provider)||!/^\d{5,30}$/.test(account??'')||!date(start)||!date(end)||start>end||(Date.parse(end)-Date.parse(start))/86400000>90||!out)throw Error('Usage: node tools/fetch-ad-report.js meta|google ACCOUNT START_DATE END_DATE OUTPUT.json (max 91 days)');
async function read(url,opts){const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Provider rejected read-only request: HTTP '+r.status);return r.json();}
let result;
if(provider==='meta'){
 const version=env.META_GRAPH_VERSION,token=env.META_ADS_TOKEN;if(!/^v\d{1,2}\.0$/.test(version??'')||!token)throw Error('Set META_GRAPH_VERSION and authorized META_ADS_TOKEN (ads_read)');
 const url=new URL('https://graph.facebook.com/'+version+'/act_'+account+'/insights');url.search=new URLSearchParams({level:'campaign',time_increment:'1',time_range:JSON.stringify({since:start,until:end}),fields:'account_currency,campaign_id,campaign_name,date_start,date_stop,spend,impressions,clicks,actions,action_values',limit:'500'});
 const data=[],seen=new Set();for(let page=0;page<5;page++){const r=await read(url,{headers:{Authorization:'Bearer '+token}});if(!Array.isArray(r.data))throw Error('Invalid Meta response');data.push(...r.data);if(data.length>2000)throw Error('Use a smaller report date range');if(!r.paging?.next){result={data};break;}const after=r.paging?.cursors?.after;if(!after||seen.has(after))throw Error('Invalid Meta cursor');seen.add(after);url.searchParams.set('after',after);}
 if(!result)throw Error('Report exceeds pagination limit');
}else{
 const version=env.GOOGLE_ADS_VERSION,token=env.GOOGLE_ADS_ACCESS_TOKEN,developer=env.GOOGLE_ADS_DEVELOPER_TOKEN,manager=env.GOOGLE_ADS_MANAGER_ID;
 if(!/^v\d{1,2}$/.test(version??'')||!token||!developer||!/^\d{10}$/.test(account)||manager&&!/^\d{10}$/.test(manager))throw Error('Set Google Ads API version, OAuth access token and approved developer token; use digits-only customer IDs');
 const query="SELECT customer.currency_code, campaign.id, campaign.name, segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value FROM campaign WHERE segments.date BETWEEN '"+start+"' AND '"+end+"'";
 result=await read('https://googleads.googleapis.com/'+version+'/customers/'+account+'/googleAds:searchStream',{method:'POST',headers:{Authorization:'Bearer '+token,'developer-token':developer,'Content-Type':'application/json',...(manager?{'login-customer-id':manager}:{})},body:JSON.stringify({query})});
 if(!Array.isArray(result)||result.flatMap(x=>x.results??[]).length>2000)throw Error('Use a smaller date range');
}
await writeFile(out,JSON.stringify(result,null,2),{mode:0o600,flag:'wx'});console.log('Read-only campaign report saved. Review metric definitions before importing.');
