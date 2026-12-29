import React,{useEffect,useState,lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {BrowserRouter,Routes,Route,Navigate,useLocation,useNavigate} from 'react-router-dom';
import {registerSW} from 'virtual:pwa-register';
import {authentic,renew,sessionState,subscribe,clear} from './api/client';
import {ToastProvider,Loading} from './components/ui';
import {MotionDemo} from './components/MotionDemo';
import {BootCurtain} from './components/motion';import {CurlField} from './components/CurlField';import './i18n';import './theme.css';import './motion.css';import './palette.css';import './landing.css';import './workspace.css';import './studio.css';import './editorial.css';
// Only document entry goes through the homepage. Client-side routes stay navigable.
const workspacePaths=new Set(['overview','transactions','budgets','loans','goals','investments','simulator','assistant','insights','family','reports','settings']);
const entry=window.location.pathname.slice(1);
if(entry){
 const resume=workspacePaths.has(entry)?window.location.pathname+window.location.search:undefined;
 window.history.replaceState({usr:{resume}},'','/');
}
const savedTheme=localStorage.getItem('ww-theme');document.documentElement.dataset.theme=savedTheme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
const HomePage=lazy(()=>import('./pages/Landing').then(m=>({default:m.LandingPage})));
const AuthPage=lazy(()=>import('./pages/Auth').then(m=>({default:m.AuthPage})));
const Layout=lazy(()=>import('./pages/Layout').then(m=>({default:m.Layout})));
const DashboardPage=lazy(()=>import('./pages/Dashboard').then(m=>({default:m.DashboardPage})));
const TransactionsPage=lazy(()=>import('./pages/Transactions').then(m=>({default:m.TransactionsPage})));
const RecordsPage=lazy(()=>import('./pages/Records').then(m=>({default:m.RecordsPage})));
const FamilyPage=lazy(()=>import('./pages/Other').then(m=>({default:m.FamilyPage})));
const AssistantPage=lazy(()=>import('./pages/Other').then(m=>({default:m.AssistantPage})));
const SimulatorPage=lazy(()=>import('./pages/Other').then(m=>({default:m.SimulatorPage})));
const ReportsPage=lazy(()=>import('./pages/Other').then(m=>({default:m.ReportsPage})));
const SettingsPage=lazy(()=>import('./pages/Other').then(m=>({default:m.SettingsPage})));
const InsightsPage=lazy(()=>import('./pages/Other').then(m=>({default:m.InsightsPage})));
const qc=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:15000}}});
function App(){
 const [ready,setReady]=useState(!sessionState().session),[auth,setAuth]=useState(authentic());const location=useLocation(),navigate=useNavigate();
 useEffect(()=>{const stop=subscribe(()=>{if(!authentic()){setAuth(false);qc.clear()}});if(sessionState().session&&!authentic())void renew().then(()=>setAuth(true)).catch(clear).finally(()=>setReady(true));else setReady(true);return stop},[]);
 if(!ready)return <Loading/>;
 const authView=new URLSearchParams(location.search).get('auth');
 const home=localStorage.getItem('ww-home')||'overview';
 const start=workspacePaths.has(home)?'/'+home:'/overview';
 const enter=()=>{setAuth(true);navigate('/',{replace:true});window.scrollTo(0,0)};
 const explore=(category?:string)=>{setAuth(true);navigate(category?'/transactions':start,{replace:true,state:category?{category}:undefined})};
 if((import.meta.env.MODE==='showcase'&&!auth)||(location.pathname==='/'&&!authView))return <HomePage authenticated={auth} start={start} onLogin={explore}/>;
 if(!auth)return <AuthPage key={authView||'signin'} initialRegister={authView==='signup'} onLogin={enter}/>;
 if(location.pathname==='/'&&authView)return <Navigate to="/" replace/>;
 return <Routes><Route element={<Layout/>}><Route index element={<Navigate to={start} replace/>}/><Route path="overview" element={<DashboardPage/>}/><Route path="transactions" element={<TransactionsPage/>}/><Route path="budgets" element={<RecordsPage kind="budgets"/>}/><Route path="loans" element={<RecordsPage kind="loans"/>}/><Route path="goals" element={<RecordsPage kind="goals"/>}/><Route path="investments" element={<RecordsPage kind="trades"/>}/><Route path="simulator" element={<SimulatorPage/>}/><Route path="assistant" element={<AssistantPage/>}/><Route path="insights" element={<InsightsPage/>}/><Route path="family" element={<FamilyPage/>}/><Route path="reports" element={<ReportsPage/>}/><Route path="settings" element={<SettingsPage/>}/><Route path="*" element={<Navigate to="/overview" replace/>}/></Route></Routes>
}
if(import.meta.env.PROD){
 // Install/update the service worker only after the first-paint curtain has
 // completed. Asset precache and navigation cache work must not compete with a sweep.
 let installed=false;
 const install=()=>{if(installed)return;if(document.documentElement.classList.contains('ww-motion-busy')){document.addEventListener('ww:motion-idle',schedule,{once:true});return}
  installed=true;registerSW({immediate:true,onRegisteredSW:(_url,registration)=>{if(registration)window.addEventListener('focus',()=>{if(!document.documentElement.classList.contains('ww-motion-busy'))void registration.update().catch(()=>{})})}});
 };
 function schedule(){window.setTimeout(()=>{if('requestIdleCallback' in window)window.requestIdleCallback(install,{timeout:1600});else install()},700)}
 document.addEventListener('ww:motion-idle',schedule,{once:true});
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><QueryClientProvider client={qc}><BrowserRouter><ToastProvider><MotionDemo/><CurlField/><BootCurtain/><Suspense fallback={<Loading/>}><App/></Suspense></ToastProvider></BrowserRouter></QueryClientProvider></React.StrictMode>)





