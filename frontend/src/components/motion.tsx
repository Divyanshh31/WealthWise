import {useEffect,useRef,useState,type ReactNode} from 'react';
import {flushSync} from 'react-dom';
export function useReducedMotion(){
 const query=()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const [reduced,set]=useState(query);
 useEffect(()=>{if(typeof window.matchMedia!=='function')return;const m=window.matchMedia('(prefers-reduced-motion: reduce)');const change=()=>set(m.matches);m.addEventListener('change',change);return()=>m.removeEventListener('change',change)},[]);
 return reduced;
}
export function BrandMark({className=''}:{className?:string}){
 return <span className={'brand-mark '+className} aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M6 11 13 29 20 18 27 29 34 11" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/><path d="m28 10 6-2 2 6" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
}
export function BootCurtain(){
 useEffect(()=>{
  const el=document.getElementById('ww-boot');if(!el)return;
  let timer=0,finish=0,first=0,second=0;
  const reveal=()=>{el.classList.add('is-opening');finish=window.setTimeout(()=>el.remove(),matchMedia('(prefers-reduced-motion: reduce)').matches?380:1150)};
  first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{timer=window.setTimeout(reveal,Math.max(720,950-performance.now()))})});
  return()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);clearTimeout(timer);clearTimeout(finish)};
 },[]);return null
}
export function DecodeText({text}:{text:string}){
 const reduced=useReducedMotion(),[display,setDisplay]=useState(text);
 useEffect(()=>{if(reduced||!text){setDisplay(text);return}let start=performance.now(),frame=0;const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
 const tick=(now:number)=>{const p=Math.min(1,(now-start)/480);const resolved=Math.floor(p*text.length);setDisplay(Array.from(text).map((c,i)=>i<resolved||!/[A-Za-z0-9]/.test(c)?c:chars[(i*19+Math.floor(now/38)*7)%chars.length]).join(''));if(p<1)frame=requestAnimationFrame(tick);else setDisplay(text)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[text,reduced]);
 return <span className="decode-text"><span className="sr-only">{text}</span><span aria-hidden="true">{display}</span></span>
}
export function Odometer({value,currency,locale='en-IN'}:{value:number|null|undefined;currency:string;locale?:string}){
 const reduced=useReducedMotion(),current=useRef(0),[shown,setShown]=useState(reduced?value??0:0);
 useEffect(()=>{if(value==null||!Number.isFinite(value)){current.current=0;setShown(0);return}if(reduced){current.current=value;setShown(value);return}const from=current.current,start=performance.now();let frame=0;
 const tick=(now:number)=>{const p=Math.min((now-start)/860,1);const v=from+(value-from)*(1-Math.pow(1-p,4));current.current=v;setShown(v);if(p<1)frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[value,reduced]);
 const format=(n:number)=>new Intl.NumberFormat(locale,{style:'currency',currency,maximumFractionDigits:currency==='JPY'?0:2}).format(n);
 if(value==null||!Number.isFinite(value))return <span>-</span>;
 return <span className="odometer"><span className="sr-only">{format(value)}</span><span className="odometer-display" aria-hidden="true">{Array.from(format(shown)).map((c,i)=>!reduced&&/[0-9]/.test(c)?<span className="odometer-digit" key={i}><span className="odometer-rail" style={{transform:"translateY(-"+Number(c)*10+"%)"}}>{Array.from({length:10},(_,n)=><span key={n}>{n}</span>)}</span></span>:<span key={i}>{c}</span>)}</span></span>
}
type ViewTransitionDoc=Document&{startViewTransition?:(cb:()=>void)=>{finished:Promise<void>}};
export function wipeTheme(next:boolean,update:(value:boolean)=>void,origin:HTMLElement){
 const doc=document as ViewTransitionDoc;const reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const rect=origin.getBoundingClientRect();document.documentElement.style.setProperty('--wipe-x',rect.x+rect.width/2+'px');document.documentElement.style.setProperty('--wipe-y',rect.y+rect.height/2+'px');
 const apply=()=>{document.documentElement.dataset.theme=next?'dark':'light';flushSync(()=>update(next))};
 if(reduce){apply();return}if(doc.startViewTransition){document.documentElement.classList.add('theme-wiping');try{void doc.startViewTransition(apply).finished.catch(()=>{}).finally(()=>document.documentElement.classList.remove('theme-wiping'));return}catch{document.documentElement.classList.remove('theme-wiping')}}
 document.documentElement.classList.remove('theme-fallback');void document.documentElement.offsetWidth;document.documentElement.classList.add('theme-fallback');apply();setTimeout(()=>document.documentElement.classList.remove('theme-fallback'),500);
}
export function CheckDraw(){return <svg className="check-draw" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="1.8"/><path d="m8 14 4 4 8-9" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" pathLength="1"/></svg>}
export function RouteReveal({children}:{children:ReactNode}){return <div className="route-reveal">{children}</div>}


