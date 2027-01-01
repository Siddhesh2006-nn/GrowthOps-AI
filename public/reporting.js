import * as E from './engine.js';
// Preview from current client-side records, not an actual scheduled run.
export function previewReport(state,date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid report date');
 const start=new Date(date+'T00:00:00Z');start.setUTCDate(start.getUTCDate()-6);const periodStart=start.toISOString().slice(0,10);
 const metrics=state.metrics.filter(r=>r.date>=periodStart&&r.date<=date);
 const campaigns=E.campaigns({...state,metrics});
 const alerts=campaigns.map(c=>({...c,name:state.clients.find(x=>x.id===c.clientId)?.name??'Client',reasons:[...(c.roas!==null&&c.roas<state.settings.minRoas?['ROAS below target']:[]),...(c.spend>0&&c.leads===0?['Spend without leads']:[]),...(c.currency==='INR'&&c.cpl!==null&&c.cpl>state.settings.maxCpl*100?['CPL above target']:[])]})).filter(c=>c.reasons.length);
 return {periodStart,periodEnd:date,latestMetricDate:state.metrics.filter(r=>r.date<=date).map(r=>r.date).sort().at(-1)??null,metricRows:metrics.length,clientCount:state.clients.length,currencies:E.totals(metrics),alerts:alerts.slice(0,20),alertCount:alerts.length,reviewCount:state.creatives.filter(c=>c.status==='Review').length,highIntentCount:state.leads.filter(l=>['New','Contacted','Qualified'].includes(l.status)&&(l.intent==='High'||l.score>=70)).length};
}
export function reportStatus(value){
 return ({disabled:'Email paused',queued:'Queued',claimed:'Sending — not confirmed',accepted:'Provider accepted',failed:'Failed',uncertain:'Uncertain — no retry'})[value]??'Unknown';
}
