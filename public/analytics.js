// Aggregate only the requested currency and retain integer minor-unit totals.
// Visual density is bounded without dropping any included campaign data.
export function performanceSeries(rows,currency,limit=12){
  const days=new Map();
  for(const row of rows){
    if(row.currency!==currency)continue;
    const day=days.get(row.date)??{date:row.date,end:row.date,spend:0,revenue:0};
    day.spend+=row.spend;day.revenue+=row.revenue;days.set(row.date,day);
  }
  const sorted=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
  const size=Math.ceil(sorted.length/Math.max(1,Math.floor(limit)))||1;
  const series=[];
  for(let i=0;i<sorted.length;i+=size){
    const chunk=sorted.slice(i,i+size);
    series.push({date:chunk[0].date,end:chunk.at(-1).date,spend:chunk.reduce((s,d)=>s+d.spend,0),revenue:chunk.reduce((s,d)=>s+d.revenue,0)});
  }
  return series;
}
export function platformSpend(rows,currency,limit=4){
  const by=new Map();
  for(const r of rows){
    if(r.currency!==currency||r.spend<=0)continue;
    const key=r.platform.trim().toLowerCase();
    const item=by.get(key)??{name:r.platform,spend:0};
    item.spend+=r.spend;by.set(key,item);
  }
  const all=[...by.values()].sort((a,b)=>b.spend-a.spend||a.name.localeCompare(b.name));
  const total=all.reduce((sum,x)=>sum+x.spend,0);
  const items=all.length>limit?[...all.slice(0,limit),{name:'Other platforms',spend:all.slice(limit).reduce((sum,x)=>sum+x.spend,0)}]:all;
  return {total,items:items.map(x=>({...x,share:total?x.spend/total:0}))};
}
