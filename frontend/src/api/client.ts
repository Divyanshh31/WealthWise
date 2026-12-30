import createClient from 'openapi-fetch';
import type { ApiPaths, Grant, Problem } from './types';
import { handleLocalSandbox, isSandboxActive } from './localSandbox';
export class ApiError extends Error { constructor(public status:number,public problem:Problem){super(problem.detail||problem.code||`Request failed (${status})`)} }
let access:string|null=null,session:string|null=sessionStorage.getItem('ww-session'),expiry=0,renewal:Promise<Grant>|null=null;
let timer:number|undefined;
const listeners=new Set<()=>void>();
export const subscribe=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f)}};
const changed=()=>listeners.forEach(f=>f());
export const sessionState=()=>({session,access,expiry});
export function keep(grant:Grant){session=grant.sessionId;access=grant.accessToken;expiry=Date.now()+grant.expiresIn*1000;sessionStorage.setItem('ww-session',session);clearTimeout(timer);timer=window.setTimeout(()=>{changed();void renew().catch(clear)},Math.max(1000,grant.expiresIn*1000-60000));changed()}
export function clear(){clearTimeout(timer);access=null;session=null;expiry=0;sessionStorage.removeItem('ww-session');Object.keys(sessionStorage).filter(x=>x.startsWith('ww-draft:')||x.startsWith('ww-cache:')||x.startsWith('ww-queue:')).forEach(x=>sessionStorage.removeItem(x));changed()}
export async function renew():Promise<Grant>{
 if(renewal)return renewal;if(!session)throw new Error('No session');
 const expected=session;
 const rotate=async()=>{const res=await fetchAuthorized(new Request(new URL('/api/auth/refresh',window.location.origin),{method:'POST',headers:{'X-WW-Refresh':'1','X-WW-Session':expected},credentials:'same-origin'}));if(!res.ok||session!==expected)throw new Error('Session ended');const grant=await res.json() as Grant;if(grant.sessionId!==expected)throw new Error('Session changed');keep(grant);return grant};
 renewal=(navigator.locks?navigator.locks.request('ww-refresh',rotate):rotate()).finally(()=>renewal=null);return renewal
}
async function fetchAuthorized(req:Request):Promise<Response>{
 const target=new URL(req.url);
 const sandbox=isSandboxActive()&&target.pathname.startsWith('/api/');
 const registration=target.pathname==='/api/auth/register'&&req.method==='POST';
 if(sandbox&&req.headers.get('content-type')?.startsWith('multipart/form-data')){
  const form=await req.clone().formData().catch(()=>null);
  return handleLocalSandbox(target,req.method,form);
 }
 const rawBody=(sandbox||registration)&&req.method!=='GET'&&req.method!=='HEAD'?await req.clone().text().catch(()=>null):null;
 if(sandbox)return handleLocalSandbox(target,req.method,rawBody);
 const demoRegistration=registration&&JSON.parse(rawBody||'{}')?.demo===true;
 if(demoRegistration&&import.meta.env.MODE==='showcase')return handleLocalSandbox(target,req.method,rawBody);
 const original=req.clone();const send=(r:Request)=>{let h=new Headers(r.headers);if(access)h.set('Authorization','Bearer '+access);return fetch(new Request(r,{headers:h,credentials:'same-origin'}))};
 let res:Response;
 try{res=await send(req)}catch(error){if(demoRegistration)return handleLocalSandbox(target,req.method,rawBody);throw error}
 const ct=res.headers.get('content-type')||'';
 // Static hosts return HTML/empty 404 or 405 for /api/*; fall back cleanly to local browser sandbox.
 if(demoRegistration&&[404,405,500,502,503,504].includes(res.status)&&!ct.includes('json')){
  return handleLocalSandbox(target,req.method,rawBody);
 }
 if(res.status===401&&session&&!target.pathname.startsWith('/api/auth/')){try{await renew();res=await send(original)}catch{clear()}}return res
}
export const client=createClient<ApiPaths>({baseUrl:window.location.origin,fetch:fetchAuthorized});
export async function api<T>(path:string,method='GET',body?:unknown,headers?:HeadersInit):Promise<T>{
 const isForm=body instanceof FormData;let h=new Headers(headers);if(body!==undefined&&!isForm)h.set('Content-Type','application/json');
 const res=await fetchAuthorized(new Request(new URL(path,window.location.origin),{method,headers:h,body:body===undefined?undefined:isForm?body:JSON.stringify(body)}));
 if(!res.ok)throw new ApiError(res.status,await res.json().catch(()=>({})));if(res.status===204)return undefined as T;
 const text=await res.text();return text?JSON.parse(text) as T:undefined as T
}
export const authentic=()=>access!==null;
export async function login(body:{email:string;password:string;demo?:boolean},register:boolean){if(register)await api('/api/auth/register','POST',body);const grant=await api<Grant>('/api/auth/login','POST',{email:body.email,password:body.password});keep(grant);return grant}
export async function logout(){try{await api('/api/logout','POST')}finally{clear()}}
export function download(url:string,name:string){return fetchAuthorized(new Request(new URL(url,window.location.origin))).then(async r=>{if(!r.ok)throw new Error('Download failed');const href=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)})}



