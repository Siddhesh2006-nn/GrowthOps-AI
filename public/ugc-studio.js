import {makeBrief,makePlan,validateJob,imageData,SCENES,STYLES} from './ugc.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
export function studioMarkup(clientOptions){
 return `<div class="ugc-grid">
 <section class="panel ugc-brief"><div class="panel-head"><h2>1. Ad brief & reference photos</h2><span class="tag">20 sec · 9:16</span></div>
 <form class="form" id="studioForm">
 <label>Client<select name="clientId" required>${clientOptions}</select></label>
 <div class="ugc-uploads">
 <label class="ugc-photo" for="ugcProduct"><strong>Product photo *</strong><img id="ugcProductThumb" alt="Product preview" hidden><span id="ugcProductLabel">Upload original product</span><input id="ugcProduct" type="file" accept="image/jpeg,image/png,image/webp" required></label>
 <label class="ugc-photo" for="ugcModel"><strong>Model photo (optional)</strong><img id="ugcModelThumb" alt="Model preview" hidden><span id="ugcModelLabel">Upload an authorized adult model</span><input id="ugcModel" type="file" accept="image/jpeg,image/png,image/webp"></label>
 </div>
 <div id="ugcConsentWrap" hidden><label class="ugc-check"><input type="checkbox" name="consent">I have permission to use this adult model's likeness in an AI-generated commercial ad.</label></div>
 <label>Product name<input name="product" maxlength="45" placeholder="e.g. Everyday travel mug" required></label>
 <label>Verified product benefit<textarea name="benefit" maxlength="85" placeholder="e.g. Double-wall stainless steel keeps the exterior comfortable" required></textarea></label>
 <div class="fields"><label>Target audience<input name="audience" maxlength="70" placeholder="e.g. Daily commuters"></label><label>Ad style<select name="style">${STYLES.map(s=>`<option>${s}</option>`).join('')}</select></label></div>
 <label>Call to action<input name="cta" maxlength="65" value="Explore the collection" required></label>
 <button type="submit" class="button">Build storyboard</button>
 <p class="muted">Photos stay in this browser until you intentionally export the job or run the local worker. Do not upload someone else's likeness without consent.</p>
 </form></section>
 <section class="panel ugc-review"><div class="panel-head"><h2>2. Storyboard & narration</h2><span id="ugcState" class="tag">Not started</span></div>
 <div id="ugcPlan" class="ugc-placeholder"><strong>Your four-shot reel</strong><p>Upload a product and optionally a model. Build the storyboard, edit the narration, then generate real motion with the configured AI worker.</p>
 <div class="ugc-schematic">${SCENES.map((s,i)=>`<div><span>0${i+1}</span><strong>${s.name}</strong><small>${s.duration}s</small></div>`).join('')}</div></div>
 <div id="ugcControls" hidden><p id="ugcConnection" class="ugc-notice" role="status">Checking worker availability…</p><div class="controls"><button id="ugcRun" class="button" type="button" disabled>Generate AI video</button><button id="ugcExport" class="button subtle" type="button">Download GPU job</button></div>
 <div class="controls"><a class="button subtle" href="https://github.com/Siddhesh2006-nn/GrowthOps-AI/blob/main/docs/UGC-STUDIO.md" target="_blank" rel="noopener noreferrer">GPU setup / free notebook guide</a><a class="button subtle" href="https://colab.research.google.com/github/Siddhesh2006-nn/GrowthOps-AI/blob/main/ugc/GrowthOps-Product-Ad.ipynb" target="_blank" rel="noopener noreferrer">Product-only Colab notebook</a></div>
 <progress id="ugcProgress" max="100" value="0" class="studio-progress"></progress><p class="muted" id="ugcStatus" role="status">Ready to export or render.</p></div>
 </section>
 <section class="panel ugc-output"><div class="panel-head"><h2>3. Preview final ad</h2><span class="tag">MP4</span></div>
 <div class="ugc-player"><video id="ugcVideo" controls playsinline hidden></video><div id="ugcEmpty"><div class="ugc-play">▶</div><strong>Finished ad appears here</strong><p>20 seconds · moving scenes · narrated · captions</p></div></div>
 <label class="ugc-import">Import finished MP4 from your GPU render<input type="file" accept="video/mp4" id="ugcResult"></label>
 <p id="ugcResultNote" class="muted">Review the real scene motion, product accuracy and model likeness before approval. Narration is off-camera, not lip-synced.</p>
 <div class="controls"><button type="button" id="ugcDownload" class="button" disabled>Download MP4</button><button type="button" id="ugcSave" class="button subtle" disabled>Save brief for approval</button></div>
 </section>
 </div>`;
}
export function bindStudio({ensureClient,log,save,download,toast,setBusy}){
 const form=$('studioForm');let built=null,result=null,url=null,working=false,configured=false,saved=false,revision=0;
 const invalidate=()=>{revision++;if(!built)return;built=null;$('ugcControls').hidden=true;$('ugcState').textContent='Brief changed';$('ugcPlan').innerHTML='<p class="muted">Build the updated storyboard to continue.</p>';$('ugcSave').disabled=true;$('ugcResultNote').textContent='Build the updated brief before saving an ad.';};
 const thumbs=async(role,el)=>{const file=el.files[0],thumb=$(role+'Thumb'),label=$(role+'Label');if(thumb.dataset.url)URL.revokeObjectURL(thumb.dataset.url);thumb.hidden=true;if(!file){label.textContent=role==='ugcModel'?'Upload an authorized adult model':'Upload original product';return;}try{const data=await imageData(file);if(el.files[0]!==file)return;thumb.src=data;thumb.hidden=false;label.textContent=file.name;}catch(e){el.value='';label.textContent='Choose a valid image';toast(e.message,true);}};
 form.addEventListener('input',invalidate);
 $('ugcProduct').addEventListener('change',()=>thumbs('ugcProduct',$('ugcProduct')));
 $('ugcModel').addEventListener('change',()=>{const f=$('ugcModel');$('ugcConsentWrap').hidden=!f.files.length;form.elements.consent.checked=false;thumbs('ugcModel',f);});
 async function health(){try{const r=await fetch('/api/ugc/health',{cache:'no-store'});const d=await r.json();configured=r.ok&&d.configured===true;}catch{configured=false;}
  if(!$('ugcConnection'))return;$('ugcConnection').textContent=configured?'Local GPU worker configured. A render may take several minutes.':'GPU worker not connected on this deployment. Export a job for a free GPU notebook or a local CUDA computer; import the completed MP4 here.';$('ugcRun').disabled=!configured;}
 $('ugcPlan').addEventListener('input',()=>{if(result){$('ugcSave').disabled=true;$('ugcResultNote').textContent='Narration changed. Render or import the matching version before saving.';result=null;$('ugcDownload').disabled=true;}});
 const readLines=()=>[...$('ugcPlan').querySelectorAll('textarea')].map(e=>e.value);
 const currentJob=()=>{if(!built)throw Error('Build the storyboard first.');return validateJob({...built.job,scenes:makePlan(built.job.brief,readLines())});};
 form.onsubmit=async event=>{event.preventDefault();if(working)return;try{const rev=++revision,v=Object.fromEntries(new FormData(form));ensureClient(v.clientId);const model=$('ugcModel').files[0],brief=makeBrief(v,!!model);
  const productFile=$('ugcProduct').files[0];const product=await imageData(productFile),modelData=model?await imageData(model):null;if(revision!==rev)return;const scenes=makePlan(brief);built={clientId:v.clientId,job:{kind:'growthops-ugc',version:1,brief,scenes,images:{product,...(modelData?{model:modelData}:{})}}};saved=false;result=null;if(url)URL.revokeObjectURL(url);url=null;$('ugcVideo').removeAttribute('src');$('ugcVideo').load();$('ugcResult').value='';$('ugcResultNote').textContent='Review the real scene motion, product accuracy and model likeness before approval. Narration is off-camera, not lip-synced.';$('ugcProgress').value=0;$('ugcVideo').hidden=true;$('ugcEmpty').hidden=false;$('ugcDownload').disabled=true;$('ugcSave').disabled=true;
  $('ugcPlan').innerHTML=scenes.map((s,i)=>`<article class="ugc-scene"><div class="ugc-scene-head"><span class="ugc-num">${i+1}</span><strong>${s.name}</strong><small>${i*5}–${(i+1)*5}s</small></div><p>${esc(s.description)}</p><small class="ugc-ref">${s.refs.includes('model')?'Product + model references':'Product reference'}</small><label>Voiceover & caption<textarea rows="2" maxlength="90" aria-label="${s.name} narration">${esc(s.narration)}</textarea></label></article>`).join('');
  $('ugcControls').hidden=false;$('ugcState').textContent='Storyboard ready';$('ugcStatus').textContent='Review the four narration lines before rendering.';await health();toast('Storyboard ready');
 }catch(e){toast(e.message,true);}};
 $('ugcExport').onclick=()=>{try{const job=currentJob();download(new Blob([JSON.stringify(job)],{type:'application/json'}),'growthops-ugc-job.json');$('ugcStatus').textContent='Job exported. Render it in your chosen GPU environment.';toast('GPU job downloaded');}catch(e){toast(e.message,true);}};
 function lock(on){working=on;setBusy(on);form.querySelectorAll('input,textarea,select,button').forEach(e=>e.disabled=on);$('ugcPlan').querySelectorAll('textarea').forEach(e=>e.disabled=on);$('ugcExport').disabled=on;$('ugcRun').disabled=on||!configured;$('ugcResult').disabled=on;}
 async function show(blob,source){if(blob.size<100||blob.size>200_000_000)throw Error('Select a valid MP4 under 200 MB');const next=URL.createObjectURL(blob),vid=$('ugcVideo');try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error('Could not read video metadata'));},10000);function cleanup(){clearTimeout(timer);vid.removeEventListener('loadedmetadata',good);vid.removeEventListener('error',bad);}function good(){cleanup();if(!vid.videoWidth||vid.videoHeight<=vid.videoWidth||vid.duration<19||vid.duration>21)reject(Error('Expected a vertical approximately 20-second video.'));else resolve();}function bad(){cleanup();reject(Error('Video could not be played. Import a valid MP4.'));}vid.addEventListener('loadedmetadata',good);vid.addEventListener('error',bad);vid.src=next;});}catch(e){URL.revokeObjectURL(next);if(url)vid.src=url;else vid.removeAttribute('src');throw e;}
  if(url)URL.revokeObjectURL(url);url=next;result=blob;saved=false;vid.hidden=false;$('ugcEmpty').hidden=true;$('ugcDownload').disabled=false;$('ugcSave').disabled=!built;$('ugcResultNote').textContent=source+' · '+Math.round(vid.duration)+' seconds · '+vid.videoWidth+' × '+vid.videoHeight+' · Review accuracy before use. Video bytes are not stored in the CRM.'; }
 $('ugcRun').onclick=async()=>{if(working||!configured)return;try{const job=currentJob();lock(true);$('ugcState').textContent='Generating';const r=await fetch('/api/ugc/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(job)}),start=await r.json();if(!r.ok)throw Error(start.error||'Could not start render');
  for(let n=0;n<2880;n++){await new Promise(r=>setTimeout(r,5000));const response=await fetch('/api/ugc/jobs/'+encodeURIComponent(start.id),{cache:'no-store'}),j=await response.json();if(!response.ok||j.status==='failed')throw Error(j.message||j.error||'Render failed');$('ugcProgress').value=j.progress;$('ugcStatus').textContent=j.message;if(j.status==='completed'){const resultResponse=await fetch('/api/ugc/jobs/'+encodeURIComponent(start.id)+'/video');if(!resultResponse.ok)throw Error('Could not retrieve result');await show(await resultResponse.blob(),'AI worker output');await log('UGC AI video','Success','4 reference-to-video scenes rendered with narration and captions');$('ugcState').textContent='Video ready';toast('Real AI video ready for review');return;}}
 throw Error('Render exceeded polling window; check local worker.');
 }catch(e){$('ugcState').textContent='Render not complete';$('ugcStatus').textContent=e.message;toast(e.message,true);}finally{lock(false);}};
 $('ugcResult').onchange=async()=>{if(working)return;try{const file=$('ugcResult').files[0];if(!file)return;if(file.type!=='video/mp4'&&!/\.mp4$/i.test(file.name))throw Error('Choose MP4');await show(file,'User-imported MP4 (generation not verified)');$('ugcState').textContent='Video imported';toast('MP4 ready to review');}catch(e){toast(e.message,true);}};
 $('ugcDownload').onclick=()=>{if(result)download(result,'growthops-ugc-ad.mp4');};
 $('ugcSave').onclick=async()=>{if(!built||!result||saved)return;try{const j=currentJob();await save({clientId:built.clientId,title:j.brief.product+' — UGC-style ad',format:'Vertical video',hook:j.scenes[0].narration,body:j.scenes[1].narration+' / '+j.scenes[2].narration,cta:j.scenes[3].narration});saved=true;$('ugcSave').disabled=true;toast('Brief saved to approval queue. Video is still local; retain the downloaded MP4.');}catch(e){toast(e.message,true);}};
 // Dispose local object URLs when leaving the Studio.
 const observer=new MutationObserver(()=>{if(!form.isConnected){observer.disconnect();if(url)URL.revokeObjectURL(url);}});observer.observe(document.getElementById('content'),{childList:true});
}
