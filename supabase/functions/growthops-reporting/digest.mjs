// Pure formatting shared by Edge and local tests. Escape all untrusted workspace strings.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const money=(v,c)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:c,maximumFractionDigits:2}).format(num(v)/100);
const ratio=v=>v===null||v===undefined?'—':num(v).toFixed(2)+'×';
const currencies=new Set(['INR','USD','EUR','GBP','AUD','CAD','SGD','AED']);
export const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(s);
export function digestHtml(summary,date){
 if(!summary||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{4}-\d{2}-\d{2}$/.test(summary.periodStart)||summary.periodEnd!==date||!Array.isArray(summary.currencies)||!Array.isArray(summary.clients)||!Array.isArray(summary.alerts))throw Error('Invalid report snapshot');
 const cells=fields=>'<tr>'+fields.map(s=>'<td style="padding:10px;border-bottom:1px solid #e6e9e7;font-size:13px">'+esc(s)+'</td>').join('')+'</tr>';
 const table=(heads,rows)=>'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:white"><tr>'+heads.map(h=>'<th align="left" style="padding:10px;background:#e9efe9;font-size:12px">'+esc(h)+'</th>').join('')+'</tr>'+rows.join('')+'</table>';
 const amounts=summary.currencies.filter(x=>currencies.has(x.currency)).map(x=>cells([x.currency,money(x.spend,x.currency),money(x.revenue,x.currency),ratio(x.roas),num(x.leads)]));
 const clients=summary.clients.slice(0,30).filter(x=>currencies.has(x.currency)).map(x=>cells([x.name,x.currency,money(x.spend,x.currency),ratio(x.roas),num(x.leads)]));
 const alerts=summary.alerts.slice(0,20).map(x=>cells([x.name,x.campaign,Array.isArray(x.reasons)?x.reasons.join(' · '):'Review',ratio(x.roas)]));
 const empty='<p style="color:#60696a">No campaign data in this seven-day period. Import current exports to populate performance totals.</p>';
 const latest=summary.latestMetricDate?esc(summary.latestMetricDate):'No imported data';
 return '<!doctype html><html><body style="margin:0;background:#eef1ed;font-family:Arial,sans-serif;color:#17231c"><div style="max-width:700px;margin:0 auto;padding:22px"><div style="padding:24px;background:#13261d;color:white;border-radius:14px 14px 0 0"><div style="font-size:13px;letter-spacing:2px;color:#b5eb8c">GROWTHOPS AI</div><h1 style="font-size:26px;margin:12px 0">Daily agency digest</h1><p style="margin:0;color:#dce6db">'+esc(summary.periodStart)+' – '+esc(date)+' · IST</p></div><div style="background:#fff;padding:22px;border-radius:0 0 14px 14px"><p style="color:#53635a">Campaign performance from your saved workspace. Today may contain partial data. Latest imported metric date: <strong>'+latest+'</strong>.</p><table role="presentation" width="100%" cellspacing="4"><tr>'+[['Clients',summary.clientCount],['Campaign alerts',summary.alertCount],['Creative reviews',summary.reviewCount],['High-intent leads',summary.highIntentCount]].map(([l,v])=>'<td style="background:#f1f5ef;padding:10px;border-radius:8px"><div style="color:#56665a;font-size:12px">'+l+'</div><strong style="font-size:24px">'+num(v)+'</strong></td>').join('')+'</tr></table><h2 style="font-size:18px;margin-top:24px">Performance by currency</h2>'+(amounts.length?table(['Currency','Spend','Revenue','ROAS','Leads'],amounts):empty)+'<h2 style="font-size:18px;margin-top:24px">Client performance</h2>'+(clients.length?table(['Client','Currency','Spend','ROAS','Leads'],clients):empty)+'<h2 style="font-size:18px;margin-top:24px">Campaigns needing review</h2>'+(alerts.length?table(['Client','Campaign','Reason','ROAS'],alerts):'<p>No threshold alerts in the selected period.</p>')+(num(summary.alertCount)>20?'<p>Showing 20 campaigns. Open the dashboard for the complete records.</p>':'')+'<p style="margin-top:25px"><a href="https://growthops-ai-gules.vercel.app/" style="display:inline-block;background:#315b3d;color:white;padding:13px 20px;text-decoration:none;border-radius:7px">Open private dashboard</a></p><p style="font-size:12px;color:#65746a">Owner-only summary. No live ad account or revenue forecast implied. Currency totals are not combined. Pause delivery from Reports.</p></div></div></body></html>';
}
export function buildMime(recipient,date,summary){
 if(!validEmail(recipient))throw Error('Invalid verified owner');
 const bytes=new TextEncoder().encode(digestHtml(summary,date));
 let binary='';for(const b of bytes)binary+=String.fromCharCode(b);
 const html64=btoa(binary).match(/.{1,76}/g).join('\r\n');
 const mime=['From: GrowthOps AI <'+recipient+'>','To: '+recipient,'Subject: GrowthOps AI | Daily agency digest | '+date,'MIME-Version: 1.0','Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',html64].join('\r\n');
 return btoa(mime).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
