import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sync,fixtures,windowFor} from '../tools/sync-ads.js';
import {empty} from '../public/engine.js';
import {readFileSync} from 'node:fs';
test('previous seven complete days use the configured timezone',()=>{
 assert.deepEqual(windowFor(new Date('2026-12-31T19:30:00Z')),['2026-12-25','2026-12-31']);
});
test('daily job replays without duplicate campaign rows',async()=>{
 const f=await fixtures();assert.equal(f.rows,2);assert.deepEqual(f.repeat.map(x=>x.updated),[1,1]);
});
test('failed second import or wrong date does not save partial state',async()=>{
 const initial={...empty(),clients:[{id:'a',name:'Sample',currency:'INR'}]};
 let n=0;const ws={load:async()=>initial,save:async()=>n++};
 const read=s=>JSON.parse(readFileSync(new URL('../examples/'+s+'.json',import.meta.url)));
 const first={provider:'Meta',report:read('meta-insights')},second={provider:'Google',report:read('google-ads')};
 const opts={confirm:true,leadAction:'lead',valueAction:'purchase'};
 second.report[0].results[0].customer.currencyCode='USD';
 await assert.rejects(sync(ws,'a',[first,second],opts),/currency/);
 await assert.rejects(sync(ws,'a',[first],opts,['2026-12-01','2026-12-04']),/window/);
 assert.equal(n,0);assert.equal(initial.metrics.length,0);
});
