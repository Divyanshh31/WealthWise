import {useState} from 'react';
import type {Workspace} from '../pages/Layout';

export function vault(w:Workspace,feature:string){
 return ['ww-cache:studio',w.family.me,w.scope,w.scope==='family'?w.family.family:'',feature].join(':')
}
export function useStored<T>(key:string,fallback:T,storage:Storage=sessionStorage){
 const [state,setState]=useState<T>(()=>{try{return JSON.parse(storage.getItem(key)??'null')??fallback}catch{return fallback}});
 function save(next:T){setState(next);try{storage.setItem(key,JSON.stringify(next))}catch{ /* Private browsing can block storage. */ }}
 return [state,save] as const
}
