import {useEffect,useRef} from 'react';
import {motionBusy,useReducedMotion} from './motion';
type Particle={x:number;y:number;life:number};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(n:number)=>n*n*(3-2*n);
function hash(ix:number,iy:number){let v=Math.imul(ix,374761393)+Math.imul(iy,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295}
function noise(x:number,y:number){const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),u),lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v)}
function potential(x:number,y:number,t:number){return noise(x+t*.11,y-t*.07)+.43*noise(x*2.07-t*.06,y*2.07+t*.09)+.14*noise(x*4.1+t*.025,y*4.1)}
function curl(x:number,y:number,t:number){const e=.024;return [(potential(x,y+e,t)-potential(x,y-e,t))/(2*e),-(potential(x+e,y,t)-potential(x-e,y,t))/(2*e)]}
export function CurlField(){
 const ref=useRef<HTMLCanvasElement>(null),reduced=useReducedMotion();
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d',{alpha:true});if(!canvas||!ctx)return;
  const el=canvas,g=ctx;
  let w=1,h=1,cols=17,rows=12,vx=new Float32Array(cols*rows),vy=new Float32Array(cols*rows),groups:Particle[][]=[[],[],[],[]];
  let frame=0,previous=0,t=0,serial=0,running=false,dirty=true,themeDirty=false,gridAge=0,resizeTimer=0,dark=document.documentElement.dataset.theme==='dark',warm=0;
  const palette=()=>dark?['#b5dcd8','#ffa4a4','#ffbabb','#f9f7e8']:['#679a94','#aed6ce','#e58c8c','#f19c9e'];
  let shades=palette();
  const reset=(p:Particle)=>{p.x=Math.random()*w;p.y=Math.random()*h;p.life=130+Math.random()*230};
  function calculateGrid(){
   const sc=5.4/Math.max(420,Math.min(w,h));
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const [x,y]=curl(i*w/(cols-1)*sc,j*h/(rows-1)*sc,t),len=Math.max(.85,Math.hypot(x,y)),index=j*cols+i;
    vx[index]=x/len;vy[index]=y/len
   }
   gridAge=0
  }
  function setup(){
   const rect=el.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);
   // Decorative canvas: cap pixel count to ~0.8 MP on large or high-DPI screens.
   const ratio=Math.min(1,Math.sqrt(820000/(w*h)));
   el.width=Math.max(1,Math.round(w*ratio));el.height=Math.max(1,Math.round(h*ratio));g.setTransform(ratio,0,0,ratio,0,0);g.lineCap='round';g.lineWidth=1.05;
   cols=Math.max(10,Math.min(20,Math.round(w/95)+1));rows=Math.max(8,Math.min(15,Math.round(h/95)+1));vx=new Float32Array(cols*rows);vy=new Float32Array(cols*rows);
   const total=Math.round(Math.min(300,Math.max(100,w*h/4500)));groups=Array.from({length:4},()=>[]);
   for(let i=0;i<total;i++){const p={x:0,y:0,life:0};reset(p);groups[i%4].push(p)}
   calculateGrid();warm=18;dirty=false;themeDirty=false
  }
  function tick(step:number){
   t+=.0045*step;gridAge+=step;if(gridAge>30)calculateGrid();
   const sx=(cols-1)/w,sy=(rows-1)/h;
   g.globalCompositeOperation='destination-out';g.globalAlpha=.018*step;g.fillStyle='#000';g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';g.globalAlpha=dark?.29:.35;
   // Four batched strokes per frame rather than hundreds of separate draw calls.
   for(let color=0;color<groups.length;color++){g.strokeStyle=shades[color];g.beginPath();
    for(const p of groups[color]){
     const ox=p.x,oy=p.y,gx=Math.max(0,Math.min(cols-1.0001,ox*sx)),gy=Math.max(0,Math.min(rows-1.0001,oy*sy)),ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy,k=iy*cols+ix,j=k+cols;
     const xx=lerp(lerp(vx[k],vx[k+1],fx),lerp(vx[j],vx[j+1],fx),fy),yy=lerp(lerp(vy[k],vy[k+1],fx),lerp(vy[j],vy[j+1],fx),fy);
     p.x+=xx*.95*step;p.y+=yy*.95*step;p.life-=step;
     if(p.x<-4||p.x>w+4||p.y<-4||p.y>h+4||p.life<0){reset(p);continue}
     g.moveTo(ox,oy);g.lineTo(p.x,p.y)
    }g.stroke()
   }g.globalAlpha=1;serial++;if(serial%10===0)el.dataset.frame=String(serial)
  }
  function drawStatic(){if(dirty)setup();if(themeDirty){g.clearRect(0,0,w,h);themeDirty=false}for(let n=0;n<30;n++)tick(2.2);el.dataset.frame=String(serial);el.dataset.live='static'}
  function animate(now:number){
   if(!running)return;frame=requestAnimationFrame(animate);
   // 60Hz displays render every frame; high-refresh displays render at 60-75Hz.
   if(previous&&now-previous<12)return;
   const step=previous?Math.min(2,(now-previous)/16.67):1;previous=now;
   if(dirty)setup();if(themeDirty){g.clearRect(0,0,w,h);themeDirty=false;warm=10}
   tick(step);if(warm>0){tick(1);warm--}
  }
  function pause(){if(running){running=false;cancelAnimationFrame(frame)}el.dataset.live=reduced?'static':'paused'}
  function sync(){
   if(document.hidden||motionBusy()){pause();return}
   if(reduced){pause();drawStatic();return}
   el.dataset.live='running';if(!running){running=true;previous=0;frame=requestAnimationFrame(animate)}
  }
  function resize(){clearTimeout(resizeTimer);resizeTimer=window.setTimeout(()=>{dirty=true;sync()},100)}
  const themeObserver=new MutationObserver(()=>{const value=document.documentElement.dataset.theme==='dark';if(value===dark)return;dark=value;shades=palette();themeDirty=true;if(reduced&&!motionBusy())drawStatic()});
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',sync);document.addEventListener('ww:motion-busy',pause);document.addEventListener('ww:motion-idle',sync);
  sync();
  return()=>{pause();clearTimeout(resizeTimer);themeObserver.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',sync);document.removeEventListener('ww:motion-busy',pause);document.removeEventListener('ww:motion-idle',sync)};
 },[reduced]);
 return <canvas ref={ref} className="curl-field" aria-hidden="true"/>
}
