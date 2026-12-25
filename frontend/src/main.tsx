import React,{useEffect,useState,lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {BrowserRouter,Routes,Route,Navigate} from 'react-router-dom';
import {registerSW} from 'virtual:pwa-register';
import {authentic,renew,sessionState,subscribe,clear} from './api/client';
import {ToastProvider,Loading} from './components/ui';
import {BootCurtain} from './components/motion';import {CurlField} from './components/CurlField';import './i18n';import './theme.css';import './motion.css';import './palette.css';
const savedTheme=localStorage.getItem('ww-theme');document.documentElement.dataset.theme=savedTheme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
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
 const [ready,setReady]=useState(!sessionState().session),[auth,setAuth]=useState(authentic());
 useEffect(()=>{const stop=subscribe(()=>{if(!authentic()){setAuth(false);qc.clear()}});if(sessionState().session&&!authentic())void renew().then(()=>setAuth(true)).catch(clear).finally(()=>setReady(true));else setReady(true);return stop},[]);
 if(!ready)return <Loading/>;if(!auth)return <AuthPage onLogin={()=>setAuth(true)}/>;
 return <Routes><Route element={<Layout/>}><Route index element={<Navigate to="/overview" replace/>}/><Route path="overview" element={<DashboardPage/>}/><Route path="transactions" element={<TransactionsPage/>}/><Route path="budgets" element={<RecordsPage kind="budgets"/>}/><Route path="loans" element={<RecordsPage kind="loans"/>}/><Route path="goals" element={<RecordsPage kind="goals"/>}/><Route path="investments" element={<RecordsPage kind="trades"/>}/><Route path="simulator" element={<SimulatorPage/>}/><Route path="assistant" element={<AssistantPage/>}/><Route path="insights" element={<InsightsPage/>}/><Route path="family" element={<FamilyPage/>}/><Route path="reports" element={<ReportsPage/>}/><Route path="settings" element={<SettingsPage/>}/><Route path="*" element={<Navigate to="/overview" replace/>}/></Route></Routes>
}
if(import.meta.env.PROD)registerSW({immediate:true,onRegisteredSW:(_url,registration)=>{if(registration){void registration.update().catch(()=>{});window.addEventListener('focus',()=>{void registration.update().catch(()=>{})})}}});
createRoot(document.getElementById('root')!).render(<React.StrictMode><QueryClientProvider client={qc}><BrowserRouter><ToastProvider><CurlField/><BootCurtain/><Suspense fallback={<Loading/>}><App/></Suspense></ToastProvider></BrowserRouter></QueryClientProvider></React.StrictMode>)



