import test from 'node:test';
import assert from 'node:assert/strict';
import {timelineFromClips,timelineLength,validateTimeline,sceneOffsets,assertRenderCadence} from '../public/ugc-timing.js';
import {compositionReady,nextHostedScene,fluxCompositeArguments,renderCombinedReference,HF_FLUX_SPACE,safeMediaFile} from '../public/hf-ugc.js';
import {makeBrief,makePlan,validateJob} from '../public/ugc.js';
import {fitNarration,startNarration,RATE} from '../public/narration.js';
const meta=[2.0625,5.0625,5.0625,5.0625].map(duration=>({duration,width:480,height:832}));
const imgs={product:'data:image/jpeg;base64,YWJj',model:'data:image/jpeg;base64,YWJj'};
const brief=makeBrief({product:'Olive tumbler',benefit:'Olive finish and flip lid',cta:'Explore the tumbler',consent:true,modelPlacement:'hook'},true);
const job=validateJob({kind:'growthops-ugc',version:1,brief,images:imgs,scenes:makePlan(brief)});
test('flexible ad preserves 2s + 5s + 5s + 5s as a 17-second timeline',()=>{
 const t=timelineFromClips(meta,'flexible');assert.deepEqual(t,[2,5,5,5]);assert.equal(timelineLength(t),17);assert.deepEqual(sceneOffsets(t).map(x=>x.start),[0,2,7,12]);
 assert.throws(()=>timelineFromClips(meta,'full'),/Flexible/);
 assert.deepEqual(timelineFromClips(Array(4).fill({duration:5.0625}),'full'),[5,5,5,5]);
 assert.throws(()=>timelineFromClips([null,...meta.slice(1)],'flexible'),/Four valid/);
 assert.throws(()=>validateTimeline([2,5,5,10]));
});
test('short shots allowed only in explicit flexible composition; full mode replaces short imported clips',()=>{
 const clips=Array(4).fill({}),sources=['Imported · unverified','Wan 2.2 Fast · hosted','Wan 2.2 Fast · hosted','Wan 2.2 Fast · hosted'];
 assert.equal(compositionReady(clips,sources,'flexible',meta),true);
 assert.equal(compositionReady(clips,sources,'full',meta),false);
 assert.equal(nextHostedScene(clips,sources,false,meta),0);
 assert.equal(nextHostedScene(clips,sources,true,meta),-1);
});
test('presenter hook-only selection preserves user intent on validation, does not fabricate a model for later shots',()=>{
 assert.deepEqual(job.scenes.map(s=>s.refs),[['product','model'],['product'],['product'],['product']]);
});
test('Kokoro narration timeline is 17s and no words are truncated',()=>{
 const parts=[1,2,2,2].map(t=>({samples:new Float32Array(RATE*t).fill(.1),rate:RATE}));
 const wav=new DataView(fitNarration(parts,RATE,[2,5,5,5]));
 assert.equal(wav.getUint32(40,true),17*RATE*2);
 assert.ok(wav.getInt16(44+Math.round(2.5*RATE)*2,true)>1000);
 assert.throws(()=>fitNarration([{samples:new Float32Array(RATE*2).fill(.1),rate:RATE},...parts.slice(1)],RATE,[2,5,5,5]),/too long/);
});
test('worker receives short scene lengths only when needed',async()=>{
 let payload;const parts=Array.from({length:4},()=>({samples:new Float32Array(RATE).fill(.1),rate:RATE}));
 const task=startNarration(['Meet it.','Details.','Olive finish.','Explore.'],'af_heart',()=>{},()=>({postMessage(p){payload=p;queueMicrotask(()=>this.onmessage({data:{kind:'result',parts}}));},terminate(){}}),[2,5,5,5]);
 const blob=await task.promise;assert.equal(blob.size,44+17*RATE*2);assert.deepEqual(payload.durations,[2,5,5,5]);
});
test('FLUX official distilled multi-reference endpoint: 10 inputs, exact output type, no prompt upsampling, no external credential redirect',async()=>{
 assert.deepEqual(fluxCompositeArguments(job,[{path:'p'},{path:'m'}]).slice(2),['Distilled (4 steps)',33901,false,480,832,4,1,false]);
 const calls=[];const f=async(url,opts)=>{calls.push(url);assert.ok(url.startsWith(HF_FLUX_SPACE+'/'));assert.equal(opts.redirect,'error');assert.equal(opts.headers['X-HF-Authorization'],'Bearer hf_exampleToken123');
 if(url.endsWith('/config'))return Response.json({dependencies:[{id:10,api_name:'infer',inputs:Array(10).fill(1)}]});
 if(url.endsWith('/upload')){assert.equal(opts.body.getAll('files').length,2);return Response.json(['/tmp/p','/tmp/m']);}
 if(url.endsWith('/queue/join')){assert.equal(JSON.parse(opts.body).data.length,10);return Response.json({event_id:'abc'});}
 if(url.includes('/queue/data?'))return new Response('data: '+JSON.stringify({msg:'process_completed',success:true,output:{data:[{url:HF_FLUX_SPACE+'/gradio_api/file=/tmp/out.png'},33901]}})+'\n');
 return new Response(new Uint8Array(1200),{headers:{'Content-Type':'image/png'}});};
 const result=await renderCombinedReference(job,'hf_exampleToken123',()=>{},{provider:'flux',fetcher:f});assert.equal(result.type,'image/png');assert.equal(calls.length,5);
 assert.throws(()=>safeMediaFile({url:'https://evil.invalid/gradio_api/file=x'},HF_FLUX_SPACE));
});

test('composition rejects throttled real-time render cadence',()=>{
 assert.doesNotThrow(()=>assertRenderCadence(80,5));assert.throws(()=>assertRenderCadence(6,5),/throttled/);assert.throws(()=>assertRenderCadence(1,2),/throttled/);
});
