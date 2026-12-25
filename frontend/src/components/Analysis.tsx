import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {fmt,ErrorText} from './ui';
import {api} from '../api/client';
import type {Workspace} from '../pages/Layout';
import {params} from '../api/resources';

type Strategy={months:number;interest:number;cleared:boolean};
type Result={
 totalInterest:number;paymentWithExtra:number;avalanche:Strategy;snowball:Strategy;
 goalShortfall?:number;goalProjections?:{name:string;baseMonths:number|null;changedMonths:number|null}[];
 schedule:{month:number;interest:number;principal:number;outstanding:number}[];
 experiment?:{estimate:number;brier:number;precision:number;recall:number}
};
export function PlanDetails({result}:{result:Record<string,unknown>}){
 const p=result as unknown as Result,{t}=useTranslation();
 const pct=(n:number)=>Number.isFinite(n)?(n*100).toFixed(1)+'%':'—';
 return <section className="studio">
  <h3>{t('Debt strategies')} · {fmt(p.paymentWithExtra)} / month</h3>
  <p>{t('Existing loans only. Minimums plus extra payment, with freed payments rolled forward.')}</p>
  <div className="bento">{[p.avalanche,p.snowball].map((x,i)=><div key={i} className="lab-result">
   {t(i?'Smallest balance first':'Highest rate first')}<strong>{x.cleared?x.months+' '+t('months'):'Not cleared within model horizon'}</strong>
   {fmt(x.interest)} · {t('Interest')}
  </div>)}</div>
  {p.avalanche.cleared&&p.snowball.cleared&&<p>Interest difference · {fmt(Math.abs(p.avalanche.interest-p.snowball.interest))}</p>}
  {p.experiment&&<details><summary>{t('Repayment experiment')} · {pct(p.experiment.estimate)}</summary>
   <p>{t('Synthetic model only. This is not a lender decision or credit score.')}</p>
   <p>{t('Logistic regression · 5,000 synthetic training cases · 1,000 test cases')}</p>
   <small>Brier {p.experiment.brier.toFixed(3)} · Precision {pct(p.experiment.precision)} · Recall {pct(p.experiment.recall)}</small></details>}
  {!!p.schedule?.length&&<details><summary>{t('Schedule')} · {t('Interest')} {fmt(p.totalInterest)}</summary>
   <div className="journal"><table><thead><tr>{['Month','Interest','Principal','Outstanding'].map(x=><th key={x}>{t(x)}</th>)}</tr></thead>
   <tbody>{p.schedule.map(x=><tr key={x.month}><td>{x.month}</td><td>{fmt(x.interest)}</td><td>{fmt(x.principal)}</td><td>{fmt(x.outstanding)}</td></tr>)}</tbody></table></div></details>}
  {!!p.goalProjections?.length&&<details><summary>{t('Monthly goal shortfall')} · {fmt(p.goalShortfall)}</summary>
   <p>{t('Goal projections consider each goal separately.')}</p>
   {p.goalProjections.map((g,i)=><div className="row" key={i}>{g.name}<b>{g.baseMonths??'—'} → {g.changedMonths??'—'} {t('months')}</b></div>)}</details>}
 </section>
}

type Hit={name:string;page:number;text:string};
export function CompareDocuments({w,names}:{w:Workspace;names:string[]}){
 const [left,a]=useState(names[0]),[right,b]=useState(names[1]),[topic,set]=useState('');
 const [results,show]=useState<Hit[]|null>(null),[err,error]=useState<unknown>(),[busy,wait]=useState(false);
 async function compare(){
  wait(true);error(undefined);show(null);
  try{
   const result=await api<{hits:Hit[]}>('/api/v1/assistant/ask?'+params(w.scope),'POST',{question:'Document comparison: '+topic,language:w.account.language,month:w.month});
   show(result.hits||[])
  }catch(e){error(e)}finally{wait(false)}
 }
 return <details className="studio"><summary>Compare document passages</summary>
 <p>Search the current workspace, then show retrieved passages for two files. Missing results do not establish that a clause is absent.</p>
 <label>First file<select value={left} disabled={busy} onChange={e=>{a(e.target.value);show(null)}}>{names.map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Second file<select value={right} disabled={busy} onChange={e=>{b(e.target.value);show(null)}}>{names.map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Clause or topic<input disabled={busy} value={topic} maxLength={500} onChange={e=>{set(e.target.value);show(null)}}/></label>
 <button disabled={busy||!topic.trim()||left===right} onClick={()=>void compare()}>Compare excerpts</button>
 <ErrorText error={err}/>
 {results&&[left,right].map(n=><section className="lab-result" key={n}><h3>{n}</h3>{results.some(x=>x.name===n)?results.filter(x=>x.name===n).slice(0,3).map((x,i)=><blockquote key={i}>Page {x.page} · {x.text}</blockquote>):'No matching passage retrieved.'}</section>)}
 </details>
}
