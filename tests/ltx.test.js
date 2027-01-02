import test from 'node:test';
import assert from 'node:assert/strict';
import {quickPrompt} from '../public/ltx.js';
import {renderLtx,LTX_ORIGIN} from '../public/hf-ugc.js';
import {studioMarkup} from '../public/ugc-studio.js';

const v={product:'DUSK espresso concentrate',benefit:'Mixes into iced milk',cta:'Shop now',clientId:'PRIVATE',audience:'PRIVATE'};
const line='Iced latte at home? Just add Dusk to iced milk.';
const file=new Blob(['sample'],{type:'image/jpeg'});
const job={token:'hf_mockToken12345',authorized:true,references:[file],prompt:quickPrompt(v,false,line)};
test('quick ad has an independent transient credential and a manual path',()=>{
 const html=studioMarkup('');
 assert.match(html,/type="password" autocomplete="off"[^>]+id="ltxToken"/);
 assert.ok(html.indexOf('id="ltxToken"')<html.indexOf('id="studioForm"'));
 assert.match(html,/hugging-apps\/ltx25-multi-subject-reference/);
});
test('quick brief distinguishes roles and excludes client data',()=>{
 assert.match(job.prompt,/off-camera/);assert.match(job.prompt,/ribbons/);
 assert.doesNotMatch(job.prompt,/Image 2|PRIVATE/);
 assert.throws(()=>quickPrompt(v,true,line),/permission/);
 assert.throws(()=>quickPrompt(v,false,'word '.repeat(13)),/12 words/);
 assert.throws(()=>quickPrompt(v,false,''),/spoken/);
 const face=quickPrompt({...v,consent:'on'},true,line);
 assert.match(face,/Image 2/);assert.match(face,/lip movement/);assert.ok(face.includes(line));
});
test('no request before upload consent, model rights, photo and token validation',async()=>{
 let n=0;
 for(const change of [{authorized:false},{references:[file,file]},{references:[]},{token:'invalid'}]){
  await assert.rejects(renderLtx({...job,...change,fetcher:()=>n++}));
 }
 assert.equal(n,0);
});
function mock(count,callback,guest=false){
 return async(url,o)=>{
  assert.equal(new URL(url).origin,LTX_ORIGIN);
  assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');
  assert.equal(o.headers['X-HF-Authorization'],guest?undefined:'Bearer '+job.token);
  if(url.endsWith('/config'))return Response.json({dependencies:[{id:9,api_name:'generate',inputs:Array(11).fill(1)}]});
  if(url.endsWith('/upload')){
   const files=o.body.getAll('files');assert.deepEqual(files.map(x=>x.name),['product.jpg','presenter.jpg'].slice(0,count));
   return Response.json(files.map(f=>'/tmp/'+f.name));
  }
  if(url.endsWith('/queue/join')){
   const {data,fn_index}=JSON.parse(o.body);assert.equal(fn_index,9);
   assert.equal(data[1].path,'/tmp/product.jpg');
   assert.equal(data[2]?.path,count===1?undefined:'/tmp/presenter.jpg');
   assert.deepEqual(data.slice(3),[null,null,null,'704 × 1280 · 9:16 portrait',6,33,42,true]);
   assert.ok(!o.body.includes(job.token));
   return Response.json({event_id:'ltx'});
  }
  if(url.includes('queue/data?'))return new Response('data: '+JSON.stringify(callback())+'\n\n');
  assert.ok(url.endsWith('/gradio_api/file=/tmp/test.mp4'));
  return new Response(new Uint8Array(2000),{headers:{'Content-Type':'video/mp4'}});
 };
}
const complete=url=>({msg:'process_completed',success:true,output:{data:[{video:{url}},'metadata']}});
for(const n of [1,2])test('LTX queue and video download with '+n+' reference(s)',async()=>{
 const video=await renderLtx({...job,references:Array(n).fill(file),presenterConsent:n===2,fetcher:mock(n,()=>complete(LTX_ORIGIN+'/gradio_api/file=/tmp/test.mp4'))});
 assert.equal(video.size,2000);
});
test('no cross-origin media fetch or retries on queue errors',async()=>{
 let calls=0;
 await assert.rejects(renderLtx({...job,fetcher:mock(1,()=>complete('https://example.org/gradio_api/file=/tmp/test.mp4'))}),/location/);
 await assert.rejects(renderLtx({...job,fetcher:mock(1,()=>{calls++;return {msg:'queue_full'};})}),/full/);
 assert.equal(calls,1);
});
test('a changed provider API stops before uploading',async()=>{
 await assert.rejects(renderLtx({...job,fetcher:async url=>{
  assert.ok(url.endsWith('/config'));return Response.json({dependencies:[{id:1,api_name:'generate',inputs:[]}]});
 }}),/changed/);
});
test('guest mode never sends a credential and handles quota without retry',async()=>{
 const calls=[];
 await assert.rejects(renderLtx({...job,token:'',fetcher:async(url,o)=>{
  calls.push(url);
  assert.deepEqual(o.headers,{});assert.equal(o.credentials,'omit');
  return new Response('',{status:429});
 }}),/Guest access unavailable.*429/);
 assert.deepEqual(calls,[LTX_ORIGIN+'/config']);
});
test('guest mode can render using both subjects without authentication headers',async()=>{
 const f=mock(2,()=>complete(LTX_ORIGIN+'/gradio_api/file=/tmp/test.mp4'),true);
 assert.equal((await renderLtx({...job,token:'',presenterConsent:true,references:[file,file],fetcher:f})).size,2000);
});
test('guest GPU exhaustion is actionable with no second submission',async()=>{
 let attempts=0;
 const f=mock(1,()=>{attempts++;return {success:false,output:{error:'GPU quota exceeded'}};},true);
 await assert.rejects(renderLtx({...job,token:'',fetcher:f}),/Guest access unavailable/);
 assert.equal(attempts,1);
});
test('quick approval saves the generated line and correct client without a four-scene storyboard',async()=>{
 const {quickApproval}=await import('../public/ltx.js');
 const first=quickApproval(v,false,line);
 assert.equal(first.hook,line);
 assert.equal(first.clientId,v.clientId);
 assert.equal(first.format,'Vertical video · 6s');
 assert.match(first.body,/Product demo with voiceover/);
 assert.match(quickApproval({...v,consent:'on'},true,line).body,/Speaking presenter/);
 assert.throws(()=>quickApproval(v,true,line),/permission/);
});
test('studio offers individual removal and copy controls',()=>{
 const html=studioMarkup('');
 assert.match(html,/id="ugcClearModel"[^>]+disabled>Remove model photo/);
 assert.match(html,/id="ugcClearProduct"[^>]+disabled>Remove product photo/);
 assert.match(html,/id="ltxCopy" hidden>Copy prompt/);
});
