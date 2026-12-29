import {test,expect} from '@playwright/test';

test('workspace context, linked spending scenarios and document evidence',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Explore with sample data'}).click();
 await page.getByText('More financial analysis',{exact:true}).click();
 await page.locator('.brief-tools a').click();
 const log=page.getByRole('log');
 await expect(log.locator('.brief-table')).toBeVisible();
 const question=page.getByRole('textbox',{name:'Ask a question'});
 for(const [text,cut] of [['What if I cut expenses by 15%?','15'],['What about 20%?','20']]){
  await question.fill(text);
  await question.press('Enter');
  await expect(log.getByRole('slider').last()).toHaveValue(cut);
 }
 await expect(log.getByRole('slider').first()).toHaveValue('15');
 await page.getByRole('button',{name:'Clear chat'}).click();
 await expect(log.locator('article')).toHaveCount(0);

 await page.getByText('Assistant tools and documents',{exact:true}).click();
 await page.getByRole('button',{name:'Add document'}).click();
 const dialog=page.getByRole('dialog');
 await dialog.locator('input[type=file]').setInputFiles({
  name:'synthetic-terms.txt',mimeType:'text/plain',
  buffer:Buffer.from('The fictional Amber loan agreement has a prepayment penalty of twelve rupees for early closure.')
 });
 await dialog.getByRole('button',{name:'Save'}).click();
 await expect(dialog).toHaveCount(0);
 await expect(page.getByRole('button',{name:/Documents/})).toHaveAttribute('aria-pressed','true');
 await question.fill('What is the prepayment penalty in the fictional Amber loan agreement?');
 await question.press('Enter');
 await expect(log.locator('blockquote').first()).toContainText('twelve rupees',{timeout:30000});
 await expect(log.locator('blockquote').first()).toContainText('synthetic-terms.txt');
});
