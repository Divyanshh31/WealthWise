import {useEffect,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import type {Workspace} from '../pages/Layout';
import {create,transactions,update} from '../api/resources';
import type {Row,Transaction} from '../api/types';
import {Dialog,Field,ErrorText,fmt,useToast} from './ui';
import {parseEntry} from './planning';
import {moneyTools,type Snapshot,type Topic} from './Brief';

export function Proposal({w,entry,close,existingBudget}:{w:Workspace;entry:NonNullable<ReturnType<typeof parseEntry>>;close:()=>void;existingBudget?:Row<Record<string,string|number>>}){
 const [draft,set]=useState<Record<string,string|number>>({...entry.data} as unknown as Record<string,string|number>);
 const [busy,wait]=useState(false),[error,fail]=useState<unknown>();
 const lock=useRef(false),toast=useToast();
 const categories=['Housing','Food','Shopping','Transport','Bills','Other'];
 if(w.scope==='family'&&w.family.role==='VIEWER')return <Dialog title="Read only" onClose={close}>This workspace is read only.</Dialog>
 return <Dialog title={existingBudget?'Review budget change':'Review · '+entry.resource} onClose={()=>{if(!busy)close()}}>
 <p>{w.scope==='family'?'Shared with '+w.family.label:'Personal workspace'} · INR · Confirm all fields before saving.</p>
 {existingBudget&&<p className="budget-comparison"><strong>{String(existingBudget.data.name)}</strong> · {fmt(Number(existingBudget.data.amount),'INR',w.account.language)} → {fmt(Number(draft.amount),'INR',w.account.language)}<br/><small>You requested a new limit for this month. Your transactions stay as recorded.</small></p>}
 <form onSubmit={async e=>{
  e.preventDefault();if(lock.current)return;
  lock.current=true;wait(true);
  try{if(existingBudget)await update('budgets',w.scope,existingBudget,{...existingBudget.data,amount:draft.amount});else await create(entry.resource,w.scope,draft);w.refresh();toast('Saved');close()}catch(e){fail(e);lock.current=false;wait(false)}
 }}>
 {Object.entries(draft).map(([k,v])=><Field label={k} key={k}>{(entry.resource==='budgets'&&k==='name')||k==='category'?
 <select value={v} disabled={!!existingBudget} onChange={e=>set({...draft,[k]:e.target.value})}>{(k==='category'?['Auto',...categories,'Income']:categories).map(c=><option key={c}>{c}</option>)}</select>:
 <input type={typeof v==='number'?'number':k==='date'?entry.resource==='budgets'?'month':'date':'text'} min={k==='amount'?0.01:0} max={k==='threshold'?100:undefined} step="any" value={v} readOnly={k==='kind'||k==='currency'||(!!existingBudget&&k!=='amount')} required onChange={e=>set({...draft,[k]:typeof v==='number'?Number(e.target.value):e.target.value})}/>}</Field>)}
 <ErrorText error={error}/><div className="actions"><button type="button" disabled={busy} onClick={close}>Cancel</button><button className="primary" disabled={busy}>Confirm & save</button></div></form></Dialog>
}

export function Voice({lang,write,read}:{lang:string;write:(s:string)=>void;read:string}){
 const {t}=useTranslation(),[status,set]=useState(''),recognition=useRef<any>(null);
 const engine=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
 useEffect(()=>()=>{recognition.current?.abort();window.speechSynthesis?.cancel()},[]);
 function listen(){
  if(recognition.current){recognition.current.stop();return}
  if(!engine||!window.confirm(t('Your browser may use an online speech service. Continue?')))return;
  try{
   const voice=new engine();voice.lang=lang;recognition.current=voice;voice.onresult=(e:any)=>{write(e.results[0][0].transcript.slice(0,790));set('')};
   voice.onerror=()=>set(t('Speech unavailable'));voice.onend=()=>{recognition.current=null;set(s=>s==='Listening…'?'':s)};
   voice.start();set('Listening…');
  }catch{set(t('Speech unavailable'));recognition.current=null}
 }
 return <div className="chips voice">
 <button disabled={!engine} onClick={listen}>{engine?t('Speak'):t('Speech unavailable')}</button>
 {read&&window.speechSynthesis&&<button onClick={()=>{
  const synth=window.speechSynthesis;if(synth.speaking){synth.cancel();return}
  if(!window.confirm(t('Your browser may use an online speech service. Continue?')))return;
  const phrase=new SpeechSynthesisUtterance(read);phrase.lang=lang;synth.speak(phrase);
 }}>{t('Read aloud')} / Stop</button>}<small role="status">{status}</small></div>
}

export function Matches({w,min}:{w:Workspace;min:number}){
 const q=useQuery({queryKey:['above',w.scope,w.month],queryFn:async()=>{
  let cursor:string|undefined;const rows:Row<Transaction>[]=[];
  do{const r=await transactions(w.scope,{from:w.month+'-01',to:new Date(Date.UTC(+w.month.slice(0,4),+w.month.slice(5),0)).toISOString().slice(0,10),kind:'EXPENSE',size:100,cursor});rows.push(...r.items);cursor=r.nextCursor||undefined}while(cursor);
  return rows;
 }});
 const rows=q.data?.filter(r=>r.data.currency==='INR'&&r.data.amount>min);
 return <><small>{w.month} · INR expenses only · {rows?.length??'…'} matches</small><ErrorText error={q.error}/>
 {rows?.map(r=><div key={r.id} className="row">{r.data.date} · {r.data.description}<b>{fmt(r.data.amount)}</b></div>)}</>
}
export function AnswerBars({topic,w}:{topic:Topic;w:Workspace}){
 const d=w.dashboard as unknown as Snapshot,{format}=moneyTools(d,w.account.language);
 const values=topic==='categories'?Object.entries(d.selected.categories).map(([name,x])=>({name,value:x.amount})):
 topic==='holdings'?d.portfolio.holdings.map(h=>({name:h.name,value:h.displayedMarketValue.amount})):
 topic==='compare'?[d.previous,d.selected].map(m=>({name:m.month,value:m.expenses.amount})):[];
 const maximum=Math.max(0,...values.map(x=>x.value??0));
 if(!maximum)return null;
 return <div className="answer-bars"><small>{topic==='holdings'?'Market value':'Expenses'} · {w.account.currency}</small>
 {values.filter(x=>x.value!=null&&x.value>0).map(({name,value})=><Link key={name} state={topic==='categories'?{category:name}:undefined} to={'/'+(topic==='holdings'?'investments':'transactions')+'?scope='+w.scope+'&month='+(topic==='compare'?name:w.month)+'&period='+w.period}><span>{name}</span><i style={{width:100*value!/maximum+'%'}}/><b>{format(value)}</b></Link>)}</div>
}
