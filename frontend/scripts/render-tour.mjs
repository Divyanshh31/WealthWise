// Run from frontend with node scripts/render-tour.mjs. No website or user data is read.
import {chromium} from 'playwright';
import {writeFileSync,mkdirSync} from 'node:fs';
const out='public/visual/';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage();
 await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<html lang="en"><body></body></html>'}));
 await page.goto('http://localhost/');
 page.on('console',m=>console.log(m.text()));
 const result=await page.evaluate(async()=>{
 const canvas=document.createElement('canvas'),W=1280,H=800,F=30,D=4;
 canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d',{alpha:false});
 const cream='#fcfaed',mint='#a6e7cc',teal='#22665a',ink='#12382f',coral='#ffac99',sage='#ddede0',muted='#57736a';
 const scenes=[
 ['Your money at a glance','Track balances, spending and upcoming payments.'],
 ['From statement to ledger','Import CSV or PDF files and check for duplicates.'],
 ['Stay within your limits','Set category budgets and catch alerts early.'],
 ['Get ahead of debt','Compare EMIs, interest and repayment strategies.'],
 ['Make a goal a plan','Adjust contributions to see your finish date.'],
 ['See what you own','Track holdings and explore SIP projections.'],
 ['Meet your financial twin','Change a scenario and compare the two paths.'],
 ['Spot a change in spending','Explore forecasts and unusual transactions.'],
 ['Ask Wealth Copilot','Check answers against your uploaded documents.'],
 ['Plan together','Share selected expenses and keep the rest private.'],
 ['Tell your monthly story','Choose a financial year and export a PDF report.'],
 ['Make WealthWise yours','Pick a theme, language, currency and privacy mode.']
 ];
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>1-(1-clamp(x))**4;
 function box(x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));c.fill()}
 function text(s,x,y,size,color=ink,weight=650,align='left',width=1150){
  c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,width)
 }
 function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
 function line(points,color,w=6){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke()}
 function arc(x,y,r,p,col,w=20){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+p*Math.PI*2);c.lineWidth=w;c.strokeStyle=col;c.lineCap='round';c.stroke()
 }
 function layer(progress,fn,dy=40){
  if(!progress)return;c.save();c.globalAlpha*=progress;c.translate(0,(1-progress)*dy);fn();c.restore()
 }
 function money(n){return '₹'+Math.round(n).toLocaleString('en-IN')}
 function pill(x,y,w,label,fill=sage,col=ink){box(x,y,w,56,28,fill);text(label,x+w/2,y+27,27,col,650,'center',w-24)}
 function spark(x,y,r,col){
  c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x+2,y-2,x+r,y);c.quadraticCurveTo(x+2,y+2,x,y+r);c.quadraticCurveTo(x-2,y+2,x-r,y);c.quadraticCurveTo(x-2,y-2,x,y-r);c.fillStyle=col;c.fill()
 }
 function path(x,y,w,h,values,p,col){
  const points=values.map((v,j)=>[x+w*j/(values.length-1),y+h*(1-v)]);
  const last=clamp(p)*(points.length-1),j=Math.floor(last),k=Math.min(j+1,points.length-1);
  const tip=points[j].map((v,a)=>v+(points[k][a]-v)*(last-j));
  line([...points.slice(0,j+1),tip],col,10);dot(...tip,15,col);dot(...tip,6,cream)
 }
 function frame(i,t){
  const a=(start,d=.65)=>ease((t-start)/d);
  const v=a(.42,2.35),u=a(1.03,1.65);
  const bg=c.createLinearGradient(0,0,W,H);
  bg.addColorStop(0,'#102c2b');bg.addColorStop(.68,'#184b41');bg.addColorStop(1,'#326d5f');
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  for(let j=0;j<14;j++)arc(1140,680,220+j*35+t*6,1,'#b4f3d511',2);
  for(let j=0;j<9;j++)spark(1080+130*Math.sin(j*7),260+200*Math.cos(j*3+t*.3),3+2*Math.sin(j+t),mint);
  box(66,48,58,58,19,mint);line([[77,67],[86,88],[95,72],[104,88],[114,64]],ink,5);
  text('WealthWise AI',143,75,32,cream,700);
  text('PRODUCT TOUR',1082,76,23,mint,700,'right');text(String(i+1).padStart(2,'0')+' / 12',1214,76,21,cream,600,'right');
  layer(a(0,.52),()=>text(scenes[i][0],65,177,66,cream,725),22);
  layer(a(.1),()=>{
   c.save();c.shadowColor='#041d1d66';c.shadowBlur=34;c.shadowOffsetY=16;box(71,259,1138,388,41,cream);c.restore();
   function row(j,label,value,color=sage,delay=.37){
    layer(a(delay+j*.21),()=>{const y=296+j*105;box(111,y,1058,92,22,color);dot(155,y+46,12,j===1?'#d77c66':teal);
    text(label,191,y+45,33,ink,600,'left',535);text(value,1128,y+45,35,ink,700,'right',380)},23)
   }
   function bar(y,label,ratio,color){
    text(label,126,y,32);text(Math.round(100*ratio*v)+'%',1148,y,32,ink,700,'right');
    box(126,y+28,1020,23,12,sage);box(126,y+28,Math.max(1,1020*ratio*v),23,12,color)
   }
   function chartGrid(){for(let j=0;j<4;j++)line([[124,375+j*68],[1150,375+j*68]],'#dae8db',2)}
   switch(i){
    case 0:
     text('LEDGER BALANCE',127,325,24,muted);text(money(541410*v),123,406,75);
     path(612,329,504,115,[.05,.23,.17,.45,.37,.68,.59,.92],v,teal);
     [['Income',125000],['Spending',34515],['After payments',72286]].forEach(([s,n],j)=>layer(a(.48+.17*j),()=>{const x=112+359*j;box(x,495,337,114,22,[mint,'#ffd6cb',sage][j]);text(s,x+24,526,26);text(money(n*v),x+24,571,37)}));break;
    case 1:
     row(0,'Salary · Bank transfer','+ ₹1,25,000');row(1,'Groceries · UPI','− ₹2,450');row(2,'Groceries · UPI',t>1.3?'Duplicate found':'− ₹2,450',t>1.3?'#ffd5c7':sage);
     layer(a(1.3),()=>pill(633,524,196,'Review',coral));break;
    case 2:
     bar(320,'Housing',.62,teal);bar(424,'Food',.91,'#db745b');bar(528,'Transport',.46,teal);
     layer(a(1.42),()=>pill(612,381,262,'80% alert',coral));break;
    case 3:
     text('NEW LOAN  /  5 YEARS',129,336,25,muted);text('₹8,00,000',125,404,64);
     text('9% annual rate',129,478,32);pill(126,528,340,'60 monthly payments',mint);
     arc(927,452,135,1,sage,25);arc(927,452,135,.82*v,teal,25);text('EMI',927,416,25,muted,600,'center');text(money(16607*v),927,470,42,ink,700,'center');break;
    case 4:{
     const n=.36+.39*u;
     arc(337,454,136,1,sage,32);arc(337,454,136,n,teal,32);text(Math.round(n*100)+'%',337,452,59,ink,700,'center');
     text('Emergency fund',561,347,44);text(money(n*200000)+' / ₹2,00,000',561,418,38);
     box(568,488,539,14,7,sage);box(568,488,539*n,14,7,teal);dot(568+539*n,495,24,coral);
     text(money(5000+5000*u)+' per month',561,568,33);break}
    case 5:
     [['Equity funds',.5,teal],['Fixed deposits',.3,'#df8069'],['Gold',.2,'#bb944b']].forEach(([s,n,col],j)=>{
      c.save();c.translate(345,452);c.rotate([0,Math.PI,1.6*Math.PI][j]);arc(0,0,120,v*n-.005,col,56);c.restore();
      layer(a(.42+j*.21),()=>{dot(620,360+j*94,16,col);text(s,662,360+j*94,35);text(Math.round(n*v*100)+'%',1128,360+j*94,36,ink,700,'right')})
     });text('Portfolio',345,452,32,ink,700,'center');break;
    case 6:
     chartGrid();pill(118,292,300,'Current path',sage);pill(442,292,345,'Higher monthly SIP',mint);
     path(130,369,993,213,[0,.12,.26,.4,.55,.73],v,'#d5816d');path(130,369,993,213,[0,.14,.31,.51,.72,1],u,teal);
     text('Today',130,611,25,muted);text('Year 10',1125,611,25,muted,650,'right');break;
    case 7:
     text('Monthly expenses',122,322,37);pill(856,292,293,'Forecast →',mint);
     [95,126,117,230,160,171,185].forEach((h,j)=>{const y=h*a(.27+j*.14,1.2);box(130+j*148,598-y,115,Math.max(1,y),15,j===3?coral:j===6?mint:teal)});
     layer(a(1.42),()=>pill(438,300,355,'Unusual expense',coral));break;
    case 8:
     layer(a(.3),()=>{box(424,302,724,91,38,mint);text('What is my prepayment fee?',783,347,37,ink,650,'center')});
     layer(a(.95),()=>{spark(166,463,40,teal);text('2% of the outstanding loan amount.',241,460,40)});
     layer(a(1.48),()=>pill(231,529,642,'Verified excerpt   /   Sample agreement · p. 3',sage));break;
    case 9:
     [[239,'A','Anya'],[439,'R','Ravi']].forEach(([x,l,s],j)=>layer(a(.25+.24*j),()=>{dot(x,420,81,j?coral:mint);text(l,x,417,64,ink,700,'center');text(s,x,545,31,ink,600,'center')}));
     text('Family workspace',615,344,43);text('Shared rent',615,432,32);text('₹21,000',1140,432,34,ink,700,'right');line([[615,482],[1135,482]],sage,3);
     layer(a(1.1),()=>{text('Personal savings',615,546,30);pill(935,518,200,'Private',mint)});break;
    case 10:
     text('Annual report',135,351,49);text('April 2025 – March 2026',135,425,32,muted);pill(131,516,338,t>1.65?'PDF ready  ✓':'Export PDF  ↓',mint);
     [0,1,2].forEach(j=>layer(a(.28+j*.23),()=>{c.save();c.translate(924,456);c.rotate((j-1)*.14);box(-167,-152,334,304,24,[coral,mint,ink][j]);if(j===2){text('WealthWise AI',-129,-101,28,cream);path(-121,-61,247,98,[0,.45,.3,.7,.55,.98],u,mint);box(-120,79,235,10,5,cream);box(-120,103,167,10,5,cream)}c.restore()}));break;
    case 11:
     text('Your workspace',127,331,44);['#a6e7cc','#0b4235','#93bbff','#d7b163','#8963d9'].forEach((col,j)=>{dot(170+109*j,449,42,col);if(j===Math.floor(t*2)%5)arc(170+109*j,449,50,1,ink,4)});
     pill(124,533,248,'6 languages');pill(389,533,265,'8 currencies');
     layer(a(.56),()=>{box(737,307,410,291,32,ink);spark(939,400,53,mint);text('WealthWise AI',942,495,42,cream,700,'center');text('Ready to explore?',942,552,29,coral,600,'center')});break;
   }
  });
  layer(a(.18),()=>text(scenes[i][1],640,724,35,cream,550,'center',1160),20);
  // Two offset curtains cross the cut at each chapter boundary.
  const s=t>3.68?(t-3.68)/.32:t<.32?1+t/.32:0;
  if(s){for(const [delay,col] of [[0,coral],[.105,mint]]){
   const x=W*((s-delay)-1)*1.24;
   c.fillStyle=col;c.fillRect(x,0,W*1.16,H)
  }}
 }
 const chunks=[];
 const output=track=>chunk=>{const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);chunks.push({track,ts:Math.round(chunk.timestamp/1000),key:chunk.type==='key',bytes})};
 let error;
 const video=new VideoEncoder({output:output(1),error:e=>error=e});
 video.configure({codec:'vp09.00.10.08',width:W,height:H,framerate:F,bitrate:2600000,latencyMode:'realtime',hardwareAcceleration:'prefer-software'});
 const duration=scenes.length*D;
 frame(0,2.9);const poster=canvas.toDataURL('image/jpeg',.93);
 for(let f=0;f<duration*F;f++){
  const start=f%(D*F)===0;
  if(start)console.log('Rendering '+scenes[f/(D*F)][0]);
  frame(Math.floor(f/(D*F)),(f%(D*F))/F);
  const image=new VideoFrame(canvas,{timestamp:Math.round(f*1e6/F),duration:Math.round(1e6/F)});
  video.encode(image,{keyFrame:start});image.close();
  if(video.encodeQueueSize>=4)await video.flush();
  if(error)throw error
 }
 await video.flush();video.close();
 // Keep the lower mallet voices and soften their attack and release.
 const hz=48000,samples=new Float32Array(hz*duration),tau=Math.PI*2;
 let seed=127;
 const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5)*2;
 function add(start,length,fn){
  const pos=Math.round(start*hz);
  for(let j=0;j<length*hz&&pos+j<samples.length;j++)samples[pos+j]+=fn(j/hz)
 }
 function note(start,f,amp,len){
  add(start,len,t=>amp*(1-Math.exp(-t*16))*Math.exp(-t*2/len)*(1-t/len)*
    (Math.sin(tau*f*t)+.06*Math.sin(tau*f*2.005*t)))
 }
 for(let i=0;i<12;i++){
  const b=i*D,root=[261.63,220,174.61,196][i%4];
  let air=0;
  add(b,.42,t=>{air+=.035*(noise()-air);return .09*air*Math.sin(Math.PI*t/.42)**2});
  note(b+.28,root,.115,3.7);note(b+.42,root*1.5,.06,3.4);
  if(i%3!==1)note(b+.58,root*2,.024,2.8);
 }
 const audio=new AudioEncoder({output:output(2),error:e=>error=e});
 audio.configure({codec:'opus',sampleRate:hz,numberOfChannels:1,bitrate:72000});
 for(let i=0;i<samples.length;i+=960){
  const data=new AudioData({format:'f32',sampleRate:hz,numberOfFrames:960,numberOfChannels:1,timestamp:Math.round(i*1e6/hz),data:samples.subarray(i,i+960)});
  audio.encode(data);data.close();if(audio.encodeQueueSize>100)await audio.flush()
 }
 await audio.flush();audio.close();if(error)throw error;
 function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
 return {poster,duration,chunks:chunks.map(x=>({...x,bytes:base64(x.bytes)}))};
 });
 // WebM with 1ms timecodes and explicit keyframe cues for chapter seeking.
 const cat=items=>Buffer.concat(items),num=(v,n=Math.max(1,Math.ceil(Math.log2(v+1)/8)))=>{const b=Buffer.alloc(n);b.writeUIntBE(v,0,n);return b};
 const size=x=>{let n=1;while(x>=2**(7*n)-1)n++;return num(x+2**(7*n),n)};
 function el(id,value){
  const data=Array.isArray(value)?cat(value):typeof value==='number'?num(value):Buffer.from(value);
  return cat([Buffer.from(id,'hex'),size(data.length),data])
 }
 const f64=v=>{const b=Buffer.alloc(8);b.writeDoubleBE(v);return b};
 const header=el('1a45dfa3',[el('4286',1),el('42f7',1),el('42f2',4),el('42f3',8),el('4282','webm'),el('4287',4),el('4285',2)]);
 const info=el('1549a966',[el('2ad7b1',1000000),el('4489',f64(result.duration*1000)),el('4d80','WealthWise'),el('5741','WebCodecs')]);
 const tracks=el('1654ae6b',[
  el('ae',[el('d7',1),el('73c5',1),el('83',1),el('86','V_VP9'),el('23e383',33333333),el('e0',[el('b0',1280),el('ba',800)])]),
  el('ae',[el('d7',2),el('73c5',2),el('83',2),el('86','A_OPUS'),el('63a2',cat([Buffer.from('OpusHead'),Buffer.from([1,1,56,1,128,187,0,0,0,0,0])])),el('56aa',6500000),el('56bb',80000000),el('e1',[el('b5',f64(48000)),el('9f',1)])])
 ]);
 const clusters=[],starts=[];
 result.chunks.sort((a,b)=>a.ts-b.ts||a.track-b.track);
 for(let t=0;t<result.duration*1000;t+=4000){
  const blocks=result.chunks.filter(x=>Math.max(x.ts,0)>=t&&x.ts<t+4000);
  if(!blocks.some(x=>x.track===1&&x.ts===t&&x.key))throw Error('Missing chapter '+t);
  starts.push(t);
  clusters.push(el('1f43b675',[el('e7',t),...blocks.map(x=>el('a3',cat([Buffer.from([128+x.track]),num(Math.max(0,x.ts-t),2),Buffer.from([x.key?128:0]),Buffer.from(x.bytes,'base64')])))]))
 }
 function cues(offset){return el('1c53bb6b',starts.map((t,i)=>{
  const p=el('bb',[el('b3',t),el('b7',[el('f7',1),el('f1',num(offset,4))])]);offset+=clusters[i].length;return p
 }))}
 const index=cues(info.length+tracks.length+cues(0).length);
 writeFileSync(out+'wealthwise-tour.webm',cat([header,el('18538067',[info,tracks,index,...clusters])]));
 writeFileSync(out+'wealthwise-tour.jpg',Buffer.from(result.poster.split(',')[1],'base64'));
 console.log('Tour saved',result.duration,'seconds',result.chunks.filter(x=>x.track===1).length,'frames');
}finally{await browser.close()}
