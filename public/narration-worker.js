// Local inference, pinned upstream browser build. Audio stays within this worker.
import {validateNarration} from './narration.js';
import {validateTimeline,FULL_TIMELINE} from './ugc-timing.js';
const source='https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
const model='onnx-community/Kokoro-82M-v1.0-ONNX';
const status=message=>postMessage({kind:'progress',message});
self.onmessage=async({data})=>{
 try{
  const lines=validateNarration(data.lines,data.voice),durations=validateTimeline(data.durations??FULL_TIMELINE);
  status('Loading Kokoro speech model (first use downloads model weights)…');
  const {KokoroTTS}=await import(source);
  const tts=await KokoroTTS.from_pretrained(model,{dtype:'q8',device:'wasm',progress_callback:p=>{if(p.status==='progress'&&Number.isFinite(p.progress))status('Downloading speech model · '+Math.round(Math.min(100,p.progress))+'%');}});
  const parts=[];
  for(let i=0;i<4;i++){
   status('Generating narration '+(i+1)+' of 4…');
   let audio=await tts.generate(lines[i],{voice:data.voice,speed:1.04});
   let rate=Number(audio.sampling_rate),samples=new Float32Array(audio.audio);
   if(samples.length/rate>durations[i]-.35){
    const speed=Math.min(1.35,1.04*(samples.length/rate)/(durations[i]-.45));
    audio=await tts.generate(lines[i],{voice:data.voice,speed});
    rate=Number(audio.sampling_rate);samples=new Float32Array(audio.audio);
   }
   parts.push({samples,rate});
  }
  postMessage({kind:'result',parts},parts.map(p=>p.samples.buffer));
 }catch(e){postMessage({kind:'error',message:'Local Kokoro voice generation failed. Check the browser network/model availability, or import an audio file. '+(e?.message||'').replace(/https?:\/\/\S+/g,'[link]').slice(0,140)});}
};
