export const SCENES=[
 {name:'Hook',description:'Stop the scroll with a natural, handheld opener.',duration:5},
 {name:'Demonstration',description:'Show the product up close in a real-life setting.',duration:5},
 {name:'Benefit',description:'Focus on the supplied product fact.',duration:5},
 {name:'Call to action',description:'Finish with a clear product hero shot.',duration:5}
];
export const STYLES=['Creator / lifestyle','Unboxing','Product demo','Cinematic product'];
const field=(value,label,max)=>{const s=String(value??'').trim();if(!s||s.length>max||/[\x00-\x1f\x7f]/.test(s))throw Error(label+' must be 1–'+max+' characters.');return s;};
const words=s=>s.trim().split(/\s+/).length;
export function makeBrief(v,hasModel=false){
 const product=field(v.product,'Product name',45),benefit=field(v.benefit,'Verified benefit',85),cta=field(v.cta,'Call to action',65);
 const audience=String(v.audience||'').trim().slice(0,70);
 const style=STYLES.includes(v.style)?v.style:STYLES[0];
 if(hasModel&&v.consent!==true&&v.consent!=='on')throw Error('Confirm you have permission to use the model image in commercial AI-generated content.');
 const hooks={'Creator / lifestyle':'Meet ','Unboxing':'Unbox ','Product demo':'Take a closer look at ','Cinematic product':'Discover '};
 const narration=[hooks[style]+product+'.','Here are the details.',benefit,cta];
 const modelPlacement=hasModel&&v.modelPlacement==='hook'?'hook':'firstTwo';
 return {product,benefit,cta,audience,style,hasModel,modelPlacement,consent:hasModel?true:false,narration};
}
export function makePlan(brief,lines=brief.narration){
 if(!Array.isArray(lines)||lines.length!==4)throw Error('Provide four voiceover lines.');
 return SCENES.map((s,i)=>{
  const narration=field(lines[i],s.name+' narration',90);
  if(words(narration)>14)throw Error(s.name+' narration is too long for five seconds (maximum 14 words).');
  return {...s,narration,refs:i<(brief.modelPlacement==='hook'?1:2)&&brief.hasModel?['product','model']:['product']};
 });
}
export function validateJob(job){
 if(job?.version!==1||job.kind!=='growthops-ugc')throw Error('Unsupported job package.');
 const hasModel=Boolean(job.images?.model);
 const b=makeBrief(job.brief||{},hasModel);
 const scenes=makePlan(b,job.scenes?.map(s=>s.narration));
 const images={};
 for(const role of hasModel?['product','model']:['product']){
  const v=job.images?.[role];
  if(typeof v!=='string'||v.length>14_000_000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error('Invalid '+role+' image.');
  images[role]=v;
 }
 return {kind:'growthops-ugc',version:1,brief:b,scenes,images};
}
export async function imageData(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12_000_000)throw Error('Choose a JPG, PNG or WebP (max 12 MB).');
 const img=await createImageBitmap(file);
 try {
  if(img.width*img.height>40_000_000)throw Error('Image dimensions are too large.');
  const scale=Math.min(1,1280/Math.max(img.width,img.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.92);
 } finally{img.close();}
}
