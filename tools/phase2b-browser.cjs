const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1400,height:900}});
  p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
  await p.goto('http://127.0.0.1:8080/');await p.locator('.option').click();await p.waitForSelector('.hero');
  assert.match(await p.locator('.hero .amount').innerText(),/₹/);
  await p.locator('select[aria-label="Currency"]').selectOption('USD');await p.getByText('Missing exchange rates: combined totals unavailable. Add manual rates in Settings.',{exact:false}).first().waitFor();
  assert.equal(await p.locator('.hero .amount').innerText(),'—');
  await p.locator('nav button').filter({hasText:'Settings'}).click();
  await p.getByRole('button',{name:'Set exchange rate'}).click();
  await p.locator('dialog select[name="name"]').selectOption('USD');
  await p.locator('dialog input[name="amount"]').fill('80');await p.locator('dialog input[name="date"]').fill('2020-01-01');
  await p.locator('dialog button.primary').click();await p.waitForSelector('dialog',{state:'hidden'});
  await p.locator('nav button').filter({hasText:'Overview'}).click();await p.waitForSelector('.hero');await p.waitForFunction(()=>document.querySelector('.hero .amount').textContent.includes('$'));
  await p.locator('nav button').filter({hasText:'Budgets'}).click();await p.getByText('Monthly limits').waitFor();
  await p.locator('nav button').filter({hasText:'Savings goals'}).click();await p.getByText('Emergency fund',{exact:false}).first().waitFor();
  await p.locator('nav button').filter({hasText:'What-if simulator'}).click();await p.getByText('Projected cash flow').waitFor({timeout:30000});
  assert.deepEqual(errors,[]);
  console.log('PASS dashboard, missing FX fallback, manual rate, budgets, goals, scenario, no JS errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

