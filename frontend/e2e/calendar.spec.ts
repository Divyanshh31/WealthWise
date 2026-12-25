import {test,expect} from '@playwright/test';
test('themed month picker selects years and months; scroll-free top drawer remains navigable',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explore with sample data'}).click();await expect(page.locator('.hero')).toBeVisible({timeout:30000});
 const trigger=page.getByRole('button',{name:/^Month:/});await trigger.click();
 const picker=page.getByRole('dialog',{name:'Choose month'});await expect(picker).toBeVisible();
 await expect(picker.locator('.month-cell')).toHaveCount(12);await expect(page.locator('input[type=month][aria-label=Month]')).toHaveCount(0);
 const year=new Date().getFullYear();await picker.getByRole('button',{name:'Previous year'}).click();await picker.getByRole('button',{name:'January '+(year-1),exact:true}).click();
 await expect(page).toHaveURL(new RegExp('month='+(year-1)+'-01'));await expect(trigger).toHaveAccessibleName('Month: January '+(year-1));
 await trigger.click();await picker.getByRole('button',{name:'Choose year'}).click();await expect(picker.locator('.month-cell')).toHaveCount(12);await picker.getByRole('button',{name:String(year),exact:true}).click();
 await picker.getByRole('button',{name:'March '+year,exact:true}).click();await expect(page).toHaveURL(new RegExp('month='+year+'-03'));
 await trigger.click();await page.keyboard.press('Escape');await expect(picker).toHaveCount(0);await expect(trigger).toBeFocused();
 await trigger.click();await picker.getByRole('button',{name:'This month'}).click();await expect(page.locator('.hero')).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Toggle dark mode'}).click();await trigger.click();await expect(picker).toBeVisible();
 const colors=await picker.evaluate(e=>({surface:getComputedStyle(e).backgroundColor,theme:document.documentElement.dataset.theme}));expect(colors.theme).toBe('dark');expect(colors.surface).toBe('rgb(32, 54, 50)');
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:1100,height:400});await page.getByRole('button',{name:'Open navigation menu'}).click();const nav=page.getByRole('navigation',{name:'Main navigation'});const body=page.locator('.drawer-body');expect(await body.evaluate(e=>getComputedStyle(e).scrollbarWidth)).toBe('none');await nav.getByRole('link',{name:'Settings'}).focus();await expect(nav.getByRole('link',{name:'Settings'})).toBeInViewport();expect(await body.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);await nav.getByRole('link',{name:'Settings'}).click();await expect(page.getByRole('heading',{name:'Settings',exact:true}).first()).toBeVisible();
});

