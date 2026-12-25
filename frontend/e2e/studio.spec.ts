import {test,expect} from '@playwright/test';
test('review copilot actions and compare financial scenarios',async({page})=>{
 await page.goto('/');
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 await button('Explore with sample data').click();
 await button('Open copilot').click();
 const input=page.locator('.slide-chat textarea');
 const writes:string[]=[];
 page.on('request',r=>{if(r.method()==='POST'&&/\/api\/v1\/(goals|transactions)\?/.test(r.url()))writes.push(r.url())});
 await input.fill('Add ₹450 expense for Swiggy');await input.press('Enter');
 await expect(page.getByText('Review · transactions')).toBeVisible();
 await button('Cancel').click();
 await input.fill('Create a goal for holiday worth ₹2 lakh');await input.press('Enter');
 await expect(page.getByText('Review · goals')).toBeVisible();
 expect(writes).toHaveLength(0);
 await button('Confirm & save').click();
 await expect(page.getByText('Review · goals')).toHaveCount(0);
 expect(writes).toHaveLength(1);
 await page.keyboard.press('Escape');
 await button('Open navigation menu').click();
 await page.locator('.drawer-link[href^="/simulator?"]').click();
 await button('Car purchase').click();
 await button('Save comparison').click();
 await button('Education').click();
 await expect(page.locator('.plot')).toContainText('Coral · Car purchase');
 await page.locator('.filter-grid button.primary').click();
 await expect(page.getByText(/Interest difference|Not cleared within model horizon/).first()).toBeVisible();
 await page.keyboard.press('Alt+p');await expect(page.locator('.privacy-screen')).toBeVisible();
 await page.keyboard.press('Escape');
});

test('compare retrieved passages and restore a personal thread',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Explore with sample data'}).click();
 await page.locator('.brief-tools a').click();
 for(const [name,fee] of [['Amber','twelve'],['Indigo','twenty']]){
  await page.getByRole('button',{name:'Add document'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({name:name+'.txt',mimeType:'text/plain',buffer:Buffer.from('The fictional '+name+' loan agreement sets a prepayment penalty of '+fee+' rupees for early closure.')});
  await dialog.getByRole('button',{name:'Save'}).click();
  await expect(dialog).toHaveCount(0);
 }
 await page.getByText('Compare document passages').click();
 await page.getByLabel('Clause or topic').fill('prepayment penalty early closure');
 await page.getByRole('button',{name:'Compare excerpts'}).click();
 await expect(page.locator('.tools-rail blockquote')).toHaveCount(2,{timeout:30000});
 page.once('dialog',dialog=>dialog.accept());
 await page.getByLabel('Keep this month’s chats after sign-out').check();
 await page.getByRole('button',{name:'Income',exact:true}).click();
 await expect(page.getByText('Source: calculation',{exact:false})).toBeVisible({timeout:15000});
 await page.reload();
 await expect(page.locator('.tour-player')).toBeVisible();
 await page.getByRole('link',{name:/Continue where you left off/}).click();
 await expect(page.getByText('Source: calculation',{exact:false})).toBeVisible();
 await page.getByLabel('Keep this month’s chats after sign-out').uncheck();
});
