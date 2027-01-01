import {encodeCut} from './cut-webm.js';
import {makeBrief} from './ugc.js';
import {assertRenderCadence} from './ugc-timing.js';

export function demonstration(product,benefit=''){
 const name=product.toLowerCase();
 if(/\b(tumbler|mug|flask|cup)\b/.test(name))
  return /flip lid/i.test(benefit)?'Follow a thumb flipping the lid open, then tilt to show the opening.':'Follow a hand lifting the cup by its side and setting it down.';
 if(/espresso concentrate|cold brew concentrate/i.test(name))return 'Pour a thin stream of concentrate into iced milk. Follow the dark ribbons curling around the ice.';
 if(/\b(serum|hand cream|moisturizer)\b/.test(name))return 'Show the texture as a small dab is spread on the back of a hand.';
 if(/\b(sneaker|trainers|shoes)\b/.test(name))return 'Film one step from ground level as the sole flexes and lands.';
 if(/\b(backpack|tote)\b/.test(name))return 'Track a hand sliding a notebook inside, then lifting the bag.';
 return 'Show one visible use of the product, from hand contact to the result. Only use features in the reference or supplied fact.';
}

export function creatorPrompt(values,hasModel=false){
 const b=makeBrief(values,hasModel);
 const face=b.hasModel, again=face&&b.modelPlacement!=='hook';
 return [
 'Shoot a 10-second vertical 9:16 phone ad with synchronized natural audio. '+b.style+'.',
 'Image 1 is '+b.product+'. Match its exact proportions, label and colors in every shot.',
 face?'Image 2 is the authorized adult presenter. Match identity and wardrobe. Keep the product in the same hand across cuts.':'Product only. Show only hands and the product. No faces. Use one adult off-camera voice throughout.',
 b.audience?'Speak to '+b.audience+'.':'Use conversational English.',
 'Only approved product fact: '+b.benefit+'. No invented endorsements, pricing, guarantees or results.',
 '0–3s • '+(face?'Start mid-action with the presenter looking into the phone, product already visible. Match lips to speech.':'Open on the product in use, with an off-camera hook.')+' Say one specific hook of six words or fewer.',
 '3–6s • Tight detail. '+demonstration(b.product,b.benefit)+' Pause speech. Let the real handling sound come through.',
 '6–8s • '+(again?'Cut back to a subtle, unscripted-looking reaction.':'Stay on the result, product in focus. No face after the opener.')+' Convey the supplied fact visually.',
 '8–10s • Settle on the label. Off-camera voice says “'+b.cta+'”'+(b.cta.split(/\s+/).length>5?' shortened naturally to four words':'')+'. Finish before the last frame.',
 'Natural side light, small handheld corrections, continuous room tone. No music, floating graphics, subtitles, digital zooms, extra fingers or changing packaging.'
 ].join('\n');
}
export const creatorPanel=`<details class="panel creator-cut" id="creatorCut">
 <summary><strong>Creator cut</strong><span>10s video brief · Finish a clip on this device</span></summary>
 <div class="cut-grid">
 <div class="form"><h3>Plan the shots</h3>
 <p class="muted">Fill in the ad brief below. Add a presenter for a selfie opener or leave it out for a hands-only demo.</p>
 <div class="controls"><button type="button" class="button" id="cutPrepare">Prepare prompt</button>
 <button type="button" class="button subtle" hidden id="cutCopy">Copy prompt</button></div>
 <textarea id="cutPrompt" aria-label="Creator prompt" rows="9" readonly hidden></textarea>
 <p class="muted">If your account includes video, <a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">open Gemini ↗</a>, attach your product first and optional presenter second, then paste the prompt. Check your plan before generating. Nothing is sent automatically.</p></div>
 <div class="form"><h3>Finish an existing video</h3>
 <p class="muted">Keep the original sound and add a two-second closing shot with the call to action from your brief. Works without a Gemini account.</p>
 <label>Vertical clip · 4–18 seconds<input type="file" id="cutClip" accept="video/mp4,video/webm"></label>
 <label>Closing image · defaults to product photo<input type="file" id="cutImage" accept="image/jpeg,image/png,image/webp"></label>
 <label class="ugc-check"><input type="checkbox" id="cutRights">I have permission to use the footage, audio and any adult likenesses in this ad.</label>
 <div class="controls"><button type="button" class="button" id="cutFinish">Finish ad on device</button><button type="button" class="button subtle" id="cutDemo">Try sample edit</button></div>
 <progress id="cutProgress" class="studio-progress" max="1" value="0" hidden></progress>
 </div></div><p id="cutStatus" role="status" aria-live="polite"></p></details>`;

export function checkSource(width,height,seconds){
 if(!Number.isFinite(seconds)||seconds<4||seconds>18||!width||height<=width)throw Error('Use a vertical clip between 4 and 18 seconds.');
 return seconds+2;
}
function paint(ctx,frame,w,h,cta){
 const scale=Math.min(720/w,1280/h);
 ctx.fillStyle='#101413';ctx.fillRect(0,0,720,1280);
 ctx.drawImage(frame,(720-w*scale)/2,(1280-h*scale)/2,w*scale,h*scale);
 ctx.fillStyle='rgba(0,0,0,.68)';ctx.fillRect(44,105,96,40);
 ctx.fillStyle='white';ctx.font='bold 21px system-ui';ctx.textAlign='center';ctx.fillText('AI AD',92,133);
 if(!cta)return;
 ctx.font='bold 36px system-ui';
 const rows=[''];
 for(const word of cta.split(/\s+/)){
  const line=(rows.at(-1)+' '+word).trim();
  if(rows.at(-1)&&ctx.measureText(line).width>586)rows.push(word);
  else rows[rows.length-1]=line;
 }
 const y=1070-rows.length*46;
 ctx.fillStyle='#fff1d7';ctx.fillRect(44,y-14,632,rows.length*46+28);
 ctx.fillStyle='#1d1b17';rows.forEach((line,i)=>ctx.fillText(line,360,y+36+i*46,586));
}

export async function finishCut(file,photo,cta,progress){
 if(!file||file.size>200_000_000||!/^video\/(mp4|webm)$/.test(file.type))throw Error('Select an MP4 or WebM up to 200 MB.');
 if(!photo||photo.size>12_000_000||!/^image\/(jpeg|png|webp)$/.test(photo.type))throw Error('Choose a product or closing photo up to 12 MB.');
 if(!cta.trim()||cta.length>65)throw Error('Enter a short call to action in the ad brief.');
 if(document.hidden||!window.MediaRecorder||!window.AudioContext||!HTMLCanvasElement.prototype.captureStream)throw Error('Use a visible Chrome or Edge tab for this edit.');
 const mimeType=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
 if(!mimeType)throw Error('This browser cannot record a video with sound.');
 const v=document.createElement('video'),canvas=document.createElement('canvas'),ac=new AudioContext({sampleRate:48000});
 const url=URL.createObjectURL(file);
 let img,stream,rec,paintTimer,timer,loading,failed;
 try{
  await ac.resume();
  img=await createImageBitmap(photo);
  if(img.width*img.height>40000000)throw Error('The closing photo is too large.');
  v.playsInline=true;v.preload='auto';
  await new Promise((ok,fail)=>{
   loading=setTimeout(()=>fail(Error('Video loading timed out.')),12000);
   v.onloadeddata=ok;v.onerror=()=>fail(Error('Video could not be decoded.'));v.src=url;
  });
  clearTimeout(loading);
  const total=checkSource(v.videoWidth,v.videoHeight,v.duration);
  canvas.width=720;canvas.height=1280;
  const ctx=canvas.getContext('2d',{alpha:false});
  const encoded=await encodeCut({v,file,ctx,img,cta,paint,progress,ac,total});
  if(encoded)return encoded;
  // A remote display can refresh far more slowly than the source.
  // Drive capture from a fixed clock and request frames independently of display refresh.
  const manual=typeof window.CanvasCaptureMediaStreamTrack?.prototype?.requestFrame==='function';
  stream=canvas.captureStream(manual?0:24);
  const [track]=stream.getVideoTracks();
  const dest=ac.createMediaStreamDestination();
  ac.createMediaElementSource(v).connect(dest);
  dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5000000});
  const parts=[];
  const done=new Promise(ok=>{
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
   rec.onerror=()=>{failed=Error('Recording failed. Try an MP4 in Chrome.');};
   rec.onstop=ok;
  });
  paint(ctx,v,v.videoWidth,v.videoHeight);
  await v.play();
  const audioStart=ac.currentTime;
  rec.start();
  let frames=0,closing=false,nextPaint=0;
  const start=performance.now();
  await new Promise((ok,fail)=>{
   timer=setTimeout(()=>fail(Error('Export timed out. Keep the tab active.')),(total+6)*1000);
   function tick(){
    try{
     if(failed)throw failed;
     if(document.hidden||v.error||ac.state!=='running')throw Error('Playback stopped. Keep the tab visible and try again.');
     const now=performance.now();
     // Audio tracks use the audio device clock. A delayed 'ended' event must
     // not extend the export or leave an extra frozen frame after the clip.
     const elapsed=ac.currentTime-audioStart;
     if(elapsed<v.duration){
      paint(ctx,v,v.videoWidth,v.videoHeight);frames++;
     }else{
      if(!closing){
       assertRenderCadence(frames,v.duration);
       if(v.currentTime<v.duration-.35)throw Error('Video playback fell behind audio. Close heavy tabs and try again.');
       closing=true;
      }
      paint(ctx,img,img.width,img.height,cta.trim());
      if(elapsed>=total){ok();return;}
     }
     if(manual)track.requestFrame();
     if(nextPaint%6===0)progress(Math.min(1,elapsed/total));
     nextPaint=Math.max(nextPaint+1,Math.floor((now-start)*24/1000)+1);
     paintTimer=setTimeout(tick,Math.max(0,start+nextPaint*1000/24-performance.now()));
    }catch(e){fail(e);}
   }
   tick();
  });
  rec.stop();await done;
  if(failed)throw failed;
  return {blob:new Blob(parts,{type:mimeType.split(';')[0]}),total};
 }finally{
  clearTimeout(timer);clearTimeout(loading);clearTimeout(paintTimer);
  if(rec?.state==='recording')rec.stop();
  stream?.getTracks().forEach(t=>t.stop());
  img?.close();v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url);
  await ac.close().catch(()=>{});
 }
}

export function bindCut({form,lock,show}){
 const el=id=>document.getElementById(id);
 const out=el('cutPrompt'),copy=el('cutCopy'),status=el('cutStatus'),bar=el('cutProgress');
 const reset=()=>{out.value='';copy.hidden=out.hidden=true;status.textContent='';};
 form.addEventListener('input',reset);
 el('cutPrepare').onclick=()=>{
  reset();
  try{
   out.value=creatorPrompt(Object.fromEntries(new FormData(form)),!!el('ugcModel').files.length);
   out.hidden=copy.hidden=false;
   status.textContent='Review the prompt before copying. Photos stay on your device.';
  }catch(e){status.textContent=e.message;}
 };
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(out.value);status.textContent='Prompt copied.';}
  catch{out.focus();out.select();status.textContent='Text selected. Use your device’s Copy command.';}
 };
 for(const id of ['cutClip','cutImage'])el(id).onchange=()=>{el('cutRights').checked=false;status.textContent='';};
 async function finish(demo){
  try{
   if(!demo&&!el('cutRights').checked)throw Error('Confirm permission to use these assets first.');
   lock(true);
   bar.hidden=false;bar.value=0;status.textContent='Keep Studio visible while the video plays through the editor.';
   let video=el('cutClip').files[0],photo=el('cutImage').files[0]||el('ugcProduct').files[0],cta=form.elements.cta.value;
   if(demo){
    const [clip,sample]=await Promise.all([fetch('/assets/presenter-ad.mp4'),fetch('/assets/ugc-sample.json')]);
    if(!clip.ok||!sample.ok)throw Error('Could not load the sample.');
    const job=await sample.json();
    if(!job.images.product.startsWith('data:image/jpeg;base64,'))throw Error('Invalid example.');
    video=await clip.blob();photo=await (await fetch(job.images.product)).blob();cta=job.brief.cta;
   }
   const {blob,total}=await finishCut(video,photo,cta,p=>{
    if(!form.isConnected)throw Error('Studio closed.');
    bar.value=p;
   });
   if(!form.isConnected)return;
   await show(blob,demo?'Sample creator edit':'On-device creator edit',total);
   el('ugcSave').disabled=true;
   status.textContent='Ready. Review the video and sound before downloading.';
   el('ugcVideo').scrollIntoView({block:'center'});
  }catch(e){status.textContent=e.message;}
  finally{bar.hidden=true;if(form.isConnected)lock(false);}
 }
 el('cutFinish').onclick=()=>finish(false);
 el('cutDemo').onclick=()=>finish(true);
}
