import {useEffect,useState,lazy,Suspense} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {runViewTransition} from './viewTransition';
import {useQuery} from '@tanstack/react-query';
import {useTranslation} from 'react-i18next';
import type {Workspace} from '../pages/Layout';
import {Dialog,fmt,ErrorText} from './ui';
import {Spark,type Topic,type Snapshot} from './Brief';
import {useStored,vault} from './workspaceStorage';
import {transactions} from '../api/resources';

const Chat=lazy(()=>import('../pages/Assistant').then(m=>({default:m.Conversation})));
type Props={w:Workspace;page:string;links:string[][];suffix:string};
const context:Record<string,Topic>={transactions:'categories',overview:'net',budgets:'budget',loans:'debt',investments:'holdings',goals:'goals',simulator:'scenario',reports:'compare',insights:'compare',family:'net',settings:'net'};
const themes=['Mint Cream','Midnight Emerald','Arctic Blue','Graphite Gold','Aurora'];
const badges=['◫','⇄','◷','▤','◎','↗','±','✦','◒','♧','▥','⚙'];
export function Desk({page,w,links,suffix,onMore}:Props&{onMore:()=>void}){
 const {t}=useTranslation();
 const [open,show]=useState(false),[rail,pin]=useStored('ww-rail',false,localStorage);
 const [privacy,cover]=useState(false);
 const [masked,mask]=useState(false);
 useEffect(()=>{
  document.documentElement.classList.toggle('hide-values',masked);
  return ()=>document.documentElement.classList.remove('hide-values')
 },[masked]);
 const [theme,style]=useStored('ww-style','Mint Cream',localStorage);
 const [compact,density]=useStored('ww-density',false,localStorage);
 const [motion,animate]=useStored('ww-motion','Standard',localStorage);
 const [accent,tint]=useStored('ww-accent','',localStorage);
 const [favorite,like]=useStored<string[]>(vault(w,'stars'),[],localStorage);
 const [recent,remember]=useStored<string[]>(vault(w,'recent'),[]);
 const [photo,upload]=useStored(vault(w,'profile'),'',localStorage);
 const [home,choose]=useStored('ww-home','overview',localStorage);
 const [alias,rename]=useStored(vault(w,'aliases'),{} as Record<string,string>,localStorage);
 useEffect(()=>{remember([page,...recent.filter(x=>x!==page)].slice(0,4));show(false)},[page]);
 useEffect(()=>{
  const root=document.documentElement;
  root.dataset.studio=theme.split(' ')[0];root.dataset.density=compact?'compact':'normal';root.dataset.motion=motion;
  if(accent)root.style.setProperty('--custom-accent',accent);else root.style.removeProperty('--custom-accent');
  const avatar=document.querySelector<HTMLButtonElement>('.avatar');
  if(avatar){avatar.style.backgroundImage=photo?'url("'+photo+'")':'';avatar.classList.toggle('has-photo',!!photo)}
  return ()=>{delete root.dataset.studio;delete root.dataset.density;delete root.dataset.motion;root.style.removeProperty('--custom-accent')}
 },[theme,compact,motion,accent,photo,page]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.altKey&&e.key.toLowerCase()==='p'){e.preventDefault();cover(x=>!x)}
   if(e.altKey&&e.key.toLowerCase()==='a'&&page!=='assistant'){e.preventDefault();show(x=>!x)}
  };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[page]);
 async function picture(file:File){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5000000)return;
  const img=await createImageBitmap(file),canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  canvas.getContext('2d')?.drawImage(img,0,0,96,96);img.close();upload(canvas.toDataURL('image/jpeg',.8))
 }
 const link=(id:string)=>{const i=links.findIndex(x=>x[0]===id);return i<0?null:<Link key={id} aria-current={id===page?'page':undefined} to={'/'+id+suffix}><b aria-hidden="true">{badges[i]}</b>{t(links[i][1])}</Link>};
 return <>
 <div className="desk-row">
 <nav aria-label={t('Frequent destinations')} className="desk-destinations">{['overview','transactions','assistant'].map(link)}</nav>
 <button onClick={()=>pin(!rail)} aria-expanded={rail}>☰ <span>{t('Shortcuts')}</span></button>
 <button aria-pressed={favorite.includes(page)} onClick={()=>like(favorite.includes(page)?favorite.filter(x=>x!==page):[...favorite,page])}>{favorite.includes(page)?'★':'☆'} {t('Pin')}</button>
 <button aria-pressed={masked} onClick={()=>mask(!masked)}>{t(masked?'Reveal amounts':'Hide amounts')}</button>
 <button onClick={()=>cover(true)}>◉ {t('Privacy')}</button>
 <button onClick={()=>document.querySelector<HTMLButtonElement>('[aria-label="Search commands"]')?.click()}>⌘ / Ctrl K</button>
 {page==='overview'&&!(w.scope==='family'&&w.family.role==='VIEWER')&&<Link to={'/transactions'+suffix} state={{add:'transactions'}}>＋ {t('Add transaction')}</Link>}
 </div>
 {rail&&<nav className="rail" aria-label="Shortcuts"><button onClick={()=>pin(false)}>× Close</button>
 {favorite.length>0&&<><small>PINNED</small>{favorite.map(link)}</>}<small>RECENT</small>{recent.map(link)}<small>ALL TOOLS</small>{links.map(x=>link(x[0]))}</nav>}
 <nav className="phone-dock" aria-label="Mobile shortcuts">{['overview','transactions','assistant'].map(link)}<button type="button" onClick={onMore}><b aria-hidden="true">☰</b>{t('More')}</button></nav>
 {page!=='assistant'&&<button aria-label="Open copilot" className="orb" onClick={()=>show(true)}><Spark/></button>}
 {open&&<Dialog title="Wealth Copilot" onClose={()=>show(false)}><div className="slide-chat"><Suspense fallback={<p>…</p>}><Chat key={w.account.currency+w.account.language} w={w} context={context[page]}/></Suspense></div></Dialog>}
 {privacy&&<Dialog title="Privacy mode" onClose={()=>cover(false)}><div className="privacy-screen"><Spark/><h3>Workspace hidden</h3><button onClick={()=>cover(false)}>Reveal workspace · Alt P</button></div></Dialog>}
 {page==='settings'&&<details className="card tool-disclosure workspace-personalization"><summary>{t('Appearance and display')}</summary>
 <div className="style-picker">{themes.map((name,i)=><button key={name} aria-pressed={theme===name} onClick={e=>{
  style(name);const dark=[1,3,4].includes(i);
  if(dark!==(document.documentElement.dataset.theme==='dark'))document.querySelector<HTMLButtonElement>('.theme-toggle')?.click();
 }}><i/>{name}</button>)}</div>
 <div className="lab-grid"><label>Accent<input type="color" value={accent||'#ffa4a4'} onChange={e=>tint(e.target.value)}/></label>
 <label>Home screen<select value={home} onChange={e=>choose(e.target.value)}>{links.map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}</select></label>
 <label>Motion<select value={motion} onChange={e=>animate(e.target.value)}><option>Standard</option><option>Calm</option><option>Minimal</option></select></label>
 <label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{if(e.target.files?.[0])void picture(e.target.files[0])}}/></label></div>
 <div className="chips"><button aria-pressed={compact} onClick={()=>density(!compact)}>Compact layout</button><button onClick={()=>upload('')}>Remove photo</button><button onClick={()=>tint('')}>Reset accent</button></div>
 <details><summary>Category nicknames & icons</summary><p>Local labels on your monthly overview. Ledger categories stay unchanged.</p>
 <div className="lab-grid">{Object.keys((w.dashboard as unknown as Snapshot).selected.categories).map(c=><label key={c}>{t(c)}<input value={alias[c]||''} maxLength={26} placeholder={'✦ '+t(c)} onChange={e=>rename({...alias,[c]:e.target.value})}/></label>)}</div></details>
 </details>}
 </>
}
export function Commands({w,suffix,links,query,close}:Props&{query:string;close:()=>void}){
 const navigate=useNavigate(),{t}=useTranslation(),q=query.trim().toLowerCase();
 const [term,set]=useState('');
 useEffect(()=>{const timer=setTimeout(()=>set(q),250);return()=>clearTimeout(timer)},[q]);
 const search=useQuery({queryKey:['find',w.scope,term],enabled:term.length>1,queryFn:()=>transactions(w.scope,{q:term,size:12})});
 const d=w.dashboard as unknown as Snapshot;
 const commands=[['T','Add transaction','transactions'],['G','New goal','goals'],['B','New budget','budgets'],['A','AI assistant','assistant'],['S','What-if simulator','simulator'],['R','Reports','reports'],['D','Dark mode','theme']];
 function run(path:string,add=false,search?:string){
  close();
  if(path==='theme'){document.querySelector<HTMLButtonElement>('.theme-toggle')?.click();return}
  runViewTransition(()=>navigate('/'+path+suffix,{state:{add:add?path:null,search}}),'main h1')
 }
 const visible=commands.filter(([k,l])=>!q||k.toLowerCase()===q||t(l).toLowerCase().includes(q));
 const matchedLinks=links.filter(([id,l])=>!commands.some(x=>x[2]===id)&&(!q||t(l).toLowerCase().includes(q)));
 const matchedRecords=q?Object.entries({goals:d.goals,budgets:d.budgets,loans:d.debts,investments:d.portfolio.holdings}).flatMap(([id,rows])=>rows.filter(x=>x.name.toLowerCase().includes(q)).map(x=>({id,name:x.name}))):[];
 const matchedTx=term===q&&q.length>1?(search.data?.items||[]):[];
 const hasResults=visible.length>0||matchedLinks.length>0||matchedRecords.length>0||matchedTx.length>0;
 useEffect(()=>{function enter(e:KeyboardEvent){if(e.key==='Enter'&&q.length===1&&visible[0]&&e.target instanceof HTMLInputElement){e.preventDefault();const [k,,id]=visible.find(x=>x[0].toLowerCase()===q)??visible[0];run(id,'TGB'.includes(k))}}document.addEventListener('keydown',enter);return()=>document.removeEventListener('keydown',enter)});
 return <div className="command-results" role="group" aria-label="Command results">
 {visible.map(([k,l,id])=><button className="command-item" key={k} onClick={()=>run(id,'TGB'.includes(k))}><span>{t(l)}</span><kbd>{k}</kbd></button>)}
 {matchedLinks.length>0&&<div className="command-group-label">Pages</div>}
 {matchedLinks.map(([id,label])=><button className="command-item" key={id} onClick={()=>run(id)}><span>{t(label)}</span><span className="command-meta">Go ↗</span></button>)}
 {matchedRecords.length>0&&<div className="command-group-label">Workspace records</div>}
 {matchedRecords.map((r,i)=><button key={r.id+i} className="command-item" onClick={()=>run(r.id)}><span>{r.name}</span><span className="command-meta">{r.id}</span></button>)}
 {matchedTx.length>0&&<div className="command-group-label">Transactions</div>}
 {matchedTx.map(({id,data:x})=><button key={id} className="command-item" onClick={()=>{close();runViewTransition(()=>navigate('/transactions'+suffix.replace(/month=[^&]+/,'month='+x.date.slice(0,7)),{state:{search:x.description}}),'main h1')}}><span>{x.description} · {x.date}</span><span className="command-meta">{fmt(x.amount,x.currency)}</span></button>)}
 {!hasResults&&!search.isFetching&&<p className="command-empty">No matching commands, pages, or records.</p>}
 <ErrorText error={search.error}/>
 </div>
}
