import {api} from './client';
import type {Scope,Row,Page,Transaction,Dashboard} from './types';
export const params=(scope:Scope,extra:Record<string,string|number|undefined>={})=>{const p=new URLSearchParams({scope});for(const [k,v] of Object.entries(extra))if(v!==undefined&&v!=='')p.set(k,String(v));return p.toString()};
export const dashboard=(scope:Scope,month:string,period:number)=>api<Dashboard>('/api/v1/dashboard?'+params(scope,{month,period}));
export const list=<T,>(resource:string,scope:Scope)=>api<Row<T>[]>('/api/v1/'+resource+'?'+params(scope));
export const transactions=(scope:Scope,filters:Record<string,string|number|undefined>)=>api<Page<Transaction>>('/api/v1/transactions?'+params(scope,filters));
export const create=<T,>(resource:string,scope:Scope,data:T)=>api<Row<T>>('/api/v1/'+resource+'?'+params(scope),'POST',data);
export const update=<T,>(resource:string,scope:Scope,row:Row<T>,data:T)=>api<Row<T>>('/api/v1/'+resource+'/'+row.id+'?'+params(scope),'PUT',data,{'If-Match':String(row.version)});
export const remove=(resource:string,scope:Scope,id:string)=>api<void>('/api/v1/'+resource+'/'+id+'?'+params(scope),'DELETE');
export const move=<T,>(resource:string,scope:Scope,r:Row<T>)=>api<Row<T>>('/api/v1/'+resource+'/'+r.id+'/scope?'+params(scope),'PATCH',{scope:scope==='family'?'personal':'family'}, {'If-Match':String(r.version)});

