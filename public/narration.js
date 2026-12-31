import {FULL_TIMELINE,validateTimeline,timelineLength,sceneOffsets} from './ugc-timing.js';
// Scene-aligned narration, with no speech truncation or server-side script upload.
export const VOICES=Object.freeze({af_heart:'American · warm female',af_bella:'American · energetic female',am_michael:'American · warm male',bf_emma:'British · female',bm_george:'British · male'});
export const RATE=24000;
export function validateNarration(lines,voice){
 if(!Object.hasOwn(VOICES,voice))throw Error('Choose a supported voice.');
 if(!Array.isArray(lines)||lines.length!==4||lines.some(x=>typeof x!=='string'||!x.trim()||x.length>90||x.trim().split(/\s+/).length>14))throw Error('Use four short narration lines, each no more than 14 words.');
 return lines.map(x=>x.trim());
}
export function encodeWav(samples,rate=RATE){
 if(!(samples instanceof Float32Array)||!Number.isInteger(rate)||rate<8000||rate>48000||samples.length===0)throw Error('Invalid PCM.');
 const out=new ArrayBuffer(44+samples.length*2),v=new DataView(out);
 const str=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
 str(0,'RIFF');v.setUint32(4,out.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++){const x=Number.isFinite(samples[i])?Math.max(-1,Math.min(1,samples[i])):0;v.setInt16(44+i*2,Math.round(x*(x<0?32768:32767)),true);}
 return out;
}
export function fitNarration(parts,rate=RATE,durations=FULL_TIMELINE){
 if(!Array.isArray(parts)||parts.length!==4)throw Error('Four speech clips required.');
 const timeline=sceneOffsets(durations),lead=Math.round(rate*.12),fade=Math.round(rate*.012),out=new Float32Array(Math.round(rate*timelineLength(durations)));
 for(let k=0;k<4;k++){
  const {samples,rate:sr}=parts[k]||{};
  if(!(samples instanceof Float32Array)||!samples.length||!Number.isInteger(sr)||sr<8000||sr>48000||!samples.some(s=>Math.abs(s)>.001))throw Error('Scene '+(k+1)+' returned no usable speech.');
  const length=Math.round(samples.length*rate/sr);
  const maxLength=Math.round(rate*(timeline[k].duration-.35));
  if(length>maxLength)throw Error('Scene '+(k+1)+' narration is too long. Shorten this line and regenerate. No words were cut.');
  const offset=Math.round(rate*timeline[k].start)+lead;
  for(let j=0;j<length;j++){const at=j*sr/rate,a=Math.min(samples.length-1,Math.floor(at)),b=Math.min(samples.length-1,a+1),s=samples[a]+(samples[b]-samples[a])*(at-a);const gain=Math.max(0,Math.min(1,j/fade,(length-1-j)/fade));out[offset+j]=s*gain;}
 }
 return encodeWav(out,rate);
}
export function startNarration(lines,voice,onStatus=()=>{},workerFactory=()=>new Worker(new URL('./narration-worker.js',import.meta.url),{type:'module'}),durations=FULL_TIMELINE){
 const clean=validateNarration(lines,voice),timeline=validateTimeline(durations);
 let worker,settled=false,timer,rejectPromise;
 const promise=new Promise((resolve,reject)=>{
  rejectPromise=reject;
  const finish=(err,value)=>{if(settled)return;settled=true;clearTimeout(timer);worker?.terminate();err?reject(err):resolve(value);};
  try{worker=workerFactory();timer=setTimeout(()=>finish(Error('Narration timed out. Try a shorter script or upload audio.')),300000);
  worker.onmessage=({data})=>{if(settled)return;if(data?.kind==='progress'){onStatus(String(data.message||'Generating voice…'));return;}if(data?.kind==='result'){try{const wav=fitNarration(data.parts,RATE,timeline);finish(null,new Blob([wav],{type:'audio/wav'}));}catch(e){finish(e);}}else if(data?.kind==='error')finish(Error(String(data.message||'Voice generation failed.')));};
  worker.onerror=()=>finish(Error('Could not load the local voice model. Check internet access or upload a narration file.'));
  worker.postMessage({lines:clean,voice,...(timeline.some(x=>x!==5)?{durations:timeline}:{})});}catch(e){finish(e);}
 });
 return {promise,cancel(){if(settled)return;settled=true;clearTimeout(timer);worker?.terminate();rejectPromise(Error('Narration cancelled.'));}};
}
