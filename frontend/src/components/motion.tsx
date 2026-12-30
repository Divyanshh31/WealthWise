import {cloneElement,useLayoutEffect,useRef,type ReactElement,type CSSProperties,useEffect,useMemo,useState,type ReactNode} from 'react';

export function useReducedMotion(){
 const query=()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const [reduced,set]=useState(query);
 useEffect(()=>{if(typeof window.matchMedia!=='function')return;const m=window.matchMedia('(prefers-reduced-motion: reduce)');const change=()=>set(m.matches);m.addEventListener('change',change);return()=>m.removeEventListener('change',change)},[]);
 return reduced;
}
export function BrandMark({className=''}:{className?:string}){
 return <span className={'brand-mark '+className} aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M6 11 13 29 20 18 27 29 34 11" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/><path d="m28 10 6-2 2 6" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
}
export const motionBusy=()=>document.documentElement.classList.contains('ww-motion-busy');
function busy(on:boolean){document.documentElement.classList.toggle('ww-motion-busy',on);document.dispatchEvent(new Event(on?'ww:motion-busy':'ww:motion-idle'))}
function whenIdle(action:()=>void){let cancelled=false;const run=()=>{if(!cancelled)action()};if(motionBusy())document.addEventListener('ww:motion-idle',run,{once:true});else run();return()=>{cancelled=true;document.removeEventListener('ww:motion-idle',run)}}
export function BootCurtain(){
 useEffect(()=>{
  const el=document.getElementById('ww-boot');if(!el){busy(false);return}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){el.remove();busy(false);return}
  let timer=0,finish=0,first=0,second=0;
  const reveal=()=>{el.classList.add('is-opening');finish=window.setTimeout(()=>{el.remove();busy(false)},700)};
  const started=performance.now();let previous=0,stable=0,readySince=0;
  const waitForPaint=(now:number)=>{
   const hasPage=!!document.querySelector('main#main')&&(!document.fonts||document.fonts.status==='loaded');if(hasPage&&!readySince)readySince=now;if(!hasPage)readySince=0;
   const gap=previous?now-previous:99;previous=now;stable=gap<=20?stable+1:0;
   if((hasPage&&stable>=6&&now-readySince>=250)||now-started>4500){reveal();return}
   second=requestAnimationFrame(waitForPaint)
  };
  first=requestAnimationFrame(()=>{timer=window.setTimeout(()=>{second=requestAnimationFrame(waitForPaint)},Math.max(350,650-performance.now()))});
  return()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);clearTimeout(timer);clearTimeout(finish)};
 },[]);return null
}
export function DecodeText({text}:{text:string}){
 const reduced=useReducedMotion(),[display,setDisplay]=useState(text);
 useEffect(()=>{if(reduced||!text){setDisplay(text);return}let timer=0;setDisplay(text);
 const stop=whenIdle(()=>{const start=performance.now(),chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';const tick=()=>{const now=performance.now(),p=Math.min(1,(now-start)/400),resolved=Math.floor(p*text.length);setDisplay(Array.from(text).map((c,i)=>i<resolved||!/[A-Za-z0-9]/.test(c)?c:chars[(i*19+Math.floor(now/45)*7)%chars.length]).join(''));if(p<1&&!motionBusy())timer=window.setTimeout(tick,45);else setDisplay(text)};timer=window.setTimeout(tick,25)});
 return()=>{stop();clearTimeout(timer)}},[text,reduced]);
 return <span className="decode-text"><span className="sr-only">{text}</span><span aria-hidden="true">{display}</span></span>
}
export function Odometer({value,currency,locale='en-IN'}:{value:number|null|undefined;currency:string;locale?:string}){
 const reduced=useReducedMotion(),[revealed,setRevealed]=useState(reduced);
 const formatter=useMemo(()=>new Intl.NumberFormat(locale,{style:'currency',currency,maximumFractionDigits:currency==='JPY'?0:2}),[locale,currency]);
 useEffect(()=>{if(reduced){setRevealed(true);return}let raf=0;const stop=whenIdle(()=>{raf=requestAnimationFrame(()=>setRevealed(true))});return()=>{stop();cancelAnimationFrame(raf)}},[reduced]);
 if(value==null||!Number.isFinite(value))return <span>-</span>;
 const formatted=formatter.format(value);
 return <span className="odometer"><span className="sr-only">{formatted}</span><span className="odometer-display" aria-hidden="true">{Array.from(formatted).map((c,i)=>!reduced&&/[0-9]/.test(c)?<span className="odometer-digit" key={i}><span className="odometer-rail" style={{transform:"translate3d(0,-"+(revealed?Number(c)*10:0)+"%,0)",transitionDelay:(i*12)+"ms"}}>{Array.from({length:10},(_,n)=><span key={n}>{n}</span>)}</span></span>:<span key={i}>{c}</span>)}</span></span>
}
let sweeping=false;
export function wipeTheme(next:boolean,update:(value:boolean)=>void,_origin:HTMLElement){
 const root=document.documentElement,reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const apply=()=>{root.dataset.theme=next?'dark':'light';update(next)};
 if(reduce){apply();return}if(sweeping||document.getElementById('ww-boot'))return;
 sweeping=true;busy(true);root.classList.add('theme-wiping');
 const screen=document.createElement('div');screen.className='theme-sweep-sheet';screen.dataset.target=next?'dark':'light';screen.setAttribute('aria-hidden','true');document.body.appendChild(screen);
 const end=()=>{screen.remove();root.classList.remove('theme-wiping');sweeping=false;busy(false)};
 if(typeof screen.animate!=='function'){apply();end();return}
 // No old/new page snapshots, clip-path rasterization, scroll measurements or synchronous React flush.
 // The single opaque layer is rasterized once and moved by the browser compositor.
 void (async()=>{try{
  await screen.animate([{transform:'translate3d(101%,0,0)'},{transform:'translate3d(0,0,0)'}],{duration:250,easing:'cubic-bezier(.25,.65,.3,1)',fill:'forwards'}).finished;
  root.dataset.theme=next?'dark':'light';await new Promise<void>(resolve=>{const start=performance.now();let last=start,steady=0;const frame=(now:number)=>{steady=now-last<=20?steady+1:0;last=now;if(steady>=3||now-start>180)resolve();else requestAnimationFrame(frame)};requestAnimationFrame(frame)});
  await screen.animate([{transform:'translate3d(0,0,0)'},{transform:'translate3d(-101%,0,0)'}],{duration:270,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'}).finished;
 }catch{root.dataset.theme=next?'dark':'light'}finally{update(next);end()}})()
}
export function CheckDraw(){return <svg className="check-draw" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="1.8"/><path d="m8 14 4 4 8-9" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" pathLength="1"/></svg>}
// Keep the original grid items and their event handlers, including native drag targets.
type Surface = ReactElement<{ref?: React.Ref<HTMLElement>; style?: CSSProperties; 'data-arrival'?:string}>;
const stagger = (index:number) => ({'--stagger-i':Math.min(index,6)} as CSSProperties);

export function InViewReveal({children,index=0}:{children:Surface;index?:number}){
 const target=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const el=target.current;
  if(!el || !window.IntersectionObserver) return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  if(preference.matches) return;
  el.dataset.arrival='waiting';
  let cancel=()=>{};
  const show=()=>{
   observer.disconnect();
   cancel();
   el.dataset.arrival='ready';
  };
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.intersectionRatio>=.12)){
    observer.disconnect();
    cancel=whenIdle(show);
   }
  },{threshold:.12});
  observer.observe(el);
  preference.addEventListener('change',show,{once:true});
  el.addEventListener('focusin',show,{once:true});
  return ()=>{
   cancel();
   observer.disconnect();
   preference.removeEventListener('change',show);
   el.removeEventListener('focusin',show);
   delete el.dataset.arrival;
  };
 },[]);
 return cloneElement(children,{ref:target,style:{...children.props.style,...stagger(index)}});
}

export function StaggerText({lines}:{lines:ReactNode[][]}){
 const [ready,setReady]=useState(false);
 useLayoutEffect(()=>whenIdle(()=>setReady(true)),[]);
 let i=0;
 return <span className="stagger-text" data-ready={ready}>
  <span className="sr-only">{lines.flat().map((word,n)=><span key={n}>{n?' ':''}{word}</span>)}</span>
  <span aria-hidden="true">{lines.map((line,n)=><span key={n}>{n>0&&<br/>}{line.map((word,j)=>
   <span key={j}>{j>0?' ':''}<span className="stagger-word" style={stagger(i++)}>{word}</span></span>
  )}</span>)}</span>
 </span>
}

export function useParallax<T extends HTMLElement>(){
 const host=useRef<T>(null);
 const reduced=useReducedMotion();
 useEffect(()=>{
  const el=host.current;
  if(reduced||!el)return;
  const visual=el.querySelector<HTMLElement>('.landing-visual');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  let frame=0,x=0,y=0;
  const clamp=(n:number)=>Math.max(-1,Math.min(1,n));
  const paint=()=>{
   frame=0;
   if(motionBusy())return;
   const rect=el.getBoundingClientRect();
   if(rect.bottom<0||rect.top>innerHeight)return;
   el.style.setProperty('--py',clamp(scrollY/640)*16+'px');
   if(visual){
    visual.style.setProperty('--px',x*5+'px');
    visual.style.setProperty('--tilt',y*1.2+'deg');
   }
  };
  const schedule=()=>{if(!frame&&!motionBusy())frame=requestAnimationFrame(paint)};
  const move=(event:PointerEvent)=>{
   if(!visual||event.pointerType==='touch'||!fine.matches||motionBusy())return;
   const r=visual.getBoundingClientRect();
   x=clamp(2*(event.clientX-r.left)/r.width-1);
   y=clamp(1-2*(event.clientY-r.top)/r.height);
   schedule();
  };
  const reset=()=>{x=y=0;schedule()};
  window.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('ww:motion-idle',reset);
  visual?.addEventListener('pointermove',move,{passive:true});
  visual?.addEventListener('pointerleave',reset);
  schedule();
  return ()=>{
   cancelAnimationFrame(frame);
   window.removeEventListener('scroll',schedule);
   document.removeEventListener('ww:motion-idle',reset);
   visual?.removeEventListener('pointermove',move);
   visual?.removeEventListener('pointerleave',reset);
   el.style.removeProperty('--py');
   visual?.style.removeProperty('--px');
   visual?.style.removeProperty('--tilt');
  };
 },[reduced]);
 return host;
}

export function RouteReveal({children}:{children:ReactNode}){
 const [enter]=useState(()=>!motionBusy()||document.documentElement.classList.contains('theme-wiping'));
 return <div className="route-reveal" data-enter={enter}>{children}</div>
}





