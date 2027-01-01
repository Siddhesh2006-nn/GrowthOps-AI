// Minimal seekable-by-time WebM for a short VP8 and Opus edit.
// Store explicit timestamps so wall-clock delays do not lengthen the output.
const bytes=(...n)=>Uint8Array.from(n);
function integer(n){
 if(!Number.isSafeInteger(n)||n<0||n>0xffffffff)throw Error('Invalid element integer');
 const arr=[n%256];while(n>=256){n=Math.floor(n/256);arr.unshift(n%256);}
 return bytes(...arr);
}
function size(n){
 if(n>=0x0fffffff)throw Error('Video exceeds the export limit.');
 const b=integer(0x10000000+n);return b;
}
const element=(id,...pieces)=>{
 const data=new Blob(pieces);
 return new Blob([integer(id),size(data.size),data]);
};
const number=(id,n)=>element(id,integer(n));
const string=(id,s)=>element(id,new TextEncoder().encode(s));
function real(id,value){
 const b=new DataView(new ArrayBuffer(8));b.setFloat64(0,value);return element(id,b.buffer);
}
export function muxWebm(chunks,seconds,channels){
 if(!chunks.some(c=>c.track===1&&c.key)||!chunks.some(c=>c.track===2))throw Error('Missing video or audio frames.');
 const ebml=element(0x1a45dfa3,number(0x4286,1),number(0x42f7,1),number(0x42f2,4),number(0x42f3,8),string(0x4282,'webm'),number(0x4287,4),number(0x4285,2));
 const info=element(0x1549a966,number(0x2ad7b1,1000000),real(0x4489,seconds*1000),string(0x4d80,'GrowthOps'),string(0x5741,'GrowthOps'));
 const video=element(0xae,number(0xd7,1),number(0x73c5,1),number(0x83,1),string(0x86,'V_VP8'),number(0x23e383,41666667),element(0xe0,number(0xb0,720),number(0xba,1280)));
 const audio=element(0xae,number(0xd7,2),number(0x73c5,2),number(0x83,2),string(0x86,'A_OPUS'),
  element(0x63a2,'OpusHead',bytes(1,channels,56,1,128,187,0,0,0,0,0)),number(0x56aa,6500000),number(0x56bb,80000000),
  element(0xe1,real(0xb5,48000),number(0x9f,channels)));
 const clusters=[];let start=0,blocks=[];
 for(const c of chunks.slice().sort((a,b)=>a.time-b.time||a.track-b.track)){
  if(c.track===1&&c.key&&blocks.length){clusters.push(element(0x1f43b675,number(0xe7,start),...blocks));blocks=[];start=c.time;}
  const delta=c.time-start;
  if(delta<0||delta>32767)throw Error('Invalid frame timestamp.');
  blocks.push(element(0xa3,bytes(128+c.track,delta>>8,delta&255,c.key?128:0),c.data));
 }
 clusters.push(element(0x1f43b675,number(0xe7,start),...blocks));
 return new Blob([ebml,element(0x18538067,info,element(0x1654ae6b,video,audio),...clusters)],{type:'video/webm'});
}

export async function encodeCut({v,file,ctx,img,cta,paint,progress,ac,total}){
 if(!window.VideoEncoder||!window.AudioEncoder||!window.AudioData||!window.VideoFrame)return null;
 const vc={codec:'vp8',width:720,height:1280,framerate:24,bitrate:3500000,latencyMode:'realtime'};
 const audioConfig={codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:128000};
 if(!(await VideoEncoder.isConfigSupported(vc)).supported||!(await AudioEncoder.isConfigSupported(audioConfig)).supported)return null;
 let sound;
 try{sound=await ac.decodeAudioData(await file.arrayBuffer());}catch{return null;}
 if(sound.sampleRate!==48000)return null;
 const chunks=[];let failed;
 const handler=track=>({error:e=>{failed=e;},output:chunk=>{
  const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
  chunks.push({track,time:Math.max(0,Math.round(chunk.timestamp/1000)),key:chunk.type==='key',data});
 }});
 const video=new VideoEncoder(handler(1)),audio=new AudioEncoder(handler(2));
 const count=Math.round(v.duration*24);
 try{
  video.configure(vc);audio.configure(audioConfig);
  const left=sound.getChannelData(0),right=sound.getChannelData(sound.numberOfChannels>1?1:0);
  for(let i=0;i<total*48000;i+=960){
   const data=new Float32Array(1920);data.set(left.subarray(i,i+960));data.set(right.subarray(i,i+960),960);
   const a=new AudioData({format:'f32-planar',sampleRate:48000,numberOfChannels:2,numberOfFrames:960,data,timestamp:Math.round(i*1e6/48000)});
   try{audio.encode(a);}finally{a.close();}
   if(audio.encodeQueueSize>50)await audio.flush();
  }
  await audio.flush();
  // Never race a playing element. Seek the paused local video to the exact
  // presentation timestamp and wait for decoded pixels before encoding.
  v.muted=true;v.pause();
  const seek=time=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>finish(Error('Source frame timed out. Try another clip.')),10000);
   const finish=error=>{
    clearTimeout(timer);v.onseeked=null;v.onerror=null;
    if(error)reject(error);else resolve();
   };
   v.onerror=()=>finish(Error('Video frame could not be read.'));
   v.onseeked=()=>finish();
   v.currentTime=time;
  });
  for(let i=0;i<count+48;i++){
   if(failed)throw failed;
   if(document.hidden)throw Error('Keep Creative Studio visible while exporting.');
   if(i<count){
    if(i>0)await seek(i/24);
    paint(ctx,v,v.videoWidth,v.videoHeight);
   }else{
    paint(ctx,img,img.width,img.height,cta.trim());
   }
   const frame=new VideoFrame(ctx.canvas,{timestamp:Math.round(i*1e6/24),duration:41667});
   try{video.encode(frame,{keyFrame:i%48===0||i===count});}finally{frame.close();}
   if(video.encodeQueueSize>12)await video.flush();
   if(i%6===0)progress(i/(count+48));
  }
  await video.flush();
  if(failed)throw failed;
  return {blob:muxWebm(chunks,total,2),total};
 }finally{
  if(video.state!=='closed')video.close();
  if(audio.state!=='closed')audio.close();
 }
}
