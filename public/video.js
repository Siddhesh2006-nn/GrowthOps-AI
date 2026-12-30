export async function imageFromFile(file){
 if(!file||file.size>12000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP image under 12 MB.');
 const image=await createImageBitmap(file);if(image.width*image.height>40000000){image.close();throw Error('Image dimensions are too large.');}return image;
}
const wrap=(ctx,text,max)=>{const lines=[];let line='';for(const w of text.split(/\s+/)){let candidate=line?line+' '+w:w;if(ctx.measureText(candidate).width>max&&line){lines.push(line);line=w;}else line=candidate;}return [...lines,line];};
export function paint(canvas,img,script,t){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;const scene=Math.min(2,Math.floor(t/4));const palette=['#172f29','#2b4540','#0d2421'];c.fillStyle=palette[scene];c.fillRect(0,0,w,h);
 const zoom=1+.07*((t%4)/4);const boxW=w-80,boxH=h*.53;const scale=Math.min(boxW/img.width,boxH/img.height)*zoom;const iw=img.width*scale,ih=img.height*scale;c.save();c.beginPath();c.roundRect(40,100,boxW,boxH,28);c.clip();c.fillStyle='#f6f3ec';c.fillRect(40,100,boxW,boxH);c.drawImage(img,(w-iw)/2,100+(boxH-ih)/2,iw,ih);c.restore();
 c.fillStyle='#b6e8cd';c.font='600 23px system-ui';c.fillText(['DISCOVER','PRODUCT HIGHLIGHT','EXPLORE'][scene],44,70);
 c.fillStyle='#fff';c.font='700 48px system-ui';const lines=wrap(c,[script.hook,script.body,script.cta][scene],w-88);let y=h*.69;for(const line of lines.slice(0,5)){c.fillText(line,44,y);y+=58;}
 c.fillStyle='#b6e8cd';c.font='500 22px system-ui';c.fillText('Product showcase · template-generated',44,h-45);
 c.fillStyle='#a3dfb7';c.fillRect(44,h-23,(w-88)*Math.min(1,t/12),5);
}
export async function renderVideo(canvas,img,script,onProgress=()=>{}){
 if(!window.MediaRecorder||!canvas.captureStream)throw Error('This browser cannot record video. Use Chrome/Edge or the local FFmpeg renderer.');
 const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'].find(x=>MediaRecorder.isTypeSupported(x));if(!type)throw Error('No supported recording format.');
 const stream=canvas.captureStream(24),chunks=[],rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2500000});
 return await new Promise((resolve,reject)=>{let raf=0,timer;const cleanup=()=>{cancelAnimationFrame(raf);clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());};rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>{cleanup();reject(Error('Video recording failed'));};rec.onstop=()=>{cleanup();if(!chunks.length)return reject(Error('Empty recording'));resolve(new Blob(chunks,{type}));};paint(canvas,img,script,0);rec.start(500);const start=performance.now();const tick=()=>{const t=Math.min(12,(performance.now()-start)/1000);paint(canvas,img,script,t);onProgress(t/12);if(t<12)raf=requestAnimationFrame(tick);else if(rec.state==='recording')rec.stop();};raf=requestAnimationFrame(tick);timer=setTimeout(()=>{if(rec.state==='recording')rec.stop();},15000);});
}
