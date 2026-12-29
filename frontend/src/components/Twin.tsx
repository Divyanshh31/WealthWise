import {useState} from 'react';import {useTranslation} from 'react-i18next';
import {LineChart,Line,ResponsiveContainer,Tooltip,XAxis,YAxis,CartesianGrid} from 'recharts';
import type {Workspace} from '../pages/Layout';
import {fmt,Card} from './ui';
import {scenarios,projection,future,emi,type Plan} from './planning';

export function vault(w:Workspace,feature:string){
 return ['ww-cache:studio',w.family.me,w.scope,w.scope==='family'?w.family.family:'',feature].join(':')
}
export function useStored<T>(key:string,fallback:T,storage:Storage=sessionStorage){
 const [state,setState]=useState<T>(()=>{try{return JSON.parse(storage.getItem(key)??'null')??fallback}catch{return fallback}});
 function save(next:T){setState(next);try{storage.setItem(key,JSON.stringify(next))}catch{ /* Private browsing can block storage. */ }}
 return [state,save] as const
}
type Props={w:Workspace};
const controls:[keyof Plan,string,number,number][]=[
 ['income','Monthly income',500000,1000],['expenses','Living costs',300000,500],['payments','Existing payments',200000,500],
 ['invest','Monthly SIP',150000,500],['rate','Annual return %',30,.5],['years','Horizon · years',30,1],
 ['cost','Upfront cost',2500000,5000],['loan','New loan',10000000,10000],['apr','Loan APR %',30,.1],['term','Loan months',360,1],
 ['loss','Monthly income loss',500000,1000],['duration','Months affected',360,1],['raise','Monthly raise',200000,500]
];
export function Twin({w}:Props){
 const {t}=useTranslation();
 const d=w.dashboard as any;
 const start:Plan={income:d.incomeInr?.amount??0,expenses:d.expensesInr?.amount??0,payments:d.debts.reduce((s:number,x:{monthlyPaymentInr:number})=>s+(x.monthlyPaymentInr??0),0),balance:d.displayCurrency==='INR'?d.selected.balance.amount??0:0,years:10,invest:0,rate:8,loan:0,apr:9,term:60,cost:0,loss:0,duration:0,raise:0};
 const [p,set]=useState(start),[name,title]=useState('My plan');
 const [saved,save]=useStored<{name:string;plan:Plan}[]>(vault(w,'twin:'+w.month),[]);
 const [compare,select]=useState(-1);
 const run=projection(p),other=saved[compare]?projection(saved[compare].plan):null;
 const graph=run.points.map((x,i)=>({...x,comparison:other?.points[i]?.scenario}));
 const money=(v:number)=>fmt(Math.round(v),'INR',w.account.language);
 const setValue=(k:keyof Plan,n:number)=>set({...p,[k]:Math.max(k==='years'||k==='term'?1:0,n)});
 return <Card className="studio twin">
  <div className="studio-heading"><div><small>WEALTH TWIN · INR</small><h2>Explore your next move</h2></div>
  <button onClick={()=>{set(start);title('My plan');select(-1)}}>{t('Reset')}</button></div>
  <div className="chips">{Object.entries(scenarios).map(([label,patch])=><button key={label} aria-pressed={label===name} onClick={()=>{title(label);set({...start,...patch,...(['Job loss','Early retirement'].includes(label)?{loss:start.income}:{})})}}>{label}</button>)}</div>
  <p className="muted">Illustrative presets. Edit any figure before comparing. Liquid cash plus SIP value, excluding purchased assets, taxes, inflation and outstanding principal. Existing payments stay fixed. Negative cash is an unfunded shortfall.</p>
  {(!d.combinedAvailable||d.displayCurrency!=='INR')&&<p className="notice">Check starting values. Unavailable INR inputs start at zero.</p>}
  <div className="twin-layout"><div className="controls">
   <label>Starting cash (₹)<input type="number" value={p.balance} onChange={e=>set({...p,balance:Number(e.target.value)})}/></label>
   {controls.map(([k,label,max,step])=><label key={k}>{t(label)}<input type="number" min={k==='term'||k==='years'?1:0} max={max} step="any" value={p[k]} onChange={e=>{const n=Number(e.target.value);setValue(k,['term','years','duration'].includes(k)?Math.min(max,Math.floor(n)):k==='apr'||k==='rate'?Math.min(max,n):Math.min(1e10,n))}}/>
    <input type="range" aria-label={label+' slider'} min={k==='term'||k==='years'?1:0} max={Math.max(max,p[k])} step={step} value={p[k]} onChange={e=>setValue(k,+e.target.value)}/></label>)}
  </div><div className="plot">
   <div className="scoreline"><div>Year {p.years} · plan<strong>{money(run.end.scenario)}</strong></div><div>Baseline<strong>{money(run.end.baseline)}</strong></div><div>New EMI<strong>{money(run.payment)}</strong></div></div>
   <ResponsiveContainer width="100%" height={270}><LineChart data={graph} margin={{left:4,right:14,top:18}}>
    <CartesianGrid stroke="var(--line)" vertical={false}/><XAxis dataKey="year" stroke="var(--muted)"/><YAxis width={68} tickFormatter={n=>Intl.NumberFormat('en-IN',{notation:'compact'}).format(n)} stroke="var(--muted)"/>
    <Tooltip formatter={(v:number)=>money(v)} contentStyle={{background:'var(--card)',borderRadius:12}} labelFormatter={n=>'Year '+n}/>
    <Line dataKey="baseline" stroke="var(--muted)" strokeDasharray="4 5" dot={false} isAnimationActive={false}/>
    <Line dataKey="scenario" stroke="var(--blue)" strokeWidth={3} dot={false} isAnimationActive={false}/>
    {other&&<Line dataKey="comparison" stroke="#cf7564" strokeWidth={2} dot={false} isAnimationActive={false}/>}
   </LineChart></ResponsiveContainer>
   <p>Solid · plan &nbsp; / &nbsp; Dashed · baseline {other&&' / Coral · '+saved[compare].name}</p>
   <p className={run.low<0?'notice':'muted'}>Lowest cash balance {money(run.low)} · Ending SIP {money(run.end.assets)}</p>
   <div className="actions"><input aria-label="Plan title" maxLength={50} value={name} onChange={e=>title(e.target.value)}/>
   <button className="primary" disabled={!name.trim()||saved.length>=20} onClick={()=>{save([...saved,{plan:p,name}]);select(saved.length)}}>{t('Save comparison')}</button></div>
   <small>Saved in this tab for {w.month}. Compare overlapping years.</small>
   {saved.map((x,i)=><div className="row" key={i}><b>{x.name} · {x.plan.years}y</b><div className="actions"><button aria-pressed={compare===i} onClick={()=>select(compare===i?-1:i)}>{t('Compare')}</button><button onClick={()=>{title(x.name);set(x.plan)}}>Load</button><button onClick={()=>{save(saved.filter((_,j)=>j!==i));select(-1)}}>Remove</button></div></div>)}
  </div></div>
 </Card>
}

const modes=['SIP','Fixed deposit','Recurring deposit','Gold','EPF','PPF','EMI','Target savings','Currency'];
export function IndiaLab({w}:Props){
 const [mode,change]=useState('SIP'),[lump,setLump]=useState(100000),[monthly,setMonthly]=useState(5000),[rate,setRate]=useState(7),[years,setYears]=useState(5),[unit,setUnit]=useState(10),[price,setPrice]=useState(7500),[symbol,setSymbol]=useState('USD');
 const [assets,store]=useStored<{mode:string;value:number;label:string}[]>(vault(w,'tracked'),[]);
 const [label,setLabel]=useState('');
 const fields=(name:string,v:number,update:(n:number)=>void,min=0,max=1e10)=><label>{name}<input type="number" step="any" value={v} min={min} max={max} onChange={e=>update(Math.max(min,Math.min(max,+e.target.value)))}/></label>;
 const deposit=mode==='Fixed deposit'?0:monthly,principal=['SIP','Recurring deposit'].includes(mode)?0:lump;
 const amount=mode==='Gold'?unit*price:mode==='EMI'?emi(lump,rate,years*12):mode==='Currency'?lump/price:mode==='Target savings'?lump/years/12:future(principal,deposit,rate,years*12);
 return <Card className="studio"><small>INDIA · PLANNING TOOLS</small><h2>Investment & savings lab</h2>
  <div className="chips">{modes.map(m=><button key={m} aria-pressed={m===mode} onClick={()=>{change(m);setPrice(m==='Currency'?85:7500)}}>{m}</button>)}</div>
  <div className="lab-grid">
   {mode==='Gold'?<>{fields('Grams',unit,setUnit)}{fields('Manual ₹ per gram',price,setPrice,.01)}</>:mode==='Currency'?<>{fields('Amount in ₹',lump,setLump)}<label>Currency<select value={symbol} onChange={e=>setSymbol(e.target.value)}>{['USD','GBP','EUR','JPY','CAD','AUD','AED'].map(c=><option key={c}>{c}</option>)}</select></label>{fields('Manual ₹ per '+symbol,price,setPrice,.0001)}</>:<>
    {!['SIP','Recurring deposit'].includes(mode)&&fields(mode==='Target savings'?'Target ₹':'Starting amount ₹',lump,setLump)}
    {!['Fixed deposit','EMI','Target savings'].includes(mode)&&fields('Monthly deposit ₹',monthly,setMonthly)}
    {mode!=='Target savings'&&fields('Annual rate %',rate,setRate,0,40)}{fields('Years',years,n=>setYears(Math.round(n)),1,50)}</>}
   <div className="lab-result">{['EMI','Target savings'].includes(mode)?'Per month':'Estimated value'}<strong>{fmt(amount,mode==='Currency'?symbol:'INR',w.account.language)}</strong></div>
  </div>
  <p className="muted">Illustrative manual rates. Deposits use a monthly compound estimate, not statutory EPF or PPF rules. No taxes or fees. Target savings assumes no return.</p>
  {mode!=='Currency'&&<div className="actions"><input aria-label="Tracker label" value={label} placeholder="Diwali, wedding, education…" maxLength={60} onChange={e=>setLabel(e.target.value)}/><button disabled={!label.trim()} onClick={()=>{store([...assets,{label,value:amount,mode}]);setLabel('')}}>Track estimate in this tab</button></div>}
  {assets.map((a,i)=><div className="row" key={i}>{a.label} · {a.mode}<b>{fmt(a.value)}</b><button onClick={()=>store(assets.filter((_,j)=>j!==i))}>Remove</button></div>)}
 </Card>
}
