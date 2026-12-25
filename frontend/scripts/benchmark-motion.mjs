import {chromium} from 'playwright';
const base=process.env.WW_BENCH_URL||'http://127.0.0.1:8081/';
const browser=await chromium.launch({channel:'chrome'});
const stats=frames=>{
 const s=frames.map(x=>x.dt).filter(Number.isFinite).sort((a,b)=>a-b);
 if(!s.length)return null;const mean=s.reduce((a,b)=>a+b,0)/s.length;
 return {count:s.length,fps:Math.round(10000/mean)/10,medianMs:Math.round(s[Math.floor(s.length/2)]*10)/10,p95Ms:Math.round(s[Math.floor((s.length-1)*.95)]*10)/10,over25ms:s.filter(x=>x>25).length,maxMs:Math.round(s.at(-1)*10)/10}
};
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 await p.addInitScript(()=>{
  window.__wwFrames=[];window.__wwLong=[];let last=performance.now();
  function loop(t){const kind=document.querySelector('#ww-boot.is-opening')?'curtain':document.documentElement.classList.contains('theme-wiping')?'theme':'idle';window.__wwFrames.push({t,dt:t-last,kind});last=t;if(window.__wwFrames.length>4000)window.__wwFrames.shift();requestAnimationFrame(loop)}requestAnimationFrame(loop);
  try{new PerformanceObserver(list=>window.__wwLong.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true})}catch{}
 });
 await p.goto(base);await p.locator('#ww-boot').waitFor({state:'hidden'});
 await p.getByRole('button',{name:'Explore with sample data'}).click();await p.locator('.hero').waitFor({timeout:30000});await p.waitForTimeout(1500);
 await p.getByRole('button',{name:'Toggle dark mode'}).click();await p.waitForTimeout(1600);
 const initial=await p.evaluate(()=>({frames:window.__wwFrames,long:window.__wwLong}));
 const first={curtain:stats(initial.frames.filter(x=>x.kind==='curtain')),theme:stats(initial.frames.filter(x=>x.kind==='theme')),idle:stats(initial.frames.filter(x=>x.kind==='idle').slice(-60)),longTasks:initial.long.length};
 const themes=[];for(let i=0;i<2;i++){await p.evaluate(()=>{window.__wwFrames=[]});await p.getByRole('button',{name:'Toggle dark mode'}).click();await p.waitForTimeout(1300);const f=await p.evaluate(()=>window.__wwFrames);themes.push(stats(f.filter(x=>x.kind==='theme')))}
 await p.reload({waitUntil:'commit'});await p.locator('#ww-boot').waitFor({state:'hidden'});await p.locator('.tour-player').waitFor({timeout:30000});await p.waitForTimeout(300);const refresh=await p.evaluate(()=>window.__wwFrames);
 console.log(JSON.stringify({environment:'Chrome headless on laptop, 1440 x 900, requestAnimationFrame callbacks',first,additionalThemeSweeps:themes,authenticatedReloadCurtain:stats(refresh.filter(x=>x.kind==='curtain'))},null,2));
}finally{await browser.close()}
