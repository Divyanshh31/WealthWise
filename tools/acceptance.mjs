import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
const base='http://127.0.0.1:8080/api/'
const test=async (token,path,method='GET',body,status=200)=>{
 const file=body instanceof FormData
 const res=await fetch(base+path,{method,headers:{...(file?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:file?body:JSON.stringify(body)})
 const text=await res.text()
 assert.equal(res.status,status,path+' '+text.slice(0,130))
 if(status<300&&text)return JSON.parse(text)
}
async function account(){
 const email=crypto.randomUUID()+'@example.test',password=crypto.randomUUID(),credentials={email,password}
 await test('', 'auth/register','POST',credentials,201)
 const {accessToken}=await test('','auth/login','POST',credentials)
 const call=test.bind(null,accessToken)
 const folder=new URL('../.local/synthetic-mail/',import.meta.url)
 const messages=await readdir(folder)
 let code
 for(const file of messages){
   if(!file.endsWith('.txt'))continue
   const mail=await readFile(new URL(file,folder),'utf8').catch(()=>'')
   if(mail.startsWith('To: '+email+'\nPurpose: VERIFY\n')){
     code=mail.match(/Code: (\S+)/)[1]
     break
   }
 }
 assert.ok(code,'Verification message missing for the synthetic fixture')
 await call('me/verify','POST',{code})
 return {email,call}
}
const owner=await account(),user=await account()
const a=owner.call,b=user.call
await a('family','POST',{name:'Example home'})
await a('family/invite','POST',{name:user.email})
const member=await b('family')
await b('workspace?shared=true','GET',undefined,403)
await b('family/accept?id='+member.family,'POST')
const body={entry:{description:'Metro',date:'2026-12-24',amount:120.5,kind:'EXPENSE',currency:'INR'},category:'Auto'}
const save=(shared,row)=>a('ledger','POST',{rows:[row],shared,deduplicate:true})
assert.equal(await save(true,body),1)
assert.equal(await save(true,body),0)
await save(false,{...body,entry:{...body.entry,description:'Private'}})
const view=await b('workspace?shared=true')
assert.equal(view.ledger.length,1)
assert.equal(view.ledger[0].category,'Transport')
assert.equal((await b('workspace?shared=false')).ledger.length,0)
await a('records/ledger/'+view.ledger[0].id+'?shared=false','PUT')
assert.equal((await b('workspace?shared=true')).ledger.length,0)
console.log('PASS invitation, consent, classification, duplicate suppression, owner visibility and withdrawal')
function data(name,content){
 const form=new FormData();form.append('file',new Blob([content]),name);return form
}
const csv=await a('preview','POST',data('transactions.csv','date,description,amount,currency\n2026-12-01,"Market, East",-150.50,INR\ninvalid'))
assert.equal(csv.entries.length,1)
assert.deepEqual(csv.invalid,[3])
const doc='An early prepayment penalty is 2 percent of the remaining principal.'
await a('documents?shared=true','POST',data('terms.txt',doc))
await a('documents?shared=false','POST',data('personal.txt','A private prepayment penalty is 9 percent.'))
const query={question:'What is the prepayment penalty?',language:'en-IN'}
const reply=await b('ask?shared=true','POST',query)
assert.equal(reply.hits.length,1)
assert.equal(reply.hits[0].text,doc)
assert.equal(reply.hits[0].page,1)
console.log('PASS CSV, isolated evidence and citation. Generation:',reply.answer||'extracts only')
await a('family/'+member.me,'DELETE')
await b('workspace?shared=true','GET',undefined,403)
await b('ask?shared=true','POST',query,403)
console.log('PASS revocation of shared records and document queries')
const plan=await a('plan','POST',{income:110000,expenses:45000,loan:800000,rate:9,months:60,loss:70000,lossMonths:3,growth:0,extra:2000,late:0,debts:[{amount:200000,rate:12,months:24,payment:0},{amount:50000,rate:25,months:60,payment:2500}]})
assert.ok(Math.abs(plan.emi-16606.68)<1)
assert.equal(plan.schedule.at(-1).outstanding,0)
assert.ok(plan.series[0].changed<0)
assert.ok(plan.avalanche.cleared&&plan.snowball.cleared)
console.log('PASS amortization, income shock and repayment plans')
const exportResponse=await a('reminders','PUT',undefined,400)
await a('reminders?enabled=true','PUT')
await a('reminders?enabled=true','PUT')
const inbox=await a('reminders')
if(!inbox.configured)assert.equal(inbox.inbox.length,1)
await a('reminders?enabled=false','PUT')
await a('test-feed?enabled=true','PUT')
assert.ok([0,1].includes(await a('test-feed','POST')))
assert.equal((await a('workspace?shared=false')).ledger.filter(x=>x.description.startsWith('TEST')).length,1)
assert.equal(await a('test-feed','POST'),0)
await a('test-feed?enabled=false','PUT')
assert.equal(await a('test-feed','POST'),0)
await a('logout','POST')
await a('me','GET',undefined,401)
console.log('PASS local reminders, test-feed consent and token revocation')
