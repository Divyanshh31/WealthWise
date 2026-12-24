const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1400,height:900}});p.setDefaultTimeout(15000);const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.goto('http://127.0.0.1:8080/');await p.locator('.option').click();await p.waitForSelector('.hero');
 await p.locator('nav button').filter({hasText:'AI assistant'}).click();
 await p.getByRole('button',{name:'Add document'}).click();
 await p.locator('dialog input[type=file]').setInputFiles({name:'fictional.txt',mimeType:'text/plain',buffer:Buffer.from('The prepayment penalty is 2 percent.')});
 await p.locator('dialog button.primary').click();await p.waitForSelector('dialog',{state:'hidden'});await p.getByText('fictional.txt',{exact:false}).first().waitFor();
 await p.locator('#question').fill('What is the prepayment penalty?');await p.getByRole('button',{name:'Ask',exact:true}).click();
 await p.locator('#answer').getByText('fictional.txt',{exact:false}).first().waitFor({timeout:90000});
 assert.match(await p.locator('#answer').innerText(),/2 percent/);
 await p.getByRole('button',{name:'Income',exact:true}).click();await p.locator('#answer').getByText('Source: calculation',{exact:false}).waitFor({timeout:15000});
 await p.locator('nav button').filter({hasText:'Transactions'}).click();
 await p.getByRole('button',{name:'Import CSV / PDF'}).click();
 await p.locator('dialog input[type=file]').setInputFiles({name:'fictional.csv',mimeType:'text/csv',buffer:Buffer.from('Transaction Date,Description,Debit,Credit,Currency\n24/12/2026,Synthetic metro,77,,INR\n24/12/2026,Synthetic metro,77,,INR')});
 await p.locator('dialog button.primary').click();await p.locator('dialog').getByText('Duplicate',{exact:false}).first().waitFor();
 assert.equal(await p.locator('dialog input[type=checkbox]:disabled').count(),1);
 await p.locator('dialog button.primary').click();await p.waitForSelector('dialog',{state:'hidden'});
 await p.locator('#rows').getByText('Synthetic metro',{exact:false}).waitFor();assert.deepEqual(errors,[]);
 console.log('PASS browser synthetic upload, verified citation, server calculation tool, duplicate statement preview and save');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

