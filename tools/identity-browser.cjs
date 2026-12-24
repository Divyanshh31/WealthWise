const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
const browser=await chromium.launch({channel:'chrome'})
const mail=require('node:path').join(__dirname,'..','.local','synthetic-mail')+require('node:path').sep
const start=new Set(fs.existsSync(mail)?fs.readdirSync(mail):[])
const email=require('node:crypto').randomUUID()+'@example.test', first=require('node:crypto').randomUUID(),second=require('node:crypto').randomUUID()
function readCode(purpose){
 for(let file of fs.readdirSync(mail).filter(x=>!start.has(x))){
 const text=fs.readFileSync(mail+file,'utf8')
 if(text.startsWith('To: '+email+'\nPurpose: '+purpose+'\n'))return text.match(/Code: (\S+)/)[1]
 }
 throw Error('No synthetic delivery')
}
try{
const p=await browser.newPage({reducedMotion:'reduce'})
p.setDefaultTimeout(6000)
p.on('pageerror',e=>console.log('ERROR',e.message))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))})
p.on('response',r=>{if(r.status()>=400)console.log('http',r.status(),r.url().split('?')[0])})
const button=name=>p.getByRole('button',{name,exact:true}).first().click()
const save=async data=>{
 for(const [k,v] of Object.entries(data))await p.fill('dialog [name="'+k+'"]',v)
 await p.click('dialog button.primary')
}
const login=async pass=>{
 await p.fill('#authForm [name=email]',email)
 await p.fill('#authForm [name=password]',pass)
 await p.click('#authForm .primary')
 await p.waitForSelector('.hero')
}
await p.goto('http://127.0.0.1:8080/')
await button('Create account')
await login(first)
await button('Settings')
await button('Verify email')
await save({code:readCode('VERIFY')})
await p.getByText('Email verified').waitFor()
await p.reload()
await p.waitForSelector('.hero')
console.log('PASS sign-up, email verification and secure cookie refresh on reload')
await button('Settings')
await button('Sign out')
await button('Forgot password?')
await save({email})
await p.waitForSelector('dialog [name=code]')
await save({code:readCode('RESET'),password:second})
await p.waitForSelector('dialog',{state:'hidden'})
await login(second)
await button('Settings')
await button('Change password')
await save({currentPassword:second,password:first})
await login(first)
await button('Settings')
await button('Delete account')
await save({currentPassword:first,confirmation:'DELETE'})
await p.waitForSelector('#authForm')
console.log('PASS reset, login, change password, sign in again, deletion')
}finally{await browser.close()}
})()
