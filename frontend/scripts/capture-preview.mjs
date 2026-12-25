import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome'});
try{const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await p.goto('http://127.0.0.1:8081');await p.getByRole('button',{name:'Explore with sample data'}).click();await p.locator('.hero').waitFor();await p.waitForTimeout(350);await p.screenshot({path:'../backend/target/react-dashboard.png',fullPage:true});
await p.setViewportSize({width:390,height:844});await p.screenshot({path:'../backend/target/react-mobile.png',fullPage:true});}finally{await b.close()}
