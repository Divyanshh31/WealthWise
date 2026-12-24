const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1400,height:900}});p.setDefaultTimeout(15000);const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.goto('http://127.0.0.1:8080/');await p.locator('.option').click();await p.waitForSelector('.hero');
 await p.locator('nav button').filter({hasText:'What-if simulator'}).click();await p.getByRole('button',{name:'Save scenario'}).waitFor({timeout:30000});await p.getByRole('button',{name:'Save scenario'}).click();
 await p.locator('dialog input[name="name"]').fill('Synthetic browser scenario');await p.locator('dialog button.primary').click();await p.waitForSelector('dialog',{state:'hidden'});
 await p.locator('nav button').filter({hasText:'Reports'}).click();await p.getByText('Synthetic browser scenario',{exact:false}).waitFor();
 const [download]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Download PDF'}).click()]);const pdf=fs.readFileSync(await download.path());assert.equal(pdf.subarray(0,4).toString(),'%PDF');
 await p.locator('nav button').filter({hasText:'Settings'}).click();await p.getByRole('button',{name:'Notification preferences'}).click();
 await p.locator('dialog input[name=due]').check();await p.locator('dialog input[name=sendTime]').fill('08:30');await p.locator('dialog input[name=timezone]').fill('Asia/Kolkata');await p.locator('dialog button.primary').click();await p.waitForSelector('dialog',{state:'hidden'});
 await p.getByRole('button',{name:'Notification preferences'}).click();assert.equal(await p.locator('dialog input[name=due]').isChecked(),true);assert.equal(await p.locator('dialog input[name=sendTime]').inputValue(),'08:30');assert.deepEqual(errors,[]);
 console.log('PASS browser saved scenario, downloadable PDF and notification preference persistence');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

