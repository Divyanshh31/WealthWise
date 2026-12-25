import {test,expect} from '@playwright/test';
test('introductory homepage describes all sections and reaches sign-in, signup and demo',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.getByRole('heading',{name:/Make money.*make sense/i})).toBeVisible();
 await expect(page.locator('.landing-feature-card')).toHaveCount(12);await page.getByRole('heading',{name:'Financial overview',exact:true}).scrollIntoViewIfNeeded();await expect(page.getByRole('heading',{name:'Financial overview',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Sign in',exact:true}).click();await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
 await page.getByRole('link',{name:/Home/}).click();await expect(page.getByRole('heading',{name:/Make money.*make sense/i})).toBeVisible();
 await page.getByRole('link',{name:'Create account',exact:true}).click();await expect(page.getByRole('heading',{name:'Create account',exact:true})).toBeVisible();
 await page.getByRole('link',{name:/Home/}).click();await page.getByRole('button',{name:'Explore with sample data'}).click();await expect(page.locator('.hero')).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'WealthWise AI home'}).click();await expect(page.locator('.landing-feature-card')).toHaveCount(12);await expect(page.getByRole('button',{name:'Open your dashboard'})).toBeVisible();
 await page.getByRole('button',{name:'Open your dashboard'}).click();await expect(page.locator('.hero')).toBeVisible();
 await page.getByRole('button',{name:'WealthWise AI home'}).click();await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 expect(errors).toEqual([]);
});

