import test from 'node:test';
import assert from 'node:assert/strict';
import {HF_SPACE,sceneArguments,shotPrompt,parseQueueLine,safeMediaFile,renderHostedShot,providerFailure,nextHostedScene,compositionReady} from '../public/hf-ugc.js';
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
