import {test,expect} from '@playwright/test';
test.describe('motion performance safeguards',()=>{
 test.use({reducedMotion:'no-preference'});
 test('sweeps pause live background and use a single composited sheet',async({page})=>{
  await page.goto('/',{waitUntil:'commit'});
  await expect(page.locator('html')).toHaveClass(/ww-motion-busy/);
  await expect(page.locator('#ww-boot')).toBeVisible();
  await expect(page.locator('#ww-boot')).toHaveCount(0,{timeout:5000});
  await expect(page.locator('html')).not.toHaveClass(/ww-motion-busy/);
  await expect(page.locator('.curl-field')).toHaveAttribute('data-live','running');
  await page.getByRole('button',{name:'Explore with sample data'}).click();await expect(page.locator('.hero')).toBeVisible({timeout:30000});
  await page.getByRole('button',{name:'Toggle dark mode'}).click();
  await expect(page.locator('.theme-sweep-sheet')).toHaveCount(1);
  await expect(page.locator('.curl-field')).toHaveAttribute('data-live','paused');
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('.theme-sweep-sheet')).toHaveCount(0,{timeout:3000});
  await expect(page.locator('.curl-field')).toHaveAttribute('data-live','running');
  await expect(page.locator('html')).not.toHaveClass(/ww-motion-busy/);
 });
});
