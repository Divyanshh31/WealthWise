import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useQuery} from '@tanstack/react-query';
import {api,sessionState,renew} from '../api/client';
import {list as listRecords,params} from '../api/resources';
import {isSandboxActive} from '../api/localSandbox';
import type {Row} from '../api/types';
import {useWorkspace,type Workspace} from './Layout';
import {useStored,vault} from '../components/workspaceStorage';
import {CompareDocuments} from '../components/Analysis';
import {Voice,Proposal,Matches,AnswerBars} from '../components/CopilotTools';
import {parseEntry} from '../components/planning';
import {download} from '../api/client';
import {Card,Dialog,Field,ErrorText,Empty,fmt} from '../components/ui';
import {retrieveSamplePassage,sampleAgreement} from '../components/sampleAgreement';
import {Breakdown,Spark,topics,type Snapshot,type Topic} from '../components/Brief';

type Citation={chunkId?:string;sample?:boolean;document:string;page:number;quote:string;charStart:number|null;charEnd:number|null};
type Answer={answer:string;provider:string;retrievalMode:string;verifiedCitations:Citation[];calculationTable:{label:string;value:{amount:number|null;displayCurrency:string}}[];insufficientEvidence:boolean;unverifiedCitations:boolean};
type Turn={id:number;question:string;topic?:Topic;answer?:Answer;cut?:number;minimum?:number;report?:boolean};
const quick=['Income','Expenses','Savings goals','Monthly payments','Largest expense','Balance'];
const follow:Record<Topic,Topic[]>={
 compare:['categories','net'],categories:['budget','scenario'],budget:['categories','net'],
 goals:['scenario','net'],net:['debt','scenario'],debt:['net','scenario'],
 scenario:['goals','budget'],holdings:['compare','net']
};
const topicList=Object.keys(topics) as Topic[];
const topicPrompt:Partial<Record<Topic,string>>={
 budget:'Which category is closest to its budget limit?',
 debt:'What are my recorded balances and monthly payments?',
 goals:'How much do I still need for my goals?',
 categories:'Show my spending breakdown',
 scenario:'What if I reduce spending by 10%?',
};
export function AssistantPage(){
 const w=useWorkspace(),{account,scope,month,family}=w;
 return <Conversation w={w} key={[account.email,scope,scope==='family'?family.family:'',month,account.currency,account.language].join('|')}/>
}

async function stream(question:string,language:string,month:string,scope:ReturnType<typeof useWorkspace>['scope'],signal:AbortSignal,onToken:(s:string)=>void){
 const body=JSON.stringify({question,language,month});
 const request=()=>fetch('/api/v1/assistant/ask/stream?'+params(scope),{method:'POST',signal,
  headers:{Authorization:'Bearer '+sessionState().access,'Content-Type':'application/json',Accept:'text/event-stream'},body});
 let res=await request();
 if(res.status===401){await renew();res=await request()}
 if(!res.ok||!res.body)throw Error('Request failed');
 const reader=res.body.getReader(),decoder=new TextDecoder();
 let buffer='';
 for(;;){
  const {done,value}=await reader.read();
  buffer+=decoder.decode(value,{stream:!done});
  buffer=buffer.replaceAll('\r\n','\n');
  let i;
  while((i=buffer.indexOf('\n\n'))>=0){
   const lines=buffer.slice(0,i).split('\n');
   buffer=buffer.slice(i+2);
   const event=lines.find(l=>l.startsWith('event:'))?.slice(6).trim();
   const data=lines.filter(l=>l.startsWith('data:')).map(l=>l.slice(5).replace(/^ /,'')).join('\n');
   if(event==='token')onToken(data);
   if(event==='citations')return JSON.parse(data) as Answer;
  }
  if(done)throw Error('Request failed');
 }
}

export function Conversation({w,context}:{w:Workspace;context?:Topic}){
 const {scope,month,account,refresh,dashboard,period}=w;
 const d=dashboard as unknown as Snapshot;
 const sandbox=isSandboxActive();
 const [budgetToUpdate,setBudgetToUpdate]=useState<Row<Record<string,string|number>>>();
 const [loadingBudget,setLoadingBudget]=useState(false);
 const {t}=useTranslation(),location=useLocation();
 const initial=context??topicList.find(k=>k===location.state?.topic);
 const sequence=useRef(Date.now());
 const key=vault(w,'talk:'+month+account.currency+account.language);
 const [remember,retain]=useStored(key+':remember',false,localStorage);
 const [archive,store]=useStored<{name:string;turns:Turn[]}[]>(key+':past',[],remember?localStorage:sessionStorage);
 const [proposal,preview]=useState<ReturnType<typeof parseEntry>>();
 const [history,setHistory]=useState<Turn[]>(()=>{
  let prior:Turn[]=[];
  try{prior=JSON.parse((remember?localStorage:sessionStorage).getItem(key)||'[]')}catch{}
  return initial&&prior.at(-1)?.topic!==initial?[...prior.slice(-19),{id:++sequence.current,topic:initial,question:t(topics[initial][0])}]:prior
 });
 const [storageError,storageWarning]=useState(false);
 useEffect(()=>{
  try{
   const storage=remember?localStorage:sessionStorage;
   storage.setItem(key,JSON.stringify(history));
   storage.setItem(key+':past',JSON.stringify(archive));
   storageWarning(false)
  }catch{storageWarning(true)}
 },[key,history,remember,archive]);
 function changeRetention(){
  if(!remember&&!window.confirm('Store this month’s personal chats, financial values and document excerpts in this browser after sign-out? Use only on your own device.'))return;
  const old=remember?localStorage:sessionStorage;
  old.removeItem(key);old.removeItem(key+':past');retain(!remember);
 }
 function switchThread(index=-1){
  const next=archive[index]?.turns??[];
  const rest=archive.filter((_,i)=>i!==index);
  store(history.length?[{name:history[0].question.slice(0,32),turns:history},...rest].slice(0,8):rest);
  setHistory(next);setQ('');setErr(undefined);setDocumentMode(false)
 }
 const [q,setQ]=useState(''),[tokens,setTokens]=useState(''),[pending,setPending]=useState('');
 const [err,setErr]=useState<unknown>(),[upload,setUpload]=useState(false),[file,setFile]=useState<File>();
 const [documentMode,setDocumentMode]=useState(false);
 const [citation,showCitation]=useState<Citation>();
 const request=useRef<AbortController|null>(null),list=useRef<HTMLDivElement>(null);
 const docs=useQuery({queryKey:['documents',scope],queryFn:()=>api<{documents:string[]}>('/api/workspace?shared='+(scope==='family'))});
 const suffix='?'+new URLSearchParams({scope,month,period:String(period)});
 const last=history.at(-1);
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{const el=list.current;if(el)el.scrollTop=el.scrollHeight},[history,pending,tokens]);
 function append(turn:Omit<Turn,'id'>){const id=++sequence.current;setHistory(old=>[...old.slice(-19),{...turn,id}])}
 function explore(topic:Topic,question=t(topics[topic][0]),cut?:number){
  if(request.current)return;
  setErr(undefined);setDocumentMode(false);append({topic,question,cut});
 }
 async function ask(text=q,shortcut=false){
  const question=text.trim();
  if(!question||request.current||loadingBudget)return;
  const search=question.toLocaleLowerCase();
  const documentSearch=!shortcut&&(documentMode||/document|agreement|clause|penalty|contract|policy|prepayment|interest rate|दस्तावेज|समझौता/i.test(question));
  if(!shortcut&&!documentSearch){
   const change=search.match(/^(?:change|set|update)(?: my)? (housing|food|shopping|transport|bills|other) budget to (?:₹|inr\s*)?([\d,]+(?:\.\d{1,2})?)\s*$/i);
   if(change){
    setErr(undefined);setLoadingBudget(true);
    try{
     const amount=Number(change[2].replaceAll(',',''));
     if(!Number.isFinite(amount)||amount<=0)throw Error('Enter a positive budget amount in INR.');
     const budgets=await listRecords<Record<string,string|number>>('budgets',scope);
     const budget=budgets.find(row=>String(row.data.name).toLowerCase()===change[1].toLowerCase()&&row.data.date===month&&row.ownerId===w.family.me);
     if(!budget)throw Error('No editable budget in this category for the selected month.');
     setBudgetToUpdate(budget);
     preview({resource:'budgets',data:{name:String(budget.data.name),date:month,threshold:Number(budget.data.threshold??80),amount}});
    }catch(e){setErr(e)}finally{setLoadingBudget(false)}
    return;
   }
   const entry=parseEntry(question,month);
   if(entry){setBudgetToUpdate(undefined);preview(entry);return}
   const above=search.replaceAll(',','').match(/(?:above|over|greater than|more than)\s*(?:₹|inr)?\s*(\d+(?:\.\d+)?)/);
   if(above&&/expense|transaction|spend/.test(search)){append({question,minimum:+above[1]});setQ('');return}
   if(/report|download pdf/.test(search)){append({question,report:true});setQ('');return}
   const reduction=search.match(/(?:^|\s)(\d{1,3}(?:\.\d+)?)\s*%/);
   if(reduction&&(/(?:cut|reduce|lower|less|खर्च कम)/.test(search)&&/spend|expense|खर्च/.test(search)||
     (last?.topic==='scenario'&&/^(?:and |what about |how about |try )?\d+(?:\.\d+)?\s*%\??$/.test(search)))){
    const value=Number(reduction[1]);
    if(value>100){setErr(Error(t('Check the entered values')));return}
    explore('scenario',question,value);setQ('');return;
   }
   const match=topicList.find(k=>search===t(topics[k][0]).toLocaleLowerCase()||(topicPrompt[k]&&search===t(topicPrompt[k]!).toLocaleLowerCase()))??
    (/why|which categor|break (it|that) down|where did/.test(search)&&
     (last?.topic==='compare'||last?.answer?.provider==='calculation')?'categories':
     /last month|compare months|month over month|पिछले महीने/.test(search)?'compare':
     /cut spending|reduce expenses|खर्च कम/.test(search)?'scenario':
     /spending breakdown|top categor|where did .*money|category breakdown/.test(search)?'categories':
     /budget limit|budget alert|closest to.*budget/.test(search)?'budget':
     /recorded balances|monthly payments|upcoming emi/.test(search)?'debt':
     /need for my goals|savings goals/.test(search)?'goals':
     /portfolio|investments|holdings/.test(search)?'holdings':
     /free cash|after payments|cash flow/.test(search)?'net':undefined);
   if(match){explore(match,question,match==='scenario'&&search===t(topicPrompt.scenario!).toLocaleLowerCase()?10:undefined);setQ('');return}
  }
  if(sandbox&&documentSearch){
   const passage=retrieveSamplePassage(question);
   const answer:Answer={
    answer:passage?passage.text:t('No supporting passage found.'),
    provider:'sample-document',retrievalMode:'keyword',calculationTable:[],
    verifiedCitations:passage?[{sample:true,document:sampleAgreement.document,page:passage.page,quote:passage.text,charStart:null,charEnd:null}]:[],
    insufficientEvidence:!passage,unverifiedCitations:false,
   };
   setErr(undefined);append({question,answer});setQ('');return;
  }
  const controller=new AbortController();
  request.current=controller;setPending(question);setTokens('');setErr(undefined);
  const prefix=documentMode&&!shortcut?'Document: ':'';
  const key=quick.find(k=>t(k).toLowerCase()===search);
  try{
   const answer=sandbox?await api<Answer>('/api/v1/assistant/ask?'+params(scope),'POST',{question,language:account.language,month}):await stream(prefix+(!documentSearch&&key?key:question),account.language,month,scope,controller.signal,
    s=>{if(!controller.signal.aborted)setTokens(v=>v+s)});
   if(!controller.signal.aborted){append({question,answer});if(!shortcut)setQ('')}
  }catch(e){if(!controller.signal.aborted)setErr(e)}
  finally{request.current=null;setPending('');setTokens('')}
 }
 const busy=!!pending||loadingBudget;
 const related=last?.topic?follow[last.topic]:last?.answer?.provider==='calculation'?['compare','categories'] as Topic[]:[];
 return <div className="copilot">
  <Card className="conversation">
   <header className="chat-heading"><Spark/><div><h2>{t('AI assistant')}</h2><small>{t(scope==='family'?'Family':'Personal')} · {month} · {account.currency} · {t(sandbox?'Sample data':'Workspace data')}</small></div>
    {history.length>0&&<button disabled={busy} onClick={()=>{setHistory([]);setErr(undefined);setQ('');setDocumentMode(false)}}>{t('Clear chat')}</button>}</header>
   <details className="tool-disclosure chat-options"><summary>Chat history and storage</summary>
   <div className="chips chat-controls"><button disabled={busy||!history.length} onClick={()=>switchThread()}>＋ {t('New thread')}</button>
   <select disabled={busy||!archive.length} aria-label="Previous threads" value="" onChange={e=>switchThread(Number(e.target.value))}><option value="" disabled>Threads · {archive.length}</option>{archive.map((a,i)=><option key={i} value={i}>{a.name}</option>)}</select>
   {archive.length>0&&<button onClick={()=>store([])}>Clear archived</button>}
   </div><small>20 turns per thread · {remember?'Saved on this device':'This tab only'} · Tools use current figures.</small>
   {scope==='personal'&&<label className="remember"><input type="checkbox" checked={remember} onChange={changeRetention}/> Keep this month’s chats after sign-out</label>}
   {storageError&&<p role="alert">Browser storage unavailable. New turns may not be saved.</p>}
   </details>
   {initial&&topicPrompt[initial]&&<div className="suggestions context-suggestions"><button disabled={busy} onClick={()=>void ask(t(topicPrompt[initial]!))}>{t(topicPrompt[initial]!)}</button></div>}
   <div className="transcript" ref={list} role="log" aria-label={t('History')}>
    {!history.length&&!busy&&<div className="welcome-ai"><Spark/><h3>{t('Ask about your finances or search an uploaded agreement.')}</h3></div>}
    {history.map(({question,answer,topic,cut,id,minimum,report})=><article key={id}>
     <div className="bubble">{question}</div>
     {minimum!=null&&<Matches w={w} min={minimum}/>}
     {report&&<><p>Report for {scope} · {month}</p><Link to={'/reports'+suffix}>{t('Open report preview')} ↗</Link>{!sandbox&&<button onClick={()=>void download('/api/report.pdf?shared='+(scope==='family')+'&month='+month,'wealthwise-'+month+'.pdf').catch(setErr)}>{t('Download PDF')}</button>}</>}
     {topic&&<><AnswerBars topic={topic} w={w}/><Breakdown topic={topic} language={account.language} d={d} initialCut={cut}/>
      <div className="evidence">{t('Source')}: {t('Overview')} · {month}<Link to={'/'+topics[topic][1]+suffix}>{t(topic==='scenario'?'Try in Simulator':topic==='categories'?'Open transactions':'View all')} ↗</Link>{topic==='budget'&&<Link to={'/budgets'+suffix} state={{add:'budgets'}}>{t('Draft a budget')} ↗</Link>}</div></>}
     {answer&&<>
      <div className="answer">{answer.answer}</div>
      {answer.calculationTable?.map((x,j)=><div className="row" key={j}><span>{t(x.label)}</span><b>{fmt(x.value.amount,x.value.displayCurrency,account.language)}</b></div>)}
      {answer.verifiedCitations?.map((c,j)=><blockquote key={j}><b>{c.document} · {t('Page')} {c.page}</b><p>{c.quote}</p><button type="button" onClick={()=>showCitation(c)}>{t('Open cited passage')}</button>{c.charStart!=null&&<small>Characters {c.charStart}–{c.charEnd}</small>}</blockquote>)}
      {answer.unverifiedCitations&&<p className="notice">Unverified citations rejected.</p>}
      {answer.insufficientEvidence&&<p>{t('No supporting passage found.')}</p>}
      <div className="evidence">{t('Source')}: {t(answer.provider==='sample-document'?'Fictional agreement':answer.verifiedCitations?.length?'Uploaded documents':sandbox?'Sample ledger':answer.provider==='calculation'?'Workspace figures':answer.provider)} · {month} {answer.verifiedCitations?.length?'· '+answer.verifiedCitations.length+' verified excerpts':''}</div>
     </>}
    </article>)}
    {pending&&<><div className="bubble">{pending}</div><div className="answer">{tokens||t('Searching')+'…'}</div></>}
   </div>
   {related.length>0&&<div className="suggestions">{related.map(k=><button key={k} disabled={busy} onClick={()=>explore(k)}>↳ {t(topics[k][0])}</button>)}</div>}
   <ErrorText error={err}/>
   {proposal&&<Proposal w={w} entry={proposal} existingBudget={budgetToUpdate} close={()=>{setBudgetToUpdate(undefined);preview(undefined);setQ('')}}/>}
   <details className="tool-disclosure chat-options"><summary>Voice tools</summary><Voice lang={account.language} write={setQ} read={last?.answer?.answer??list.current?.lastElementChild?.textContent??''}/></details>
   {last?.answer&&<button disabled={busy} onClick={()=>void ask(last.question)}>{t('Regenerate')}</button>}
   <form className="composer" onSubmit={e=>{e.preventDefault();void ask()}}>
    <textarea aria-label={t('Ask a question')} placeholder={t('Ask a question')+'…'} rows={2} disabled={busy} required maxLength={documentMode?790:800}
     value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
    <div><button type="button" disabled={busy||q.length>790} aria-pressed={documentMode} onClick={()=>setDocumentMode(!documentMode)}>{documentMode?'✓ ':''}{t('Documents')}</button>
     {busy?<button type="button" onClick={()=>request.current?.abort()}>{t('Cancel')}</button>:<button className="primary" disabled={!q.trim()}>{t('Ask')} <span aria-hidden="true">↑</span></button>}</div>
   </form>
   <details className="tool-disclosure chat-options"><summary>Suggested questions</summary><div className="suggestions">{quick.map(x=><button type="button" key={x} onClick={()=>void ask(t(x),true)} disabled={busy}>{t(x)}</button>)}</div></details>
  </Card>
  <details className="tools-rail tool-disclosure"><summary>Assistant tools and documents</summary>
   <Card title={t('Financial overview')}><div className="prompt-grid">{topicList.map((k,i)=><button key={k} disabled={busy} onClick={()=>explore(k)}><span aria-hidden="true">{['↔','◔','▥','◷','◎','↗','±','='][i]}</span>{t(topics[k][0])}</button>)}</div></Card>
   <Card title={t('Quick actions')}><div className="chips">{['Change Food budget to ₹16,000','Add ₹450 expense for Swiggy','Create a monthly Food budget of ₹8,000','Create a goal for education worth ₹2 lakh','Show expenses above ₹5,000','Generate report'].map(x=><button key={x} onClick={()=>{setDocumentMode(false);setQ(x)}}>{x}</button>)}</div></Card>
   <Card title={t('Documents')}><p className="muted">{t('PDF or TXT · Searchable text only')}</p>
    {sandbox?<><p>{t('Search the fictional agreement to try citations.')}</p><button type="button" disabled={busy} onClick={()=>void ask('What does the sample agreement say about prepayment?')}>{t('Try the sample agreement')}</button></>:<button onClick={()=>{setFile(undefined);setUpload(true)}}>{t('Add document')} ＋</button>}
    <ErrorText error={docs.error}/>
    {docs.data&&docs.data.documents.length>1&&<CompareDocuments key={docs.data.documents.join('|')} w={w} names={docs.data.documents}/>}
    {docs.data?.documents.map(n=><div className="row" key={n}><span>{n}</span><button onClick={async()=>{try{await api('/api/documents?shared='+(scope==='family')+'&name='+encodeURIComponent(n),'DELETE');refresh();await docs.refetch()}catch(e){setErr(e)}}}>{t('Delete')}</button></div>)}
    {!sandbox&&!docs.data?.documents.length&&<Empty text={t('No documents yet. Upload a searchable PDF or text file.')}/>}</Card>
  </details>
  {citation&&<CitedPassage citation={citation} scope={scope} identity={w.family.me+':'+(w.family.family||'')} close={()=>showCitation(undefined)}/>}
  {upload&&<Dialog title={t('Add document')} onClose={()=>setUpload(false)}><form onSubmit={async e=>{e.preventDefault();if(file){try{const data=new FormData();data.append('file',file);await api('/api/documents?shared='+(scope==='family'),'POST',data);refresh();setUpload(false);setDocumentMode(true);await docs.refetch()}catch(e){setErr(e)}}}}><Field label={t('File')}><input type="file" accept=".pdf,.txt" onChange={e=>setFile(e.target.files?.[0])} required/></Field><button className="primary">{t('Save')}</button></form></Dialog>}
 </div>
}

function CitedPassage({citation,scope,identity,close}:{citation:Citation;scope:Workspace['scope'];identity:string;close:()=>void}){
 const {t}=useTranslation();
 const excerpt=useQuery({
  queryKey:['citation',identity,scope,citation.chunkId],
  gcTime:0,
  enabled:!!citation.chunkId&&!citation.sample,
  retry:false,
  queryFn:()=>api<{document:string;page:number;text:string}>('/api/v1/documents/excerpts/'+encodeURIComponent(citation.chunkId!)+'?'+params(scope)),
 });
 const sample=citation.sample?sampleAgreement.passages.find(item=>item.page===citation.page):undefined;
 const text=excerpt.data?.text??sample?.text??citation.quote;
 const start=text.indexOf(citation.quote);
 return <Dialog title={citation.document+' · '+t('Page')+' '+citation.page} onClose={close}>
  {sample&&<p>{t('Fictional agreement')} · {sample.heading}</p>}
  {excerpt.isFetching&&<p role="status">{t('Loading')}…</p>}
  {excerpt.isError&&<p>{t('Full passage unavailable. Showing the verified quotation.')}</p>}
  <p className="citation-text">{start<0?<mark>{citation.quote}</mark>:<>{text.slice(0,start)}<mark>{citation.quote}</mark>{text.slice(start+citation.quote.length)}</>}</p>
 </Dialog>;
}
