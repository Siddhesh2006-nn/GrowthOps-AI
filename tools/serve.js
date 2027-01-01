import {ugcApi} from './ugc-api.js';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const base=resolve('public');const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.webm':'video/webm','.mp4':'video/mp4','.flac':'audio/flac'};
createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(await ugcApi(req,res,url))return;const path=resolve(base,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!path.startsWith(base+'/')){res.writeHead(403).end();return;}const bytes=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','X-Content-Type-Options':'nosniff'}).end(bytes);}catch{res.writeHead(404).end('Not found');}}).listen(process.env.PORT||3000,'127.0.0.1',()=>console.log('GrowthOps http://127.0.0.1:'+ (process.env.PORT||3000)));
