import { BrandWordmark } from '../components/BrandWordmark';
import {Component,lazy,Suspense,useEffect,useState,useMemo,useRef,type ReactNode} from 'react';
import {Desk,Commands} from '../components/Desk';
import {Brief} from '../components/Brief';
import {Outlet,NavLink,useLocation,useNavigate,useSearchParams,useOutletContext} from 'react-router-dom';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useTranslation} from 'react-i18next';
import {api,logout,sessionState} from '../api/client';
import type {Account,Family,Scope,Notice} from '../api/types';
import {dashboard} from '../api/resources';
import {Dialog,Loading,ErrorText,useToast} from '../components/ui';
import {BrandMark,DecodeText,RouteReveal,useReducedMotion} from '../components/motion';import {MonthPicker} from '../components/MonthPicker';import {ThemeToggle} from '../components/ThemeToggle';import {runViewTransition} from '../components/viewTransition';
import {locales,languageNames} from '../i18n';
import {useHoverDropdown} from '../components/useHoverDropdown';
const Studio=lazy(()=>import('../components/Studio').then(m=>({default:m.Studio})));
const links=[['overview','Overview'],['transactions','Transactions'],['budgets','Budgets'],['loans','Loans & credit'],['goals','Savings goals'],['investments','Investments'],['simulator','What-if simulator'],['assistant','AI assistant'],['insights','Insights'],['family','Family'],['reports','Reports'],['settings','Settings']];
const iconPaths:Record<string,string>={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 transactions:'M3 7h17l-4-4 M20 17H3l4 4 M20 7l-4 4 M3 17l4-4',
 budgets:'M4 19V9m5 10V5m6 14V12m5 7V7 M2 21h20',
 loans:'M3 7h18v14H3z M3 11h18 M7 15h4',
 goals:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 11h.01',
 investments:'M3 19 9 13l4 4 8-10 M15 7h6v6',
 simulator:'M4 4v16 M12 4v16 M20 4v16 M2 16h4 M10 9h4 M18 13h4',
 assistant:'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22 9.4 14.6 2 12l7.4-2.6L12 2z',
 insights:'M12 3 4 7v10l8 4 8-4V7L12 3z M12 12l8-5 M12 12v9 M4 7l8 5',
 family:'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 20v-2a6 6 0 0 1 12 0v2 M16 5a3 3 0 0 1 0 6 M17 15a5 5 0 0 1 5 5',
 reports:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8',
 settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l3 3 M16 16l3 3 M19 5l-3 3 M8 16l-3 3',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11',
 sun:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 1v3 M12 20v3 M1 12h3 M20 12h3 M4 4l2 2 M18 18l2 2 M20 4l-2 2 M6 18l-2 2',
 bell:'M6 9a6 6 0 0 1 12 0v6l2 3H4l2-3V9 M10 21h4',
 search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',
 logout:'M10 3H4v18h6 M10 12h11 M17 8l4 4-4 4',
 menu:'M4 6h16 M4 12h12 M4 18h16', more:'M5 12h.1 M12 12h.1 M19 12h.1'
};
function NavIcon({name}:{name:string}){return <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={iconPaths[name]||iconPaths.overview}/></svg></span>}
const drawerGroups=[
 {label:'Review spending',sub:'',items:['overview','transactions','budgets','loans']},
 {label:'Plan ahead',sub:'',items:['goals','investments','simulator','insights']},
 {label:'Workspace and reports',sub:'',items:['assistant','family','reports','settings']}
];
const drawerDescriptions:Record<string,string>={overview:'Your complete financial picture',transactions:'Track, import and organize spending',budgets:'Stay within your monthly limits',loans:'Monitor debt and upcoming dues',goals:'Build savings for what matters',investments:'Follow your assets and holdings',simulator:'Explore different financial scenarios',insights:'Understand patterns and forecasts',assistant:'Ask your finance assistant',family:'Manage your shared workspace',reports:'Create reports and saved scenarios',settings:'Personalize your account'};
function TopDrawer({suffix,onClose,dropdown}:{suffix:string;onClose:(restore:boolean)=>void;dropdown:ReturnType<typeof useHoverDropdown>}){
 const {t}=useTranslation(),reduce=useReducedMotion(),navigate=useNavigate(),ref=useRef<HTMLDialogElement>(null),timer=useRef<number|undefined>(),closing=useRef(false);
 const [leaving,setLeaving]=useState(false);
 useEffect(()=>{const el=ref.current;if(!dropdown.hovered&&el&&!el.open)el.showModal();return()=>{clearTimeout(timer.current);if(!dropdown.hovered&&el?.open)el.close()}},[dropdown.hovered]);
 function dismiss(restore=true,after?:()=>void){if(closing.current)return;closing.current=true;setLeaving(true);timer.current=window.setTimeout(()=>{if(ref.current?.open)ref.current.close();onClose(restore);after?.()},reduce?0:260)}
 return <dialog ref={ref} open={dropdown.hovered||undefined} {...dropdown.popupHover} data-hover={dropdown.hovered} className="top-drawer" data-leaving={leaving} aria-label="Workspace navigation" onCancel={e=>{e.preventDefault();dismiss()}} onClick={e=>{if(e.target===ref.current)dismiss()}}>
  <div className="drawer-stack"><div className="drawer-layer drawer-layer-back" aria-hidden="true"/><div className="drawer-layer drawer-layer-middle" aria-hidden="true"/>
   <div className="drawer-body">
    <header className="drawer-heading"><div className="drawer-brand"><BrandMark/><div><span className="eyebrow">WEALTHWISE / EXPLORE</span><h2>Navigate your workspace</h2><p>Everything you need to manage, plan and grow.</p></div></div><button autoFocus={!dropdown.hovered} className="drawer-close" type="button" aria-label="Close navigation" onClick={()=>dismiss()}><span aria-hidden="true">×</span><span>Close</span></button></header>
    <nav className="drawer-nav" aria-label="Main navigation">{drawerGroups.map(group=><section key={group.label} className="drawer-group"><div className="drawer-group-head">{group.sub&&<span>{group.sub}</span>}<h3>{group.label}</h3></div><div className="drawer-links">{group.items.map(p=>{const label=t(links.find(x=>x[0]===p)?.[1]||p);return <NavLink key={p} aria-label={label} aria-describedby={'drawer-info-'+p} to={'/'+p+suffix} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();dismiss(false,()=>runViewTransition(()=>navigate('/'+p+suffix),'main h1'))}} className={({isActive})=>'drawer-link'+(isActive?' active':'')}><span className="drawer-icon"><NavIcon name={p}/></span><span className="drawer-link-copy"><strong>{label}</strong><small id={'drawer-info-'+p}>{drawerDescriptions[p]}</small></span><span className="drawer-link-arrow" aria-hidden="true">↗</span></NavLink>})}</div></section>)}</nav>
    <footer className="drawer-footer"><span><i className="live-dot"/> Private local workspace <span className="drawer-footer-divider">·</span> 12 sections</span><button type="button" className="drawer-logout" onClick={()=>dismiss(false,()=>void logout())}><NavIcon name="logout"/>{t('Sign out')}</button></footer>
   </div>
  </div>
 </dialog>
}
export type Workspace={account:Account;family:Family;scope:Scope;month:string;period:number;dashboard:Awaited<ReturnType<typeof dashboard>>;refresh:()=>void};
export const useWorkspace=()=>useOutletContext<Workspace>();
class WorkspacePageBoundary extends Component<{children:ReactNode}, {failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 render(){
  if(!this.state.failed)return this.props.children;
  return <section className="card workspace-page-error" role="alert">
   <h2>This page could not load</h2>
   <p>Try again, or open another page from the workspace menu.</p>
   <button className="primary" onClick={()=>this.setState({failed:false})}>Try again</button>
  </section>;
 }
}
export function Layout(){
 const {t,i18n}=useTranslation(),qc=useQueryClient(),location=useLocation(),navigate=useNavigate(),[search,setSearch]=useSearchParams();
 const requestedMonth=search.get('month')||'';
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth)?requestedMonth:new Date().toISOString().slice(0,7);
 const scope:Scope=search.get('scope')==='family'?'family':'personal',period=Number(search.get('period')||6);
 const user=useQuery({queryKey:['account'],queryFn:()=>api<Account>('/api/me')});
 const fam=useQuery({queryKey:['family'],queryFn:()=>api<Family>('/api/family')});
 const dash=useQuery({queryKey:['dashboard',scope,month,period],queryFn:()=>dashboard(scope,month,period),enabled:!!user.data&&!!fam.data&&(scope==='personal'||!!fam.data.accepted)});
 const notices=useQuery({queryKey:['notifications'],queryFn:()=>api<Notice[]>('/api/v1/notifications')});
 const [bell,setBell]=useState(false),[palette,setPalette]=useState(false),[query,setQuery]=useState(''),[offline,setOffline]=useState(!navigator.onLine),[warning,setWarning]=useState(false);
 const avatarMenu=useHoverDropdown(),drawer=useHoverDropdown(),avatarOpen=avatarMenu.open,drawerOpen=drawer.open;
 const [displayOpen,setDisplayOpen]=useState(false);
 const avatarRef=useRef<HTMLDivElement>(null),avatarButton=useRef<HTMLButtonElement>(null),menuButton=useRef<HTMLButtonElement>(null);
 const toast=useToast();
 const [pastTop,setPastTop]=useState(false);
 const [analysisRoute,setAnalysisRoute]=useState('');
 const opener=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  const onScroll=()=>setPastTop(window.scrollY>12);
  onScroll();
  window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>window.removeEventListener('scroll',onScroll);
 },[]);
 function switchParam(k:string,v:string){const n=new URLSearchParams(search);n.set(k,v);setSearch(n)}
 function refresh(){void qc.invalidateQueries()}

 useEffect(()=>{if(user.data){void i18n.changeLanguage(user.data.language);localStorage.setItem('lang',user.data.language)}},[user.data?.language,i18n]);
 useEffect(()=>{if(fam.data&&scope==='family'&&!fam.data.accepted){const next=new URLSearchParams(search);next.set('scope','personal');setSearch(next)}},[fam.data,scope,search,setSearch]);
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setPalette(true)}if(e.key==='Escape'){avatarMenu.close()}};document.addEventListener('keydown',fn);const online=()=>{setOffline(false);refresh()},off=()=>setOffline(true);window.addEventListener('online',online);window.addEventListener('offline',off);const tick=setInterval(()=>setWarning(sessionState().expiry-Date.now()<60000),5000);return()=>{document.removeEventListener('keydown',fn);window.removeEventListener('online',online);window.removeEventListener('offline',off);clearInterval(tick)}},[]);
 useEffect(()=>{if(!avatarOpen)return;const close=(e:PointerEvent)=>{if(!avatarRef.current?.contains(e.target as Node))avatarMenu.close()};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){avatarMenu.close();avatarButton.current?.focus()}};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key)}},[avatarOpen]);
 const suffix=useMemo(()=>'?'+new URLSearchParams({scope,month,period:String(period)}).toString(),[scope,month,period]);
 async function prefs(language:string,currency:string){try{await api('/api/me/preferences','PUT',{language,currency});refresh()}catch(e){toast(String(e),'info')}}
 if(user.isLoading||fam.isLoading||(!dash.data&&dash.isLoading))return <Loading/>;
 if(!user.data||!fam.data||!dash.data)return <ErrorText error={user.error||fam.error||dash.error}/>;
 const page=location.pathname.slice(1);
 const workspace={account:user.data,family:fam.data,scope,month,period,dashboard:dash.data,refresh} satisfies Workspace;
 const pageName=t(links.find(x=>location.pathname.endsWith('/'+x[0]))?.[1]||'Overview'),initials=user.data.email.slice(0,2).toUpperCase();
 const displaySettings=<>
  <select aria-label="Language" value={user.data.language} onChange={e=>void prefs(e.target.value,user.data!.currency)}>{locales.map((l,i)=><option key={l} value={l}>{languageNames[i]}</option>)}</select>
  <select aria-label="Currency" value={user.data.currency} onChange={e=>void prefs(user.data!.language,e.target.value)}>{['INR','USD','EUR','GBP','JPY','AED','CAD','AUD'].map(x=><option key={x}>{x}</option>)}</select>
  <ThemeToggle/>
 </>;
 const jump=(p:string)=>{runViewTransition(()=>navigate('/'+p+suffix),'main h1');avatarMenu.close()};
 return <div className="shell"><a className="skip" href="#main">Skip to content</a>
 <div className="workspace"><header className="topbar" data-scrolled={pastTop}><div className="topbar-left"><button className="brand topbar-brand topbar-home" aria-label="WealthWise AI home PERSONAL INTELLIGENCE" onClick={()=>runViewTransition(()=>navigate('/'),'main h1')}><BrandMark/><span className="brand-name"><BrandWordmark /><small>HOME PERSONAL INTELLIGENCE</small></span></button><button ref={menuButton} className="drawer-trigger" type="button" aria-label="Open navigation menu" aria-expanded={drawerOpen} aria-haspopup="dialog" {...drawer.triggerHover} onClick={()=>{opener.current=menuButton.current;drawer.toggle();avatarMenu.close()}}><NavIcon name="menu"/><span>Menu</span><span className="drawer-trigger-chev" aria-hidden="true">⌄</span></button>
 <div className="workspace-switch"><span className="workspace-label">WORKSPACE</span><select aria-label="Workspace" value={scope} onChange={e=>switchParam('scope',e.target.value)}><option value="personal">{t('Personal')}</option>{fam.data.accepted&&<option value="family">{fam.data.label||t('Family')}</option>}</select></div></div>
 <div className="actions"><button className="icon" aria-label="Search commands" onClick={()=>setPalette(true)}><NavIcon name="search"/></button><MonthPicker value={month} locale={user.data.language} onChange={v=>switchParam('month',v)}/><div className="workspace-desktop-display">{displaySettings}</div>
 <button className="icon" aria-label="Notifications" onClick={()=>setBell(true)}><NavIcon name="bell"/>{notices.data?.some(n=>!n.read_at)&&<span className="dot"/>}</button>
 <div className="avatar-wrap" ref={avatarRef}><button ref={avatarButton} className="avatar" aria-label={initials+' Account settings'} aria-expanded={avatarOpen} {...avatarMenu.triggerHover} onClick={avatarMenu.toggle}>{initials}</button>{avatarOpen&&<div className="avatar-fan" {...avatarMenu.popupHover}><small>{user.data.email}</small><button className="mobile-display-trigger" onClick={()=>{avatarMenu.close();setDisplayOpen(true)}}><span className="fan-dot"><NavIcon name="settings"/></span>Display preferences</button><button onClick={()=>jump('settings')}><span className="fan-dot"><NavIcon name="settings"/></span>Account settings</button><button onClick={()=>jump('family')}><span className="fan-dot"><NavIcon name="family"/></span>Family workspace</button><button onClick={()=>{avatarMenu.close();void logout()}}><span className="fan-dot"><NavIcon name="logout"/></span>Sign out account</button></div>}</div></div></header>
 {offline&&<div role="status" className="notice">Offline - current session view only; new transactions may be queued locally.</div>}{warning&&<div role="status" className="notice">Session refresh due soon. Drafts are retained for this session.</div>}
 <main id="main" tabIndex={-1}><div key={'title-'+page} className="page-title"><div className="section-emblem"><NavIcon name={page}/></div><div><span className="eyebrow">{t('Workspace')} / {t(scope==='personal'?'Personal':'Family')} / {pageName}</span><h1><DecodeText text={pageName}/></h1><p className="workspace-context">{scope==='family'?fam.data.label:t('Personal')} <span aria-hidden="true">·</span> {new Intl.DateTimeFormat(user.data.language,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'))} <span aria-hidden="true">·</span> {user.data.currency}</p></div></div>
 <Desk key={scope+month+fam.data.me} w={workspace} page={page} links={links} suffix={suffix} onMore={()=>{opener.current=document.activeElement as HTMLElement;drawer.show();avatarMenu.close()}}/>
 <WorkspacePageBoundary key={location.pathname}><RouteReveal key={location.pathname}>
  {['simulator','reports'].includes(page)&&<Suspense fallback={<Loading/>}><Studio key={scope+month} w={workspace} page={page}/></Suspense>}
  <Outlet context={workspace}/>
  {!['assistant','reports','simulator'].includes(page)&&<details className="card tool-disclosure workspace-analysis" onToggle={event=>{if(event.currentTarget.open)setAnalysisRoute(location.pathname)}}>
   <summary>{t(page==='transactions'?'Spending calendar':'Analysis and tools')}</summary>
   <Brief key={scope+month} page={page} workspace={workspace} suffix={suffix}/>
   {analysisRoute===location.pathname&&page!=='overview'&&page!=='goals'&&<Suspense fallback={<Loading/>}><Studio key={scope+month} w={workspace} page={page}/></Suspense>}
  </details>}

 </RouteReveal></WorkspacePageBoundary></main>
 </div>{drawerOpen&&<TopDrawer suffix={suffix} dropdown={drawer} onClose={restore=>{drawer.close();requestAnimationFrame(()=>{if(restore)(opener.current||menuButton.current)?.focus();else document.getElementById('main')?.focus()})}}/>}
 {displayOpen&&<Dialog title="Display preferences" onClose={()=>{setDisplayOpen(false);requestAnimationFrame(()=>avatarButton.current?.focus())}}><div className="actions workspace-display-settings">{displaySettings}</div></Dialog>}
 {bell&&<Dialog title="Notifications" onClose={()=>setBell(false)}>{(notices.data||[]).map(n=><article key={n.id} className="notice"><strong>{n.subject}</strong><p>{n.body}</p>{!n.read_at&&<button onClick={async()=>{await api('/api/v1/notifications/'+n.id+'/read','PATCH');refresh();toast('Notification marked as read')}}>Mark read</button>}</article>)}{!notices.data?.length&&<p>No notifications</p>}</Dialog>}
 {palette&&<Dialog title="Command palette" onClose={()=>{setPalette(false);setQuery('')}}><div className="command-search"><NavIcon name="search"/><input aria-label="Search commands" placeholder="Search actions, pages, or transactions…" autoFocus value={query} onChange={e=>setQuery(e.target.value)}/></div><Commands page={page} w={workspace} links={links} suffix={suffix} query={query} close={()=>{setPalette(false);setQuery('')}}/><div className="command-footer"><span className="command-hint"><kbd>Enter</kbd> open <span aria-hidden="true">·</span> <kbd>Esc</kbd> close</span><button className="command-signout" onClick={()=>{setPalette(false);setQuery('');void logout()}}><NavIcon name="logout"/>Sign out account</button></div></Dialog>}</div>
}





