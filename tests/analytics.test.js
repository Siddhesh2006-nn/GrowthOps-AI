import {test} from 'node:test';
import assert from 'node:assert/strict';
import {performanceSeries,platformSpend} from '../public/analytics.js';
const row=(date,platform,spend,revenue,currency='INR')=>({date,platform,spend,revenue,currency});
test('Chart series aggregates matching currency by day, sorted chronologically',()=>{
  assert.deepEqual(performanceSeries([row('2026-12-29','Meta',500,1200),row('2026-12-28','Google',300,700),row('2026-12-29','Google',100,300),row('2026-12-29','Meta',10000,50000,'USD')],'INR'),[
    {date:'2026-12-28',end:'2026-12-28',spend:300,revenue:700},
    {date:'2026-12-29',end:'2026-12-29',spend:600,revenue:1500}]);
});
test('Long timeline buckets preserve sums and date bounds',()=>{
  const rows=Array.from({length:29},(_,i)=>row('2026-12-'+String(i+1).padStart(2,'0'),'Meta',i+1,2*(i+1)));
  const series=performanceSeries(rows,'INR',12);
  assert.ok(series.length<=12);assert.equal(series[0].date,rows[0].date);assert.equal(series.at(-1).end,rows.at(-1).date);
  assert.equal(series.reduce((n,r)=>n+r.spend,0),rows.reduce((n,r)=>n+r.spend,0));assert.equal(series.reduce((n,r)=>n+r.revenue,0),rows.reduce((n,r)=>n+r.revenue,0));
});
test('Spend allocation isolates currency and merges platform spelling',()=>{
 const r=platformSpend([row('2026-12-28','Meta',300,0),row('2026-12-28','meta',100,0),row('2026-12-28','Google',600,0),row('2026-12-28','Meta',10000,0,'USD')],'INR');
 assert.equal(r.total,1000);assert.deepEqual(r.items.map(x=>[x.name,x.spend,x.share]),[['Google',600,.6],['Meta',400,.4]]);
});
test('Spend allocation handles empty, zero and tail group',()=>{
 assert.deepEqual(platformSpend([row('2026-12-28','Meta',0,100)],'INR'),{total:0,items:[]});
 const r=platformSpend(Array.from({length:7},(_,i)=>row('2026-12-28','Channel '+i,100+i,0)),'INR');
 assert.equal(r.items.length,5);assert.equal(r.items.at(-1).name,'Other platforms');assert.equal(r.items.reduce((s,x)=>s+x.spend,0),r.total);assert.ok(Math.abs(r.items.reduce((s,x)=>s+x.share,0)-1)<1e-10);
});
