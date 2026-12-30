import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {fmt} from './ui';
import type {Workspace} from '../pages/Layout';

type Money={amount:number|null};
type Totals={income:Money;expenses:Money;net:Money;balance:Money;month:string;categories:Record<string,Money>};
export type Snapshot={
 displayCurrency:string;selected:Totals;previous:Totals;balanceSeries:Totals[];
 debtTotal:Money;debtPayments:Money;freeCashFlow:Money;debtToIncome:number|null;netWorth:Money;
 budgets:{name:string;spent:Money;limit:Money;ratio:number|null;alert:boolean}[];
 goals:{name:string;saved:Money;remaining:Money;progress:number|null;projectedMonth:string|null}[];
 debts:{name:string;amount:Money;payment:Money;date:string}[];
 portfolio:{marketValue:Money;costBasis:Money;unrealized:Money;realized:Money;
 holdings:{name:string;displayedMarketValue:Money;displayedUnrealized:Money}[]};
};
export const topics={
 compare:['vs last month','transactions'],categories:['Spending breakdown','transactions'],
 budget:['Monthly limits','budgets'],debt:['Loans & credit','loans'],goals:['Savings goals','goals'],
 holdings:['Investments','investments'],scenario:['What-if simulator','simulator'],net:['After payments','overview']
} as const;
export type Topic=keyof typeof topics;
export function Spark(){
 return <svg className="ai-spark" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M13 3Q14 15 26 16Q14 17 13 30Q12 17 0 16Q12 15 13 3M25 0Q26 6 32 7Q26 8 25 14Q24 8 18 7Q24 6 25 0"/></svg>
}
export function moneyTools(d:Snapshot,language:string){
 const format=(n:number|null|undefined)=>fmt(n,d.displayCurrency,language);
 const amount=(m:Money)=>format(m.amount);
 const percent=(x:number|null)=>x==null?'—':new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1}).format(x);
 return {amount,format,percent};
}

export function Breakdown({topic,d,language,initialCut=10}:{topic:Topic;d:Snapshot;language:string;initialCut?:number}){
 const {t}=useTranslation();
 const [cut,setCut]=useState(initialCut);
 const {amount,format,percent}=moneyTools(d,language);
 const {selected:s,previous:p}=d;
 type Row=[string,string,string,number?];
 const rows:Row[]=[];
 let headings=['','', ''];
 switch(topic){
  case 'compare':
   headings=['',p.month,s.month];
   for(const [key,label] of [['income','Income'],['expenses','Expenses'],['net','Net']] as const)
    rows.push([t(label),amount(p[key]),amount(s[key])]);
   break;
  case 'categories':
   headings=[t('Category'),p.month,s.month];
   Object.entries(s.categories).filter(([k,v])=>v.amount!==0||p.categories[k]?.amount!==0)
    .sort((a,b)=>(b[1].amount??0)-(a[1].amount??0))
    .forEach(([k,v])=>rows.push([t(k),format(p.categories[k]?.amount),amount(v),s.expenses.amount&&v.amount!=null?v.amount/s.expenses.amount:0]));
   break;
  case 'goals':
   headings=[t('Savings goals'),t('Saved'),t('Remaining')];
   d.goals.forEach(g=>rows.push([g.name+(g.projectedMonth?' · '+t('Projected month')+' '+g.projectedMonth:''),amount(g.saved),amount(g.remaining),g.progress??undefined]));
   break;
  case 'debt':
   headings=[t('Loans & credit'),t('Outstanding'),t('Monthly payments')];
   d.debts.forEach(x=>rows.push([x.name+' · '+x.date,amount(x.amount),amount(x.payment)]));
   break;
  case 'budget':
   headings=[t('Category'),t('Total spent'),t('Monthly limits')];
   [...d.budgets].sort((a,b)=>(b.ratio??-1)-(a.ratio??-1)).forEach(b=>rows.push([t(b.name)+(b.alert?' · '+t('Budget alert'):''),amount(b.spent),amount(b.limit),b.ratio??undefined]));
   break;
  case 'holdings':
   headings=[t('Symbol'),t('Market value'),t('Unrealized')];
   d.portfolio.holdings.forEach(h=>rows.push([h.name,amount(h.displayedMarketValue),amount(h.displayedUnrealized)]));
   break;
  case 'scenario':{
   const free=d.freeCashFlow.amount,expenses=s.expenses.amount;
   if(free==null||expenses==null)return <p>{t('Missing exchange rate')}</p>;
   return <div className="experiment"><label>{t('Expenses')} <b>−{percent(cut/100)}</b>
    <input type="range" min="0" max="100" step="0.5" value={cut} onChange={e=>setCut(+e.target.value)}/></label>
    <div>{t('Expenses')}<strong>{format(expenses*(1-cut/100))}</strong></div>
    <div>{t('After payments')}<strong>{format(free)}</strong></div>
    <div>{t('Projected cash flow')}<output>{format(free+expenses*cut/100)}</output></div>
   </div>
  }
  case 'net':
   rows.push([t('Income'),'',amount(s.income)],[t('Expenses'),'−',amount(s.expenses)],[t('Monthly payments'),'−',amount(d.debtPayments)],[t('After payments'),'=',amount(d.freeCashFlow)]);
 }
 return rows.length?<div className="brief-table">
  {headings[1]&&<div>{headings.map((v,i)=><small key={i}>{v}</small>)}</div>}
  {rows.map(([name,a,b,ratio],i)=><div key={i}><span>{name}</span><span>{a}</span><b>{b}</b>
   {ratio!=null&&<progress aria-label={name+' '+percent(ratio)} max="1" value={Math.max(0,Math.min(1,ratio))}/>}</div>)}
 </div>:<p>{t('No records yet')}</p>
}

export function Brief({page,workspace:w,suffix}:{page:string;workspace:Workspace;suffix:string}){
 const {t}=useTranslation(),[open,setOpen]=useState(false);
 const d=w.dashboard as unknown as Snapshot;
 const {amount,percent}=moneyTools(d,w.account.language);
 const s=d.selected;
 type Metric=[string,string|number];
 const income:Metric=['Income',amount(s.income)],expenses:Metric=['Expenses',amount(s.expenses)],free:Metric=['After payments',amount(d.freeCashFlow)];
 const reports:Record<string,[Topic,Metric,Metric,Metric]>={
  overview:['net',['Net',amount(s.net)],['Monthly payments',amount(d.debtPayments)],free],
  transactions:['categories',income,expenses,['Net',amount(s.net)]],
  budgets:['budget',['Monthly limits',d.budgets.length],['Budget alert',d.budgets.filter(b=>b.alert).length],expenses],
  loans:['debt',['Outstanding',amount(d.debtTotal)],['Monthly payments',amount(d.debtPayments)],['Debt to income',percent(d.debtToIncome)]],
  goals:['goals',['Savings goals',d.goals.length],['Goals reached',d.goals.filter(g=>g.progress!=null&&g.progress>=1).length+' / '+d.goals.length],free],
  investments:['holdings',['Market value',amount(d.portfolio.marketValue)],['Unrealized',amount(d.portfolio.unrealized)],['Realized',amount(d.portfolio.realized)]],
  simulator:['scenario',income,expenses,free],
  insights:['compare',income,expenses,['vs last month',amount(d.previous.expenses)]],
  family:['net',['Member',w.family.members?.length??0],['Workspace',t(w.scope==='family'?'Shared':'Personal')],free],
  reports:['compare',income,expenses,['Net',amount(s.net)]],
  settings:['net',['Currency',d.displayCurrency],['Language',w.account.language],['Workspace',t(w.scope==='family'?'Shared':'Personal')]]
 };
 if(!reports[page])return null;
 const [topic,...metrics]=reports[page];
 return <section className="brief">
  <div className="brief-grid">
   {metrics.map(([label,value],i)=><div className="brief-value" key={i}><small>{t(label)}</small><strong>{value}</strong></div>)}
   <div className="brief-tools">
    <button aria-expanded={open} onClick={()=>setOpen(!open)}>{t(topics[topic][0])} <span aria-hidden="true">{open?'−':'+'}</span></button>
    <Link to={'/assistant'+suffix} state={{topic}}><Spark/>{t('Ask')} AI</Link>
   </div>
  </div>
  {open&&<Breakdown topic={topic} d={d} language={w.account.language}/>}
 </section>
}
