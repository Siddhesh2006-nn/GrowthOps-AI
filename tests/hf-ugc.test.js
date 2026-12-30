import test from 'node:test';
import assert from 'node:assert/strict';
import {HF_SPACE,HF_FAST_SPACE,fastSceneArguments,sceneArguments,shotPrompt,parseQueueLine,safeMediaFile,renderHostedShot,providerFailure,nextHostedScene,compositionReady} from '../public/hf-ugc.js';
const jpeg='data:image/jpeg;base64,'+Buffer.alloc(16).toString('base64');
const job={brief:{product:'Olive tumbler',style:'Product demo'},images:{product:jpeg,model:jpeg},scenes:[{refs:['product','model']},{refs:['product','model']},{refs:['product']},{refs:['product']}]};
test('Hugging Face reference mode preserves two reference roles and full portrait settings',()=>{const args=sceneArguments(job,0,[{path:'/tmp/product'},{path:'/tmp/model'}]);assert.equal(args[0].length,2);assert.equal(args[1],'Reference');assert.match(args[2],/authorized adult presenter/);assert.deepEqual(args.slice(3,5),[832,480]);assert.equal(args[6],5);assert.doesNotMatch(shotPrompt(job,2),/authorized adult presenter/);});
test('queue events only parse JSON data; unexpected URLs forbidden',()=>{assert.equal(parseQueueLine('event: error'),null);assert.deepEqual(parseQueueLine('data: {"msg":"process_starts"}'),{msg:'process_starts'});assert.throws(()=>safeMediaFile({url:'https://evil.invalid/gradio_api/file=x'}));assert.throws(()=>safeMediaFile({url:HF_SPACE+'/unrelated'}));assert.equal(safeMediaFile({video:{url:HF_SPACE+'/gradio_api/file=/tmp/ad.mp4'}}),HF_SPACE+'/gradio_api/file=/tmp/ad.mp4');});
test('hosted mock queues valid scene and reads output, never sends token outside fixed origin',async()=>{const calls=[];const f=async(url,opts)=>{calls.push([url,opts]);assert.ok(url.startsWith(HF_SPACE));assert.equal(opts.headers['X-HF-Authorization'],'Bearer hf_mockToken12345');if(url.endsWith('/config'))return Response.json({dependencies:[{id:7,api_name:'generate_video'}]});if(url.endsWith('/upload'))return Response.json(['/tmp/p','/tmp/m']);if(url.endsWith('/queue/join')){let body=JSON.parse(opts.body);assert.equal(body.fn_index,7);assert.equal(body.data[0].length,2);return Response.json({event_id:'abc'});}if(url.includes('/queue/data?'))return new Response('data: {"msg":"process_completed","success":true,"output":{"data":[{"video":{"url":"'+HF_SPACE+'/gradio_api/file=/tmp/ad.mp4"}}]}}\n');return new Response(new Uint8Array(2000),{headers:{'content-type':'video/mp4'}});};const clip=await renderHostedShot(job,0,'hf_mockToken12345',()=>{},{fetcher:f});assert.equal(clip.size,2000);assert.equal(calls.length,5);});
test('failed queue does not retry or fabricate a video',async()=>{let n=0;const f=async(url)=>{n++;if(url.endsWith('/config'))return Response.json({dependencies:[{id:7,api_name:'generate_video'}]});if(url.endsWith('/upload'))return Response.json(['/tmp/p','/tmp/m']);if(url.endsWith('/queue/join'))return Response.json({event_id:'abc'});return new Response('data: {"msg":"process_completed","success":false}\n');};await assert.rejects(renderHostedShot(job,0,'hf_mockToken12345',()=>{},{fetcher:f}),/Space could not finish/);assert.equal(n,4);});

test('draft scenes cannot enter a final 20-second ad; final pass replaces draft first',()=>{
 const clips=[{},null,{},{}],sources=['Wan VACE · draft',null,'Wan VACE · hosted','Imported · unverified'];
 assert.equal(nextHostedScene(clips,sources,true),1);
 assert.equal(nextHostedScene(clips,sources,false),0);
 assert.equal(compositionReady([{}, {}, {}, {}],sources),false);
 assert.equal(compositionReady([{}, {}, {}, {}],['Wan VACE · hosted','Wan VACE · hosted','Wan VACE · hosted','Imported · unverified']),true);
 const args=sceneArguments(job,0,[{path:'/tmp/p'},{path:'/tmp/m'}],{draft:true});
 assert.deepEqual(args.slice(3,5),[576,320]);assert.equal(args[6],2);assert.equal(args[8],4);
});
test('provider errors explain quota, auth and queue failures without leaking a bearer token',()=>{
 assert.match(providerFailure({output:{error:'GPU daily quota exceeded'}}),/Free GPU quota/);
 assert.match(providerFailure({output:{error:'Unauthorized token'}}),/rejected authentication/);
 assert.match(providerFailure({msg:'queue_full'}),/queue is full/);
 assert.doesNotMatch(providerFailure({output:{error:'unexpected response hf_secret12345'}}),/hf_secret12345/);
 assert.match(providerFailure({msg:'process_completed',success:false}),/no usable error detail/);
});

test('Wan 2.2 Fast single-image API uses documented parameters and refuses dual references before upload',async()=>{
 const file={path:'/tmp/product.jpg',meta:{_type:'gradio.FileData'}};
 assert.throws(()=>fastSceneArguments(job,0,file),/one image only/);
 const args=fastSceneArguments(job,2,file,{draft:true});assert.equal(args[0],file);assert.equal(args[2],4);assert.equal(args[4],2);
 let called=0;await assert.rejects(renderHostedShot(job,0,'hf_mockToken12345',()=>{},{provider:'fast',fetcher:()=>{called++;}}),/one image only/);assert.equal(called,0);
 const f=async(url,opts)=>{assert.ok(url.startsWith(HF_FAST_SPACE+'/'));assert.equal(opts.headers['X-HF-Authorization'],'Bearer hf_mockToken12345');if(url.endsWith('/config'))return Response.json({dependencies:[{id:3,api_name:'generate_video'}]});if(url.endsWith('/upload'))return Response.json(['/tmp/p.jpg']);if(url.endsWith('/queue/join')){const body=JSON.parse(opts.body);assert.equal(body.fn_index,3);assert.equal(body.data.length,9);assert.equal(body.data[0].path,'/tmp/p.jpg');return Response.json({event_id:'abc'});}if(url.includes('/queue/data?'))return new Response('data: '+JSON.stringify({msg:'process_completed',success:true,output:{data:[{video:{url:HF_FAST_SPACE+'/gradio_api/file=/tmp/ad.mp4'}}]}})+'\n');return new Response(new Uint8Array(2000),{headers:{'content-type':'video/mp4'}});};
 const clip=await renderHostedShot(job,2,'hf_mockToken12345',()=>{},{provider:'fast',draft:true,fetcher:f,prepareProduct:async()=>new Blob(['sample'],{type:'image/jpeg'})});assert.equal(clip.size,2000);
 assert.throws(()=>safeMediaFile({url:HF_SPACE+'/gradio_api/file=.mp4'},HF_FAST_SPACE));
 assert.throws(()=>safeMediaFile({url:'https://evil.invalid/gradio_api/file=x'},'https://evil.invalid'));
});

test('combined reference uses a fixed Qwen endpoint, disables prompt rewriting and never sends to unrelated domains',async()=>{
 const {HF_EDIT_SPACE,compositeArguments,renderCombinedReference}=await import('../public/hf-ugc.js');
 const j={...job,brief:{...job.brief,consent:true}};
 assert.deepEqual(compositeArguments(j,[{},{}]).slice(4),[1,4,832,480,false]);assert.throws(()=>compositeArguments(job,[{},{}]),/likeness consent/);
 const calls=[];
 const f=async(url,opts)=>{calls.push(url);assert.ok(url.startsWith(HF_EDIT_SPACE+'/'));assert.equal(opts.headers['X-HF-Authorization'],'Bearer hf_mockToken12345');
 if(url.endsWith('/config'))return Response.json({dependencies:[{id:3,api_name:'infer',inputs:Array(9).fill(1)}]});
 if(url.endsWith('/upload')){assert.equal(opts.body.getAll('files').length,2);return Response.json(['/tmp/p','/tmp/m']);}
 if(url.endsWith('/queue/join')){const body=JSON.parse(opts.body);assert.equal(body.data.length,9);assert.equal(body.data[8],false);return Response.json({event_id:'abc'});}
 if(url.includes('/queue/data?'))return new Response('data: '+JSON.stringify({msg:'process_completed',success:true,output:{data:[[{image:{url:HF_EDIT_SPACE+'/gradio_api/file=/tmp/combined.jpg'}}],33901]}})+'\n');
 return new Response(new Uint8Array(2000),{headers:{'content-type':'image/jpeg'}});};
 const blob=await renderCombinedReference(j,'hf_mockToken12345',()=>{},{fetcher:f});assert.equal(blob.type,'image/jpeg');assert.equal(calls.length,5);
});
test('Wan Fast accepts reviewed combined reference for a model scene and sends only that reference',async()=>{
 const j={...job,brief:{...job.brief,consent:true}};
 let prepared=0;
 const f=async(url,opts)=>{assert.ok(url.startsWith(HF_FAST_SPACE+'/'));
 if(url.endsWith('/config'))return Response.json({dependencies:[{id:3,api_name:'generate_video'}]});
 if(url.endsWith('/upload')){assert.equal(opts.body.getAll('files').length,1);assert.equal(opts.body.getAll('files')[0].name,'combined.jpg');return Response.json(['/tmp/combined.jpg']);}
 if(url.endsWith('/queue/join')){assert.match(JSON.parse(opts.body).data[1],/authorized adult presenter/);return Response.json({event_id:'ok'});}
 if(url.includes('/queue/data?'))return new Response('data: '+JSON.stringify({msg:'process_completed',success:true,output:{data:[{video:{url:HF_FAST_SPACE+'/gradio_api/file=/tmp/video.mp4'}}]}})+'\n');
 return new Response(new Uint8Array(2000),{headers:{'content-type':'video/mp4'}});};
 const combined='data:image/jpeg;base64,Y29tYmluZWQ=';
 await renderHostedShot(j,0,'hf_mockToken12345',()=>{},{provider:'fast',combinedReference:combined,fetcher:f,prepareProduct:async data=>{assert.equal(data,combined);prepared++;return new Blob(['combined'],{type:'image/jpeg'});}});assert.equal(prepared,1);
});
