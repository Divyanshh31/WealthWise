import {test,expect} from '@playwright/test';

test('registration and sign-in both land on the home tour',async({page})=>{
 const email='tour-'+Date.now()+'@example.test';
 const password='TourDemo!'+Date.now()+'a';
 for(const signup of [true,false]){
  await page.goto('/');
  await page.getByRole('link',{name:signup?'Create account':'Sign in',exact:true}).click();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('.auth-form form button.primary').click();
  await expect(page.getByRole('button',{name:'Open your dashboard'})).toBeVisible({timeout:15000});
  await expect(page).toHaveURL('http://127.0.0.1:8081/');
  await expect(page.locator('.tour-player video')).toHaveJSProperty('paused',true);
  if(signup){
   await page.getByRole('button',{name:'Open your dashboard'}).click();
   await page.locator('.avatar').click();
   await page.getByRole('button',{name:'Sign out account'}).click();
   await expect(page.locator('.auth-form')).toBeVisible();
  }
 }
});

test.describe('animated feature tour',()=>{
 test.use({reducedMotion:'no-preference'});
 test('fresh link, muted autoplay, optional sound, seeking and phone controls',async({page})=>{
  await page.goto('/goals');
  await expect(page).toHaveURL('http://127.0.0.1:8081/');
  const video=page.locator('.tour-player video');
  await expect(video).toHaveJSProperty('muted',true);
  await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.currentTime),{timeout:12000}).toBeGreaterThan(.25);
  await expect(video).toHaveJSProperty('duration',50);
  await page.getByRole('button',{name:'Enable sound'}).click();
  await expect(video).toHaveJSProperty('muted',false);
  await page.getByLabel('Tour chapter').selectOption({label:'07 · Savings goals'});
  await expect.poll(()=>video.evaluate((v:HTMLVideoElement)=>v.currentTime)).toBeGreaterThan(34);
  await page.getByRole('button',{name:'Pause tour'}).click();
  await expect(video).toHaveJSProperty('paused',true);
  await page.setViewportSize({width:360,height:800});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole('button',{name:'Play tour'}).click();
  await expect(video).toHaveJSProperty('paused',false);
 });
});
