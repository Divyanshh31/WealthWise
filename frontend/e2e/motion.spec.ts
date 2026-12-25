import {test,expect} from '@playwright/test';
test.describe('cinematic motion',()=>{
 test.use({reducedMotion:'no-preference'});
 test('load curtain, dashboard motion, carousel, goal lift, avatar, wipe, swipe and confirmed collapse',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.curtain-logo')).toBeVisible({timeout:4000});
  await expect(page.locator('.boot-curtain')).toHaveCount(0,{timeout:4000});
  await page.getByRole('button',{name:'Explore with sample data'}).click();
  await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible({timeout:30000});
  await expect(page.locator('.hero .odometer')).toHaveCount(3);
  await expect(page.locator('.route-reveal')).toBeVisible();
  await page.getByRole('button',{name:'Next snapshot'}).click();
  await expect(page.locator('.snapshot-card[data-active=true]')).toContainText('Free cash flow'); await page.waitForTimeout(500); expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  const first=page.locator('.goal-tile').first(),second=page.locator('.goal-tile').nth(1);
  const before=await first.locator('b').first().innerText();
  await first.dragTo(second);
  await expect(page.locator('.goal-tile').last()).toContainText(before);
  await expect(page.locator('.toast-stack .check-draw').first()).toBeVisible();
  await page.locator('.avatar').click();await expect(page.locator('.avatar-fan')).toBeVisible();
  await expect(page.getByRole('button',{name:'Family workspace'})).toBeVisible();await page.keyboard.press('Escape');
  await expect(page.locator('.avatar-fan')).toHaveCount(0);
  const theme=await page.locator('html').getAttribute('data-theme');
  await page.getByRole('button',{name:'Toggle dark mode'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme==='dark'?'light':'dark');
  await page.waitForTimeout(750);
  await page.getByRole('button',{name:'Open navigation menu'}).click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Transactions'}).click();
  await page.getByRole('button',{name:'Add transaction'}).click();
  await page.getByLabel('Description').fill('Motion synthetic test');await page.getByLabel('Amount',{exact:true}).fill('84');
  await page.getByRole('dialog').getByRole('combobox',{name:'Category',exact:true}).selectOption('Food');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  const row=page.getByRole('row').filter({hasText:'Motion synthetic test'});await expect(row).toBeVisible();
  const box=await row.getByText('Motion synthetic test').boundingBox();
  if(!box)throw Error('Missing transaction bounds');await page.mouse.move(box.x+box.width*.8,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width*.8-75,box.y+box.height/2,{steps:5});await page.mouse.up();
  await expect(row).toHaveAttribute('data-swiped','true');
  await row.getByRole('button',{name:'Delete',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Confirm'}).click();
  await expect(row).toHaveAttribute('data-removing','true');
  await expect(row).toHaveCount(0);
  await expect(page.locator('.toast-stack')).toContainText('Transaction deleted');
  await page.reload();
 await expect(page.locator('.tour-player')).toBeVisible();
 await page.getByRole('link',{name:/Continue where you left off/}).click();await expect(page.getByRole('heading',{name:'Transactions',exact:true}).first()).toBeVisible({timeout:30000});
  await expect(page.locator('.boot-curtain')).toHaveCount(0,{timeout:4000});
  expect(errors).toEqual([]);
 });
});


