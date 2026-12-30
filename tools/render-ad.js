import {spawnSync} from 'node:child_process';import {mkdtempSync,writeFileSync,rmSync,statSync} from 'node:fs';import {tmpdir} from 'node:os';import {resolve,join} from 'node:path';import {adScript} from '../public/engine.js';
const [image,output,product,benefit,cta='Learn more']=process.argv.slice(2);
if(!image||!output||!product||!benefit){console.error('Usage: npm run render -- product.jpg output.mp4 "Product" "Verified benefit" "CTA"');process.exit(1);}
if(statSync(image).size>12000000)throw Error('Image too large');
const script=adScript({product,benefit,cta}),dir=mkdtempSync(join(tmpdir(),'growthops-'));
try{
 const wrap=(s,n=23)=>{let out=[],line='';for(const w of s.split(/\s+/)){if(line&&(line+' '+w).length>n){out.push(line);line=w;}else line+=(line?' ':'')+w;}return [...out,line].join('\n');};
 const paths=['hook','body','cta'].map((k,i)=>{let p=join(dir,i+'.txt');writeFileSync(p,wrap(script[k]));return p;});
 let filter="scale=640:680:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:100+(680-ih)/2:color=0x173F35,setsar=1";
 for(let i=0;i<3;i++)filter+=",drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:textfile="+paths[i]+":expansion=none:fontsize=46:fontcolor=white:x=44:y=870:line_spacing=9:enable='between(t,"+(i*4)+","+(i*4+3.999)+")'";
 filter+=",drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='Product showcase - template-generated':fontsize=22:fontcolor=0xB6E8CD:x=44:y=1205";
 const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-loop','1','-i',resolve(image),'-vf',filter,'-t','12','-r','24','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart','-an',resolve(output)],{stdio:'inherit'});
 if(r.status!==0)throw Error('FFmpeg failed');console.log('Created '+resolve(output));
}finally{rmSync(dir,{recursive:true,force:true});}
