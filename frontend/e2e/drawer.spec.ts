import {test,expect} from '@playwright/test';
test.describe('layered top navigation',()=>{
 test.use({reducedMotion:'no-preference'});
 test('all sections in top drawer, animation, focus, route and compact mobile access',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.getByRole('button',{name:'Explore with sample data'}).click();await expect(page.locator('.hero')).toBeVisible({timeout:30000});
  await expect(page.locator('.shell aside')).toHaveCount(0);await expect(page.locator('.mobile-tabs')).toHaveCount(0);
  expect(await page.locator('.workspace').evaluate(e=>Math.round(e.getBoundingClientRect().width))).toBe(1400);
  const menu=page.getByRole('button',{name:'Open navigation menu'});await menu.click();
  const drawer=page.getByRole('dialog',{name:'Workspace navigation'}),nav=page.getByRole('navigation',{name:'Main navigation'});
  await expect(drawer).toBeVisible();await expect(nav.getByRole('link')).toHaveCount(12);
  await expect(drawer.locator('.drawer-layer')).toHaveCount(2);expect(await drawer.locator('.drawer-body').evaluate(e=>getComputedStyle(e).animationName)).toBe('drawerBodyIn');
  await expect(nav.getByRole('link',{name:'Overview',exact:true})).toHaveAttribute('aria-current','page');
  await page.keyboard.press('Escape');await expect(drawer).toHaveCount(0);await expect(menu).toBeFocused();
  await menu.click();await nav.getByRole('link',{name:'Transactions',exact:true}).click();await expect(drawer).toHaveCount(0);await expect(page).toHaveURL(/transactions/);await expect(page.getByRole('button',{name:'Add transaction'})).toBeVisible();
  await page.setViewportSize({width:390,height:844});await menu.click();await expect(drawer).toBeVisible();await expect(nav.getByRole('link')).toHaveCount(12);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await nav.getByRole('link',{name:'Reports',exact:true}).click();await expect(drawer).toHaveCount(0);await expect(page).toHaveURL(/reports/);
  expect(errors).toEqual([]);
 });
});
