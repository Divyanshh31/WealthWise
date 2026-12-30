import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {AreaChart,Area,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid,PieChart,Pie,Cell} from 'recharts';
import {useTranslation} from 'react-i18next';
import {useSearchParams} from 'react-router-dom';
import {useWorkspace} from './Layout';
import {Card,fmt,useToast} from '../components/ui';
import {Link,useNavigate} from 'react-router-dom';import {useStored,vault} from '../components/workspaceStorage';
import {Odometer,InViewReveal,useParallax} from '../components/motion';
import type {Money} from '../api/types';
type Goal={id?:string;name:string;saved:Money;amount:Money;progress:number};
type Snapshot={label:string;value:Money;detail:string};
function SnapshotCarousel({items,currency,locale}:{items:Snapshot[];currency:string;locale:string}){
 const [active,setActive]=useState(0);
 return <InViewReveal index={2}><section className="snapshot" aria-label="Financial snapshot carousel"><div className="snapshot-head"><div><span className="eyebrow">FINANCIAL PULSE</span><h2>At a glance</h2></div><div className="carousel-controls"><button aria-label="Previous snapshot" onClick={()=>setActive(i=>(i+items.length-1)%items.length)}>&#8592;</button><button aria-label="Next snapshot" onClick={()=>setActive(i=>(i+1)%items.length)}>&#8594;</button></div></div><div className="carousel-track">{[-1,0,1].map(offset=>{const i=(active+offset+items.length)%items.length,x=items[i];return <article key={x.label} className="snapshot-card" data-position={offset} data-active={active===i} tabIndex={0} role="button" aria-pressed={active===i} aria-label={x.label+": "+fmt(x.value?.amount,currency,locale)+". "+x.detail} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setActive(i)}}} onClick={()=>setActive(i)}><small>{x.label}</small><strong><Odometer value={x.value?.amount} currency={currency} locale={locale}/></strong><p>{x.detail}</p></article>})}</div><span className="sr-only" aria-live="polite">Focused snapshot: {items[active].label}</span></section></InViewReveal>
}
function GoalStack({goals,currency,locale}:{goals:Goal[];currency:string;locale:string}){
 const getKey=(g:Goal)=>g.id||g.name;const [order,setOrder]=useState<string[]>([]),[dragging,setDragging]=useState<string|null>(null);const toast=useToast();
 const ids=goals.map(getKey),signature=ids.join('|');useEffect(()=>{setOrder(old=>[...old.filter(id=>ids.includes(id)),...ids.filter(id=>!old.includes(id))])},[signature]);
 const list=[...goals].sort((a,b)=>{const ai=order.indexOf(getKey(a)),bi=order.indexOf(getKey(b));return (ai<0?Infinity:ai)-(bi<0?Infinity:bi)});
 function reorder(from:string,to:string){if(from===to)return;const next=list.map(getKey);const a=next.indexOf(from),b=next.indexOf(to);if(a<0||b<0)return;next.splice(a,1);next.splice(b,0,from);setOrder(next);setDragging(null);toast('Goal display order updated')}
 return <div className="goal-stack">{list.length===0&&<p>No savings goals yet.</p>}{list.map((g,index)=>{const id=getKey(g);return <InViewReveal key={id} index={index}><article className="goal-tile" draggable data-dragging={dragging===id} onDragStart={e=>{setDragging(id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id)}} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='move'}} onDrop={e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain');reorder(from,id);setDragging(null)}} onDragEnd={()=>setDragging(null)}>
 <div className="row"><b>{g.name}</b><div className="goal-tools"><span className="goal-handle" aria-hidden="true">&#8942;&#8942;</span><button disabled={index===0} aria-label={'Move '+g.name+' up'} onClick={()=>reorder(id,getKey(list[index-1]))}>&#8593;</button><button disabled={index===list.length-1} aria-label={'Move '+g.name+' down'} onClick={()=>reorder(id,getKey(list[index+1]))}>&#8595;</button></div></div>
 <div className="row goal-money"><span>{fmt(g.saved?.amount,currency,locale)} of {fmt(g.amount?.amount,currency,locale)}</span><b>{Math.round((g.progress||0)*100)}%</b></div><progress aria-label={g.name+' progress'} max={1} value={Math.max(0,Math.min(1,g.progress??0))}/></article></InViewReveal>})}</div>
}
export function DashboardPage(){
 const w=useWorkspace(),nav=useNavigate();
 const [alias]=useStored(vault(w,'aliases'),{} as Record<string,string>,localStorage);
 const drill=(category:string)=>nav('/transactions?'+new URLSearchParams({scope:w.scope,month:w.month,period:String(w.period)}),{state:{category}});
 const depth=useParallax<HTMLDivElement>();
 const {t}=useTranslation(),{dashboard:d,account,period}=useWorkspace(),[q,setQ]=useSearchParams();
 const v=d as unknown as {selected:{balance:Money;income:Money;expenses:Money;categories:Record<string,Money>};balanceSeries:{month:string;balance:Money}[];netWorth:Money;netChangeRatio:number;budgetAlerts:{name:string;ratio:number}[];budgets?:{name:string;spent:Money;limit:Money}[];upcomingDues:{name:string;date:string;payment:Money}[];goals:Goal[];combinedAvailable:boolean;freeCashFlow:Money;debtTotal:Money};
 const m=(x:Money)=>fmt(x?.amount,account.currency,account.language);
 const values=useMemo(()=>v.balanceSeries.map(x=>({month:x.month,amount:x.balance.amount})),[v.balanceSeries]);
 const cats=useMemo(()=>Object.entries(v.selected.categories).filter(x=>x[1].amount!==null).map(([name,x])=>({name,value:x.amount||0})),[v.selected.categories]);
 const colors=['#639d91','#ffa4a4','#9fbcb0','#cc777d','#ffbabb','#d9d4b1'];const chartCats=useMemo(()=>cats.filter(x=>x.value>0),[cats]);
 const total=v.selected.expenses;
 const cashflow=v.freeCashFlow, debt=v.debtTotal;
 const suffix='?'+new URLSearchParams({scope:w.scope,month:w.month,period:String(w.period)});
 const nextPayment=[...v.upcomingDues].sort((a,b)=>a.date.localeCompare(b.date))[0];
 const snapshots:Snapshot[]=[{label:'Net worth',value:v.netWorth,detail:'Assets minus recorded liabilities'},{label:'Monthly income',value:v.selected.income,detail:'Recorded income for the selected month'},{label:'Outstanding debt',value:debt,detail:'Recorded debt balance'}];
 const currency=account.currency,locale=account.language;
 const number=(x:Money)=><Odometer value={x?.amount} currency={currency} locale={locale}/>;
 return <div ref={depth} className="dashboard-stack">
 <section className="overview-summary" aria-label={t('Monthly overview')}>
  <Card className="overview-summary-primary" title={t('Available after bills')}>
   <strong>{number(cashflow)}</strong><p>{t('Income minus spending and loan payments')}</p>
   <Link to={'/simulator'+suffix}>{t('Compare scenarios')} ↗</Link>
  </Card>
  <Card title={t('Next payment')}>
   <strong>{nextPayment?m(nextPayment.payment):'—'}</strong>
   <p>{nextPayment?nextPayment.name+' · '+new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(nextPayment.date+'T00:00:00Z')):t('No upcoming payments')}</p>
   <Link to={'/loans'+suffix}>{t('Loans & credit')} ↗</Link>
  </Card>
  <Card title={t('Budget alerts')}>
   <strong>{v.budgetAlerts.length}</strong><p>{v.budgetAlerts.length?v.budgetAlerts.map(item=>t(item.name)).join(', '):t('Within limits')}</p>
   <Link to={v.budgetAlerts.length?'#budget-attention':'/budgets'+suffix}>{t('Review budgets')} ↗</Link>
  </Card>
 </section>
 {v.budgetAlerts.length>0&&<section id="budget-attention"><Card title={t('Budgets to review')} className="overview-alerts">{v.budgetAlerts.map(b=>{
  const budget=v.budgets?.find(item=>item.name===b.name);
  const spent=budget?.spent.amount, limit=budget?.limit.amount;
  const left=spent==null||limit==null?null:limit-spent;
  const budgetUrl='/budgets?'+new URLSearchParams({scope:w.scope,month:w.month,period:String(w.period)});
  return <article className="notice" key={b.name}>
   <div className="row"><div><b>{b.name}</b>{left!=null&&<span> · {fmt(Math.abs(left),currency,locale)} {left<0?t('over budget'):t('left')}</span>}</div><strong>{Math.round(b.ratio*100)}%</strong></div>
   <progress aria-label={b.name+' budget utilization'} max={1} value={Math.min(1,Math.max(0,b.ratio))}/>
   <div className="actions">
    <button type="button" onClick={()=>drill(b.name)}>{t('Review transactions')}</button>
    <Link className="secondary workspace-action-link" to={budgetUrl} state={{editBudget:b.name}}>{t(w.scope==='family'&&w.family.role==='VIEWER'?'View budget':'Edit budget')}</Link>
   </div>
  </article>;
 })}</Card></section>}
 <details className="card tool-disclosure"><summary>{t('Balances and spending')}</summary><div className="overview-grid">
 <Card className="hero"><div className="row"><span className="balance-label">{t('Ledger balance')}</span><select aria-label="Chart period" value={period} onChange={e=>{const n=new URLSearchParams(q);n.set('period',e.target.value);setQ(n)}}>{[3,6,12].map(x=><option key={x} value={x}>{x} months</option>)}</select></div>
 <h2>{number(v.selected.balance)}</h2><div className="balance-meta">Net cash-flow change vs last month: {v.netChangeRatio==null?'-':Math.round(v.netChangeRatio*100)+'%'}</div>
 {v.combinedAvailable?<div className="chart" aria-label="Monthly balance graph"><ResponsiveContainer width="100%" height="100%"><AreaChart data={values} margin={{top:15,bottom:0,left:0,right:6}}><defs><linearGradient id="balance-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#87f0c1" stopOpacity={.55}/><stop offset="100%" stopColor="#87f0c1" stopOpacity={.02}/></linearGradient></defs><CartesianGrid strokeDasharray="4 5" stroke="#c1e5d646" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize:11}}/><YAxis hide/><Tooltip formatter={(value:number)=>fmt(value,currency,locale)}/><Area type="monotone" dataKey="amount" stroke="#a7f4c8" strokeWidth={3} fill="url(#balance-fill)" isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>:<p role="status">Missing exchange rates. Combined totals unavailable; add manual rates in Settings.</p>}
 <div className="stats-row"><div><small>Money in</small><strong>{number(v.selected.income)}</strong></div><div><small>Money out</small><strong>{number(v.selected.expenses)}</strong></div></div>
 <details><summary>View underlying chart data</summary><table><caption>Monthly balance</caption><thead><tr><th>Month</th><th>Balance</th></tr></thead><tbody>{values.map(x=><tr key={x.month}><td>{x.month}</td><td>{fmt(x.amount,currency,locale)}</td></tr>)}</tbody></table></details></Card>
 <Card className="spending-card" title={t('Spending breakdown')}><p className="card-subtitle">Where your money went this month</p><div className="chart" aria-label="Spending category graph">{chartCats.length>0?<ResponsiveContainer width="100%" height="100%"><PieChart><Pie onClick={x=>drill(x.name)} cursor="pointer" data={chartCats} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="91%" paddingAngle={3} stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false}>{chartCats.map(x=><Cell key={x.name} fill={colors[cats.findIndex(c=>c.name===x.name)%colors.length]}/>)}</Pie><Tooltip formatter={(value:number)=>fmt(value,currency,locale)}/></PieChart></ResponsiveContainer>:<div className="empty">No spending yet.</div>}</div><div className="breakdown-total">Total spent <strong>{number(total)}</strong></div><div className="category-list">{cats.map((x,i)=><button className="category-row drill" key={x.name} onClick={()=>drill(x.name)}><span className="category-name"><i className="category-dot" style={{'--cat-color':colors[i%colors.length]} as CSSProperties}/>{alias[x.name]||t(x.name)}</span><strong>{fmt(x.value,currency,locale)}</strong></button>)}</div></Card>
 </div><SnapshotCarousel items={snapshots} currency={currency} locale={locale}/><Link to={'/insights'+suffix}>{t('View insights')} ↗</Link></details>
 <Card title={t('Savings goals')}><p className="card-subtitle">Drag to rearrange your view or use the arrows.</p><GoalStack goals={v.goals} currency={currency} locale={locale}/></Card>
 </div>
}




