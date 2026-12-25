import {useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {motionBusy,useReducedMotion} from './motion';

const chapters=['Overview','Transactions','Budgets','Loans & credit','Savings goals','Investments','What-if simulator','Insights','AI assistant','Family','Reports','Settings'];
const seconds=4;

export function ProductTour(){
 const {t}=useTranslation();
 const video=useRef<HTMLVideoElement>(null);
 const [muted,setMuted]=useState(true),[paused,setPaused]=useState(true);
 const [chapter,setChapter]=useState(0),[failed,setFailed]=useState(false);
 const reduced=useReducedMotion();
 const play=()=>{void video.current?.play().catch(()=>setPaused(true))};
 useEffect(()=>{
  const el=video.current;
  if(!el)return;
  if(reduced){el.pause();return}
  if(motionBusy())document.addEventListener('ww:motion-idle',play,{once:true});
  else play();
  return ()=>document.removeEventListener('ww:motion-idle',play);
 },[reduced]);
 useEffect(()=>{
  const el=video.current;
  if(!el)return;
  let resume=false,visible=true;
  const sync=()=>{
   if(document.hidden||!visible){
    if(!el.paused){resume=true;el.pause()}
   }else if(resume){resume=false;play()}
  };
  const observer=window.IntersectionObserver?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}):null;
  observer?.observe(el);
  document.addEventListener('visibilitychange',sync);
  return ()=>{observer?.disconnect();document.removeEventListener('visibilitychange',sync);el.pause()};
 },[]);
 return <section id="tour" className="tour-player" aria-label={t('Feature tour')}>
  <video ref={video} poster="/visual/wealthwise-tour.jpg" controls playsInline loop
   muted={muted} preload={reduced?'none':'metadata'} aria-label={t('Feature tour')}
   onPause={()=>setPaused(true)} onPlay={()=>setPaused(false)}
   onTimeUpdate={e=>setChapter(Math.min(chapters.length-1,Math.floor(e.currentTarget.currentTime/seconds)))}
   onVolumeChange={e=>setMuted(e.currentTarget.muted||e.currentTarget.volume===0)}
   onError={()=>setFailed(true)} src="/visual/wealthwise-tour.webm?v=2"/>
  {failed?<a className="tour-fallback" href="#features">{t('View all')} · {t('Feature tour')} ↓</a>:
  <div className="tour-controls">
   <button type="button" aria-label={t(paused?'Play tour':'Pause tour')} onClick={()=>paused?play():video.current?.pause()}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paused?'M6 3v18l15-9z':'M5 4h5v16H5zm9 0h5v16h-5z'}/></svg>
   </button>
   <label><span>{t('Feature tour')} · 0:48</span>
    <select aria-label={t('Tour chapter')} value={chapter} onChange={e=>{
     const el=video.current;if(!el)return;
     const next=Number(e.target.value);setChapter(next);el.currentTime=next*seconds+.35;play()
    }}>
     {chapters.map((name,i)=><option key={name} value={i}>{String(i+1).padStart(2,'0')} · {t(name)}</option>)}
    </select>
   </label>
   <button type="button" className="tour-sound" onClick={()=>{
    const el=video.current;if(!el)return;
    el.muted=!muted;
    if(muted){if(!el.volume)el.volume=.65;play()}
   }}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 9h4l6-5v16l-6-5H2z"/><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d={muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14'}/></svg>
    {t(muted?'Enable sound':'Mute sound')}
   </button>
  </div>}
 </section>
}
