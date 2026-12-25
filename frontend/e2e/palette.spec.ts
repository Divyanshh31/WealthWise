import {test,expect} from '@playwright/test';
test.describe('first-paint curl palette',()=>{
 test.use({reducedMotion:'no-preference'});
 test('curtain exists before React, then slides; canvas moves and reload replays',async({page})=>{
  let release=()=>{};const gate=new Promise<void>(resolve=>release=resolve);
  await page.route('**/assets/index-*.js',async route=>{await gate;await route.continue()});
  try{
   await page.goto('/',{waitUntil:'commit'});
   await expect(page.locator('#ww-boot .curtain-logo')).toBeVisible();
   await expect(page.locator('#root')).toBeEmpty();
   await expect(page.locator('#ww-boot')).not.toHaveClass(/is-opening/);
  }finally{release()}
  await expect(page.locator('#ww-boot')).toHaveClass(/is-opening/,{timeout:5000});
  await expect(page.locator('#ww-boot')).toHaveCount(0,{timeout:5000});
  await expect(page.getByRole('button',{name:'Explore with sample data'})).toBeVisible();
  const canvas=page.locator('canvas.curl-field');await expect(canvas).toHaveAttribute('data-live','running');
  const frame=Number(await canvas.getAttribute('data-frame'));
  await expect.poll(async()=>Number(await canvas.getAttribute('data-frame'))).toBeGreaterThan(frame);
  await page.getByRole('button',{name:'Explore with sample data'}).click();await expect(page.locator('.hero')).toBeVisible({timeout:30000});
  await page.getByRole('button',{name:'Toggle dark mode'}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.waitForTimeout(750);
  expect(await page.locator('html').evaluate(e=>getComputedStyle(e).getPropertyValue('--swatch-mint').trim())).toBe('#b5dcd8');
  await page.reload({waitUntil:'commit'});await expect(page.locator('#ww-boot .curtain-logo')).toBeVisible();
  await expect(page.locator('#ww-boot')).toHaveCount(0,{timeout:5000});
  await expect(page.locator('.tour-player')).toBeVisible();
  await page.getByRole('link',{name:/Continue where you left off/}).click();
  await expect(page.locator('.hero')).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1400);
 });
});
test('reduced motion retains a brief visible curtain and a static curl background',async({page})=>{
 await page.addInitScript(()=>{(window as any).__introOpened=false;new MutationObserver(entries=>{for(const r of entries)if(r.target instanceof Element&&r.target.id==='ww-boot'&&r.target.classList.contains('is-opening'))(window as any).__introOpened=true}).observe(document,{subtree:true,attributes:true,attributeFilter:['class']})});
 await page.goto('/',{waitUntil:'commit'});await expect(page.locator('#ww-boot .curtain-logo')).toBeVisible();
 await expect(page.locator('#ww-boot')).toHaveCount(0,{timeout:5000});
 expect(await page.evaluate(()=>(window as any).__introOpened)).toBe(true);
 await expect(page.locator('canvas.curl-field')).toHaveAttribute('data-live','static');
});
