import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {useHoverDropdown} from './useHoverDropdown';

function toDate(year:number,month:number){const d=new Date(0);d.setUTCFullYear(year,month,1);d.setUTCHours(0,0,0,0);return d}
function monthName(year:number,month:number,locale:string,format:'short'|'long',withYear=false){return new Intl.DateTimeFormat(locale,{month:format,...(withYear?{year:'numeric'}:{}),timeZone:'UTC'}).format(toDate(year,month))}
function localMonth(){const d=new Date();return [d.getFullYear(),d.getMonth()] as const}
const monthValue=(year:number,month:number)=>String(year).padStart(4,'0')+'-'+String(month+1).padStart(2,'0');
const clampYear=(n:number)=>Math.max(1,Math.min(9999,n));
function CalendarIcon(){return <svg className="month-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M8 14h2M14 14h2M8 17h2"/></svg>}
export function MonthPicker({value,locale='en-IN',onChange}:{value:string;locale?:string;onChange:(value:string)=>void}){
 const [todayYear,todayMonth]=localMonth(),parsed=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(value),selectedYear=parsed?Number(parsed[1]):todayYear,selectedMonth=parsed?Number(parsed[2])-1:todayMonth;
 const dropdown=useHoverDropdown(),open=dropdown.open;
 const [year,setYear]=useState(selectedYear),[yearView,setYearView]=useState(false),[focusIndex,setFocusIndex]=useState(selectedMonth),[pos,setPos]=useState({left:12,top:100,width:320});
 const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),months=useRef<(HTMLButtonElement|null)[]>([]),years=useRef<(HTMLButtonElement|null)[]>([]),popupId=useId();
 const title=monthName(selectedYear,selectedMonth,locale,'long',true),firstYear=Math.max(1,Math.min(9988,Math.floor((year-1)/12)*12+1));
 function position(){const r=trigger.current?.getBoundingClientRect();if(!r)return;const width=Math.min(326,innerWidth-24),left=Math.max(12,Math.min(r.left,innerWidth-width-12)),height=334;const top=r.bottom+height+12>innerHeight&&r.top>=height+10?r.top-height-8:Math.max(12,Math.min(r.bottom+8,innerHeight-height-12));setPos({left,top,width})}
 function show(){setYear(selectedYear);setFocusIndex(selectedMonth);setYearView(false);position();dropdown.toggle()}
 function close(focus=true){dropdown.close();if(focus)requestAnimationFrame(()=>trigger.current?.focus())}
 function pick(y:number,m:number){onChange(monthValue(y,m));close()}
 function shiftYear(delta:number){setYear(y=>clampYear(y+delta))}
 useEffect(()=>{if(!open)return;position();const handler=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!trigger.current?.contains(e.target as Node))close(false)};
 const key=(e:globalThis.KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();close(!dropdown.hovered)}};
 document.addEventListener('pointerdown',handler);document.addEventListener('keydown',key);window.addEventListener('resize',position);window.addEventListener('scroll',position,{capture:true,passive:true});
 return()=>{document.removeEventListener('pointerdown',handler);document.removeEventListener('keydown',key);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true)}
 },[open,dropdown.hovered]);
 useEffect(()=>{if(open&&!dropdown.hovered){const id=requestAnimationFrame(()=>{if(yearView)years.current[Math.max(0,Math.min(11,year-firstYear))]?.focus();else months.current[focusIndex]?.focus()});return()=>cancelAnimationFrame(id)}},[open,yearView,dropdown.hovered]);
 useEffect(()=>{
  if(!open)return;
  setYear(selectedYear);
  setFocusIndex(selectedMonth);
  setYearView(false);
 },[open,selectedYear,selectedMonth]);
 function monthKey(e:KeyboardEvent<HTMLButtonElement>,i:number){
  const delta=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:e.key==='ArrowDown'?4:e.key==='ArrowUp'?-4:0;
  if(delta||e.key==='Home'||e.key==='End'){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?11:(i+delta+12)%12;setFocusIndex(next);months.current[next]?.focus()}
 }
 return <div className="month-picker">
  <button ref={trigger} className={'month-trigger'+(open?' month-open':'')} type="button" aria-label={'Month: '+title} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?popupId:undefined} {...dropdown.triggerHover} onClick={()=>open&&!dropdown.hovered?close():show()}><CalendarIcon/><span>{title}</span><svg viewBox="0 0 24 24" fill="none" className="month-chevron" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>
  {open&&createPortal(<div ref={panel} {...dropdown.popupHover} className="month-popover" id={popupId} role="dialog" aria-label="Choose month" style={pos}>
   <div className="month-kicker"><span>REPORTING PERIOD</span><button className="month-close" type="button" aria-label="Close calendar" onClick={()=>close()}>×</button></div>
   <div className="month-year-row"><button type="button" className="month-arrow" aria-label={yearView?'Previous twelve years':'Previous year'} disabled={year===1} onClick={()=>shiftYear(yearView?-12:-1)}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14 7-5 5 5 5"/></svg></button>
    <button type="button" className="month-year" aria-label={yearView?'Return to month selection':'Choose year'} aria-expanded={yearView} onClick={()=>setYearView(v=>!v)}>{yearView?firstYear+' – '+(firstYear+11):year}<span aria-hidden="true">⌄</span></button>
    <button type="button" className="month-arrow" aria-label={yearView?'Next twelve years':'Next year'} disabled={year===9999} onClick={()=>shiftYear(yearView?12:1)}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m10 7 5 5-5 5"/></svg></button></div>
   <div className="month-grid" aria-label={yearView?'Years':'Months'}>
    {yearView?Array.from({length:12},(_,i)=>firstYear+i).map((y,i)=><button ref={el=>{years.current[i]=el}} key={y} type="button" className="month-cell" aria-pressed={y===year} onClick={()=>{setYear(y);setYearView(false)}}>{y}</button>):Array.from({length:12},(_,i)=>{
     const chosen=year===selectedYear&&i===selectedMonth,isToday=year===todayYear&&i===todayMonth,label=monthName(year,i,locale,'long',true);
     return <button ref={el=>{months.current[i]=el}} key={i} type="button" className={'month-cell'+(isToday?' month-current':'')} tabIndex={focusIndex===i?0:-1} aria-label={label} aria-pressed={chosen} aria-current={isToday?'date':undefined} onFocus={()=>setFocusIndex(i)} onKeyDown={e=>monthKey(e,i)} onClick={()=>pick(year,i)}>{monthName(year,i,locale,'short')}{isToday&&<span className="month-today-dot" aria-hidden="true"/>}</button>
    })}
   </div>
   <div className="month-footer"><span className="month-selection"> <CalendarIcon/>{title}</span><button type="button" className="month-today" onClick={()=>pick(todayYear,todayMonth)}>This month</button></div>
  </div>,document.body)}
 </div>
}
