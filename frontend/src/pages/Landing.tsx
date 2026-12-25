import {useState} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ProductTour} from '../components/ProductTour';
import {BrandMark,InViewReveal,StaggerText,useParallax} from '../components/motion';
import {ThemeToggle} from '../components/ThemeToggle';
import {createSampleWorkspace} from '../api/demo';
import {ErrorText} from '../components/ui';

const sections=[
 {heading:'Manage your everyday money',tag:'01 / MANAGE',sub:'See the whole picture, not just the balance.',features:[
 {id:'overview',title:'Financial overview',desc:'See your balance, income, expenses, net worth, budget alerts, upcoming payments and savings progress in one dashboard.'},
 {id:'transactions',title:'Smart transactions',desc:'Add or edit entries, search and filter records, import CSV or PDF statements, review duplicates, and export your ledger.'},
 {id:'budgets',title:'Budget monitoring',desc:'Set spending limits by category and compare actual spending with your targets. See alerts as you approach your limits.'},
 {id:'loans',title:'Loans & credit',desc:'Track recorded loans, credit cards, monthly payments and due dates. Review how outstanding obligations affect cash flow.'}
 ]},
 {heading:'Plan for the things that matter',tag:'02 / PLAN',sub:'Turn financial goals into achievable plans.',features:[
 {id:'goals',title:'Savings goals',desc:'Set target amounts, record contributions and see projected progress toward milestones such as an emergency fund or a car.'},
 {id:'investments',title:'Investment tracking',desc:'Record trades, holdings and manual quotes to follow your portfolio and understand its contribution to net worth.'},
 {id:'simulator',title:'What-if simulator',desc:'Explore changes to income, expenses, borrowing and saving. Compare hypothetical cash-flow and repayment scenarios without changing your actual ledger.'},
 {id:'insights',title:'Financial insights',desc:'Explore forecasting and unusual-expense indicators based on recorded data. View the assumptions instead of relying on guesswork.'}
 ]},
 {heading:'Work smarter, together',tag:'03 / CONNECT',sub:'Use intelligence and collaboration with transparent controls.',features:[
 {id:'assistant',title:'AI finance assistant',desc:'Ask about your recorded finances, use server-side calculations, upload a fictional document and inspect retrieved evidence and citations.'},
 {id:'family',title:'Family workspace',desc:'Share selected records with family members while keeping personal finances separate. Control membership and roles.'},
 {id:'reports',title:'Reports & scenarios',desc:'Generate a PDF report and revisit saved simulations. Use the selected reporting period and workspace to organize your review.'},
 {id:'settings',title:'Personal settings',desc:'Choose a display currency and language, change notification preferences and manage account security and synthetic bank-feed consent.'}
 ]}
];
const paths:Record<string,string>={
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
 settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l3 3 M16 16l3 3 M19 5l-3 3 M8 16l-3 3'
};
function FeatureIcon({name}:{name:string}){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={paths[name]||paths.overview}/></svg>}
const preview=import.meta.env.MODE==='showcase';
export function LandingPage({authenticated,onLogin,start}:{authenticated:boolean;onLogin:()=>void;start:string}){
 const resume=useLocation().state?.resume;
 const depth=useParallax<HTMLElement>();
 const [busy,setBusy]=useState(false),[error,setError]=useState<unknown>();const navigate=useNavigate();
 async function demo(){if(busy)return;setBusy(true);setError(undefined);try{await createSampleWorkspace();onLogin()}catch(e){setError(e)}finally{setBusy(false)}}
 function watch(){const video=document.querySelector<HTMLVideoElement>("#tour video");if(video){video.scrollIntoView({block:"center"});video.currentTime=0;void video.play().catch(()=>video.focus())}}
 const open=()=>authenticated?navigate(start):navigate('/?auth=signin');
 return <div className="landing-shell"><a className="skip" href="#main">Skip to content</a>
  <header className="landing-header"><Link className="brand" to="/" aria-label="WealthWise AI home PERSONAL INTELLIGENCE"><BrandMark/><span className="brand-name">WealthWise AI<small>PERSONAL INTELLIGENCE</small></span></Link>
   <nav aria-label="Introduction navigation"><a href="#features">Features</a><a href="#how-it-works">How it works</a></nav>
   <div className="landing-header-actions"><ThemeToggle/>{preview?<a className="landing-signin" href="#tour">Feature tour</a>:authenticated?<button className="primary landing-header-cta" onClick={open}>Open dashboard</button>:<Link className="landing-signin" to="/?auth=signin">Sign in</Link>}</div>
  </header>
  <main id="main" className="landing-main">
   <section ref={depth} className="landing-hero" aria-label="Introducing WealthWiseAI">
    <div className="landing-hero-copy"><div className="landing-badge"><span className="live-dot"/> PERSONAL FINANCE, MADE CLEAR</div><h1><StaggerText lines={ [['Make','money'],['make',<em>sense.</em>]] }/></h1><p>A single intelligent workspace for your spending, savings, investments and financial plans. Understand where your money goes and explore what comes next.</p>
     <div className="landing-cta-row">{preview?<><button className="primary landing-primary" onClick={watch}>Watch the tour <span aria-hidden="true">↗</span></button><a className="landing-secondary" href="#features">Explore features</a></>:authenticated?<button className="primary landing-primary" onClick={open}>Open your dashboard <span aria-hidden="true">↗</span></button>:<><button className="primary landing-primary" onClick={demo} disabled={busy}>{busy?'Preparing your demo…':'Explore with sample data'}{!busy&&<span aria-hidden="true">↗</span>}</button><Link className="landing-secondary" to="/?auth=signup">Create account</Link></>}</div>
     {authenticated&&resume&&<Link className="tour-resume" to={resume}>Continue where you left off →</Link>}
     <ErrorText error={error}/><div className="landing-proof"><span>✓ Fictional-data demo</span><span>✓ Personal & family spaces</span><span>✓ Local-first workspace</span></div>
    </div>
    <div className="landing-visual tour-stage">
     <div className="landing-visual-layer layer-coral"/><div className="landing-visual-layer layer-mint"/>
     <ProductTour/>
    </div>
   </section>
   <InViewReveal><div className="landing-stat-strip"><div><strong>12</strong><span>Connected finance tools</span></div><div><strong>6</strong><span>Supported interface languages</span></div><div><strong>2</strong><span>Personal & family scopes</span></div><div><strong>1</strong><span>Unified financial workspace</span></div></div></InViewReveal>
   <section id="features" className="landing-features"><div className="landing-section-title"><span className="eyebrow">EXPLORE YOUR TOOLKIT</span><h2>Your financial life, thoughtfully connected.</h2><p>Discover what each section of WealthWise AI does and how it fits into your daily decisions.</p></div>
    {sections.map((section,index)=><InViewReveal key={section.tag}><section className={'landing-feature-group group-'+index}><div className="landing-group-heading"><span className="eyebrow">{section.tag}</span><h3>{section.heading}</h3><p>{section.sub}</p></div><div className="landing-feature-grid">{section.features.map((f,i)=><InViewReveal key={f.id} index={i}><article className="landing-feature-card"><div className="landing-feature-icon"><FeatureIcon name={f.id}/></div><h4>{f.title}</h4><p>{f.desc}</p>{authenticated&&<Link className="landing-feature-link" to={'/'+f.id}>Open {f.title} <span aria-hidden="true">↗</span></Link>}</article></InViewReveal>)}</div></section></InViewReveal>)}
   </section>
   {preview?<section id="how-it-works" className="landing-how"><div className="landing-section-title"><span className="eyebrow">HOW IT WORKS</span><h2>Explore the tour.</h2><p>Pick a chapter below the video to jump to a feature. Choose Enable sound to hear the soundtrack.</p></div></section>:<section id="how-it-works" className="landing-how"><div className="landing-section-title"><span className="eyebrow">SIMPLE BY DESIGN</span><h2>Start with a little clarity.</h2><p>Three simple steps to explore the workspace.</p></div><div className="landing-steps"><InViewReveal index={0}><article><span>01</span><h3>Explore or create an account</h3><p>Choose the disposable sample workspace, or create a private local test account.</p></article></InViewReveal><InViewReveal index={1}><article><span>02</span><h3>Organize your finances</h3><p>Import a fictional statement or add transactions, goals and budget limits.</p></article></InViewReveal><InViewReveal index={2}><article><span>03</span><h3>Understand and plan</h3><p>Review the dashboard, ask the AI assistant and test scenarios with the simulator.</p></article></InViewReveal></div></section>}
   {preview?<InViewReveal><section className="landing-final"><div><h2>See WealthWise in action</h2><p>This preview uses fictional data. Accounts and live financial tools are unavailable here.</p></div><button className="primary landing-primary" onClick={watch}>Replay tour</button></section></InViewReveal>:<InViewReveal><section className="landing-final"><div><span className="eyebrow">YOUR FINANCIAL EDGE</span><h2>Ready to take a closer look?</h2><p>Explore the working demo with fictional data. This local development version is not a connected banking or public financial service.</p></div><button className="primary landing-primary" onClick={authenticated?open:demo} disabled={busy}>{authenticated?'Go to your dashboard':busy?'Preparing demo…':'Try the demo'} <span aria-hidden="true">↗</span></button></section></InViewReveal>}
  </main>
  <footer className="landing-footer"><Link className="brand" to="/"><BrandMark/><span>WealthWise AI</span></Link><p>Personal intelligence · {preview?"Feature preview":"Local demonstration"} · Fictional data only</p><a href="#main">Back to top ↑</a></footer>
 </div>
}

