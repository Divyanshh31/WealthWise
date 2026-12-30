import {useTranslation} from 'react-i18next';
import {DebtComparison} from '../components/DebtComparison';
import {Link,useLocation} from 'react-router-dom';import {useState,useEffect,useRef} from 'react';import {useQuery} from '@tanstack/react-query';import {useForm} from 'react-hook-form';import {zodResolver} from '@hookform/resolvers/zod';import {z} from 'zod';import {useWorkspace} from './Layout';import {create,list,update,remove,move} from '../api/resources';import type {Money,Row} from '../api/types';import {Card,Dialog,Confirm,Field,ErrorText,Loading,Empty,fmt} from '../components/ui';import {useDraft} from '../hooks/useDraft';
import {IndiaLab} from '../components/Twin';
type Data=Record<string,string|number>;type Resource='goals'|'goal-contributions'|'budgets'|'loans'|'cards'|'trades'|'quotes'|'exchange-rates';type F={key:string;type:'text'|'number'|'date'|'month'|'select';options?:string[];default?:string};
const addAction:Record<Resource,string>={goals:'Create goal','goal-contributions':'Add contribution',budgets:'Set a budget',loans:'Add loan',cards:'Add credit card',trades:'Add trade',quotes:'Add price quote','exchange-rates':'Add exchange rate'};
const config:Record<Resource,{title:string;fields:F[]}>={
goals:{title:'Savings goals',fields:[{key:'name',type:'text'},{key:'amount',type:'number'},{key:'saved',type:'number',default:'0'},{key:'extra',type:'number',default:'0'}]},
'goal-contributions':{title:'Goal contributions',fields:[{key:'goalId',type:'text'},{key:'amount',type:'number'}]},
budgets:{title:'Budgets',fields:[{key:'name',type:'select',options:['Housing','Food','Shopping','Transport','Bills','Other']},{key:'amount',type:'number'},{key:'threshold',type:'number',default:'80'},{key:'date',type:'month'}]},
loans:{title:'Loans',fields:[{key:'name',type:'text'},{key:'amount',type:'number'},{key:'rate',type:'number',default:'8'},{key:'months',type:'number',default:'60'},{key:'date',type:'date'}]},
cards:{title:'Credit cards',fields:[{key:'name',type:'text'},{key:'amount',type:'number'},{key:'limit',type:'number'},{key:'rate',type:'number'},{key:'payment',type:'number'},{key:'date',type:'date'}]},
trades:{title:'Trades',fields:[{key:'name',type:'text'},{key:'amount',type:'number'},{key:'side',type:'select',options:['Buy','Sell']},{key:'qty',type:'number'},{key:'date',type:'date'}]},
quotes:{title:'Price quotes',fields:[{key:'name',type:'text'},{key:'amount',type:'number'},{key:'date',type:'date'}]},
'exchange-rates':{title:'Manual exchange rates',fields:[{key:'currency',type:'select',options:['USD','EUR','GBP','JPY','AED','CAD','AUD']},{key:'rate',type:'number'},{key:'source',type:'text',default:'Manual'},{key:'asOf',type:'date'}]}
};
export function RecordsPage({kind}:{kind:Resource}){const w=useWorkspace();const variants:Resource[]=kind==='loans'?['loans','cards']:kind==='trades'?['trades','quotes']:kind==='goals'?['goals','goal-contributions']:[kind];return <><div className={"record-grid resource-"+kind}>{variants.map(k=><ResourceCard key={k} kind={k}/>)}</div>{kind==='goals'&&<details className="card tool-disclosure"><summary>Festival, wedding and education planner</summary><IndiaLab w={w}/></details>}</>}
function ResourceCard({kind}:{kind:Resource}){const {t}=useTranslation();const w=useWorkspace(),{scope,family,refresh}=w,[sharing,setSharing]=useState<Row<Data>|null>(null),[edit,setEdit]=useState<Row<Data>|'new'|null>(null),[del,setDel]=useState<Row<Data>|null>(null),[err,setErr]=useState<unknown>();const q=useQuery({queryKey:[kind,scope],queryFn:()=>list<Data>(kind,scope)});const goalNames=useQuery({queryKey:['goals',scope],queryFn:()=>list<Data>('goals',scope),enabled:kind==='goal-contributions'});const rows=(q.data||[]).filter(row=>kind!=='budgets'||row.data.date===w.month),writable=!(scope==='family'&&family.role==='VIEWER');
 const location=useLocation(),handledBudget=useRef<string>();
 useEffect(()=>{if(writable&&location.state?.add===kind)setEdit('new')},[location.key,writable,kind,location.state]);
 useEffect(()=>{
  if(kind!=='budgets'||!location.state?.editBudget||handledBudget.current===location.key||!q.data)return;
  handledBudget.current=location.key;
  const budget=q.data.find(row=>row.data.name===location.state.editBudget&&row.data.date===w.month&&row.ownerId===family.me);
  if(writable&&budget)setEdit(budget);
 },[kind,location.key,location.state,q.data,w.month,family.me,writable]);
 return <Card title={t(config[kind].title)}>{writable&&<button className="primary" onClick={()=>setEdit('new')}>{t(addAction[kind])}</button>}{q.isLoading?<Loading/>:rows.length?rows.map(r=><article className="record" key={r.id}><h3>{r.data.name||r.data.currency||goalNames.data?.find(g=>g.id===r.data.goalId)?.data.name||t('Contribution')}</h3><p className="record-visibility">{t(scope==='family'?'Shared with family':'Private to you')}</p>{kind==='goal-contributions'?<div className="row"><time dateTime={r.createdAt}>{new Intl.DateTimeFormat(w.account.language,{dateStyle:'medium'}).format(new Date(r.createdAt))}</time><strong>{fmt(Number(r.data.amount),'INR',w.account.language)}</strong></div>:<RecordMetrics kind={kind} row={r}/>}{writable&&r.ownerId===family.me&&<div className="actions"><button onClick={()=>setEdit(r)} aria-label={'Edit '+(r.data.name||config[kind].title)}>Edit</button>{(scope==='family'||family.accepted)&&<button onClick={()=>setSharing(r)}>{t(scope==='personal'?'Share':'Make private')}</button>}<button className="danger" onClick={()=>setDel(r)}>Delete</button></div>}</article>):<Empty text={'No '+config[kind].title.toLowerCase()+' yet. '+(writable?'Use the add button to create a record.':'Shared records will appear here.')}/> }<ErrorText error={err||q.error}/>{edit&&<RecordDialog kind={kind} row={edit==='new'?null:edit} close={()=>setEdit(null)}/>} {sharing&&<Confirm title={t(scope==='personal'?'Share this record with your family?':'Make this record private?')} onClose={()=>setSharing(null)} onConfirm={async()=>{await move(kind,scope,sharing);refresh()}}/>}{del&&<Confirm title="Delete record?" onClose={()=>setDel(null)} onConfirm={async()=>{await remove(kind,scope,del.id);refresh()}}/>}</Card>}
function RecordMetrics({kind,row}:{kind:Resource;row:Row<Data>}){
 const {dashboard,account,scope,month,period}=useWorkspace();
 const {t}=useTranslation();
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
 const [year,monthNumber]=month.split('-').map(Number);
 const daysInMonth=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
 const daysLeft=month<today.slice(0,7)?0:month>today.slice(0,7)?daysInMonth:daysInMonth-Number(today.slice(-2))+1;
 const [monthly,setMonthly]=useState(5000);
 const r=row.data;
 const totals=dashboard as unknown as {
  budgets:{id:string;spent:Money;limit:Money;ratio:number|null}[];
  goals:{id:string;saved:Money;amount:Money;remaining:Money;progress:number|null}[];
  debts:{id:string;amount:Money;payment:Money;date:string}[];
 };
 const money=(value:Money|undefined)=>fmt(value?.amount,value?.displayCurrency||account.currency,account.language);
 const budget=kind==='budgets'?totals.budgets.find(x=>x.id===row.id):undefined;
 const goal=kind==='goals'?totals.goals.find(x=>x.id===row.id):undefined;
 const debt=(kind==='loans'||kind==='cards')?totals.debts.find(x=>x.id===row.id):undefined;
 const transactionsUrl='/transactions?'+new URLSearchParams({scope,month,period:String(period)});
 return <>
  {budget&&<div className="record-metrics">
   <div><small>Spent</small><strong>{money(budget.spent)}</strong></div>
   <div><small>Limit</small><strong>{money(budget.limit)}</strong></div>
   <div><small>{t('Remaining')}</small><strong>{fmt(budget.limit.amount==null||budget.spent.amount==null?null:budget.limit.amount-budget.spent.amount,budget.limit.displayCurrency,account.language)}</strong></div>
   <div><small>{t('Days left')}</small><strong>{daysLeft}</strong></div>
   {budget.ratio!=null&&<progress aria-label={String(r.name)+' budget used'} value={Math.min(1,budget.ratio)} max={1}/>}
   <Link className="workspace-action-link secondary" to={transactionsUrl} state={{category:r.name}}>Review transactions</Link>
  </div>}
  {goal&&<div className="record-metrics">
   <div><small>Saved</small><strong>{money(goal.saved)}</strong></div>
   <div><small>{t('Target')}</small><strong>{money(goal.amount)}</strong></div>
   <div><small>{t('Remaining')}</small><strong>{money(goal.remaining)}</strong></div>
   {goal.progress!=null&&<progress aria-label={String(r.name)+' progress'} value={Math.min(1,goal.progress)} max={1}/>}
   {goal.remaining?.amount!=null&&<details className="record-details goal-estimate"><summary>Estimate time to goal</summary><label>Monthly contribution ({goal.remaining.displayCurrency}) <input type="number" min={1} value={monthly} onChange={event=>setMonthly(Math.max(1,Number(event.target.value)))}/></label><p>{new Intl.DateTimeFormat(account.language,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,monthNumber-1+Math.ceil(goal.remaining.amount/monthly),1)))} · {t('Estimate excludes returns')}</p></details>}
  </div>}
  {debt&&<div className="record-metrics">
   <div><small>Recorded outstanding balance</small><strong>{money(debt.amount)}</strong></div>
   <div><small>Scheduled payment</small><strong>{money(debt.payment)}</strong></div>
   <div><small>Recorded due date</small><strong>{debt.date}</strong></div>
  </div>}
  {debt&&kind==='loans'&&<DebtComparison principal={Number(r.amount)} apr={Number(r.rate)} months={Number(r.months)} locale={account.language}/>}
  {(budget||goal||debt)?<details className="record-details"><summary>Record details</summary><RecordFields data={r}/></details>:<RecordFields data={r}/>}
 </>;
}
function RecordFields({data}:{data:Data}){
 return <>{Object.entries(data).map(([k,v])=><div className="row" key={k}><span>{k}</span><b>{['amount','saved','extra','limit','payment'].includes(k)?fmt(Number(v),'INR'):String(v)}</b></div>)}</>;
}
function RecordDialog({kind,row,close}:{kind:Resource;row:Row<Data>|null;close:()=>void}){const {t}=useTranslation();const {scope,month,refresh}=useWorkspace(),[err,setErr]=useState<unknown>();const fields=config[kind].fields;const shape=Object.fromEntries(fields.map(f=>[f.key,f.type==='number'?z.coerce.number().nonnegative().finite():z.string().min(1)]));const form=useForm<Record<string,unknown>,unknown,Data>({resolver:zodResolver(z.object(shape)),defaultValues:Object.fromEntries(fields.map(f=>[f.key,row?.data[f.key]??f.default??(f.type==='date'?month+'-01':f.type==='month'?month:f.options?.[0]??'')]))});const clear=useDraft(kind+':'+scope+':'+(row?.id||'new'),form);const goals=useQuery({queryKey:['goals',scope],queryFn:()=>list<Data>('goals',scope),enabled:kind==='goal-contributions'});return <Dialog title={row?t('Edit')+' '+t(config[kind].title):t(addAction[kind])} onClose={close}><p>{t(scope==='family'?'Shared with family':'Private to you')}</p><form onSubmit={form.handleSubmit(async data=>{try{row?await update(kind,scope,row,data):await create(kind,scope,data);clear();refresh();close()}catch(e){setErr(e)}})}>{fields.map(f=><Field key={f.key} label={t(({name:'Name',amount:'Amount',date:'Date',saved:'Saved',extra:'Monthly contribution',threshold:'Alert threshold (%)',rate:'Rate',months:'Months',goalId:'Savings goal',asOf:'Rate date',currency:'Currency',source:'Source',qty:'Quantity',side:'Side',limit:'Limit',payment:'Payment'} as Record<string,string>)[f.key]||f.key)} error={form.formState.errors[f.key]?.message?t('Check the entered values'):undefined}>{f.key==='goalId'?<select {...form.register(f.key)}><option value="">Select goal</option>{goals.data?.map(g=><option key={g.id} value={g.id}>{String(g.data.name)}</option>)}</select>:f.type==='select'?<select {...form.register(f.key)}>{f.options?.map(v=><option key={v}>{v}</option>)}</select>:<input type={f.type} step={f.type==='number'?'any':undefined} {...form.register(f.key)}/>}</Field>)}<ErrorText error={err}/><button className="primary" disabled={form.formState.isSubmitting}>{t('Save')}</button></form></Dialog>}



