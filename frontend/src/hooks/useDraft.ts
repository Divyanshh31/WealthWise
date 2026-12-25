import {useEffect} from 'react';import type {UseFormReturn,FieldValues} from 'react-hook-form';import {sessionState} from '../api/client';
export function useDraft<T extends FieldValues,O extends FieldValues>(key:string,form:UseFormReturn<T,unknown,O>){const id='ww-draft:'+(sessionState().session||'anon')+':'+key;useEffect(()=>{const data=sessionStorage.getItem(id);if(data)try{form.reset(JSON.parse(data))}catch{};const sub=form.watch(value=>sessionStorage.setItem(id,JSON.stringify(value)));return()=>sub.unsubscribe()},[id,form]);return()=>sessionStorage.removeItem(id)}


