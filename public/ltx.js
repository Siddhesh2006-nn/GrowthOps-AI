import {makeBrief,imageData} from './ugc.js';
import {demonstration} from './creator-cut.js';
import {renderLtx} from './hf-ugc.js';

export const quickAd=`<details class="panel creator-cut" id="quickAd">
 <summary><strong>Quick ad with voice</strong><span>LTX 2.5 · 6 seconds · Beta</span></summary>
 <div class="cut-grid">
 <div class="form">
 <h3>One shot, one spoken line</h3>
 <p>Fill in the brief below and choose a product photo. Add an authorized adult presenter for a speaking shot, or leave it blank for a product demo with voiceover. Skip the storyboard.</p>
 <label>Spoken line · up to 12 words<input id="ltxLine" maxlength="100" placeholder="Iced latte at home? Just add Dusk to iced milk."></label>
 <div class="controls"><button class="button subtle" type="button" id="ltxPreview">Preview prompt on device</button><button class="button subtle" type="button" id="ltxCopy" hidden>Copy prompt</button></div>
 <textarea id="ltxPrompt" rows="7" aria-label="Quick ad prompt" readonly hidden></textarea>
 <p>Prefer to run it manually? Copy the preview into the <a href="https://huggingface.co/spaces/hugging-apps/ltx25-multi-subject-reference" target="_blank" rel="noopener noreferrer">LTX Space ↗</a>. Add product first, optional presenter second. Choose portrait, 6s and 33 reference frames.</p>
 </div>
 <div class="form">
 <h3>Generate on Hugging Face</h3>
 <p>Try the shared guest queue without a token. If the free GPU is busy or unavailable, use your free account token or the manual Space. Review the label, likeness and audio before sharing.</p>
 <label>Optional read-only <a href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">Hugging Face token</a><input type="password" autocomplete="off" spellcheck="false" id="ltxToken" placeholder="Guest mode · tokens clear on use"></label>
 <label class="ugc-check"><input type="checkbox" id="ltxConsent">I have rights to these photos and authorize sending them and the prompt to the third-party LTX Space.</label>
 <div class="controls"><button class="button" type="button" id="ltxRun">Generate 6s ad with voice</button><button class="button subtle" type="button" hidden id="ltxStop">Stop waiting</button></div>
 <p role="status" aria-live="polite" id="ltxStatus"></p>
 </div></div></details>`;

export function quickPrompt(values,hasModel,line){
 const b=makeBrief(values,hasModel);
 const voice=String(line||'').trim().replace(/\s+/g,' ');
 if(!voice||voice.length>100||voice.split(' ').length>12)throw Error('Write a spoken line of 1–12 words.');
 return [
  'Image 1: '+b.product+'. Keep the original packaging, shape and label legible throughout.',
  hasModel?'Image 2: The authorized adult presenter. Keep the same face, clothing and hairstyle.':'',
  'One continuous six-second vertical phone ad. '+b.style+'. Warm window light, subtle camera movement. Product fact: '+b.benefit+'.',
  hasModel?'Medium close-up. Smile at the viewer, holding the product beside the face with the label facing camera. Speak directly to the lens with natural lip movement. Settle into a steady pose.':
  'Close-up, no faces. Keep the full product within the central frame. '+demonstration(b.product,b.benefit)+' Use an off-camera adult voice.',
  'Say exactly “'+voice+'” once, conversationally. Finish before the final frame. Quiet natural sounds. No other speech, music, subtitles or overlays.'
 ].filter(Boolean).join('\n');
}

export function quickApproval(values,hasModel,line){
 const brief=makeBrief(values,hasModel);
 const speech=String(line||'').trim().replace(/\s+/g,' ');
 quickPrompt(values,hasModel,speech);
 return {clientId:values.clientId,title:brief.product+' — Quick UGC ad',format:'Vertical video · 6s',hook:speech,body:brief.benefit+' | '+(hasModel?'Speaking presenter':'Product demo with voiceover')+' | Review video and product accuracy.',cta:brief.cta};
}

export function bindQuickAd({form,lock,show,ensureClient,onGenerated}){
 const el=id=>document.getElementById(id);
 const out=el('ltxPrompt'),copy=el('ltxCopy'),status=el('ltxStatus'),line=el('ltxLine'),consent=el('ltxConsent'),secret=el('ltxToken'),stop=el('ltxStop');
 let pending;
 function reset(){
  consent.checked=false;out.value='';out.hidden=true;copy.hidden=true;status.textContent='';
 }
 function prepare(){
  const product=el('ugcProduct').files[0],model=el('ugcModel').files[0];
  if(!product)throw Error('Choose a product photo in the brief below.');
  const values=Object.fromEntries(new FormData(form));
  const prompt=quickPrompt(values,!!model,line.value);
  out.value=prompt;out.hidden=false;copy.hidden=false;
  return {prompt,files:model?[product,model]:[product],presenterConsent:values.consent==='on',approval:quickApproval(values,!!model,line.value)};
 }
 line.oninput=reset;
 el('ltxPreview').onclick=()=>{
  try{prepare();out.focus();out.select();status.textContent='Prompt ready. Nothing uploaded.';}
  catch(e){status.textContent=e.message;}
 };
 copy.onclick=async()=>{
  try{if(out.hidden)return;await navigator.clipboard.writeText(out.value);status.textContent='Prompt copied. Nothing uploaded.';}
  catch{out.focus();out.select();status.textContent='Prompt selected. Use your device’s Copy command.';}
 };
 stop.onclick=()=>pending?.abort();
 el('ltxRun').onclick=async()=>{
  if(pending)return;
  let timer,stage='preparing photos';
  try{
   const {prompt,files,presenterConsent,approval}=prepare();
   ensureClient(approval.clientId);
   if(!consent.checked)throw Error('Authorize sending these photos and prompt first.');
   const token=secret.value.trim();secret.value='';
   pending=new AbortController();
   const signal=pending.signal;
   lock(true);stop.hidden=false;stop.disabled=false;
   timer=setTimeout(()=>pending?.abort(),480000);
   status.textContent='Preparing photos on device…';
   const references=await Promise.all(files.map(async f=>(await fetch(await imageData(f),{signal})).blob()));
   signal.throwIfAborted();
   const blob=await renderLtx({prompt,references,token,presenterConsent,authorized:consent.checked,signal,onStatus:m=>{stage=m;status.textContent=m;}});
   if(!form.isConnected||signal.aborted)return;
   await show(blob,'LTX 2.5 · '+(files.length===2?'Presenter':'Product'),6);
   if(!form.isConnected)return;
   onGenerated(approval);
   status.textContent='Ready. Play with sound and check the product before downloading.';
   el('ugcVideo').scrollIntoView({block:'center'});
  }catch(e){
   status.textContent=pending?.signal.aborted?'Stopped waiting. The remote job may still use quota.':e instanceof TypeError?'Connection lost during '+stage+' Check the Space before retrying.':e.message;
  }finally{
   clearTimeout(timer);
   if(pending){pending=null;stop.hidden=true;consent.checked=false;if(form.isConnected)lock(false);}
  }
 };
 return {reset,dispose:()=>{pending?.abort();secret.value='';}};
}
