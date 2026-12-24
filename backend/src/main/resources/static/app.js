const paths={
home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
tx:'M3 7h17l-4-4m5 14H4l4 4M3 7l0 0M21 17h0',
wallet:'M20 8V5H5a2 2 0 0 0 0 4h16v12H5a2 2 0 0 1-2-2V7m18 6h-5v4h5',
loan:'M2 5h20v14H2zM2 10h20M6 15h4',
target:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12h.01',
trend:'M3 17l6-6 4 4 8-9m-6 0h6v6',sim:'M4 6h4m4 0h8M4 18h8m4 0h4M12 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
ai:'M10 4Q11 13 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 2v6m-3-3h6',
family:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3a4 4 0 0 1 0 8m1 4q5 0 5 6',
down:'M6 9l6 6 6-6',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20',
bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 21h4',
cal:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',plus:'M12 5v14M5 12h14',
eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
in:'M18 6 6 18M6 8v10h10',out:'M6 18 18 6M8 6h10v10',right:'M4 12h16m-6-6 6 6-6 6',menu:'M3 6h18M3 12h18M3 18h18',x:'M5 5l14 14M5 19 19 5',car:'M3 10l3-6h12l3 6v9H3zM3 11h18M7 15h1m8 0h1M5 19v2m14-2v2',plane:'M3 13 21 3l-7 18-4-7zM10 14 21 3',shield:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6'}
function ic(k,s=19){return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'}

const logo='<div class="logo"><svg viewBox="0 0 40 38"><rect width="38" height="38" rx="11" fill="#3657ed"/><path d="M7 12l6 16 6-15 6 15 6-18" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31" cy="9" r="3" fill="#65efca"/></svg><span>WealthWise <b>AI</b></span></div>', $=id=>document.getElementById(id)
let feed={},scenarioSeq=0
let token=null,language=localStorage.getItem('lang')||'en-IN',currency='INR',shared=false,tab=0,me={},family={},state={},mail={},month,plan=null,params={},busy=false,hide=false,noticeTimer,expiryTimer,period=6,report=false,epoch=0
const codes=['INR','USD','EUR','GBP','CAD','AED','AUD','JPY'],cats=['Housing','Food','Shopping','Transport','Bills','Other'],colors=['#4263f6','#19b9a1','#ffac4b','#9568ef','#fa7187','#9cb1cd']
const menu=['Overview','Transactions','Budgets','Loans & credit','Savings goals','Investments','What-if simulator','AI assistant','Insights','Family','Reports','Settings']
const navIcons=['home','tx','wallet','loan','target','trend','sim','ai','trend','family','cal','sim']
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
month=today().slice(0,7)
const shift=(m,i)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+i,1)).toISOString().slice(0,7)
const L=s=>words[s]?.[langs.indexOf(language)-1]||s
const B=(txt,action,cl='')=>`<button type="button" class="${cl}" onclick="${action}">${L(txt)}</button>`
const link=(txt,action)=>B(txt,action,'link')
const row=(a,b)=>`<div class="row"><span>${L(a)}</span><b>${b}</b></div>`
const card=(title,body)=>`<section class="card"><h2>${L(title)}</h2>${body}</section>`
const note=(s,e=false)=>`<div class="notice ${e?'error':''}">${L(s)}</div>`
const sub=s=>`<p class="muted">${L(s)}</p>`
const grid=a=>'<div class="tile">'+a.join('')+'</div>'
const stat=(a,b)=>card(a,'<h1>'+b+'</h1>')
const table=(h,rows)=>`<div class="table"><table><thead><tr>${h.map(s=>'<th>'+L(s)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const bar=(p,c=colors[0])=>`<div class="track"><i style="width:${Math.max(0,Math.min(100,p))}%;background:${c}"></i></div>`
const sq=(k,c)=>`<span class="square" style="background:${c}19;color:${c}">${ic(k,20)}</span>`
const options=(a,v,names=a)=>a.map((x,i)=>`<option value="${esc(x)}" ${x==v?'selected':''}>${esc(L(names[i]))}</option>`).join('')
const langSelect=()=>`<select aria-label="Language" onchange="prefs(this.value,currency)">${options(langs,language,languageNames)}</select>`
const group=s=>'<div class="actions">'+s+'</div>'
const items=k=>(state.items||[]).filter(x=>x.kind===k).map(x=>({...x.data,id:x.id,owner:x.owner_id}))
const dash=()=>state.dashboard||{}
const monthView=m=>m===month?dash().selected:m===shift(month,-1)?dash().previous:dash().balanceSeries?.find(x=>x.month===m)
const amount=x=>dash().transactionAmounts?.[x.id]?.amount??null
const money=(n,c=currency)=>hide?'••••':n===null||n===undefined?'—':Number(n).toLocaleString(c==='INR'?'en-IN':'en-US',{style:'currency',currency:c,minimumFractionDigits:0,maximumFractionDigits:c==='JPY'?0:2})
const inr=n=>money(n,'INR')
const pct=x=>x!==null&&x!==undefined&&Number.isFinite(x)?Math.round(100*x)+'%':'-'
const typeOf=x=>x.kind==='INCOME'?1:-1
const signedMoney=(x,n,c=currency)=>(x.kind==='INCOME'?'+':'−')+money(n,c)
const tx=(m=month)=>state.ledger.filter(x=>x.booked_on.startsWith(m))
const income=()=>dash().selected?.income?.amount??null,expenses=()=>dash().selected?.expenses?.amount??null
const category=(c,m=month)=>monthView(m)?.categories?.[c]?.amount??null
const categoryShare=c=>dash().selected?.categoryShares?.[c]??0
const net=m=>monthView(m)?.net?.amount??null
const balance=m=>monthView(m)?.balance?.amount??null
const debts=()=>[...items('loan'),...items('card')]
const debtStatus=x=>dash().debts?.find(d=>d.id===x.id)
const emi=x=>debtStatus(x)?.monthlyPaymentInr??null
const service=()=>dash().debtPayments?.amount??null
const free=()=>dash().freeCashFlow?.amount??null
const goalStatus=g=>dash().goals?.find(x=>x.id===g.id)
const saved=g=>goalStatus(g)?.savedInr??null
const flags=()=>state.insights.flatMap(x=>x.flags)
const more=i=>link(L('View all')+ic('right',16),'go('+i+')')
const empty=()=>sub('No records yet')
function toast(s){clearTimeout(noticeTimer);$('toast').innerText=L(s);$('toast').style.display='block';noticeTimer=setTimeout(()=>$('toast').style.display='none',3600)}
function error(e){if($('modal').open&&$('formerror'))$('formerror').textContent=e.message;else if($('authError'))$('authError').textContent=e.message;else toast(e.message)}
window.addEventListener('unhandledrejection',e=>{error(e.reason);e.preventDefault()})
let sessionId=null,renewal=null
sessionStorage.removeItem('ww')
function keepSession(grant){
 token=grant.accessToken
 sessionId=grant.sessionId
 sessionStorage.setItem('ww-session',sessionId)
 clearTimeout(expiryTimer)
 const expected=sessionId
 expiryTimer=setTimeout(async()=>{
   try{await renew()}catch(e){if(sessionId===expected){logout();toast('Session ended')}}
 },Math.max(1,grant.expiresIn-60)*1000)
}
function renew(){
 if(renewal)return renewal
 const expected=sessionId||sessionStorage.getItem('ww-session')
 if(!expected)return Promise.reject(Error('Session ended'))
 const rotate=async()=>{
   if(sessionStorage.getItem('ww-session')!==expected)throw Error('Session ended')
   const response=await fetch('/api/auth/refresh',{method:'POST',
     headers:{'X-WW-Refresh':'1','X-WW-Session':expected}})
   if(!response.ok||sessionStorage.getItem('ww-session')!==expected)throw Error('Session ended')
   const grant=await response.json()
   if(grant.sessionId!==expected)throw Error('Session changed')
   keepSession(grant)
 }
 renewal=(navigator.locks?navigator.locks.request('ww-refresh',rotate):rotate()).finally(()=>renewal=null)
 return renewal
}
function problemText(problem,status){
 const meanings={
  INVALID_CREDENTIALS:'Check email and password',PASSWORD_MISMATCH:'Current password is incorrect.',
  INVALID_OR_EXPIRED_CODE:'That code is invalid, expired or already used.',
  DUPLICATE_EMAIL:'Already registered or invited', FAMILY_NOT_MEMBER:'Access denied',
  FAMILY_INVITE_REQUIRED:'Verify your email before accepting the invitation.',
  RATE_LIMITED:'Too many requests. Please wait.',AUTH_REQUIRED:'Session ended',
  VALIDATION_FAILED:'Check the entered values',FILE_TOO_LARGE:'File too large',
  TEST_MAIL_UNAVAILABLE:'The local test mailbox is unavailable.'
 }
 const fields=Object.entries(problem.errors||{}).map(([key,msg])=>key+' — '+msg)
 return [L(meanings[problem.code]||({403:'Access denied',409:'Already registered or invited'})[status]||'Request failed'),...fields].join(' ')
}
function accountAction(kind){
 const secret=(name,label,auto='current-password')=>field(name,label,'password','','autocomplete="'+auto+'" minlength="12" maxlength="72"')
 const code=field('code','Single-use code','text','','autocomplete="one-time-code" minlength="43" maxlength="43"')
 const pickup=sub('Use the newest matching message in .local/synthetic-mail on this laptop. Codes expire in 30 minutes.')
 const message=s=>{ $('modal').close();toast(s);return false }
 if(kind==='forgot')return form('Forgot password',field('email','Email','email')+pickup,async data=>{
   await api('auth/forgot-password','POST',data)
   accountAction('reset');return false
 },'Request reset')
 if(kind==='reset')return form('Reset password',pickup+code+secret('password','New password','new-password'),async data=>{
   await api('auth/reset-password','POST',data)
   return message('Password reset. Sign in again.')
 },'Reset password')
 if(kind==='verify')return form('Verify email',pickup+code+link('Send a new code','sendCode()'),async data=>{
   await api('me/verify','POST',data);me=await api('me')
 })
 if(kind==='password')return form('Change password',secret('currentPassword','Current password')+secret('password','New password','new-password'),async data=>{
   await api('me/password','POST',data);logout();toast('Sign in with your new password.');return false
 })
 if(kind==='delete')return form('Delete account',note('Your records will be permanently deleted. Family ownership passes to the earliest registered remaining member, preferring non-demo accounts. If alone, the family closes.',true)+secret('currentPassword','Current password')+field('confirmation','Type DELETE','text','','pattern="DELETE"'),async data=>{
   await api('me','DELETE',data);logout();toast('Account deleted');return false
 },'Delete account')
}
async function sendCode(){
 await api('me/verification','POST')
 $('formerror').textContent='New verification message created in the local test mailbox.'
}
function accountSection(){
 return card('Account security',sub(me.is_demo?'Sample account · Automatically removed after 24 hours':me.verified?'Email verified':'Verify your email to claim family invitations.')+
 group((me.verified||me.is_demo?'':B('Verify email',"accountAction('verify')"))+
 (me.is_demo?'':B('Change password',"accountAction('password')")+B('Delete account',"accountAction('delete')",'danger'))))
}
async function api(path,method='GET',data){
 let form=data instanceof FormData
 const res=await fetch('/api/'+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(!form&&data?{'Content-Type':'application/json'}:{})},body:form?data:JSON.stringify(data)})
 if(res.status===401&&token){logout();throw Error(L('Session ended'))}
 if(!res.ok){
   const problem=await res.json().catch(()=>({}))
   const wait=res.headers.get('Retry-After')
   throw Error(problemText(problem,res.status)+(wait?' '+wait+' s':''))
 }
 const str=await res.text();return str?JSON.parse(str):null
}
async function endSession(){
 try{await api('logout','POST')}finally{logout()}
}
function logout(){
 if(window.speechSynthesis)window.speechSynthesis.cancel()
 feed={};
 epoch++;clearTimeout(expiryTimer);sessionId=null;sessionStorage.removeItem('ww-session');token=null;shared=false;state={};family={};me={};params={};plan=null;tab=0;currency='INR';hide=false;month=today().slice(0,7);$('modal').close();$('modal').innerHTML='';document.body.className='';login()
}
async function prefs(l,c){
 if(token)await api('me/preferences','PUT',{language:l,currency:c})
 language=l;currency=c;localStorage.setItem('lang',l);params={};plan=null;token?await refresh():login()
}
function login(create=false){
 document.documentElement.lang=language
 $('side').style.display='none';$('page').className='auth'
 const heading=create?L('Create account'):language==='en-IN'?'Welcome back':L('Sign in')
 const caption=language==='en-IN'?(create?'Set up your personal finance workspace.':'Sign in to your WealthWise account.'):''
 const artTitle=language==='en-IN'?'Your money,<br><em>together.</em>':L('Your money, together.')
 const emailIcon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>'
 const lockIcon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3"/></svg>'
 $('page').innerHTML=`<section class="authbox">
 <div class="intro">${logo}<div class="introText"><h1>${artTitle}</h1><p>${L('Track spending, plan for a loan and save for shared goals.')}</p></div>
 <div class="sculpture" aria-hidden="true"><div class="orbit"></div><div class="orbital"></div><div class="ribbon"></div></div></div>
 <div class="gate"><div class="language">${ic('globe',17)}${langSelect()}</div>
 <div class="entry"><h1>${heading}</h1>${caption?'<p>'+caption+'</p>':''}
 <form id="authForm" class="stack">
 <label>${L('Email')}<span class="inputWrap">${emailIcon}<input type="email" name="email" placeholder="name@example.com" autocomplete="email" maxlength="254" required></span></label>
 <label>${L('Password')}<span class="inputWrap">${lockIcon}<input type="password" name="password" placeholder="••••••••••" minlength="12" maxlength="72" required autocomplete="${create?'new-password':'current-password'}"><button type="button" class="plain reveal" aria-label="${L('Password')}" aria-pressed="false">${ic('eye',19)}</button></span></label>
 ${create?'<small>'+L('12+ characters · Use fictional data only')+'</small>':''}
 <span id="authError" class="danger" role="alert"></span><button class="primary">${L(create?'Create account':'Sign in')}${ic('right',19)}</button></form>
 ${create?'':'<div class="actions recovery">'+link('Forgot password?', "accountAction(\'forgot\')")+link('Use reset code',"accountAction(\'reset\')")+'</div>'}
 <div class="alt">${language==='en-IN'?(create?'Already have an account?':'New to WealthWise?'):''}${link(create?'Sign in':'Create account','login('+!create+')')}</div>
 <div class="divide">${language==='en-IN'?'or':''}</div>
 ${B(ic('home',17)+L('Explore with sample data'),'demo()','option')}
 </div><div class="local"><i></i>${L('Local development · No bank connection')}</div></div></section>`
 $('authForm').querySelector('.reveal').onclick=e=>{
    const input=$('authForm').elements.password
    input.type=input.type==='password'?'text':'password'
    e.currentTarget.setAttribute('aria-pressed',String(input.type==='text'))
 }
 window.wwMotion?.('auth')
 $('authForm').onsubmit=e=>{e.preventDefault();auth(Object.fromEntries(new FormData(e.target)),create,false)}
}
async function demo(){
 let id=crypto.randomUUID()
 await auth({email:'sample-'+id.slice(0,12)+'@example.test',password:id},true,true)
}
async function auth(body,create,seed){
 if(busy)return;busy=true
 try{
 if(create)await api('auth/register','POST',{...body,demo:seed})
 keepSession(await api('auth/login','POST',body))
 if(create)await api('me/preferences','PUT',{language,currency})
 if(seed)await sample()
 await boot()
 }finally{busy=false}
}
async function boot(){
 if(!token||!sessionId)return logout()
 me=await api('me');language=me.language;currency=me.currency
 await refresh()
}
async function refresh(){
 const current=++epoch
 const [f,m,links,notices,notificationPrefs]=await Promise.all([api('family'),api('reminders'),api('test-feed'),api('v1/notifications'),api('v1/notifications/preferences')])
 if(current!==epoch)return
 family=f;mail=m;feed=links[0]||{};if(!family.accepted)shared=false
 const [res,calcs,scenarios]=await Promise.all([api('workspace?shared='+shared),api('v1/dashboard?scope='+(shared?'family':'personal')+'&month='+month+'&period='+period+'&displayCurrency='+currency),api('v1/scenarios?scope='+(shared?'family':'personal'))])
 if(current!==epoch)return
 state=res;state.dashboard=calcs;state.notifications=notices;state.notificationPrefs=notificationPrefs;state.scenarios=scenarios;state.ledger.sort((a,b)=>b.booked_on.localeCompare(a.booked_on))
 plan=null;render()
}
function go(i){if(tab!==i)scenarioSeq++;document.body.classList.remove('open');$('modal').close();tab=i;render();window.scrollTo(0,0)}
async function switchSpace(value){shared=value==='family';params={};tab=0;hide=false;await refresh()}
function modal(title,body){
 $('modal').innerHTML=`<div class="row"><h2>${L(title)}</h2>${B(ic('x'),"document.getElementById('modal').close()",'plain')}</div><div id="formerror"></div>`+body
 if(!$('modal').open)$('modal').showModal()
}
function field(key,label,type='number',v='',more=''){
 return `<label>${L(label)}${Array.isArray(type)?'<select name="'+key+'">'+options(type,v)+'</select>':'<input required name="'+key+'" type="'+type+'" value="'+esc(v)+'" '+(type==='number'?'min="0" step="0.01" max="100000000000" ':'')+more+'>'}</label>`
}
function form(title,body,fn,save='Save'){
 modal(title,'<form class="stack">'+body+'<button class="primary">'+L(save)+'</button></form>')
 $('modal').querySelector('form').onsubmit=async e=>{
 e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button.primary');btn.disabled=true
 try{const d=Object.fromEntries(new FormData(f));for(let input of f.querySelectorAll('input[type=number]'))d[input.name]=+input.value
 if(await fn(d)===false)return
 $('modal').close();await refresh();toast('Saved')
 }finally{btn.disabled=false}
 }
}
async function sample(){
 const rows=[]
 for(let i=5;i>=0;i--){
 let date=shift(month,-i)
 const add=(description,amount,category,day)=>rows.push({entry:{description,amount,currency:'INR',kind:category==='Income'?'INCOME':'EXPENSE',date:date+'-'+String(day).padStart(2,'0')},category})
 add('Salary',125000,'Income',1)
 ;['Apartment rent','Groceries','Amazon','Uber','Electricity','Books','Swiggy'].forEach((n,k)=>add(n,[21000,11515,9000,7800,6000,4200,485][k]+i*(k+1)*42,cats[k]||'Food',4+k*3))
 }
 await api('ledger','POST',{rows,shared:false,deduplicate:false})
 for(let [kind,data] of [['goal',{name:'Emergency fund',amount:250000,saved:180000,extra:10000}],['goal',{name:'New car',amount:800000,saved:320000,extra:15000}],['budget',{name:'Food',amount:14000,threshold:80,date:month}],['loan',{name:'Home loan',amount:1500000,rate:8,months:120,date:month+'-28'}],['trade',{name:'Index fund',amount:1200,qty:100,side:'Buy',date:month+'-01'}]])await postItem(kind,data)
}
const postItem=(kind,data)=>api('items','POST',{kind,data,shared})
function render(){
 if(!token)return login()
 document.documentElement.lang=language
 $('side').style.display='';$('page').className=''
 $('side').innerHTML=logo+'<nav>'+menu.map((v,i)=>(i===0||i===6||i===9?'<small>'+L(i===0?'Workspace':i===6?'Intelligence':'Manage')+'</small>':'')+B(ic(navIcons[i])+L(v)+(i===9&&family.accepted===false?' •':''),'go('+i+')',tab===i?'active':'')).join('')+'</nav><div class="promo"><strong>WealthWise AI</strong><p>'+L('Local workspace')+'</p>'+B('Sign out','endSession()','primary')+'</div>'
 const names=[L('Personal'),family.label||'']
 const extra=[0,1].includes(tab)&&!(shared&&family.role==='VIEWER')?B(ic('plus',17)+L('Add transaction'),'transaction()','primary'):''
 $('page').innerHTML=`<header class="row"><div class="flex" style="gap:0">${B(ic('menu'),"document.body.classList.add('open')",'plain mobile')}<div class="workspace"><span class="square">${ic('family')}</span><select aria-label="Workspace" onchange="switchSpace(this.value)">${options(family.accepted?['personal','family']:['personal'],shared?'family':'personal',names)}</select></div></div><div class="tools">${langSelect()}<select aria-label="Currency" onchange="prefs(language,this.value)">${options(codes,currency)}</select>${B(ic('bell'),'alerts()','plain '+(warnings().length||(state.notifications||[]).some(x=>!x.read_at)?'bell':''))}${B(esc(me.email.slice(0,2).toUpperCase()),'go(11)','avatar')}</div></header><div class="wrap"><div class="row title"><div><h1>${L(tab===0?'Financial overview':menu[tab])}</h1><p class="sub">${esc(shared?family.label:me.email)} · ${L(shared?'Shared':'Personal')}</p></div><div class="flex"><input type="month" min="2000-01" max="2099-12" value="${month}" onchange="if(this.value&&this.validity.valid){month=this.value;params={};plan=null;refresh()}">${extra}</div></div><div id="content"></div><div class="foot">${L('Local workspace')} · ${L('Planning records use INR')} · ${L('Missing exchange rates prevent combined totals. Add manual rates in Settings.')}</div></div>`
 $('content').innerHTML=[overview,transactions,budgets,loans,goals,portfolio,simulator,assistant,insights,house,reports,settings][tab]()
 if(tab===6)calculate()
 window.wwMotion?.('view')
}
function chart(){
 let keys=Array.from({length:period},(_,i)=>shift(month,i+1-period)),v=keys.map(balance);if(v.some(x=>x===null))return sub('Missing exchange rate for this chart.');let min=Math.min(...v),span=Math.max(1,Math.max(...v)-min)
 let pts=v.map((x,i)=>[i*520/(v.length-1),105-(x-min)*88/span]),line=pts.map(p=>p.join(',')).join(' ')
 return `<div class="plot"><svg class="chart" viewBox="0 0 520 120" preserveAspectRatio="none"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#bbebff" stop-opacity=".46"/><stop offset="1" stop-color="#b2daff" stop-opacity="0"/></linearGradient></defs>${[12,43,74,105].map(y=>'<path d="M0 '+y+'h520" stroke="#ffffff36" stroke-dasharray="4 5"/>').join('')}<polygon points="0,120 ${line} 520,120" fill="url(#fade)"/><polyline points="${line}" stroke="white" stroke-width="3" fill="none"/>${pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="white"><title>'+keys[i]+' '+money(v[i])+'</title></circle>').join('')}</svg><div class="row labels">${keys.filter((x,i)=>period<12||i%2||!i).map(m=>'<span>'+new Date(m+'-15').toLocaleString(language,{month:'short'})+'</span>').join('')}</div></div>`
}
function overview(){
 let prev=balance(shift(month,-1)),bal=balance(month),sp=expenses(),angle=0
 let ring=cats.map((c,i)=>{let start=angle;angle+=categoryShare(c)*360;return colors[i]+' '+start+'deg '+angle+'deg'}).join(',')
 return `<div class="grid"><section class="card hero"><div class="row"><div class="flex">${L('Ledger balance')}${B(ic('eye',17),'hide=!hide;render()','plain')}</div><select style="color:white;background:#ffffff20;border-color:#ffffff55;padding:6px" onchange="period=+this.value;refresh()">${[3,6,12].map(x=>'<option style="color:#162656" '+(period===x?'selected':'')+' value="'+x+'">'+x+' '+L('months')+'</option>').join('')}</select></div><div class="amount">${money(bal)}</div><div class="flex change"><span class="tag">${ic('trend',14)} ${hide?'••':dash().netChangeRatio!=null?pct(dash().netChangeRatio):money(net(month))}</span>${L('vs last month')}</div>${chart()}<div class="flow">${[income(),sp].map((v,i)=>'<div class="flex"><span class="square">'+ic(i?'out':'in')+'</span><div><small>'+L(i?'Expenses':'Income')+'</small><strong>'+money(v)+'</strong></div></div>').join('')}</div></section>
 <section class="card spending"><div class="row"><h2>${L('Spending breakdown')}</h2>${B(ic('right',18),'go(2)','link')}</div><div class="ring" style="background:${sp?'conic-gradient('+ring+')':'#edf0f9'}"><div class="hole"><small>${L('Total spent')}</small><b>${money(sp)}</b></div></div><div class="legend">${cats.map((c,i)=>'<div class="row"><span class="flex"><i class="dot" style="background:'+colors[i]+'"></i>'+L(c)+'</span><b>'+pct(categoryShare(c))+'</b></div>').join('')}</div></section>
 <section class="card"><div class="row"><h2>${L('Recent transactions')}</h2>${more(1)}</div>${recent(tx().slice(0,5))}</section>
 <section class="card"><div class="row"><h2>${L('Savings goals')}</h2>${more(4)}</div>${goalList(true)}${B(ic('plus',16)+L('New goal'),"addRecord('goal')",'goalAdd')}</section></div>${warnings().map(s=>note(s)).join('')}`
}

function controls(id,owner,type='items'){
 if(shared&&family.role==='VIEWER')return sub('Read only');if(owner!==family.me)return sub('Shared')
 return group((family.accepted?B(shared?'Make private':'Share',"move('"+type+"','"+id+"')",'mini'):'')+B('Delete',"removeOne('"+type+"','"+id+"')",'mini danger'))
}
async function move(type,id){if(confirm(L(shared?'Make private':'Share')+'?')){await api('records/'+type+'/'+id+'?shared='+!shared,'PUT');$('modal').close();await refresh()}}
async function removeOne(type,id){if(confirm(L('Delete')+'?')){await api('records/'+type+'/'+id,'DELETE');$('modal').close();await refresh()}}
function recent(rows){
 return rows.map(x=>`<button class="row item plain" onclick="detail('${x.id}')"><span class="flex">${sq(x.kind==='INCOME'?'in':'out',x.kind==='INCOME'?'#059973':colors[cats.indexOf(x.category)]||colors[0])}<span><b>${esc(x.description)}</b><small>${x.booked_on}${flags().includes(x.id)?' · '+L('Unusual'):''}</small></span></span><span class="pill">${L(x.category)}</span><b style="color:${x.kind==='INCOME'?'#059973':'inherit'}">${typeOf(x)>0?'+':'−'}${money(amount(x))}</b></button>`).join('')||empty()
}
function detail(id){
 const x=state.ledger.find(r=>r.id===id)
 modal(esc(x.description),row('Date',x.booked_on)+row('Category',L(x.category))+row('Original',money(x.amount,x.currency))+row(currency,money(amount(x)))+controls(id,x.owner_id,'ledger'))
}
function transaction(){
 form('Add transaction',field('description','Description','text','','maxlength="120"')+field('amount','Amount')+field('currency','Currency',codes,currency)+field('kind','Type',['Expense','Income'])+field('category','Category',['Auto',...cats])+field('date','Date','date',month===today().slice(0,7)?today():month+'-01'),async d=>{
 let {category,...entry}=d;entry.kind=entry.kind.toUpperCase()
 await api('ledger','POST',{rows:[{entry,category}],shared,deduplicate:false});month=d.date.slice(0,7)
 })
}
function transactions(){
 return card('Transactions',group(B('Import CSV / PDF','upload(false)')+B('Export CSV','exportCSV()')+B('Bank connections','go(11)'))+sub('Tap a row for details and sharing.')+'<input style="width:100%" placeholder="'+L('Search')+'" oninput="filterRows(this.value)"><div id="rows">'+recent(tx())+'</div>')
}
function filterRows(s){$('rows').innerHTML=recent(tx().filter(x=>(x.description+L(x.category)).toLowerCase().includes(s.toLowerCase())))}
function exportCSV(){
 const lines=['date,description,amount,currency',...tx().map(x=>[x.booked_on,'"'+x.description.replace(/^[=+@\-\s]/,"'$&").replaceAll('"','""')+'"',(x.kind==='INCOME'?'':'-')+x.amount,x.currency].join(','))]
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));a.download='wealthwise-'+month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function upload(doc){
 form(doc?'Add document':'Import CSV / PDF',sub(doc?'PDF or TXT · Searchable text only':'date,description,amount,currency')+(doc?'':sub('2026-12-01,Metro,-120,INR')+sub('PDF: YYYY-MM-DD Description -120 INR'))+field('file','File','file','',doc?'accept=".txt,.pdf"':'accept=".csv,.pdf"')+sub(shared?'Visible to your family':'Personal'),async d=>{
 const data=new FormData();data.append('file',d.file)
 if(doc){await api('documents?shared='+shared,'POST',data);return}
 const r=await api('v1/statements/preview?scope='+(shared?'family':'personal'),'POST',data)
 preview(r);return false
 },doc?'Save':'Preview')
}
function preview(r){
 let duplicates=0
 const rows=r.entries.map((x,i)=>{
 const reason=(r.rows||[]).find(v=>v.entryIndex===i)?.reason||'VALID',dup=reason.startsWith('DUPLICATE');duplicates+=+dup
 return ['<input type="checkbox" name="row'+i+'" '+(!dup?'checked':'disabled')+' onchange="reconcile()">',esc(x.description)+(dup?' · '+L('Duplicate'):''),x.date,signedMoney(x,x.amount,x.currency)]
 })
 form('Preview',(r.invalid.length?note(L('Invalid date, description, amount or currency on lines')+' '+r.invalid.join(', '),true):'')+row('Duplicate',duplicates)+(r.reconciliation?note('Statement reconciliation: '+(r.reconciliation.matched?'matched':'mismatch')+' · opening '+money(r.reconciliation.opening,'INR')+' · closing '+money(r.reconciliation.closing,'INR')):'')+table(['','Description','Date','Amount'],rows)+'<div id="reconciliation"></div>',async d=>{
 let rows=r.entries.filter((x,i)=>d['row'+i]).map(({description,amount,currency,kind,date})=>({entry:{description,amount,currency,kind,date},category:'Auto'}))
 if(!rows.length||rows.length>500)throw Error(L('Select 1–500 records'))
 await api('ledger','POST',{rows,shared,deduplicate:true});month=rows[0].entry.date.slice(0,7)
 },'Confirm import')
 let reconcileSeq=0
 window.reconcile=async()=>{const seq=++reconcileSeq,rows=r.entries.filter((x,i)=>document.querySelector('[name=row'+i+']')?.checked).map(({description,amount,currency,kind,date})=>({description,amount,currency,kind,date}))
 const totals=await api('v1/transactions/preview-totals','POST',{rows})
 if(seq===reconcileSeq&&$('reconciliation'))$('reconciliation').innerHTML=Object.entries(totals).map(([c,v])=>row('Net',money(v,c))).join('')
 }
 reconcile()

}
function addRecord(k){
 const title={budget:'New budget',loan:'Add loan',card:'Add credit card',goal:'New goal',trade:'Record trade',quote:'Update price',rate:'Set exchange rate'}[k]
 const name=field('name','Name','text','','maxlength=70')
 const price=field('amount','Price (INR)'),date=field('date','Date','date',today())
 const apr=field('rate','Annual interest (%)','number',9)
 const due=field('date','Next due date','date',today())
 const amount=field('amount','Amount (INR)')
 const forms={
 budget:field('name','Category',cats)+amount+field('threshold','Alert at (%)','number',80),
 loan:name+amount+apr+field('months','Months remaining','number',60)+due,
 card:name+amount+field('limit','Limit (INR)')+apr+field('payment','Monthly payment (INR)')+due,
 goal:name+field('amount','Target (INR)')+field('saved','Saved (INR)','number',0)+field('extra','Monthly contribution (INR)','number',0),
 trade:field('name','Symbol','text')+field('side','Type',['Buy','Sell'])+field('qty','Units')+price+date,
 quote:field('name','Symbol','text')+price+date,
 rate:field('name','Currency',codes.slice(1))+field('amount','INR per unit')+date}
 form(title,forms[k],async d=>{
 d.name=d.name.trim()
 if(k==='budget'){d.date=month;if(d.threshold>100||bud().some(x=>x.name===d.name))throw Error(L('Check the entered values'))}
 if(k==='loan'&&(!Number.isInteger(d.months)||d.months>600))throw Error(L('Check the entered values'))
 if(k==='trade'||k==='quote'){d.name=d.name.toUpperCase();}
 await postItem(k,d)
 })
}
function bud(){return items('budget').filter(x=>x.date===month)}
function warnings(){
 const w=(dash().budgetAlerts||[]).map(x=>esc(L(x.name))+' · '+L('Budget alert')+' '+pct(x.ratio))
 for(let d of dash().debts||[])if(d.date<=today()||(dash().upcomingDues||[]).some(x=>x.id===d.id))w.push(esc(d.name)+' · '+L('Payment due')+' '+d.date)
 if(dash().combinedAvailable===false){w.push('Missing exchange rates: combined totals unavailable. Add manual rates in Settings.');const values=Object.entries(dash().selected?.balance?.subtotals||{}).map(([c,v])=>money(v,c));if(values.length)w.push('Balance by original currency: '+values.join(' / '))}
 if(family.accepted===false)w.push(L('Family invitation'))
 return w
}
function alerts(){modal('Notifications',warnings().map(s=>note(s)).join('')+(state.notifications||[]).map(n=>note(esc(n.subject))+'<p>'+esc(n.body).replaceAll('\n','<br>')+'</p>'+(!n.read_at?B('Mark read',"readNotice('"+n.id+"')",'mini'):'')).join('')+B('Settings','go(11)')+B('Family','go(9)'))}
async function readNotice(id){await api('v1/notifications/'+id+'/read','PATCH');await refresh();alerts()}
function budgets(){
 return card('Monthly limits',B('New budget',"addRecord('budget')",'primary')+bud().map(x=>{
 const b=dash().budgets?.find(r=>r.id===x.id);const p=b?.ratio==null?0:b.ratio*100
 return '<div class="goal">'+row(esc(L(x.name)),money(b?.spent?.amount)+' / '+money(b?.limit?.amount))+bar(p,b?.alert?'#eb7542':colors[0])+row('Alert at (%)',x.threshold)+controls(x.id,x.owner)+'</div>'
 }).join('')+(bud().length?'':empty()))+card('Spending breakdown',cats.map(c=>row(c,money(category(c)))).join(''))
}
function goalList(short=false){
 let goals=items('goal')
 return goals.slice(0,short==='all'?undefined:short?3:undefined).map((g,i)=>{
 let status=goalStatus(g),v=status?.savedInr,p=status?.progress,c=colors[i%6],rem=status?.remainingInr
 return `<div class="goal"><div class="row"><div class="flex">${sq(['shield','car','plane'][i%3],c)}<div><b>${esc(g.name)}</b><small>${inr(v)} / ${inr(g.amount)}</small></div></div><b>${pct(p)}</b></div>${bar((p??0)*100,c)}${short?'':row('Remaining',inr(rem))+row('Projected month',!rem?'✓':g.extra&&rem/g.extra<1000?shift(today().slice(0,7),Math.ceil(rem/g.extra)):'—')+row('Monthly contribution (INR)',money(g.extra,'INR'))+group(B('Contribute',"contribute('"+g.id+"')",'mini')+controls(g.id,g.owner))}</div>`
 }).join('')||empty()
}
function contribute(id){form('Contribute',field('amount','Amount (INR)'),d=>postItem('payment',{name:id,amount:d.amount}))}
function goals(){return card('Savings goals',B('New goal',"addRecord('goal')",'primary')+goalList())+card('Contributions',items('payment').map(x=>row(esc(items('goal').find(g=>g.id===x.name)?.name||'—'),inr(x.amount))+controls(x.id,x.owner)).join('')||empty())}
function loans(){
 return grid([stat('Monthly payments',money(service())),stat('Outstanding',money(dash().debtTotal?.amount)),stat('Debt to income',pct(dash().debtToIncome))])+
 card('Loans & credit',group(B('Add loan',"addRecord('loan')",'primary')+B('Add credit card',"addRecord('card')")+B('What-if simulator','go(6)'))+debts().map(x=>'<div class="goal">'+row(esc(x.name),inr(x.amount))+row('Monthly payments',inr(emi(x)))+row('Annual interest (%)',x.rate)+row('Next due date',esc(x.date))+(x.limit?row('Credit used',pct(debtStatus(x)?.utilization)):row('Months remaining',x.months)+link('Schedule',"schedule('"+x.id+"')"))+controls(x.id,x.owner)+'</div>').join('')+(debts().length?'':empty()))
}
function holdings(){return dash().portfolio?.holdings||[]}
function portfolio(){
 const holdingsNow=holdings()
 return grid([stat('Market value',money(dash().portfolio?.marketValue?.amount)),stat('Cost basis',money(dash().portfolio?.costBasis?.amount)),stat('Unrealized',money(dash().portfolio?.unrealized?.amount))])+card('Investments',group(B('Record trade',"addRecord('trade')",'primary')+B('Update price',"addRecord('quote')"))+sub('Manual prices')+holdingsNow.map(x=>row(esc(x.name),money(x.displayedMarketValue?.amount))+(x.invalid?note('Insufficient units',true):'')+row('Units',+x.qty.toFixed(4))+row('Realized',money(x.displayedRealized?.amount))+row('Unrealized',money(x.displayedUnrealized?.amount))+row(x.date,money(x.displayedPrice?.amount))).join(''))+card('History',[...items('trade'),...items('quote')].map(d=>row(esc(d.name)+' · '+esc(d.date)+' · '+L(d.side||'Price'),(d.qty||1)+' × '+inr(d.amount))+controls(d.id,d.owner)).join('')||empty())
}

function planBody(p={}){
 const inc=dash().incomeInr?.amount,sp=dash().expensesInr?.amount
 if(inc==null||sp==null)throw Error('Add missing exchange rates before calculating a scenario')
 return {income:inc,expenses:sp,loan:0,rate:9,months:60,loss:0,lossMonths:0,growth:0,late:0,extra:0,...p,debts:debts().map(x=>({amount:x.amount,rate:x.rate,payment:x.payment||0,months:debtStatus(x)?.months||600})),goals:(dash().goals||[]).map(g=>({name:g.name,remaining:g.remainingInr,extra:g.extraInr}))}
}
function scheduleTable(lines){
 return table(['Month','Interest','Principal','Outstanding'],lines.map(x=>[x.month,inr(x.interest),inr(x.principal),inr(x.outstanding)]))
}
async function schedule(id){let r=await api("v1/debts/schedule/"+id+"?scope="+(shared?"family":"personal"));modal("Schedule",row("Interest",inr(r.totalInterest))+scheduleTable(r.schedule))}
function simulator(){
 const values={loan:800000,rate:9,months:60,loss:0,lossMonths:3,growth:0,extra:0,late:0,...params}
 const labels=['New loan (INR)','Annual interest (%)','Months remaining','Lost income per month (INR)','Months affected','Expense increase (%)','Extra debt payment (INR)','Late payments (%)']
 return card('What-if simulator',sub('Uses this month’s income and expenses. Enter living costs separately from EMIs. No fees or interest changes.')+
 '<form id="scenario" onsubmit="event.preventDefault();calculate()"><div class="formgrid">'+Object.keys(values).map((k,i)=>field(k,labels[i],'number',values[k])).join('')+'</div><button class="primary">'+L('Calculate')+'</button></form>')+'<div id="projection"></div>'
}
async function calculate(){
 const target=$('projection'),seq=++scenarioSeq
 let p=Object.fromEntries([...new FormData($('scenario'))].map(([k,v])=>[k,+v]))
 if(!Number.isInteger(p.months)||!Number.isInteger(p.lossMonths)||p.late>100){target.innerHTML=note('Check the entered values',true);return}
 target.innerHTML=note('Calculating')
 plan=null
 let result;try{result=await api('plan','POST',planBody({...p,late:p.late/100}))}catch(e){target.innerHTML=note('Check the entered values',true);return}
 if(target!==$('projection')||seq!==scenarioSeq)return
 plan=result;params=p
 target.innerHTML=planReport()+card('Debt strategies',sub('Existing loans only. Minimums plus extra payment, with freed payments rolled forward.')+row('Monthly payments',inr(plan.paymentWithExtra))+table(['Strategy','Months','Interest'],['avalanche','snowball'].map(k=>[L(k==='avalanche'?'Highest rate first':'Smallest balance first'),plan[k].cleared?plan[k].months:'>600',inr(plan[k].interest)])))+
 (plan.experiment?card('Repayment experiment',note('Synthetic model only. This is not a lender decision or credit score.')+row('Simulated risk',pct(plan.experiment.estimate))+row('Precision',pct(plan.experiment.precision))+row('Recall',pct(plan.experiment.recall))+row('Brier',plan.experiment.brier.toFixed(3))+sub('Logistic regression · 5,000 synthetic training cases · 1,000 test cases')):'')+
 '<details class="card"><summary>'+L('Schedule')+'</summary>'+scheduleTable(plan.schedule)+'</details>'+B('Reports','go(10)','primary')+B('Save scenario','saveScenario()')
}
function saveScenario(){if(!plan)return;form('Save scenario',field('name','Name','text','Scenario','maxlength=120'),d=>api('v1/scenarios?scope='+(shared?'family':'personal'),'POST',{name:d.name,scenario:planBody({...params,late:params.late/100})}))}
function planReport(){
 if(!plan)return ''
 let monthly=plan.series[0],ratio=plan.debtToIncome
 return grid([stat('New EMI',inr(plan.emi)),stat('Before',inr(monthly.base)),stat('After',inr(monthly.changed)),stat('Debt to income',pct(ratio))])+
 card('Projected cash flow',sub('Cumulative change · 10 years · fixed payments. Card payoff months are estimated.')+
 row('New loan (INR)',money(params.loan,'INR'))+row('Annual interest (%)',params.rate)+row('Months remaining',params.months)+row('Lost income per month (INR)',money(params.loss,'INR')+' × '+params.lossMonths)+row('Expense increase (%)',params.growth)+
 table(['Month','Before','After'],plan.series.filter(x=>[1,3,6,12,24,60,120].includes(x.month)).map(x=>[x.month,inr(x.base),inr(x.changed)]))+
 row('Monthly goal shortfall',inr(plan.goalShortfall))+
 (plan.goalProjections||[]).map(g=>row(esc(g.name)+' · '+L('Months'),(g.baseMonths??'>120')+' → '+(g.changedMonths??'>120'))).join('')+sub('Goal projections consider each goal separately.'))
}
function health(){
 const score=dash().wellness
 if(score===null||score===undefined)return sub('Add income and any missing exchange rates to calculate the score.')
 return row('Wellness score',Math.round(score)+' / 100')+bar(score)+sub('Experimental. Half for savings up to 20% of income, half for the share of income left after debt payments.')
}
function insights(){
 return card('Financial health',health()+row('After payments',money(free())))+card('Expense forecast',state.insights.map(s=>row(s.month,money(s.forecast,s.currency))+sub(s.observed+' '+L('months')+' · '+L('Linear trend'))+(s.observed<3?note('Limited history',true):'')).join('')||empty())+card('Unusual expenses',recent(state.ledger.filter(x=>flags().includes(x.id))))+sub('Unusual spending uses median deviation. Forecast gaps are treated as zero.')
}
function assistant(){
 return card('AI assistant',sub('Ask about your finances or search an uploaded agreement.')+
 group(['Income','Expenses','Savings goals','Monthly payments','Largest expense'].map((x,i)=>B(x,'ask('+i+')','mini')).join(''))+
 '<form onsubmit="event.preventDefault();ask()"><input id="question" required maxlength="800" placeholder="'+L('Ask a question')+'"><div class="actions"><button class="primary">'+L('Ask')+'</button>'+B('Speak','listen()')+B('Read aloud','readAnswer()')+'</div></form><div id="answer" class="chat"></div>')+
 card('Documents',B('Add document','upload(true)')+sub('PDF or TXT · Searchable text only')+state.documents.map((n,i)=>row(esc(n),B('Delete','forget('+i+')','mini'))).join(''))
}
async function forget(i){
 if(!confirm(L('Delete')+'?'))return
 await api('documents?shared='+shared+'&name='+encodeURIComponent(state.documents[i]),'DELETE');await refresh()
}
async function ask(i){
 const el=$('answer'),labels=['Income','Expenses','Savings goals','Monthly payments','Largest expense','Balance','After payments'];let q=$('question').value.trim()
 if(i!==undefined){q=labels[i];$('question').value=L(q)}
 if(!q)return
 el.innerHTML=note('Searching')
 try{const data=await api('v1/assistant/ask?scope='+(shared?'family':'personal'),'POST',{question:q,language,month});
 if(el!==$('answer'))return
 const calculations=(data.calculationTable||[]).map(x=>row(esc(x.label),money(x.value.amount,x.value.displayCurrency)+(x.value.combinedAvailable?'':esc(' Missing exchange rate')))).join('')
 const citations=(data.verifiedCitations||[]).map(r=>'<p><b>'+esc(r.document)+' · '+L('Page')+' '+r.page+'</b><br>'+esc(r.quote)+(r.charStart===null||r.charStart===undefined?'':'<small> Characters '+r.charStart+'–'+r.charEnd+'</small>')+'</p>').join('')
 el.innerHTML=note(esc(data.answer))+sub('Source: '+esc(data.provider)+' · '+esc(data.retrievalMode))+calculations+citations+(data.unverifiedCitations?note('Unverified citations were rejected.',true):'')+(data.insufficientEvidence&&!calculations?sub('No verified supporting passage found.'):'')
 }catch(e){if(el===$('answer'))el.innerHTML=note(esc(e.message),true)}
}
function listen(){
 let R=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!R)return toast('Speech unavailable')
 if(!confirm(L('Your browser may use an online speech service. Continue?')))return
 const r=new R(),input=$('question');r.lang=language;r.onresult=e=>input.value=e.results[0][0].transcript;r.onerror=()=>toast('Speech unavailable');r.start()
}
function readAnswer(){if(!window.speechSynthesis)return toast('Speech unavailable');speechSynthesis.cancel();let u=new SpeechSynthesisUtterance($('answer').innerText);u.lang=language;speechSynthesis.speak(u)}
function house(){
 const f=family
 return card('Family',f.accepted?row(esc(f.label),B(shared?'Personal':'Shared',"switchSpace('"+(shared?'personal':'family')+"')"))+f.members.map(m=>row(esc(m.email),m.account===f.creator?L('Owner'):(m.accepted?esc(m.role||'MEMBER'):L('Invited')))+((f.creator===f.me||m.account===f.me)&&m.account!==f.creator?B('Remove',"revoke('"+m.account+"')",'mini'):'')).join('')+
 (f.pending||[]).map(m=>row(esc(m.email),L('Invited'))+B('Remove',"revoke('"+m.id+"')",'mini')).join('')+
 (['OWNER','ADMIN'].includes(f.role)?B('Invite member','familyForm(true)','primary'):''):f.accepted===false?row('Family invitation',esc(f.label))+group(B('Accept','join()','primary')+B('Decline',"revoke('"+f.me+"')")):B('Create family','familyForm(false)','primary'))+
 note('Invitations are saved by email, even before registration. Verify in Settings to claim an invitation. Shared records are visible to all members. Only owners can move or delete their own records.')+B('Refresh','refresh()')
}
function familyForm(invite){form(invite?'Invite member':'Create family',field('name',invite?'Email':'Name',invite?'email':'text'),d=>api(invite?'family/invite':'family','POST',d))}
async function join(){await api('family/accept?id='+family.family,'POST');await refresh()}
async function revoke(id){if(confirm(L('Remove')+'?')){await api('family/'+id,'DELETE');await refresh()}}
async function downloadReport(){
 const res=await fetch('/api/report.pdf?shared='+shared+'&month='+month,{headers:{Authorization:'Bearer '+token}})
 if(!res.ok)throw Error(L('Access denied'))
 const a=document.createElement('a');a.download='WealthWise-'+month+'.pdf';a.href=URL.createObjectURL(await res.blob());a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function reports(){
 return group(B('Download PDF','downloadReport()','primary')+B('Print / Save PDF','printReport()')+B('What-if simulator','go(6)'))+sub('PDF uses your account language, embedded fonts and scoped conversion data.')+sub(today()+' · '+month+' · '+L(shared?'Shared':'Personal')+' · '+currency)+
 grid([stat('Income',money(income())),stat('Expenses',money(expenses())),stat('After payments',money(free()))])+card('Financial health',health())+card('Savings goals',goalList('all'))+planReport()+card('Saved scenarios',(state.scenarios||[]).map(x=>row(esc(x.name),esc(String(x.created_at).slice(0,10)))).join('')||empty())+card('Transactions',table(['Date','Description','Original',currency],tx().map(x=>[x.booked_on,esc(x.description),signedMoney(x,x.amount,x.currency),signedMoney(x,amount(x))])))+sub('Missing exchange rates prevent combined totals. Add manual rates in Settings.')
}
async function printReport(){
 const check=await api('workspace?shared='+shared)
 if(JSON.stringify(check.ledger.map(x=>x.id).sort())!==JSON.stringify(state.ledger.map(x=>x.id).sort())||JSON.stringify(check.items)!==JSON.stringify(state.items)){await refresh();return toast('Records changed. Review before printing.')}
 window.print()
}
function settings(){
 let enabled=mail.preference?.[0]?.enabled
 return card('Settings',row('Email',esc(me.email))+row('Language',langSelect())+row('Currency','<select onchange="prefs(language,this.value)">'+options(codes,currency)+'</select>')+group(B('Sign out','endSession()')+B('Refresh','refresh()')))+accountSection()+card('Currency',sub('INR per unit')+sub('Missing exchange rates prevent combined totals. Add manual rates in Settings.')+B('Set exchange rate',"addRecord('rate')")+
 codes.slice(1).map(c=>row(c,(dash().rates?.[c]?dash().rates[c].rate+' '+esc(dash().rates[c].rateSource)+' '+esc(dash().rates[c].rateDate):'Missing rate'))).join('')+items('rate').map(x=>row(esc(x.name)+' · '+esc(x.date),x.amount)+controls(x.id,x.owner)).join(''))+
 card('Email reminders',B('Notification preferences','notificationPreferences()','mini')+sub(mail.configured?'Test inbox configured':'Local test inbox · No external delivery')+B(enabled?'Disable':'Enable','reminder('+!enabled+')')+(mail.inbox||[]).map(x=>note(esc(x.sent_on)+' · '+esc(x.subject)+'<br>'+esc(x.body))).join(''))+
 card('Bank connections',note('Live banking and bureau data require approved providers. No accounts connected.')+group(B('Import CSV / PDF','upload(false)')+B('Add document','upload(true)'))+sub('Synthetic feed · Server scheduled · Three sample expenses over 20 seconds')+B(feed.enabled?'Disconnect test feed':'Connect test feed','testBank('+!feed.enabled+')')+row('Last test event',feed.last_event?esc(new Date(feed.last_event).toLocaleString(language)):'—')+row('Last sync',feed.last_sync?esc(new Date(feed.last_sync).toLocaleString(language)):'-')+(feed.stale?note('Feed sync is stale',true):'')+sub('Credit bureau · Example report only')+B('View synthetic report','bureau()'))+
 card('Mobile',sub('Install from your browser on localhost or HTTPS.'))
}
function notificationPreferences(){let p=state.notificationPrefs||{};const cb=(k,v)=>'<label><input type="checkbox" name="'+k+'" '+(p[k]?'checked':'')+'> '+esc(v)+'</label>';form('Notification preferences',cb('due','Upcoming due payments')+cb('budget','Budget alerts')+cb('goal','Goal progress')+field('sendTime','Daily send time','time',(p.sendTime||'09:00').slice(0,5))+field('timezone','Timezone','text',p.timezone||'Asia/Kolkata'),d=>api('v1/notifications/preferences','PUT',{due:!!d.due,budget:!!d.budget,goal:!!d.goal,sendTime:d.sendTime,timezone:d.timezone}))}
async function reminder(on){await api('reminders?enabled='+on,'PUT');await refresh()}
async function testBank(on){
 if(on&&!confirm(L('Add three fictional expenses to your personal ledger?')))return
 await api('test-feed?enabled='+on,'PUT')
 await refresh()
 if(on)await pollFeed()
}
async function pollFeed(){if(token&&feed.enabled&&!$('modal').open){const next=(await api('test-feed'))[0]||{};if(next.last_event!==feed.last_event){await refresh();toast('Synthetic transaction received')}else feed=next}}
setInterval(pollFeed,5000)
function bureau(){
 modal('Credit bureau',note('Fictional fixture · No bureau connection')+row('Source','WealthWise sample')+row('Date',today())+row('Open accounts','2')+row('Credit used','24%')+row('Late payments (%)','0')+sub('Use Documents for text search in a sample PDF.'))
}
setInterval(async()=>{
 if(!token||!shared||document.hidden)return
 const f=await api('family')
 if(!f.accepted||f.family!==family.family){$('modal').close();shared=false;tab=0;await refresh()}
},12000)
document.addEventListener('visibilitychange',async()=>{
 if(!document.hidden&&token&&shared){
 const f=await api('family')
 if(f.family!==family.family||!f.accepted){$('modal').close();shared=false;tab=0;await refresh()}
 }
})
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
if(sessionStorage.getItem('ww-session'))renew().then(boot).catch(()=>logout())
else login()
