import {useState} from 'react';import {useTranslation} from 'react-i18next';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import {Area,AreaChart,ResponsiveContainer,Tooltip,XAxis,CartesianGrid,RadarChart,PolarGrid,PolarAngleAxis,Radar,Treemap,BarChart,Bar,Cell,ScatterChart,Scatter,YAxis,ZAxis} from 'recharts';
import type {Workspace} from '../pages/Layout';
import {transactions,dashboard} from '../api/resources';
import type {Row,Transaction} from '../api/types';
import {Card,fmt,ErrorText,Loading} from './ui';
import {moneyTools,type Snapshot} from './Brief';
import {IndiaLab,Twin} from './Twin';
import {useStored,vault} from './workspaceStorage';

type Props={w:Workspace};
const colors=['#4f9788','#dc847c','#7093c0','#bb9551','#849168','#9278a6'];
const dayCount=(m:string)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate();
const suffix=(w:Workspace)=>'?'+new URLSearchParams({scope:w.scope,month:w.month,period:String(w.period)});
type Data=Snapshot&{wellness:number|null;upcomingDues:{name:string;date:string;payment:{amount:number}}[];transactionAmounts:Record<string,{amount:number|null}>};
function data(w:Workspace){return w.dashboard as unknown as Data}
function useLedger(w:Workspace,months=1){
 return useQuery({queryKey:['studio-ledger',w.scope,w.month,months],queryFn:async()=>{
  const start=new Date(w.month+'-01T00:00:00Z');start.setUTCMonth(start.getUTCMonth()-months+1);
  const items:Row<Transaction>[]=[];let cursor:string|undefined;
  do{const part=await transactions(w.scope,{from:start.toISOString().slice(0,10),to:w.month+'-'+dayCount(w.month),size:100,cursor});
   items.push(...part.items);cursor=part.nextCursor||undefined;
  }while(cursor);
  return items;
 }});
}
function Gauge({ratio,label}:{ratio:number|null;label:string}){
 return <div className="meter" aria-label={label} style={{background:ratio==null?'var(--line)':'conic-gradient('+(ratio>1?'#cf746d':'var(--blue)')+' '+Math.max(0,Math.min(100,ratio*100))+'%,var(--line) 0)'}}><b>{ratio==null?'—':Math.round(ratio*100)+'%'}</b></div>
}

function Flow({w}:Props){
 const d=data(w),{format}=moneyTools(d,w.account.language),s=d.selected;
 const flows=[['Expenses',s.expenses.amount],['Payments',d.debtPayments.amount],['Available',d.freeCashFlow.amount]] as const;
 if(flows.some(x=>x[1]==null)||s.income.amount==null)return <p>Exchange rates needed for cash flow.</p>;
 const sum=flows.reduce((a,x)=>a+Math.max(0,x[1]!),0);
 let offset=0;
 return <div className="flow">
  <div><small>INCOME</small><strong>{format(s.income.amount)}</strong>{d.freeCashFlow.amount!<0&&<p>Shortfall {format(-d.freeCashFlow.amount!)}</p>}</div>
  <svg viewBox="0 0 210 162" preserveAspectRatio="none" aria-label="Monthly flow including any shortfall" role="img">{flows.map(([label,v],i)=>{
   const width=sum?Math.max(v!,0)/sum*50:0;
   const y=55+offset+width/2;offset+=width;
   return <path key={label} d={'M0 '+y+' C105 '+y+' 105 '+(27+i*54)+' 210 '+(27+i*54)} fill="none" stroke={colors[i]} strokeWidth={width} opacity=".75"/>
  })}</svg>
  <div>{flows.map(([label,n],i)=><Link key={label} to={'/'+['transactions','loans','simulator'][i]+suffix(w)}>{label}<b>{format(n)}</b></Link>)}</div>
 </div>
}
function Trends({w}:Props){
 const [metric,set]=useState<'balance'|'net'|'expenses'|'worth'>('balance');
 const d=data(w),{format}=moneyTools(d,w.account.language);
 const worth=useQuery({queryKey:['worth-series',w.scope,w.month,w.period,w.account.currency],enabled:metric==='worth',queryFn:async()=>Promise.all(d.balanceSeries.map(async x=>data({...w,dashboard:await dashboard(w.scope,x.month,3)}).netWorth.amount))});
 const rows=d.balanceSeries.map((x,i)=>({month:x.month,value:metric==='worth'?worth.data?.[i]:x[metric].amount}));
 return <><div className="chips">{(['balance','net','expenses','worth'] as const).map(x=><button key={x} aria-pressed={metric===x} onClick={()=>set(x)}>{x==='worth'?'Net worth':x}</button>)}</div>
 {metric==='worth'&&<p className="muted">Month-end balances with current portfolio and debt values. Historical holdings are not reconstructed.</p>}
 {metric==='worth'&&worth.isLoading?<Loading/>:<ResponsiveContainer width="100%" height={190}><AreaChart data={rows} margin={{left:24,right:24,top:18}}>
 <CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="month" tick={{fill:'var(--muted)',fontSize:11}}/><Tooltip contentStyle={{background:'var(--card)'}} formatter={(v:number)=>format(v)}/><Area dataKey="value" type="monotone" fill="var(--swatch-mint)" stroke="var(--blue)" strokeWidth={3} isAnimationActive={false}/></AreaChart></ResponsiveContainer>}
 <ErrorText error={worth.error}/></>
}
function Habits({w}:Props){
 const d=data(w),s=d.selected,inc=s.income.amount;
 if(!inc||d.freeCashFlow.amount==null||s.expenses.amount==null||d.debtToIncome==null)return <p>Record income and complete exchange rates to see these ratios.</p>;
 const chart=[['After bills',d.freeCashFlow.amount/inc],['Expenses',s.expenses.amount/inc],['Debt',d.debtToIncome],['Net',(s.net.amount??0)/inc]].map(([name,v])=>({name,share:Math.round(Math.max(0,+v)*100)}));
 return <><ResponsiveContainer width="100%" height={206}><RadarChart data={chart}><PolarGrid/><PolarAngleAxis dataKey="name" tick={{fontSize:11,fill:'var(--muted)'}}/><Tooltip/><Radar dataKey="share" stroke="var(--blue)" fill="#69a99a" fillOpacity={.45} isAnimationActive={false}/></RadarChart></ResponsiveContainer><small>Share of income (%) · Negative values shown as zero.</small></>
}
function Milestones({w}:Props){
 const d=data(w),s=d.selected;
 const [challenge,set]=useStored(vault(w,'challenge:'+w.month),20);
 const [visits,visit]=useStored<string[]>(vault(w,'check-ins'),[],localStorage);
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
 let streak=0;
 const cursor=new Date(today+'T00:00:00Z');
 if(!visits.includes(today))cursor.setUTCDate(cursor.getUTCDate()-1);
 while(visits.includes(cursor.toISOString().slice(0,10))){streak++;cursor.setUTCDate(cursor.getUTCDate()-1)}
 const rate=s.income.amount&&d.freeCashFlow.amount!=null?100*d.freeCashFlow.amount/s.income.amount:0;
 const badges:[string,boolean][]=[['First step',Object.keys(d.transactionAmounts).length>0],['Goal getter',d.goals.some(x=>x.progress!=null&&x.progress>=1)],['Safety first',!!s.expenses.amount&&(s.balance.amount??0)>=3*s.expenses.amount],['Budget keeper',!!d.budgets.length&&d.budgets.every(b=>b.ratio!=null&&b.ratio<=1)],['No outstanding debt',d.debtTotal.amount===0],['Investor',(d.portfolio.marketValue.amount??0)>0],['Family planner',!!w.family.accepted&&w.scope==='family'&&!!d.goals.length],['Monthly challenge',rate>=challenge]];
 return <><div className="badges">{badges.map(([key,hit])=><span key={key} data-earned={hit}>{hit?'✦':'○'} {key}</span>)}</div>
 <div className="row"><b>{streak} day check-in streak {streak>=30?'✦':''}</b><button disabled={visits.includes(today)} onClick={()=>visit([...visits.slice(-364),today])}>{visits.includes(today)?'Checked in':'Check in today'}</button></div>
 <label>Monthly challenge · retain {challenge}% of income after payments<input type="range" min={1} max={70} value={challenge} onChange={e=>set(+e.target.value)}/></label>
 <small>Safety first means a ledger balance covering three months of current expenses. Badges reflect this workspace snapshot.</small></>
}
function MonthlyBrief({w}:Props){
 const d=data(w),{format}=moneyTools(d,w.account.language),s=d.selected;
 const diff=s.expenses.amount==null||d.previous.expenses.amount==null?null:s.expenses.amount-d.previous.expenses.amount;
 const top=Object.entries(s.categories).filter(([,x])=>x.amount!=null&&x.amount>0).sort((a,b)=>b[1].amount!-a[1].amount!)[0];
 const hour=new Date().getHours();
 return <section className="briefing">
  <div className="tilt-stage" onPointerMove={e=>{
   if(e.pointerType==='touch'||window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion!=='Standard')return;
   const r=e.currentTarget.getBoundingClientRect();
   e.currentTarget.style.setProperty('--turn',((e.clientX-r.left)/r.width-.5)*16+'deg');
   e.currentTarget.style.setProperty('--lean',((e.clientY-r.top)/r.height-.5)*-16+'deg')
  }} onPointerLeave={e=>{e.currentTarget.style.removeProperty('--turn');e.currentTarget.style.removeProperty('--lean')}}>
   <div className="wealth-pass"><small>WEALTHWISE / {w.scope.toUpperCase()}</small><strong>{format(d.netWorth.amount)}</strong><span>Net worth · {w.month}</span></div>
  </div>
  <div><small>YOUR MONTHLY BRIEF</small><h3>Good {hour<12?'morning':hour<18?'afternoon':'evening'}</h3>
  <p>{diff==null?'Add exchange rates for a comparison.':diff===0?'Recorded expenses match last month.':'Expenses are '+format(Math.abs(diff))+(diff>0?' higher':' lower')+' than in '+d.previous.month+'.'}
   {top&&' '+top[0]+' leads at '+format(top[1].amount)+'.'}</p>
  <p>Budget alerts · {d.budgets.filter(x=>x.alert).length} &nbsp; / &nbsp; Payments due within 30 days · {d.upcomingDues.length}</p>
  <Link to={'/assistant'+suffix(w)} state={{topic:'compare'}}>Explore with Copilot ↗</Link></div>
 </section>
}
function Board({w}:Props){
 const {t}=useTranslation();
 const d=data(w),{amount}=moneyTools(d,w.account.language);
 const panels=['Money flow','Financial health','Trends','Milestones','Upcoming payments','Income mix'];
 const [order,save]=useStored(vault(w,'widgets'),panels,localStorage);
 const [hidden,hide]=useStored<string[]>(vault(w,'hidden'),[],localStorage);
 const [edit,set]=useState(false);
 function move(a:number,b:number){if(a<0||b<0||b>=order.length)return;const next=[...order];next.splice(b,0,...next.splice(a,1));save(next)}
 return <section className="board"><div className="studio-heading"><h2>{t('Financial trends and milestones')}</h2><button onClick={()=>set(!edit)}>{t(edit?'Done':'Arrange widgets')}</button></div>
 <MonthlyBrief w={w}/>
 {edit&&<div className="chips">{panels.map(p=><button key={p} aria-pressed={!hidden.includes(p)} onClick={()=>hide(hidden.includes(p)?hidden.filter(x=>x!==p):[...hidden,p])}>{t(p)}</button>)}<button onClick={()=>{save(panels);hide([])}}>Reset layout</button></div>}
 <div className="bento">{order.map((name,i)=>hidden.includes(name)?null:<section className="card studio" key={name} draggable={edit} onDragStart={e=>e.dataTransfer.setData('text/ww-widget',String(i))} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const v=e.dataTransfer.getData('text/ww-widget');if(v!=='')move(+v,i)}}>
 <div className="studio-heading"><h3>{t(name)}</h3>{edit&&<div className="actions"><button disabled={!i} onClick={()=>move(i,i-1)}>←</button><button disabled={i===order.length-1} onClick={()=>move(i,i+1)}>→</button></div>}</div>
 {name==='Money flow'?<Flow w={w}/>:name==='Financial health'?<div className="health"><Gauge ratio={d.wellness==null?null:d.wellness/100} label="Wellness score"/><p>Experimental score based on savings and debt payments. No bureau data.</p></div>:name==='Trends'?<Trends w={w}/>:name==='Milestones'?<Milestones w={w}/>:name==='Income mix'?<Habits w={w}/>:d.upcomingDues.length?[...d.upcomingDues].sort((a,b)=>a.date.localeCompare(b.date)).map((x,i)=><div className="row" key={i}>{x.date} · {x.name}<b>{amount(x.payment)}</b></div>):<p>No payments due in the next 30 days.</p>}
 </section>)}</div></section>
}

function Ledger({w,family=false}:{w:Workspace;family?:boolean}){
 const {t}=useTranslation();
 const query=useLedger(w,3),all=query.data??[],d=data(w);
 const [day,pick]=useState(0),[owner,choose]=useState(''),[salary,setSalary]=useStored(vault(w,'payday'),1);
 const {format}=moneyTools(d,w.account.language);
 const expenses=all.filter(r=>r.data.kind==='EXPENSE');
 const current=expenses.filter(r=>r.data.date.startsWith(w.month));
 const total=(rs:typeof current)=>rs.some(r=>d.transactionAmounts[r.id]?.amount==null)?null:rs.reduce((s,r)=>s+d.transactionAmounts[r.id].amount!,0);
 const dates=Array.from({length:dayCount(w.month)},(_,i)=>total(current.filter(r=>+r.data.date.slice(-2)===i+1)));
 const max=Math.max(1,...dates.map(x=>x??0));
 const merchants=[...new Set(expenses.map(r=>r.data.description.trim().toLowerCase()))].filter(n=>new Set(expenses.filter(r=>r.data.description.trim().toLowerCase()===n).map(r=>r.data.date.slice(0,7))).size>1);
 const selected=current.filter(r=>(!day||+r.data.date.slice(-2)===day)&&(!owner||r.ownerId===owner));
 if(query.isLoading)return <Loading/>;
 if(query.error)return <ErrorText error={query.error}/>;
 return <Card className="studio" title={family?'Shared expense breakdown':t('Spending calendar')}>
 {family?<div className="chips"><button onClick={()=>choose('')}>All members</button>{w.family.members?.map(m=><button aria-pressed={owner===m.account} key={m.account} onClick={()=>choose(m.account)}>{m.email} · {total(current.filter(r=>r.ownerId===m.account))==null?'—':format(total(current.filter(r=>r.ownerId===m.account)))}</button>)}</div>:<>
 <div className="calendar-map">{dates.map((n,i)=><button key={i} aria-pressed={day===i+1} title={format(n)} onClick={()=>pick(day===i+1?0:i+1)} style={{background:'color-mix(in srgb,var(--swatch-mint) '+(15+80*(n??0)/max)+'%,var(--card))'}}>{i+1}{salary===i+1?' ✦':''}</button>)}</div>
 <label>Salary day ✦ <input type="range" min={1} max={dates.length} value={Math.min(salary,dates.length)} onChange={e=>setSalary(+e.target.value)}/></label>
 <p>Before payday {format(total(current.filter(r=>+r.data.date.slice(-2)<salary)))} · From payday {format(total(current.filter(r=>+r.data.date.slice(-2)>=salary)))}</p>
 <p>Possible repeats · same description in multiple months over the last three months</p><div className="chips">{merchants.length?merchants.map(m=><Link key={m} to={'/transactions'+suffix(w)} state={{search:m}}>{m}</Link>):'None detected'}</div></>}
 <h3>{day?w.month+'-'+day:w.month} · {format(total(selected))}</h3>
 <div className="journal">{selected.map(({data:x,id})=><div key={id} className="row"><span className="monogram">{x.description.slice(0,2).toUpperCase()}</span><span>{x.date} · {x.description} <small>{/upi|@ok|@ybl/i.test(x.description)?'UPI · ':''}{x.category}</small></span><b>{fmt(x.amount,x.currency,w.account.language)}</b></div>)}</div>
 </Card>
}

function CategoryLab({w}:Props){
 const d=data(w),{format}=moneyTools(d,w.account.language);
 const values=Object.entries(d.selected.categories).filter(([,x])=>x.amount!=null&&x.amount>0).map(([name,x])=>({name,amount:x.amount!,previous:d.previous.categories[name]?.amount??null}));
 const net=d.selected.net.amount;
 const waterfall=[{name:'Income',value:d.selected.income.amount},{name:'After expenses',value:net},{name:'After EMI',value:d.freeCashFlow.amount}];
 return <Card className="studio"><h2>Cash flow & spending shifts</h2><div className="bento"><ResponsiveContainer width="100%" height={210}><BarChart data={waterfall}><XAxis dataKey="name" tick={{fontSize:11,fill:'var(--muted)'}}/><Tooltip formatter={(v:number)=>format(v)}/><Bar dataKey="value" radius={[8,8,0,0]} isAnimationActive={false}>{waterfall.map((x,i)=><Cell key={i} fill={colors[i]}/>)}</Bar></BarChart></ResponsiveContainer>
 <div><small>Previous month (x) × selected month (y)</small><ResponsiveContainer width="100%" height={185}><ScatterChart><CartesianGrid stroke="var(--line)"/><XAxis type="number" dataKey="previous"/><YAxis type="number" dataKey="amount"/><ZAxis dataKey="amount" range={[100,600]}/><Tooltip/><Scatter data={values.filter(v=>v.previous!=null)} fill="#609c92" isAnimationActive={false}/></ScatterChart></ResponsiveContainer></div></div>
 <div className="chips">{values.map(x=><Link key={x.name} state={{category:x.name}} to={'/transactions'+suffix(w)}>{x.name} · {format(x.amount)} ↗</Link>)}</div></Card>
}
export function Forecast({w,item}:{w:Workspace;item:{currency:string;month:string;forecast:number;flags:string[]}}){
 const end=new Date(item.month+'-01T00:00:00Z');end.setUTCMonth(end.getUTCMonth()-1);
 const last=end.toISOString().slice(0,7);
 const ledger=useLedger({...w,month:last},6);
 const expenses=(ledger.data??[]).filter(r=>r.data.currency===item.currency&&r.data.kind==='EXPENSE');
 const flagged=expenses.filter(r=>item.flags.includes(r.id));
 const history=Array.from({length:6},(_,i)=>{
  const month=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()-5+i,1)).toISOString().slice(0,7);
  return {month,amount:expenses.filter(r=>r.data.date.startsWith(month)).reduce((sum,r)=>sum+r.data.amount,0)}
 });
 if(ledger.isLoading)return <Loading/>;
 if(ledger.error)return <ErrorText error={ledger.error}/>;
 return <><p>Six observed ledger months and one estimated month</p>
 <ResponsiveContainer width="100%" height={180}><BarChart data={[...history,{month:item.month,amount:item.forecast}]}>
 <XAxis dataKey="month" tick={{fill:'var(--muted)',fontSize:10}}/><Tooltip labelFormatter={m=>m===item.month?m+' · Forecast':m+' · Recorded'} formatter={(v:number)=>fmt(v,item.currency,w.account.language)}/>
 <Bar dataKey="amount" isAnimationActive={false} radius={[6,6,0,0]}>{[...history,null].map((x,i)=><Cell key={i} fill={x?'#579b8e':'#d0827b'}/>)}</Bar></BarChart></ResponsiveContainer>
 <details><summary>View forecast data</summary><div className="table-scroll"><table><thead><tr><th scope="col">Month</th><th scope="col">Type</th><th scope="col">Amount</th></tr></thead><tbody>{[...history,{month:item.month,amount:item.forecast}].map(x=><tr key={x.month}><td>{x.month}</td><td>{x.month===item.month?'Forecast':'Recorded'}</td><td>{fmt(x.amount,item.currency,w.account.language)}</td></tr>)}</tbody></table></div></details>
 {flagged.map(r=><Link className="row" key={r.id} state={{search:r.data.description}} to={'/transactions'+suffix({...w,month:r.data.date.slice(0,7)})}>
 {r.data.description} · {r.data.date}<b>{fmt(r.data.amount,item.currency)} ↗</b></Link>)}
 {item.flags.length>flagged.length&&<small>Only matching entries within the six chart months are listed.</small>}</>
}
function Reports({w}:Props){
 const {t}=useTranslation();
 const [selected,set]=useState(['Money flow','Trends']);
 const [fy,choose]=useState(+w.month.slice(0,4)-(+w.month.slice(5)<4?1:0));
 const [run,load]=useState(false);
 const report=useQuery({queryKey:['fy',w.scope,fy,w.account.currency],enabled:run,queryFn:async()=>data({...w,dashboard:await dashboard(w.scope,(fy+1)+'-03',12)}).balanceSeries});
 const {amount}=moneyTools(data(w),w.account.language);
 return <Card className="studio report-builder"><h2>{t('Report preview')}</h2>
 <div className="chips">{['Money flow','Trends','Milestones'].map(x=><button aria-pressed={selected.includes(x)} key={x} onClick={()=>set(selected.includes(x)?selected.filter(k=>k!==x):[...selected,x])}>{x}</button>)}<button onClick={()=>{document.body.classList.add('story-print');try{window.print()}finally{document.body.classList.remove('story-print')}}} disabled={!selected.length&&!run}>{t('Generate report')}</button></div>
 <h3>{new Intl.DateTimeFormat(w.account.language,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(w.month+'-01T00:00:00Z'))} · {t(w.scope==='family'?'Family':'Personal')} · {w.account.currency}</h3>
 <p>{t('Use the workspace controls above to change the month, scope, or display currency.')}</p>
 {selected.includes('Money flow')&&<Flow w={w}/>}{selected.includes('Trends')&&<Trends w={w}/>}{selected.includes('Milestones')&&<Milestones w={w}/>}
 <div className="actions"><label>Financial year<select value={fy} onChange={e=>{choose(+e.target.value);load(false)}}>{Array.from({length:10},(_,i)=>new Date().getFullYear()-i).map(y=><option value={y} key={y}>Apr {y} – Mar {y+1}</option>)}</select></label><button onClick={()=>load(!run)}>{run?'Hide':'Include'} year</button></div>
 {run&&<><ErrorText error={report.error}/>{report.isLoading&&<Loading/>}{report.data?.map(m=><div className="row" key={m.month}>{m.month} · Net <b>{amount(m.net)}</b></div>)}</>}
 </Card>
}
export function Studio({page,w}:{page:string;w:Workspace}){
 const d=data(w),{amount,format}=moneyTools(d,w.account.language);
 const now=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
 const days=w.month<now.slice(0,7)?0:dayCount(w.month)-(w.month===now.slice(0,7)?+now.slice(-2)-1:0);
 if(page==='simulator')return <Twin w={w}/>;
 if(page==='reports')return <Reports w={w}/>;
 if(page==='transactions')return <Ledger w={w}/>;
 if(page==='insights')return <><CategoryLab w={w}/><Board w={w}/></>;
 if(page==='family')return w.scope==='family'?<Ledger w={w} family/>:<Card className="studio"><h3>Family hub</h3><p>Switch to a shared workspace to compare spending by member. Personal records stay separate.</p></Card>;
 if(page==='investments'){
  const holdings=d.portfolio.holdings.map(h=>({name:h.name,size:h.displayedMarketValue.amount??0})).filter(x=>x.size>0);
  return <>{holdings.length>0&&<Card className="studio" title="Portfolio allocation"><ResponsiveContainer width="100%" height={165}><Treemap data={holdings} dataKey="size" fill="#427a71" stroke="var(--card)" isAnimationActive={false}><Tooltip formatter={(v:number)=>format(v)}/></Treemap></ResponsiveContainer>
   {holdings.map(x=><div className="row" key={x.name}>{x.name}<b>{format(x.size)}</b></div>)}</Card>}<details className="card tool-disclosure"><summary>Investment and savings calculators</summary><IndiaLab w={w}/></details></>
 }
 if(page==='budgets'&&d.budgets.length)return <div className="bento">{d.budgets.map((b,i)=>{
  const left=b.limit.amount!=null&&b.spent.amount!=null?b.limit.amount-b.spent.amount:null;
  return <Link className="card studio health" key={i} to={'/transactions'+suffix(w)} state={{category:b.name}}><Gauge ratio={b.ratio} label={b.name}/><div><h3>{b.name} ↗</h3><b>{format(left)} remaining</b><p>{days&&left!=null?format(Math.max(0,left)/days)+' / day':'Month closed or incomplete'}</p>
  {days&&b.spent.amount!=null&&w.month===now.slice(0,7)?<small>At this pace · {format(b.spent.amount*dayCount(w.month)/(dayCount(w.month)-days+1))}</small>:null}</div></Link>
 })}</div>;
 if(page==='loans')return <Card className="studio" title="Repayment timeline">{d.debts.map((x,i)=>{
  const loan=x as typeof x&{months:number;utilization:number|null};
  return <div key={i} className="row"><span>{x.name} · {x.date}<br/>{loan.months>0?loan.months+' monthly periods':'Check repayment terms'}</span>{loan.utilization!=null&&<Gauge ratio={loan.utilization} label="Credit used"/>}<b>{amount(x.payment)}</b></div>
 })}<details><summary>EMI & investment calculators</summary><IndiaLab w={w}/></details></Card>;
 if(page==='goals')return <><div className="bento">{d.goals.map((g,i)=><Goal key={i} goal={g} w={w}/>)}</div><details className="card studio"><summary>Festival, wedding & education planner</summary><IndiaLab w={w}/></details></>;
 return null
}
function Goal({goal:g,w}:{goal:Data['goals'][number];w:Workspace}){
 const [monthly,set]=useState(5000),{amount,format}=moneyTools(data(w),w.account.language);
 const months=g.remaining.amount==null?null:Math.ceil(g.remaining.amount/monthly);
 return <Card className="studio"><div className="health"><Gauge ratio={g.progress} label={g.name}/><div><h3>{g.name}</h3>{amount(g.remaining)} left · {months==null?'—':months===0?'✦ Reached':months+' months'}</div></div>
 <label>Try {format(monthly)} per month<input type="range" min="100" step="100" max="100000" value={monthly} onChange={e=>set(+e.target.value)}/></label>
 <small>At a constant contribution, without returns. Recorded projection · {g.projectedMonth||'—'}</small></Card>
}
