import {createContext,useContext,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {ApiError} from '../api/client';import {CheckDraw} from './motion';
export const fmt=(n:number|null|undefined,currency='INR',locale='en-IN')=>n==null?'—':new Intl.NumberFormat(locale,{style:'currency',currency,maximumFractionDigits:currency==='JPY'?0:2}).format(n);
export const Card=({title,children,className=''}:{title?:string;children:ReactNode;className?:string})=><section className={'card '+className}>{title&&<h2>{title}</h2>}{children}</section>;
export const Empty=({text='No records yet'}:{text?:string})=><p className="empty">{text}</p>;
export const Loading=()=> <div className="skeleton" role="status" aria-label="Loading">Loading…</div>;
export function ErrorText({error}:{error:unknown}){if(!error)return null;const text=error instanceof ApiError?error.message:error instanceof Error?error.message:String(error);return <p role="alert" className="error">{text}</p>}
type ToastTone='success'|'info';
type ToastEntry={id:number;message:string;tone:ToastTone};
const ToastContext=createContext<(s:string,tone?:ToastTone)=>void>(()=>{});
export const useToast=()=>useContext(ToastContext);
export function ToastProvider({children}:{children:ReactNode}){
 const [messages,setMessages]=useState<ToastEntry[]>([]),serial=useRef(0),timers=useRef(new Map<number,ReturnType<typeof setTimeout>>());
 const dismiss=(id:number)=>{const timer=timers.current.get(id);if(timer)clearTimeout(timer);timers.current.delete(id);setMessages(items=>items.filter(x=>x.id!==id))};
 useEffect(()=>()=>{for(const timer of timers.current.values())clearTimeout(timer);timers.current.clear()},[]);
 const push=(message:string,tone:ToastTone='success')=>{const id=++serial.current;setMessages(items=>[...items.slice(-3),{id,message,tone}]);timers.current.set(id,setTimeout(()=>dismiss(id),4600))};
 return <ToastContext.Provider value={push}>{children}<div className="toast-stack" aria-live="polite" aria-atomic="false">{messages.map(x=><div className={'toast-item '+x.tone} key={x.id} role="status">{x.tone==='success'?<CheckDraw/>:<span aria-hidden="true" className="info-symbol">i</span>}<span>{x.message}</span><button aria-label={'Dismiss '+x.message} onClick={()=>dismiss(x.id)}>x</button></div>)}</div></ToastContext.Provider>
}
export function Dialog({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){const root=useRef<HTMLDialogElement>(null),id=useId();useEffect(()=>{const el=root.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[]);return <dialog ref={root} aria-labelledby={id} onCancel={onClose} className="dialog"><div className="dialog-head"><h2 id={id}>{title}</h2><button className="icon" aria-label="Close" onClick={onClose}>×</button></div>{children}</dialog>}
export function Confirm({title,onClose,onConfirm}:{title:string;onClose:()=>void;onConfirm:()=>Promise<void>}){const [pending,setPending]=useState(false),[err,setErr]=useState<unknown>();return <Dialog title={title} onClose={onClose}><ErrorText error={err}/><div className="actions"><button onClick={onClose}>Cancel</button><button disabled={pending} className="danger" onClick={async()=>{setPending(true);try{await onConfirm();onClose()}catch(e){setErr(e)}finally{setPending(false)}}}>Confirm</button></div></Dialog>}
export function Field({label,children,error}:{label:string;children:ReactNode;error?:string}){return <label className="field"><span>{label}</span>{children}{error&&<span className="error">{error}</span>}</label>}


