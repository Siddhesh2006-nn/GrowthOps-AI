import {quickAd,bindQuickAd} from './ltx.js';
import {creatorPanel,bindCut} from './creator-cut.js';
import {finishAd} from './ad-pipeline.js';
import {HF_PROVIDERS,HF_EDIT_PROVIDERS,HF_FLUX_PAGE,compositePrompt,renderCombinedReference,shotPrompt,renderHostedShot,inspectClip,composeHostedAd,nextHostedScene,compositionReady} from './hf-ugc.js';
import {FULL_TIMELINE,timelineFromClips,timelineLength,sceneOffsets} from './ugc-timing.js';
import {VOICES,startNarration} from './narration.js';
import {makeBrief,makePlan,validateJob,imageData,SCENES,STYLES} from './ugc.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
export function studioMarkup(clientOptions,privateMode=false){
 return `${quickAd}${creatorPanel}<div class="ugc-grid">
 <section class="panel ugc-brief"><div class="panel-head"><h2>1. Ad brief & reference photos</h2><span class="tag">6–20 sec · 9:16</span></div>
 <form class="form" id="studioForm">
 <label>Client<select name="clientId" required>${clientOptions}</select></label>
 <div class="ugc-uploads">
 <label class="ugc-photo" for="ugcProduct"><strong>Product photo *</strong><img id="ugcProductThumb" alt="Product preview" hidden><span id="ugcProductLabel">Upload original product</span><input id="ugcProduct" type="file" accept="image/jpeg,image/png,image/webp" required></label>
 <label class="ugc-photo" for="ugcModel"><strong>Model photo (optional)</strong><img id="ugcModelThumb" alt="Model preview" hidden><span id="ugcModelLabel">Upload an authorized adult model</span><input id="ugcModel" type="file" accept="image/jpeg,image/png,image/webp"></label>
 </div>
 <div class="controls"><button type="button" id="ugcClearProduct" class="button subtle small" disabled>Remove product photo</button><button type="button" id="ugcClearModel" class="button subtle small" disabled>Remove model photo</button></div>
 <button type="button" id="ugcExample" class="button subtle">Try example product</button>
 <button type="button" id="assembleExample" class="button subtle">Build sample ad with voice</button>
 <small>Assemble four saved Wan clips and a Kokoro voice track on this device. No token or GPU required.</small>
 <div id="ugcConsentWrap" hidden><label class="ugc-check"><input type="checkbox" name="consent">I have permission to use this adult model's likeness in an AI-generated commercial ad.</label><label>Presenter appearance<select name="modelPlacement"><option value="firstTwo">Hook + demonstration</option><option value="hook">Hook only · product for remaining shots</option></select></label></div>
 <label>Product name<input name="product" maxlength="45" placeholder="e.g. Everyday travel mug" required></label>
 <label>Verified product benefit<textarea name="benefit" maxlength="85" placeholder="e.g. Double-wall stainless steel keeps the exterior comfortable" required></textarea></label>
 <div class="fields"><label>Target audience<input name="audience" maxlength="70" placeholder="e.g. Daily commuters"></label><label>Ad style<select name="style">${STYLES.map(s=>`<option>${s}</option>`).join('')}</select></label></div>
 <label>Call to action<input name="cta" maxlength="65" value="Explore the collection" required></label>
 <button type="submit" class="button">Build storyboard</button>
 <p class="muted">Photos stay in this browser until you explicitly authorize transfer to the selected Hugging Face Space, export a job, or run a local worker. Do not upload someone else's likeness without consent.</p>
 </form></section>
 <section class="panel ugc-review"><div class="panel-head"><h2>2. Storyboard & narration</h2><span id="ugcState" class="tag">Not started</span></div>
 <div id="ugcPlan" class="ugc-placeholder"><strong>Your four-shot reel</strong><p>Upload a product and optionally a model. Build the storyboard, edit the narration, then generate real motion with the configured AI worker.</p>
 <div class="ugc-schematic">${SCENES.map((s,i)=>`<div><span>0${i+1}</span><strong>${s.name}</strong><small>${s.duration}s</small></div>`).join('')}</div></div>
 <div id="ugcControls" hidden>
 <div class="ugc-hosted"><h3>Hugging Face · AI motion</h3><label>Video model<select id="hfProvider"><option value="fast">Wan 2.2 Fast · product or reviewed combined reference</option><option value="vace">Wan VACE · product + model references</option></select></label><p class="muted">Free shared ZeroGPU. Generate four moving scenes, one at a time or as a batch. A failed request stops the batch; download completed shots to resume after quota resets.</p>
 <label>Read-only Hugging Face token <input type="password" id="hfToken" autocomplete="off" placeholder="hf_…" spellcheck="false"></label><a href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">Create a free account token</a>
 <label class="ugc-check"><input type="checkbox" id="hfConsent"><span id="hfConsentText">Authorize sending the selected reference images and prompts to the selected public Hugging Face Space. No confidential assets. Use only a free account.</span></label>
 <div id="hfCombined" class="ugc-hosted" hidden><h3>Model + product reference</h3><p class="muted">Create one coherent product + presenter photo with a free image model, review it, then animate it with Wan Fast. The smaller FLUX editor is the default; Qwen and direct VACE are alternatives. All providers may run out of GPU quota.</p><label>Image model<select id="hfEditProvider"><option value="flux">FLUX.2 Klein 4B · distilled</option><option value="qwen">Qwen Image Edit Fast</option></select></label>
 <label class="ugc-check"><input type="checkbox" id="hfEditConsent"><span id="hfEditConsentText">Authorize both photos and prompt to the public Black Forest Labs FLUX.2 Klein 4B Space (including its provider moderation). Free quota only; no confidential photos.</span></label>
 <div class="controls"><button id="hfMakeCombined" class="button subtle" type="button">Create combined reference</button><button id="hfCopyCombined" class="button subtle" type="button">Copy image prompt</button></div>
 <p class="muted"><a id="hfEditLink" href="${HF_FLUX_PAGE}" target="_blank" rel="noopener noreferrer">Open image editing Space</a> if the queue fails, or import a real photo of the presenter holding the product.</p>
 <label>Import combined reference<input id="hfCombinedFile" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <img id="hfCombinedThumb" class="hf-combined-thumb" alt="Combined model and product reference" hidden>
 <label id="hfApproveWrap" class="ugc-check" hidden><input type="checkbox" id="hfApproveCombined">I reviewed this combined photo and confirm it preserves the authorized likeness and actual product.</label>
 <p id="hfCombinedStatus" class="muted" role="status">No combined reference yet.</p></div>
 <label>Ad length<select id="hfLength"><option value="flexible">Flexible · use real shot lengths (6–20 sec)</option><option value="full">Full length · 20 sec (four 5-second shots)</option></select></label><label>Next shot length<select id="hfQuality"><option value="draft">2 sec · lower GPU demand</option><option value="final">5 sec · more time for motion</option></select></label><p id="hfTimeline" class="muted" role="status">Flexible mode uses short and long shots at natural speed. Narration automatically fits the finished timeline.</p>
 <button type="button" id="hfFinish" class="button">Create complete ad</button>
 <p class="muted" id="hfFinishNote" role="status">Generate missing shots, fit narration and assemble the ad. Review a combined presenter photo before animation. Keep this tab open.</p>
 <div class="controls"><button id="hfNext"  class="button" type="button">Generate next scene</button><button id="hfBatch" class="button subtle" type="button">Generate remaining scenes</button><button id="hfStop" class="button subtle" type="button" disabled>Stop waiting</button></div>
 <p class="muted"><a id="hfProviderLink" href="https://huggingface.co/spaces/zerogpu-aoti/wan2-2-fp8da-aoti-faster" target="_blank" rel="noopener noreferrer">Open Hugging Face Space</a> · token is held in this tab only, never saved or sent to GrowthOps.</p>
 <div id="hfShots" class="hf-shots"></div>
 <div class="ugc-hosted"><h3>Voiceover</h3><label>Narrator<select id="hfVoiceChoice">${Object.entries(VOICES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
 <p class="muted">Free local Kokoro AI voice. First use downloads model weights; CPU inference may take several minutes. English voices. No API key required.</p>
 <div class="controls"><button id="hfMakeVoice" class="button subtle" type="button">Generate narration</button><button id="hfCancelVoice" class="button subtle" type="button" disabled>Cancel voice</button></div>
 <p id="hfVoiceStatus" class="muted" role="status">Generate four timed voice lines or import your own audio.</p>
 <audio id="hfVoicePreview" controls hidden></audio><button id="hfVoiceDownload" class="button subtle" type="button" disabled>Download WAV</button>
 <label>Or import narration (MP3/WAV/M4A, max 20 sec)<input id="hfVoice" type="file" accept="audio/*"></label>
 <p class="muted">Voiceover is required by default. Generate or import narration after setting the final timeline.</p><label class="ugc-check"><input type="checkbox" id="hfCaptionOnly">Export caption-only instead (no voice)</label></div>
 <button id="hfCompose" class="button" type="button" disabled>Assemble narrated ad</button></div>
 <details class="ugc-local"><summary>Alternative local GPU worker</summary><p id="ugcConnection" class="ugc-notice" role="status">Checking worker availability…</p><div class="controls"><button id="ugcRun" class="button" type="button" disabled>Generate locally</button><button id="ugcExport" class="button subtle" type="button">Download GPU job</button></div><a href="https://github.com/Siddhesh2006-nn/GrowthOps-AI/blob/main/docs/UGC-STUDIO.md" target="_blank" rel="noopener noreferrer">Technical guide</a></details>
 <progress id="ugcProgress" max="100" value="0" class="studio-progress"></progress><p class="muted" id="ugcStatus" role="status">Ready to export or render.</p></div>
 </section>
 <section class="panel ugc-output"><div class="panel-head"><h2>3. Preview final ad</h2><span class="tag">MP4</span></div>
 <div class="controls"><button class="button subtle small" type="button" id="samplePresenter">Presenter · 17s</button><button class="button subtle small" type="button" id="sampleProduct">Product · 20s</button></div>
 <p id="sampleNote" class="muted">Play a finished example with sound. These examples use fictional assets.</p>
 <div class="ugc-player"><video id="samplePlayer" controls playsinline hidden></video><video id="ugcVideo" controls playsinline hidden></video><div id="ugcEmpty"><div class="ugc-play">▶</div><strong>Finished ad appears here</strong><p>Moving scenes · voiceover · captions</p></div></div>
 <label class="ugc-import">Import finished vertical video<input type="file" accept="video/mp4,video/webm" id="ugcResult"></label>
 <p id="ugcResultNote" class="muted">Review the real scene motion, product accuracy and model likeness before approval. Narration is off-camera, not lip-synced.</p>
 <div class="controls"><button type="button" id="ugcDownload" class="button" disabled>Download video</button><button type="button" id="ugcSave" class="button subtle" disabled>Save brief for approval</button>${privateMode?'<button type="button" id="ugcVault" class="button subtle" disabled>Save video to vault</button>':''}</div>
 </section>
 </div>`;
}
export function bindStudio({ensureClient,log,save,download,toast,setBusy,storeMedia}){
 const form=$('studioForm');let built=null,result=null,quickApprovalDraft=null,url=null,working=false,configured=false,saved=false,revision=0;let clips=[null,null,null,null],clipSources=[null,null,null,null],clipMeta=[null,null,null,null],clipUrls=[],controller=null,combined=null,voiceBlob=null,voiceUrl=null,voiceTask=null;
 function hideExample(){
  const v=$('samplePlayer');v.pause();v.hidden=true;v.removeAttribute('src');v.load();
  $('ugcEmpty').hidden=!!result;$('ugcVideo').hidden=!result;
  $('sampleNote').textContent='Play a finished example with sound. These examples use fictional assets.';
  $('samplePresenter').textContent='Presenter · 17s';$('sampleProduct').textContent='Product · 20s';
 }
 for(const [button,kind] of [['samplePresenter','presenter'],['sampleProduct','product']]){
  $(button).onclick=async()=>{
   const player=$('samplePlayer'),same=!player.hidden&&player.dataset.kind===kind;
   hideExample();if(same)return;
   $('ugcVideo').pause();$('ugcVideo').hidden=true;$('ugcEmpty').hidden=true;
   $(button).textContent='Close example';
   $('sampleNote').textContent=kind==='presenter'?'Example · Reviewed combined reference for the opening shot, then product footage.':'Example · Four Wan motion clips with Kokoro narration.';
   player.dataset.kind=kind;player.src='/assets/'+kind+'-ad.mp4';player.hidden=false;
   await player.play().catch(()=>{if(!player.hidden)$('sampleNote').textContent='Select Play to start the example.'});
  };
 }
 const clearClips=()=>{clipUrls.forEach(x=>URL.revokeObjectURL(x));clipUrls=[];clips=[null,null,null,null];clipSources=[null,null,null,null];clipMeta=[null,null,null,null];};
 const clearOutput=()=>{quickApprovalDraft=null;result=null;hideExample();saved=false;$('ugcSave').disabled=true;$('ugcDownload').disabled=true;if($('ugcVault'))$('ugcVault').disabled=true;if(url){URL.revokeObjectURL(url);url=null;}$('ugcVideo').removeAttribute('src');$('ugcVideo').load();$('ugcVideo').hidden=true;$('ugcEmpty').hidden=false;};
 const clearVoice=()=>{voiceTask?.cancel();voiceTask=null;voiceBlob=null;if(voiceUrl)URL.revokeObjectURL(voiceUrl);voiceUrl=null;$('hfVoicePreview').removeAttribute('src');$('hfVoicePreview').load();$('hfVoicePreview').hidden=true;$('hfVoiceDownload').disabled=true;$('hfVoice').value='';$('hfVoiceStatus').textContent='Generate four timed voice lines or import your own audio.';};

 const mode=()=>$('hfLength').value;
 const complete=()=>compositionReady(clips,clipSources,mode(),clipMeta);
 const schedule=()=>mode()==='full'?[...FULL_TIMELINE]:timelineFromClips(clipMeta,'flexible');
 const haveVoice=()=>Boolean(voiceBlob||$('hfVoice').files[0]||$('hfCaptionOnly').checked);
 const next=()=>nextHostedScene(clips,clipSources,mode()==='flexible'||$('hfQuality').value==='draft',clipMeta);
 function refreshControls(){
  const ready=complete();if($('ugcVault'))$('ugcVault').disabled=working||!result;$('hfNext').disabled=working||next()<0;$('hfBatch').disabled=working||next()<0;
  $('hfCompose').disabled=working||!ready||!haveVoice();
  $('hfMakeVoice').disabled=working||(!ready&&mode()==='flexible');
  $('hfTimeline').textContent=ready?'Four clips ready · '+schedule().join(' + ')+' = '+timelineLength(schedule())+' seconds.':mode()==='flexible'?'Add four genuine moving clips, then generate narration for their combined duration.':'Four full five-second clips required for the 20-second ad.';
  $('hfCompose').textContent=ready?'Assemble '+timelineLength(schedule())+'-second '+($('hfCaptionOnly').checked?'caption-only':'narrated')+' ad':'Assemble narrated ad';
 }
 function clipChanged(){if(mode()==='flexible')clearVoice();clearOutput();}
 const clearCombined=()=>{combined=null;$('hfEditConsent').checked=false;$('hfApproveCombined').checked=false;$('hfApproveWrap').hidden=true;$('hfCombinedThumb').hidden=true;$('hfCombinedThumb').removeAttribute('src');$('hfCombinedFile').value='';$('hfCombinedStatus').textContent='No combined reference yet.';};
 const invalidate=()=>{quick.reset();revision++;$('hfConsent').checked=false;clearClips();clearVoice();clearCombined();clearOutput();if(!built)return;built=null;$('ugcControls').hidden=true;$('ugcState').textContent='Brief changed';$('ugcPlan').innerHTML='<p class="muted">Build the updated storyboard to continue.</p>';$('ugcSave').disabled=true;$('ugcResultNote').textContent='Build the updated brief before saving an ad.';};
 const thumbs=async(role,el)=>{const file=el.files[0],thumb=$(role+'Thumb'),label=$(role+'Label'),remove=$(role==='ugcModel'?'ugcClearModel':'ugcClearProduct');remove.disabled=working||!file;if(thumb.dataset.url)URL.revokeObjectURL(thumb.dataset.url);thumb.hidden=true;if(!file){label.textContent=role==='ugcModel'?'Upload an authorized adult model':'Upload original product';return;}try{const data=await imageData(file);if(el.files[0]!==file)return;thumb.src=data;thumb.hidden=false;label.textContent=file.name;}catch(e){if(el.files[0]!==file)return;el.value='';remove.disabled=true;label.textContent='Choose a valid image';toast(e.message,true);}};
 form.addEventListener('input',invalidate);
 $('ugcExample').onclick=async()=>{if(working)return;const button=$('ugcExample');button.disabled=true;try{
 const reply=await fetch('/assets/ugc-sample.json');if(!reply.ok)throw Error('Example is unavailable.');
 const example=await reply.json(),file=new File([await (await fetch(example.images.product)).blob()],'example-olive-tumbler.jpg',{type:'image/jpeg'});if(!form.isConnected)return;
 const dt=new DataTransfer();dt.items.add(file);$('ugcProduct').files=dt.files;$('ugcModel').value='';$('ugcConsentWrap').hidden=true;form.elements.consent.checked=false;form.elements.modelPlacement.value='firstTwo';
 for(const [key,value] of Object.entries({product:example.brief.product,benefit:example.brief.benefit,cta:example.brief.cta,style:example.brief.style,audience:'Daily commuters'}))form.elements[key].value=value;
 invalidate();await thumbs('ugcProduct',$('ugcProduct'));await thumbs('ugcModel',$('ugcModel'));toast('Fictional example loaded. Build a storyboard.');return true;
 }catch(e){toast(e.message,true);}finally{button.disabled=false;}};
 const removePhoto=role=>{
  if(working)return;const input=$(role);input.value='';
  if(role==='ugcModel'){$('ugcConsentWrap').hidden=true;form.elements.consent.checked=false;}
  invalidate();thumbs(role,input);
 };
 $('ugcClearProduct').onclick=()=>removePhoto('ugcProduct');
 $('ugcClearModel').onclick=()=>removePhoto('ugcModel');
 $('ugcProduct').addEventListener('change',()=>thumbs('ugcProduct',$('ugcProduct')));
 $('ugcModel').addEventListener('change',()=>{const f=$('ugcModel');$('ugcConsentWrap').hidden=!f.files.length;form.elements.consent.checked=false;thumbs('ugcModel',f);});
 async function health(){try{const r=await fetch('/api/ugc/health',{cache:'no-store'});const d=await r.json();configured=r.ok&&d.configured===true;}catch{configured=false;}
  if(!$('ugcConnection'))return;$('ugcConnection').textContent=configured?'Local GPU worker configured. A render may take several minutes.':'Local GPU worker is not connected. Use the Hugging Face option above.';$('ugcRun').disabled=!configured;}
 $('ugcPlan').addEventListener('input',()=>{clearVoice();clearOutput();refreshControls();$('ugcResultNote').textContent='Narration changed. Assemble the matching version before saving.';});
 const readLines=()=>[...$('ugcPlan').querySelectorAll('textarea')].map(e=>e.value);
 const currentJob=()=>{if(!built)throw Error('Build the storyboard first.');return validateJob({...built.job,scenes:makePlan(built.job.brief,readLines())});};
 form.onsubmit=async event=>{event.preventDefault();if(working)return;try{const rev=++revision,v=Object.fromEntries(new FormData(form));ensureClient(v.clientId);const model=$('ugcModel').files[0],brief=makeBrief(v,!!model);
  $('hfConsent').checked=false;clearClips();clearVoice();clearCombined();const productFile=$('ugcProduct').files[0];const product=await imageData(productFile),modelData=model?await imageData(model):null;if(revision!==rev)return;const scenes=makePlan(brief);built={clientId:v.clientId,job:{kind:'growthops-ugc',version:1,brief,scenes,images:{product,...(modelData?{model:modelData}:{})}}};saved=false;result=null;if(url)URL.revokeObjectURL(url);url=null;$('ugcVideo').removeAttribute('src');$('ugcVideo').load();$('ugcResult').value='';$('ugcResultNote').textContent='Review the real scene motion, product accuracy and model likeness before approval. Narration is off-camera, not lip-synced.';$('ugcProgress').value=0;$('ugcVideo').hidden=true;$('ugcEmpty').hidden=false;$('ugcDownload').disabled=true;if($('ugcVault'))$('ugcVault').disabled=true;$('ugcSave').disabled=true;
  $('ugcPlan').innerHTML=scenes.map((s,i)=>`<article class="ugc-scene"><div class="ugc-scene-head"><span class="ugc-num">${i+1}</span><strong>${s.name}</strong><small>${i*5}–${(i+1)*5}s</small></div><p>${esc(s.description)}</p><small class="ugc-ref">${s.refs.includes('model')?'Product + model references':'Product reference'}</small><label>Voiceover & caption<textarea rows="2" maxlength="90" aria-label="${s.name} narration">${esc(s.narration)}</textarea></label></article>`).join('');
  $('hfCombined').hidden=!model;$('hfProvider').value='fast';updateEditor();updateProvider();$('ugcControls').hidden=false;paintShots();$('ugcState').textContent='Storyboard ready';$('ugcStatus').textContent='Review the four narration lines before rendering.';await health();toast('Storyboard ready');
 }catch(e){toast(e.message,true);}};
 $('ugcExport').onclick=()=>{try{const job=currentJob();download(new Blob([JSON.stringify(job)],{type:'application/json'}),'growthops-ugc-job.json');$('ugcStatus').textContent='Job exported. Render it in your chosen GPU environment.';toast('GPU job downloaded');}catch(e){toast(e.message,true);}};
 function updateEditor(){const editor=HF_EDIT_PROVIDERS[$('hfEditProvider').value];$('hfEditConsent').checked=false;$('hfEditConsentText').textContent='Authorize sending both photos and prompt to the public '+editor.repo+' Space'+($('hfEditProvider').value==='flux'?' (including its provider moderation)':'')+'. Free quota only; no confidential photos.';$('hfEditLink').href=editor.page;}
 $('hfEditProvider').onchange=updateEditor;
 function updateProvider(){const provider=HF_PROVIDERS[$('hfProvider').value];$('hfConsent').checked=false;$('hfConsentText').textContent='I authorize sending reference images and prompts to the public Hugging Face Space '+provider.repo+'. No confidential assets. Use only a free account.';$('hfProviderLink').href=provider.page;}
 $('hfProvider').onchange=updateProvider;
 function lock(on){working=on;$('quickAd').querySelectorAll('button,input').forEach(e=>e.disabled=on);$('creatorCut').querySelectorAll('button,input').forEach(e=>e.disabled=on);$('hfFinish').disabled=on;$('samplePresenter').disabled=on;$('sampleProduct').disabled=on;setBusy(on);form.querySelectorAll('input,textarea,select,button').forEach(e=>e.disabled=on);$('ugcClearProduct').disabled=on||!$('ugcProduct').files.length;$('ugcClearModel').disabled=on||!$('ugcModel').files.length;$('ugcPlan').querySelectorAll('textarea').forEach(e=>e.disabled=on);$('ugcExport').disabled=on;$('ugcRun').disabled=on||!configured;$('ugcResult').disabled=on;$('hfLength').disabled=on;$('hfCaptionOnly').disabled=on;$('hfEditProvider').disabled=on;$('hfProvider').disabled=on;$('hfQuality').disabled=on;$('hfToken').disabled=on;$('hfConsent').disabled=on;$('hfVoice').disabled=on;$('hfVoiceChoice').disabled=on;$('hfMakeVoice').disabled=on;$('hfCancelVoice').disabled=!voiceTask;$('hfVoiceDownload').disabled=on||!voiceBlob;$('hfEditConsent').disabled=on;$('hfMakeCombined').disabled=on;$('hfCopyCombined').disabled=on;$('hfCombinedFile').disabled=on;$('hfApproveCombined').disabled=on;$('hfStop').disabled=!controller;$('hfShots').querySelectorAll('button,input').forEach(e=>e.disabled=on);refreshControls();}
 async function show(blob,source,expected=undefined){hideExample();if(blob.size<100||blob.size>200_000_000)throw Error('Select a valid MP4 under 200 MB');const next=URL.createObjectURL(blob),vid=$('ugcVideo');try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error('Could not read video metadata'));},10000);function cleanup(){clearTimeout(timer);vid.removeEventListener('loadedmetadata',good);vid.removeEventListener('seeked',good);vid.removeEventListener('error',bad);}let seekingEnd=false;
  function good(){
   // Streaming MediaRecorder output can initially have an unknown duration.
   // Seek through the local blob to read its last timestamp before validating.
   if(!seekingEnd&&!Number.isFinite(vid.duration)){
    seekingEnd=true;
    vid.addEventListener('seeked',good,{once:true});
    vid.currentTime=1e6;
    return;
   }
   cleanup();
   const seconds=vid.duration;
   if(seekingEnd)vid.currentTime=0;
   if(!Number.isFinite(seconds)||!vid.videoWidth||vid.videoHeight<=vid.videoWidth||seconds<5.5||seconds>21||(expected!==undefined&&Math.abs(seconds-expected)>1)){
    reject(Error('Expected a vertical 6–20-second ad matching its selected timeline. Received '+vid.videoWidth+' × '+vid.videoHeight+' at '+seconds.toFixed(2)+' s.'));
   }else resolve();
  }
  function bad(){cleanup();reject(Error('Video could not be played. Import a valid MP4.'));}vid.addEventListener('loadedmetadata',good);vid.addEventListener('error',bad);vid.src=next;});}catch(e){URL.revokeObjectURL(next);if(url)vid.src=url;else vid.removeAttribute('src');throw e;}
  if(url)URL.revokeObjectURL(url);url=next;result=blob;quickApprovalDraft=null;saved=false;vid.hidden=false;$('ugcEmpty').hidden=true;$('ugcDownload').disabled=false;if($('ugcVault'))$('ugcVault').disabled=false;$('ugcSave').disabled=!built;$('ugcResultNote').textContent=source+' · '+Math.round(vid.duration)+' seconds · '+vid.videoWidth+' × '+vid.videoHeight+' · Review accuracy before use. Download or explicitly save to your private vault.'; }
 function paintShots(){
  clipUrls.forEach(x=>URL.revokeObjectURL(x));clipUrls=[];
  $('hfShots').innerHTML=clips.map((clip,i)=>{let u='';if(clip){u=URL.createObjectURL(clip);clipUrls.push(u);}return `<article class="hf-shot"><strong>${i+1}. ${SCENES[i].name}</strong><span class="tag">${clip?esc(clipSources[i])+' · '+clipMeta[i]?.duration.toFixed(1)+' s':'Pending'}</span>${clip?`<video controls playsinline preload="metadata" src="${u}"></video><button type="button" data-clip-download="${i}" class="button subtle">Download shot</button>`:''}<div class="controls"><button type="button" class="button subtle" data-clip-prompt="${i}">Copy prompt</button><label class="ugc-import">Import scene<input type="file" data-clip-file="${i}" accept="video/mp4,video/webm"></label></div></article>`;}).join('');
  refreshControls();
 }
 $('hfShots').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||working)return;try{if(b.dataset.clipPrompt!==undefined){await navigator.clipboard.writeText(shotPrompt(currentJob(),Number(b.dataset.clipPrompt)));toast('Scene prompt copied');}else if(b.dataset.clipDownload!==undefined){const i=Number(b.dataset.clipDownload);download(clips[i],`growthops-scene-${i+1}.${clips[i].type.includes('webm')?'webm':'mp4'}`);}}catch(err){toast(err.message,true);}});
 $('hfShots').addEventListener('change',async e=>{if(e.target.dataset.clipFile===undefined||working)return;const i=Number(e.target.dataset.clipFile),file=e.target.files[0],rev=revision;try{const meta=await inspectClip(file);if(rev!==revision)return;clipChanged();clips[i]=file;clipMeta[i]=meta;clipSources[i]='Imported · unverified';paintShots();toast('Scene imported');}catch(err){toast(err.message,true);}});
 $('hfStop').onclick=()=>{controller?.abort();$('ugcStatus').textContent='Stopped waiting. The external job may still use quota.';};
 $('hfQuality').onchange=paintShots;
 $('hfLength').onchange=()=>{clearVoice();clearOutput();if(mode()==='full')$('hfQuality').value='final';paintShots();};
 $('hfCaptionOnly').onchange=()=>{clearOutput();refreshControls();};
 async function generateScene(){if(working)return false;const provider=$('hfProvider').value,draft=$('hfQuality').value==='draft',i=next();if(i<0)return false;try{const job=currentJob();if(!$('hfConsent').checked)throw Error('Authorize the external reference upload first.');const usesCombined=provider==='fast'&&job.scenes[i].refs.includes('model');if(usesCombined&&(!combined||!$('hfApproveCombined').checked))throw Error('Create a combined reference with FLUX or Qwen and approve its accuracy first, import an authorized combined photo, or use direct VACE.');const token=$('hfToken').value.trim();controller=new AbortController();lock(true);$('ugcState').textContent='Generating scene '+(i+1);const timer=setTimeout(()=>controller?.abort(),300000);try{const clip=await renderHostedShot(job,i,token,msg=>{$('ugcStatus').textContent=msg;},{signal:controller.signal,draft,provider,combinedReference:usesCombined?combined:null});const meta=await inspectClip(clip);clipChanged();clips[i]=clip;clipMeta[i]=meta;clipSources[i]=HF_PROVIDERS[provider].label+(usesCombined?' · combined reference':'')+(draft?' · draft':' · hosted');$('ugcProgress').value=25*clips.filter(Boolean).length;$('ugcState').textContent='Scene '+(i+1)+' ready';$('ugcStatus').textContent='Review generated motion before continuing.';toast('Scene generated');return true;}finally{clearTimeout(timer);} }catch(err){$('ugcState').textContent='Scene pending';$('ugcStatus').textContent=err.name==='AbortError'?'Stopped or timed out; completed clips retained.':err.message;toast($('ugcStatus').textContent,true);return false;}finally{controller=null;lock(false);paintShots();}}
 $('hfNext').onclick=generateScene;
 $('hfBatch').onclick=async()=>{if(working)return;for(let n=0;n<4&&next()>=0;n++){if(!await generateScene())break;}};
 function invalidateReferenceShots(){for(let i=0;i<2;i++){if(clipSources[i]?.includes('combined reference')){clips[i]=null;clipSources[i]=null;clipMeta[i]=null;}}clipChanged();$('hfConsent').checked=false;paintShots();}
 async function setCombined(file,source){const data=await imageData(file);if(!form.isConnected)return;invalidateReferenceShots();combined=data;$('hfCombinedThumb').src=data;$('hfCombinedThumb').hidden=false;$('hfApproveWrap').hidden=false;$('hfApproveCombined').checked=false;$('hfCombinedStatus').textContent=source+' · inspect the photo before approving.';}
 $('hfCopyCombined').onclick=async()=>{try{await navigator.clipboard.writeText(compositePrompt(currentJob()));toast('Combined image prompt copied');}catch(e){toast(e.message,true);}};
 $('hfCombinedFile').onchange=async()=>{if(working)return;try{const f=$('hfCombinedFile').files[0];if(f)await setCombined(f,'Imported reference');}catch(e){toast(e.message,true);}};
 $('hfApproveCombined').onchange=()=>{if(!$('hfApproveCombined').checked)invalidateReferenceShots();else{$('hfProvider').value='fast';updateProvider();$('hfCombinedStatus').textContent='Reviewed reference ready. Authorize Wan 2.2 transfer to animate it.';}};
 $('hfMakeCombined').onclick=async()=>{if(working)return;try{const job=currentJob();if(!$('hfEditConsent').checked)throw Error('Authorize the two-photo transfer to the selected image model first.');const editor=$('hfEditProvider').value;controller=new AbortController();lock(true);const timer=setTimeout(()=>controller?.abort(),300000);try{const blob=await renderCombinedReference(job,$('hfToken').value.trim(),msg=>{$('hfCombinedStatus').textContent=msg;},{signal:controller.signal,provider:editor});await setCombined(new File([blob],'combined-reference.jpg',{type:blob.type}),HF_EDIT_PROVIDERS[editor].label+' AI-generated reference');toast('Combined photo ready for review');}finally{clearTimeout(timer);}}catch(e){$('hfCombinedStatus').textContent=e.name==='AbortError'?'Stopped or timed out; import a combined photo instead.':e.message;toast($('hfCombinedStatus').textContent,true);}finally{controller=null;lock(false);}};
 $('hfVoiceChoice').onchange=()=>{clearVoice();clearOutput();refreshControls();};
 $('hfVoice').onchange=()=>{if($('hfVoice').files.length){voiceBlob=null;if(voiceUrl)URL.revokeObjectURL(voiceUrl);voiceUrl=URL.createObjectURL($('hfVoice').files[0]);$('hfVoicePreview').src=voiceUrl;$('hfVoicePreview').hidden=false;$('hfVoiceDownload').disabled=true;$('hfVoiceStatus').textContent='Imported voice track selected. Review it before assembly.';clearOutput();refreshControls();}};
 $('hfMakeVoice').onclick=async()=>{if(working)return;try{const job=currentJob(),durations=schedule();clearVoice();clearOutput();voiceTask=startNarration(job.scenes.map(s=>s.narration),$('hfVoiceChoice').value,msg=>{$('hfVoiceStatus').textContent=msg;},undefined,durations);lock(true);const blob=await voiceTask.promise;if(!form.isConnected)return;voiceBlob=blob;voiceUrl=URL.createObjectURL(blob);$('hfVoicePreview').src=voiceUrl;$('hfVoicePreview').hidden=false;$('hfVoiceStatus').textContent=timelineLength(durations)+'-second scene-aligned AI narration ready. Preview, download, or assemble.';toast('Narration ready');}catch(e){$('hfVoiceStatus').textContent=e.message;toast(e.message,true);}finally{voiceTask=null;lock(false);}};
 $('hfCancelVoice').onclick=()=>voiceTask?.cancel();
 $('hfVoiceDownload').onclick=()=>{if(voiceBlob)download(voiceBlob,'growthops-narration.wav');};
 $('hfCompose').onclick=async()=>{if(working||!complete()||!haveVoice())return;try{const job=currentJob(),durations=schedule();lock(true);$('ugcState').textContent='Assembling';const voice=$('hfCaptionOnly').checked?null:($('hfVoice').files[0]||voiceBlob);const blob=await composeHostedAd(clips,job.scenes.map(s=>s.narration),voice,p=>{$('ugcProgress').value=p*100;},durations);await show(blob,(clipSources.every(x=>x?.startsWith('Wan '))?'Hugging Face generated scenes':'Mixed / imported scenes')+(voice?(voice==voiceBlob?' · local Kokoro narration':' · supplied narration'):' · captions only'),timelineLength(durations));$('ugcState').textContent='Ad ready';$('ugcStatus').textContent='Review the full ad and download it.';await log('UGC assembly','Success','Four moving scenes assembled locally; '+(voice?(voice===voiceBlob?'local Kokoro voiceover':'supplied voiceover'):'caption-only'));toast('Ad ready for review');return true;}catch(err){$('ugcState').textContent='Assembly incomplete';$('ugcStatus').textContent=err.message;toast(err.message,true);}finally{lock(false);}};
 $('hfFinish').onclick=async()=>{
  if(working)return;
  const note=$('hfFinishNote');
  note.textContent='Preparing your ad…';
  try{
   const job=currentJob();
   const outcome=await finishAd({
    needsReference:()=>!complete()&&$('hfProvider').value==='fast'&&!$('hfApproveCombined').checked&&job.scenes.some((s,i)=>s.refs.includes('model')&&(!clips[i]||(mode()==='full'&&clipMeta[i]?.duration<4.8))),
    hasReference:()=>!!combined,createReference:()=>$('hfMakeCombined').onclick(),
    ready:complete,scene:generateScene,hasAudio:haveVoice,voice:()=>$('hfMakeVoice').onclick(),assemble:()=>$('hfCompose').onclick()
   });
   note.textContent=({'review-reference':'Review the presenter photo above, approve it and authorize video generation. Select Create complete ad again.',
    'reference-failed':$('hfCombinedStatus').textContent,'voice-failed':$('hfVoiceStatus').textContent,
    'scene-failed':$('ugcStatus').textContent,'assembly-failed':$('ugcStatus').textContent,
    complete:'Ad ready. Watch the preview before saving.'})[outcome]||'Check scene lengths and resume.';
   if(outcome==='review-reference')$('hfCombinedThumb').scrollIntoView({block:'center'});
  }catch(e){note.textContent=e.message;}
 };
 $('assembleExample').onclick=async()=>{
  if(working)return;
  if((built||result||$('ugcProduct').files.length||$('ugcModel').files.length||form.elements.product.value||form.elements.benefit.value)&&
    !confirm('Replace the current brief, photos and unsaved clips with the fictional tumbler example?'))return;
  try{
   if(!await $('ugcExample').onclick())return;
   await form.onsubmit({preventDefault(){}});
   if(!built||!form.isConnected)return;
   lock(true);$('hfCaptionOnly').checked=false;$('hfLength').value='full';$('hfQuality').value='final';
   $('ugcState').textContent='Loading example';$('hfFinishNote').textContent='Loading four existing Wan clips and recorded Kokoro narration…';
   const file=async name=>{const r=await fetch('/assets/assembly/'+name);if(!r.ok)throw Error('Sample asset unavailable');return r.blob();};
   const media=await Promise.all(['hook-authenticated','demonstration','benefit','cta'].map(name=>file('wan22-final-'+name+'.mp4')));
   const metadata=await Promise.all(media.map(inspectClip));
   const voice=await file('growthops-kokoro-narration.flac');
   clips=media;clipMeta=metadata;clipSources=media.map(()=> 'Sample · Wan 2.2');paintShots();
   const dt=new DataTransfer();dt.items.add(new File([voice],'example.flac',{type:'audio/flac'}));
   $('hfVoice').files=dt.files;$('hfVoice').onchange();
   lock(false);$('hfFinishNote').textContent='Assembling a 20-second example. Keep this tab visible.';
   await $('hfFinish').onclick();
   if(result)$('ugcResultNote').textContent='Example assembled here from four prerecorded Wan scenes and a Kokoro voice track. No new GPU generation.';
  }catch(e){$('ugcState').textContent='Sample incomplete';$('hfFinishNote').textContent=e.message;toast(e.message,true);}
  finally{if(form.isConnected)lock(false);}
 };
 $('ugcRun').onclick=async()=>{if(working||!configured)return;try{const job=currentJob();lock(true);$('ugcState').textContent='Generating';const r=await fetch('/api/ugc/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(job)}),start=await r.json();if(!r.ok)throw Error(start.error||'Could not start render');
  for(let n=0;n<2880;n++){await new Promise(r=>setTimeout(r,5000));const response=await fetch('/api/ugc/jobs/'+encodeURIComponent(start.id),{cache:'no-store'}),j=await response.json();if(!response.ok||j.status==='failed')throw Error(j.message||j.error||'Render failed');$('ugcProgress').value=j.progress;$('ugcStatus').textContent=j.message;if(j.status==='completed'){const resultResponse=await fetch('/api/ugc/jobs/'+encodeURIComponent(start.id)+'/video');if(!resultResponse.ok)throw Error('Could not retrieve result');await show(await resultResponse.blob(),'AI worker output',20);await log('UGC AI video','Success','4 reference-to-video scenes rendered with narration and captions');$('ugcState').textContent='Video ready';toast('Real AI video ready for review');return;}}
 throw Error('Render exceeded polling window; check local worker.');
 }catch(e){$('ugcState').textContent='Render not complete';$('ugcStatus').textContent=e.message;toast(e.message,true);}finally{lock(false);}};
 $('ugcResult').onchange=async()=>{if(working)return;try{const file=$('ugcResult').files[0];if(!file)return;if(!/^video\/(mp4|webm)$/.test(file.type)&&! /\.(mp4|webm)$/i.test(file.name))throw Error('Choose MP4 or WebM');await show(file,'User-imported MP4 (generation not verified)');$('ugcState').textContent='Video imported';toast('MP4 ready to review');}catch(e){toast(e.message,true);}};
 if($('ugcVault'))$('ugcVault').onclick=async()=>{if(!result||working||!storeMedia)return;const b=$('ugcVault');b.disabled=true;try{await storeMedia(result,(quickApprovalDraft?.title||built?.job?.brief?.product||'growthops-ad')+'.'+(result.type.includes('webm')?'webm':'mp4'));}catch(e){toast(e.message,true);}finally{b.disabled=false;}};
 $('ugcDownload').onclick=()=>{if(result)download(result,'growthops-ugc-ad.'+(result.type.includes('webm')?'webm':'mp4'));};
 $('ugcSave').onclick=async()=>{if((!built&&!quickApprovalDraft)||!result||saved||working)return;try{if(quickApprovalDraft)await save(quickApprovalDraft);else{const j=currentJob();await save({clientId:built.clientId,title:j.brief.product+' — UGC-style ad',format:'Vertical video',hook:j.scenes[0].narration,body:j.scenes[1].narration+' / '+j.scenes[2].narration,cta:j.scenes[3].narration});}saved=true;$('ugcSave').disabled=true;toast('Brief saved to approval queue. Video is still local; retain the downloaded MP4.');}catch(e){toast(e.message,true);}};
 bindCut({form,lock,show});
 const quick=bindQuickAd({form,lock,show,ensureClient,onGenerated:draft=>{
  quickApprovalDraft=draft;$('ugcState').textContent='Quick ad ready';$('ugcSave').disabled=false;
 }});
 // Dispose local object URLs when leaving the Studio.
 const observer=new MutationObserver(()=>{if(!form.isConnected){observer.disconnect();quick.dispose();controller?.abort();voiceTask?.cancel();if(voiceUrl)URL.revokeObjectURL(voiceUrl);clearClips();if(url)URL.revokeObjectURL(url);}});observer.observe(document.getElementById('content'),{childList:true});
}
