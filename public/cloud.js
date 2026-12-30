import {config} from './config.js';
export class Cloud {
 constructor(){this.session=null;this.version=0;}
 async request(path,{method='GET',body,headers={},auth=true}={}){const r=await fetch(config.url+path,{method,headers:{apikey:config.key,'Content-Type':'application/json',...(auth&&this.session?{Authorization:'Bearer '+this.session.access_token}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});const t=await r.text();let data;try{data=t?JSON.parse(t):null;}catch{data=null;}if(!r.ok)throw Error(data?.msg||data?.message||data?.error_description||'Cloud request failed ('+r.status+')');return data;}
 async signup(email,password){return this.request('/auth/v1/signup',{method:'POST',auth:false,body:{email,password}});}
 async login(email,password){const session=await this.request('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email,password}});if(!session.user?.email_confirmed_at)throw Error('Verify your email first');this.session=session;this.version=0;return session.user;}
 async load(){let rows=await this.request('/rest/v1/agency_workspaces?select=state,version');if(rows.length>1)throw Error('Unexpected workspace scope');this.version=rows[0]?.version??0;return rows[0]?.state??null;}
 async save(state){if(!this.session)throw Error('Sign in first');const id=this.session.user.id;if(!this.version){const rows=await this.request('/rest/v1/agency_workspaces',{method:'POST',headers:{Prefer:'return=representation'},body:{owner_id:id,state,version:1}});this.version=rows[0].version;return;}
 const next=this.version+1;const rows=await this.request('/rest/v1/agency_workspaces?owner_id=eq.'+encodeURIComponent(id)+'&version=eq.'+this.version,{method:'PATCH',headers:{Prefer:'return=representation'},body:{state,version:next,updated_at:new Date().toISOString()}});if(!rows.length)throw Error('Workspace changed in another tab. Sign in again to reload.');this.version=next;}
 async logout(){try{await this.request('/auth/v1/logout',{method:'POST'});}finally{this.session=null;this.version=0;}}
}
