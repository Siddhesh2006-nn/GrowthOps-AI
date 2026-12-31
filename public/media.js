import {config} from './config.js';
const bucket='growthops-private-media',max=20*1024*1024;
export const mediaTypes=Object.freeze({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'});
export function mediaObjectName(file,name){
 const mime=String(file?.type??'').split(';')[0].toLowerCase(),ext=Object.hasOwn(mediaTypes,mime)?mediaTypes[mime]:null;
 if(!ext||!Number.isFinite(file?.size)||file.size<100||file.size>max)throw Error('Choose an image (JPG, PNG, WebP) or a video (MP4, WebM) up to 20 MB.');
 const title=String(name??file.name??'creative').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90)||'creative';
 return {name:crypto.randomUUID()+'-'+title+'.'+ext,mime};
}
export function mediaDisplay(name){return String(name).replace(/^[a-f0-9-]{36}-/i,'');}
export function mediaPath(uid,name){
 if(!/^[0-9a-f-]{36}$/i.test(uid)||!/^[-a-zA-Z0-9_]{1,130}\.(jpe?g|png|webp|mp4|webm)$/i.test(name)||name.includes('..'))throw Error('Invalid media identifier');
 return uid+'/'+name;
}
async function storageFetch(cloud,path,opts={}){
 const session=cloud.session;if(!session?.user?.id)throw Error('Sign in to your private workspace.');
 const r=await fetch(config.url+'/storage/v1/'+path,{...opts,headers:{apikey:config.key,Authorization:'Bearer '+session.access_token,...opts.headers},redirect:'error',signal:AbortSignal.timeout(60000)});
 if(!r.ok){let e;try{e=await r.json();}catch{}throw Error(e?.message||e?.error||'Private media request failed ('+r.status+')');}
 if(cloud.session?.user.id!==session.user.id)throw Error('Workspace changed during request.');
 return r;
}
function identity(cloud){const id=cloud.session?.user?.id;if(!id)throw Error('Sign in to your private workspace.');return id;}
export async function uploadMedia(cloud,blob,name){
 const id=identity(cloud),f=mediaObjectName(blob,name),path=mediaPath(id,f.name);
 await storageFetch(cloud,'object/'+bucket+'/'+path,{method:'POST',headers:{'Content-Type':f.mime,'x-upsert':'false','Cache-Control':'no-store'},body:blob});return f.name;
}
export async function listMedia(cloud){
 const id=identity(cloud),r=await storageFetch(cloud,'object/list/'+bucket,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefix:id,limit:100,offset:0,sortBy:{column:'created_at',order:'desc'}})});
 const data=await r.json();if(!Array.isArray(data))throw Error('Invalid media listing');
 return data.filter(f=>f.id&&typeof f.name==='string'&&/^[a-f0-9-]{36}-/i.test(f.name)).map(f=>({name:f.name,createdAt:f.created_at,size:f.metadata?.size??0,mime:f.metadata?.mimetype??''}));
}
export async function fetchMedia(cloud,name){const id=identity(cloud),r=await storageFetch(cloud,'object/authenticated/'+bucket+'/'+mediaPath(id,name));const blob=await r.blob();if(identity(cloud)!==id)throw Error('Workspace changed during download.');if(!Object.hasOwn(mediaTypes,blob.type.split(';')[0]))throw Error('Unsupported media response');return blob;}
export async function removeMedia(cloud,name){const id=identity(cloud);await storageFetch(cloud,'object/'+bucket,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:[mediaPath(id,name)]})});}
