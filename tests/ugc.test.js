import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBrief,makePlan,validateJob} from '../public/ugc.js';
const input={product:'Travel mug',benefit:'Double-wall stainless steel.',cta:'Explore the collection',style:'Product demo'};
const data='data:image/jpeg;base64,YWJj';
test('UGC model requires explicit commercial consent',()=>assert.throws(()=>makeBrief(input,true),/permission/));
test('UGC storyboard is four five-second scenes with model and product references only where needed',()=>{
 const b=makeBrief({...input,consent:true},true); const s=makePlan(b);assert.equal(s.reduce((n,x)=>n+x.duration,0),20);assert.deepEqual(s.map(x=>x.refs),[['product','model'],['product','model'],['product'],['product']]);
});
test('product-only storyboard does not invent a person or testimonial',()=>{const b=makeBrief(input); assert.ok(makePlan(b).every(x=>x.refs.join()==='product'));assert.equal(b.narration[2],input.benefit);});
test('reject missing and overlong narration',()=>{const b=makeBrief(input);assert.throws(()=>makePlan(b,['too many']),/four/);assert.throws(()=>makePlan(b,['one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen','demo','benefit','cta']),/too long/);});
test('job validation ignores forged scene directions and duration',()=>{const b=makeBrief(input); const scenes=makePlan(b); scenes[0].duration=500;scenes[0].refs=['../../other'];const j=validateJob({version:1,kind:'growthops-ugc',brief:b,scenes,images:{product:data}});assert.deepEqual(j.scenes[0].refs,['product']);assert.equal(j.scenes[0].duration,5);});
test('job rejects missing photos, model without consent and network paths',()=>{const b=makeBrief(input);const j={version:1,kind:'growthops-ugc',brief:b,scenes:makePlan(b),images:{product:'https://example.com/img'}};assert.throws(()=>validateJob(j),/Invalid product/);assert.throws(()=>validateJob({...j,images:{product:data,model:data}}),/permission/);});
