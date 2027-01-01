import {demonstration} from './creator-cut.js';
import {FULL_TIMELINE,validateTimeline,timelineLength,sceneOffsets,assertRenderCadence} from './ugc-timing.js';
// Fixed ZeroGPU provider. No paid API, no token storage, no automatic quota retries.
export const LTX_ORIGIN='https://hugging-apps-ltx25-multi-subject-reference.hf.space';
export const HF_SPACE='https://linoyts-wan2-1-vace-fast.hf.space';
export const HF_PAGE='https://huggingface.co/spaces/linoyts/wan2-1-VACE-fast';
export const HF_FAST_SPACE='https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space';
export const HF_EDIT_SPACE='https://linoyts-qwen-image-edit-2511-fast.hf.space';
export const HF_EDIT_PAGE='https://huggingface.co/spaces/linoyts/Qwen-Image-Edit-2511-Fast';
export const HF_FLUX_SPACE='https://black-forest-labs-flux-2-klein-4b.hf.space';
export const HF_FLUX_PAGE='https://huggingface.co/spaces/black-forest-labs/FLUX.2-klein-4B';
export const HF_EDIT_PROVIDERS=Object.freeze({flux:Object.freeze({origin:HF_FLUX_SPACE,page:HF_FLUX_PAGE,label:'FLUX.2 Klein 4B',repo:'black-forest-labs/FLUX.2-klein-4B',inputs:10}),qwen:Object.freeze({origin:HF_EDIT_SPACE,page:HF_EDIT_PAGE,label:'Qwen Image Edit Fast',repo:'linoyts/Qwen-Image-Edit-2511-Fast',inputs:9})});
export const HF_FAST_PAGE='https://huggingface.co/spaces/zerogpu-aoti/wan2-2-fp8da-aoti-faster';
export const HF_PROVIDERS=Object.freeze({
 vace:Object.freeze({origin:HF_SPACE,page:HF_PAGE,label:'Wan VACE',repo:'linoyts/wan2-1-VACE-fast'}),
 fast:Object.freeze({origin:HF_FAST_SPACE,page:HF_FAST_PAGE,label:'Wan 2.2 Fast',repo:'zerogpu-aoti/wan2-2-fp8da-aoti-faster'})
});
const negative='still image, distorted product, altered packaging, extra fingers, deformed hands, blurry, watermark, text, fake endorsement';
export function shotPrompt(job,i){
 const b=job.brief;if(!Number.isInteger(i)||i<0||i>3)throw Error('Invalid scene');
 const subject=job.scenes[i].refs.includes('model')?'The authorized adult presenter naturally handles the pictured product. Preserve the reference identity. Off-camera narration, no speaking or lip-sync.':'Keep the reference product the main subject.';
 const action=['Reveal the product immediately with candid handheld movement.',demonstration(b.product,b.benefit),'Moving close-up of the visible product details.','Clean product hero shot with gentle camera movement.'][i];
 return `Photorealistic vertical smartphone commercial, ${b.style}. Product: ${b.product}. ${subject} ${action} Keep exact packaging, color and geometry. Natural light, believable movement, no text or fabricated claims.`;
}
export function sceneArguments(job,i,files,{draft=false}={}){
 return [files.map((f)=>({image:f,caption:null})), 'Reference',shotPrompt(job,i),draft?576:832,draft?320:480,negative,draft?2:5,1,draft?4:6,33901+i,false,false];
}
export function parseQueueLine(line){
 if(!line.startsWith('data:'))return null;
 try{return JSON.parse(line.slice(5).trim());}catch{return null;}
}
export function fastSceneArguments(job,i,file,{draft=false,combinedReference=false}={}){
 if(job.scenes[i].refs.includes('model')&&!combinedReference)throw Error('Wan 2.2 Fast accepts one image only. Choose VACE for product and model scenes.');
 return [file,shotPrompt(job,i),4,negative,draft?2:5,1,1,33901+i,false];
}
export async function portraitProduct(data){
 // Fit the intact product reference onto a portrait input, rather than distorting or cutting it.
 const image=await createImageBitmap(await (await fetch(data)).blob());
 try{const c=document.createElement('canvas');c.width=480;c.height=832;const ctx=c.getContext('2d');ctx.fillStyle='#e5e3de';ctx.fillRect(0,0,480,832);const scale=Math.min(480/image.width,832/image.height),w=Math.round(image.width*scale),h=Math.round(image.height*scale);ctx.drawImage(image,(480-w)/2,(832-h)/2,w,h);return await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Could not prepare portrait image.')),'image/jpeg',.92));}finally{image.close();}
}
export function safeMediaFile(data,origin=HF_SPACE){
 if(origin!==LTX_ORIGIN&&!(Object.values(HF_PROVIDERS).some(p=>p.origin===origin)||Object.values(HF_EDIT_PROVIDERS).some(p=>p.origin===origin)))throw Error('Unapproved video provider.');
 const d=data?.video??data;
 let url;
 if(typeof d?.url==='string') url=new URL(d.url,origin);
 else if(typeof d?.path==='string') url=new URL('/gradio_api/file='+encodeURIComponent(d.path),origin);
 else throw Error('Space returned no downloadable video.');
 if(url.origin!==origin||url.username||url.password||!/^\/gradio_api\/file=|^\/file=/.test(url.pathname))throw Error('Unexpected video location; download directly from the Space.');
 return url.href;
}
export function providerFailure(msg={}){
 const raw=[msg.output?.error,msg.error,msg.message].filter(x=>typeof x==='string').join(' ');
 if(/quota|gpu time|daily limit|exceeded.*limit|requested GPU duration.*maximum/i.test(raw))return 'Free GPU quota is unavailable or insufficient for this scene. Wait for your daily quota reset or try a shorter 2-second shot.';
 if(/authentication|unauthorized|forbidden|token|log.?in|sign.?in/i.test(raw))return 'Hugging Face rejected authentication. Check the token and free account access.';
 if(/out of memory|cuda|oom|allocation|runtimeerror/i.test(raw))return 'The provider reported a GPU memory or runtime error. Try a 2-second draft or render manually.';
 if(msg.msg==='queue_full'||/queue.*full/i.test(raw))return 'The shared GPU queue is full. Try again later.';
 if(msg.msg==='server_stopped')return 'The hosted Space stopped during the request. Check its status.';
 const detail=raw.replace(/hf_[A-Za-z0-9_-]+/g,'[redacted]').replace(/Bearer\s+\S+/gi,'[redacted]').replace(/https?:\/\/\S+/g,'[link]').replace(/[\r\n\t]+/g,' ').slice(0,160).trim();
 return 'Space could not finish the request.'+(detail?' Provider: '+detail:' The provider returned no usable error detail.')+' No automatic retry.';
}
export function nextHostedScene(clips,sources,draft,metadata=null){
 return clips.findIndex((clip,i)=>!clip||(!draft&&(sources[i]?.endsWith(' · draft')||(metadata&&metadata[i]?.duration<4.8))));
}
export function compositionReady(clips,sources,mode='full',metadata=null){
 return clips.length===4&&clips.every(Boolean)&&(mode==='flexible'||!sources.some(s=>s?.endsWith(' · draft')))&&(!metadata||metadata.every(m=>m&&m.duration>=(mode==='flexible'?1.5:4.8)));
}
const tokenHeader=t=>{if(!/^hf_[A-Za-z0-9_-]{10,}$/.test(t))throw Error('Enter a valid Hugging Face read-only token.');return {'X-HF-Authorization':'Bearer '+t};};
async function readJson(r){if(!r.ok)throw Error('Hugging Face request failed ('+r.status+'). Check free quota, token and Space status.');return r.json();}
export async function renderHostedShot(job,i,token,onStatus=()=>{}, {draft=false,fetcher=fetch,signal,provider='vace',prepareProduct=portraitProduct,combinedReference=null}={}){
 if(!Object.hasOwn(HF_PROVIDERS,provider))throw Error('Unknown video provider.');
 const origin=HF_PROVIDERS[provider].origin,headers=tokenHeader(token),api=origin+'/gradio_api';
 const needsModel=job.scenes[i].refs.includes('model'),useCombined=provider==='fast'&&needsModel&&typeof combinedReference==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(combinedReference)&&combinedReference.length<=14000000;
 if(provider==='fast'&&needsModel&&!useCombined)throw Error('Wan 2.2 Fast accepts one image only. Choose VACE for product and model scenes.');
 const config=await readJson(await fetcher(origin+'/config',{headers,signal,credentials:'omit',redirect:'error'}));
 const fn=config.dependencies?.find(d=>d.api_name==='generate_video');
 if(!fn||!Number.isInteger(fn.id))throw Error('Space API changed. Open the Space to render manually.');
 const roles=useCombined?['combined']:job.scenes[i].refs;
 const batch=new FormData();for(const role of roles){
  const data=role==='combined'?combinedReference:job.images[role];const file=provider==='fast'?await prepareProduct(data):await (await fetch(data)).blob();batch.append('files',file,role+'.jpg');
 }
 onStatus('Uploading references to Hugging Face…');
 const paths=await readJson(await fetcher(api+'/upload',{method:'POST',headers,body:batch,signal,credentials:'omit',redirect:'error'}));
 if(!Array.isArray(paths)||paths.length!==roles.length||paths.some(p=>typeof p!=='string'))throw Error('Unexpected upload response.');
 const files=paths.map((path,k)=>({path,orig_name:roles[k]+'.jpg',meta:{_type:'gradio.FileData'}}));
 const data=provider==='fast'?fastSceneArguments(job,i,files[0],{draft,combinedReference:useCombined}):sceneArguments(job,i,files,{draft});
 return queueVideo({api,origin,headers,fn,signal,onStatus,fetcher,data});
}
async function queueVideo({api,origin,headers,fn,signal,onStatus,fetcher,data}){
 const session=crypto.randomUUID().replaceAll('-','');
 onStatus('Waiting for free GPU…');
 await readJson(await fetcher(api+'/queue/join',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({data,fn_index:fn.id,session_hash:session}),signal,credentials:'omit',redirect:'error'}));
 const stream=await fetcher(api+'/queue/data?session_hash='+encodeURIComponent(session),{headers,signal,credentials:'omit',redirect:'error'});
 if(!stream.ok||!stream.body)throw Error('Could not connect to the GPU queue.');
 const reader=stream.body.getReader(),decoder=new TextDecoder();let buffer='',output=null;
 try{outer:while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>1_000_000)throw Error('Unexpected GPU queue response.');
 for(let at;(at=buffer.indexOf('\n'))>=0;){const line=buffer.slice(0,at);buffer=buffer.slice(at+1);const msg=parseQueueLine(line);if(!msg)continue;
 if(msg.msg==='estimation')onStatus('Queued · position '+(Number.isInteger(msg.rank)?msg.rank+1:'pending'));
 if(msg.msg==='process_starts'||msg.msg==='progress')onStatus('AI model rendering motion…');
 if(msg.msg==='unexpected_error'||msg.msg==='queue_full'||msg.msg==='server_stopped'||msg.success===false){
  const reason=providerFailure(msg);
  if(origin===LTX_ORIGIN&&/quota|authentication/i.test(reason)){
   throw Error(Object.keys(headers).length?'Hugging Face declined this request. Check your read-only token and free GPU quota.':'Guest access unavailable. Use a read-only token with free quota or open the LTX Space. No retry was made.');
  }
  throw Error(reason);
 }
 if(msg.msg==='process_completed'){output=msg.output?.data?.[0];break outer;}
 }} }finally{await reader.cancel().catch(()=>{});}
 if(!output)throw Error('The GPU queue ended without a video.');
 const media=safeMediaFile(output,origin),response=await fetcher(media,{headers,signal,credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Generated video could not be retrieved. Check the Space.');
 const blob=await response.blob();if(blob.size<1000||blob.size>80_000_000||!/^video\//.test(blob.type))throw Error('Provider returned an invalid video.');
 return blob;
}
export async function inspectClip(blob){
 if(!blob||blob.size<1000||blob.size>80_000_000||!/^video\//.test(blob.type))throw Error('Select a valid video under 80 MB.');
 const url=URL.createObjectURL(blob),v=document.createElement('video');v.preload='metadata';v.src=url;
 try{return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Cannot read video')),10000);v.onloadedmetadata=()=>{clearTimeout(timer);if(!Number.isFinite(v.duration)||v.duration<1.5||v.duration>15||v.videoHeight<=v.videoWidth)reject(Error('Use a vertical moving clip, 1.5–15 seconds.'));else resolve({duration:v.duration,width:v.videoWidth,height:v.videoHeight});};v.onerror=()=>{clearTimeout(timer);reject(Error('Invalid or unsupported clip.'));};});}
 finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}
}
export async function composeHostedAd(clips,lines,audioFile,onProgress=()=>{},durations=FULL_TIMELINE){
 if(clips.length!==4||clips.some(c=>!c))throw Error('All four moving clips are required.');
 const timeline=sceneOffsets(durations),total=timelineLength(durations);
 if(document.hidden)throw Error('Keep Creative Studio visible and active while assembling.');
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Use Chrome/Edge for browser composition.');
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1280;const ctx=canvas.getContext('2d'),stream=canvas.captureStream(24);
 const mime=['video/mp4;codecs=avc1.42001E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
 if(!mime){stream.getTracks().forEach(t=>t.stop());throw Error('No supported video recording format.');}
 let audioCtx,source,urls=[],videos=[],rec,raf;
 try{
  if(audioFile){audioCtx=new AudioContext();await audioCtx.resume();const buffer=await audioCtx.decodeAudioData(await audioFile.arrayBuffer());if(buffer.duration>total+.5||buffer.duration<1)throw Error('Narration must fit the '+total+'-second ad. Generate matching narration or upload a shorter track.');const dest=audioCtx.createMediaStreamDestination();source=audioCtx.createBufferSource();source.buffer=buffer;source.connect(dest);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));}
  for(const clip of clips){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';const u=URL.createObjectURL(clip);urls.push(u);v.src=u;await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Could not load scene')),10000);v.onloadeddata=()=>{clearTimeout(timer);resolve();};v.onerror=()=>{clearTimeout(timer);reject(Error('Invalid scene'));};});const slot=timeline[videos.length].duration;if(v.duration<slot-.2)throw Error('Clip is shorter than its scene; use Flexible mode instead of slowing it down.');v.playbackRate=Math.min(1,v.duration/slot);videos.push(v);}
  const chunks=[];rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3500000});const result=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>reject(Error('Recording failed.'));rec.onstop=()=>resolve(new Blob(chunks,{type:rec.mimeType}));});
  function paint(v,line){const s=Math.max(720/v.videoWidth,1280/v.videoHeight),w=v.videoWidth*s,h=v.videoHeight*s;ctx.drawImage(v,(720-w)/2,(1280-h)/2,w,h);ctx.font='bold 35px system-ui';ctx.textAlign='center';const words=line.split(/\s+/),rows=[];let curr='';for(const word of words){const next=(curr+' '+word).trim();if(ctx.measureText(next).width>610&&curr){rows.push(curr);curr=word;}else curr=next;}if(curr)rows.push(curr);let y=910-rows.length*44;for(const row of rows){ctx.fillStyle='rgba(0,0,0,.76)';ctx.fillRect((720-ctx.measureText(row).width)/2-12,y-36,ctx.measureText(row).width+24,44);ctx.fillStyle='#fff';ctx.fillText(row,360,y);y+=44;}ctx.font='600 23px system-ui';ctx.textAlign='left';ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(42,125,220,38);ctx.fillStyle='#fff';ctx.fillText('AI-generated ad',51,152);}
  paint(videos[0],lines[0]);rec.start(500);if(source)source.start();const started=performance.now();
  for(let i=0;i<4;i++){const v=videos[i];await v.play();await new Promise((resolve,reject)=>{let frames=0;const timeout=setTimeout(()=>reject(Error('Composition timed out. Keep Studio visible.')),8000);const tick=()=>{try{if(document.hidden)throw Error('Studio became hidden during export. Keep this tab visible and assemble again.');const elapsed=performance.now()-started;paint(v,lines[i]);frames++;onProgress(Math.min(1,elapsed/(total*1000)));if(elapsed<timeline[i].end*1000){raf=requestAnimationFrame(tick);}else{assertRenderCadence(frames,timeline[i].duration);clearTimeout(timeout);resolve();}}catch(err){clearTimeout(timeout);reject(err);}};tick();});v.pause();}
  rec.stop();return await result;
 }finally{cancelAnimationFrame(raf);if(rec?.state==='recording')rec.stop();videos.forEach(v=>{v.pause();v.removeAttribute('src');v.load();});urls.forEach(u=>URL.revokeObjectURL(u));stream.getTracks().forEach(t=>t.stop());if(audioCtx)await audioCtx.close().catch(()=>{});}
}

export function compositePrompt(job){
 if(!job?.brief?.consent||!job.images?.product||!job.images?.model)throw Error('Two reference photos and likeness consent are required.');
 return 'Create one photorealistic vertical smartphone ad reference. Image 1 is the product: '+job.brief.product+'. Image 2 is the authorized adult presenter. Keep the exact face, hair, appearance, product packaging, color, and geometry. Show the presenter naturally holding the product in a candid indoor lifestyle setting, product and face clearly visible. No new words, logos, fake claims, or artificial collage. One coherent photograph.';
}
export function compositeArguments(job,files){
 if(files.length!==2)throw Error('Two reference images required.');
 // HF Staff Qwen Image Edit 2511 Fast Lightning Space infer() takes a gallery, prompt, seed, randomize, guidance, steps, height, width, and rewrite_prompt.
 // Disable rewrite_prompt: its optional external text/image rewriting service is not used.
 return [files.map(image=>({image,caption:null})),compositePrompt(job),33901,false,1,4,832,480,false];
}
export function fluxCompositeArguments(job,files){
 if(files.length!==2)throw Error('Two reference images required.');
 return [compositePrompt(job),files.map(image=>({image,caption:null})),'Distilled (4 steps)',33901,false,480,832,4,1,false];
}
export async function renderCombinedReference(job,token,onStatus=()=>{},{fetcher=fetch,signal,provider='qwen'}={}){
 compositePrompt(job);if(!Object.hasOwn(HF_EDIT_PROVIDERS,provider))throw Error('Unknown image-edit provider.');const editor=HF_EDIT_PROVIDERS[provider],origin=editor.origin,api=origin+'/gradio_api',headers=tokenHeader(token);
 const config=await readJson(await fetcher(origin+'/config',{headers,signal,credentials:'omit',redirect:'error'})),fn=config.dependencies?.find(d=>d.api_name==='infer'&&d.inputs?.length===editor.inputs);
 if(!fn||!Number.isInteger(fn.id))throw Error(editor.label+' API changed. Open the public Space and import a reviewed combined photo instead.');
 const batch=new FormData();for(const role of ['product','model'])batch.append('files',await (await fetch(job.images[role])).blob(),role+'.jpg');
 onStatus('Uploading two reference photos to '+editor.label+'…');
 const paths=await readJson(await fetcher(api+'/upload',{method:'POST',headers,body:batch,signal,credentials:'omit',redirect:'error'}));
 if(!Array.isArray(paths)||paths.length!==2||paths.some(p=>typeof p!=='string'))throw Error('Unexpected image-editor upload response.');
 const files=paths.map((path,k)=>({path,orig_name:['product.jpg','model.jpg'][k],meta:{_type:'gradio.FileData'}}));
 const session=crypto.randomUUID().replaceAll('-','');
 await readJson(await fetcher(api+'/queue/join',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({data:provider==='flux'?fluxCompositeArguments(job,files):compositeArguments(job,files),fn_index:fn.id,session_hash:session}),signal,credentials:'omit',redirect:'error'}));
 onStatus('Waiting for '+editor.label+' shared GPU…');
 const stream=await fetcher(api+'/queue/data?session_hash='+encodeURIComponent(session),{headers,signal,credentials:'omit',redirect:'error'});
 if(!stream.ok||!stream.body)throw Error('Could not connect to image-edit queue.');
 const reader=stream.body.getReader(),decoder=new TextDecoder();let buffer='',output=null;
 try{outer:while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>1000000)throw Error('Unexpected image-editor queue response.');
 for(let at;(at=buffer.indexOf('\n'))>=0;){const line=buffer.slice(0,at);buffer=buffer.slice(at+1);const msg=parseQueueLine(line);if(!msg)continue;
 if(msg.msg==='estimation')onStatus(editor.label+' image queued · position '+(Number.isInteger(msg.rank)?msg.rank+1:'pending'));
 if(msg.msg==='process_starts'||msg.msg==='progress')onStatus('Creating combined model + product reference…');
 if(msg.msg==='unexpected_error'||msg.msg==='queue_full'||msg.msg==='server_stopped'||msg.success===false)throw Error(providerFailure(msg));
 if(msg.msg==='process_completed'){output=provider==='flux'?msg.output?.data?.[0]:msg.output?.data?.[0]?.[0]?.image;break outer;}
 }}}finally{await reader.cancel().catch(()=>{});}
 if(!output)throw Error(editor.label+' returned no usable image. Import a combined reference instead.');
 const media=safeMediaFile(output,origin),response=await fetcher(media,{headers,signal,credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Combined image could not be downloaded.');
 const blob=await response.blob();if(blob.size<1000||blob.size>12000000||!/^image\/(jpeg|png|webp)$/.test(blob.type))throw Error(editor.label+' returned an invalid image.');
 return blob;
}

// Single-shot audio + motion. Keep the optional subject in slot 2, never in the scene slot.
export async function renderLtx({prompt,references,token,authorized,presenterConsent,signal,onStatus=()=>{},fetcher=fetch}){
 if(authorized!==true)throw Error('Authorize this upload to Hugging Face first.');
 if(!Array.isArray(references)||![1,2].includes(references.length)||references.some(f=>!(f instanceof Blob)||f.type!=='image/jpeg'||!f.size||f.size>12_000_000))throw Error('Expected a prepared product photo and optional presenter.');
 if(references.length===2&&presenterConsent!==true)throw Error('Confirm permission for the adult presenter.');
 if(!prompt?.trim()||prompt.length>2000)throw Error('Check your prompt.');
 const origin=LTX_ORIGIN,api=origin+'/gradio_api',headers=token===''?{}:tokenHeader(token);
 const options={headers,signal,credentials:'omit',redirect:'error'};
 onStatus('Checking the LTX Space…');
 const request=async(url,init)=>{
  const response=await fetcher(url,init);
  if([401,403,429].includes(response.status))throw Error((token?'Check your token and free GPU quota.':'Guest access unavailable. Use a read-only token or open the LTX Space.')+' HTTP '+response.status+'. No retry was made.');
  return response;
 };
 const config=await readJson(await request(origin+'/config',options));
 const fn=config.dependencies?.find(d=>d.api_name==='generate');
 if(!Number.isInteger(fn?.id)||fn.inputs?.length!==11)throw Error('Space inputs changed. Use the manual option below.');
 const batch=new FormData(),names=['product.jpg','presenter.jpg'];
 references.forEach((f,i)=>batch.append('files',f,names[i]));
 onStatus('Uploading '+references.length+' reference photo(s)…');
 const paths=await readJson(await request(api+'/upload',{...options,method:'POST',body:batch}));
 if(!Array.isArray(paths)||paths.length!==references.length||paths.some(p=>typeof p!=='string'||!p.startsWith('/')||p.startsWith('//')))throw Error('Unexpected upload response.');
 const files=paths.map((path,i)=>({path,orig_name:names[i],meta:{_type:'gradio.FileData'}}));
 const data=[prompt,files[0],files[1]??null,null,null,null,'704 × 1280 · 9:16 portrait',6,33,42,true];
 return queueVideo({api,origin,headers,fn,signal,onStatus,fetcher:request,data});
}
