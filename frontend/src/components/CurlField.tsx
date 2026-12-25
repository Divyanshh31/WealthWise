import {useEffect,useRef} from 'react';
import {useReducedMotion} from './motion';

type Particle={x:number;y:number;life:number;color:number;width:number};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(n:number)=>n*n*(3-2*n);
function hash(ix:number,iy:number){let v=Math.imul(ix,374761393)+Math.imul(iy,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295}
function noise(x:number,y:number){const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),u),lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v)}
function potential(x:number,y:number,t:number){return noise(x+t*.11,y-t*.07)+.43*noise(x*2.07-t*.06,y*2.07+t*.09)+.14*noise(x*4.1+t*.025,y*4.1)}
// The finite-difference curl of a scalar potential is divergence-free:
// v = (d potential/dy, -d potential/dx).
function curl(x:number,y:number,t:number){const e=.024;return [(potential(x,y+e,t)-potential(x,y-e,t))/(2*e),-(potential(x+e,y,t)-potential(x-e,y,t))/(2*e)]}
export function CurlField(){
 const ref=useRef<HTMLCanvasElement>(null),reduced=useReducedMotion();
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d',{alpha:true});if(!canvas||!ctx)return;
  let w=0,h=0,particles:Particle[]=[],frame=0,previous=0,t=0,serial=0,dark=document.documentElement.dataset.theme==='dark',running=false;
  let shades=dark?['#b5dcd8','#ffa4a4','#ffbabb','#f9f7e8']:['#679a94','#aed6ce','#e58c8c','#f19c9e'];
  const reset=(p:Particle)=>{p.x=Math.random()*w;p.y=Math.random()*h;p.life=70+Math.random()*130;p.color=Math.floor(Math.random()*shades.length);p.width=.65+Math.random()*.9};
  function tick(step=1){
   t+=.009*step;ctx!.globalCompositeOperation='destination-out';ctx!.fillStyle='rgba(0,0,0,0.026)';ctx!.fillRect(0,0,w,h);ctx!.globalCompositeOperation='source-over';
   const sc=5.4/Math.max(420,Math.min(w,h));
   for(const p of particles){
    const ox=p.x,oy=p.y,[vx,vy]=curl(ox*sc,oy*sc,t);
    const norm=Math.max(.85,Math.hypot(vx,vy));
    p.x+=vx/norm*1.75*step;p.y+=vy/norm*1.75*step;p.life-=step;
    if(p.x<-5||p.x>w+5||p.y<-5||p.y>h+5||p.life<0){reset(p);continue}
    ctx!.strokeStyle=shades[p.color];ctx!.lineWidth=p.width;ctx!.globalAlpha=(dark?.21:.26)*Math.min(1,p.life/15);
    ctx!.beginPath();ctx!.moveTo(ox,oy);ctx!.lineTo(p.x,p.y);ctx!.stroke()
   }
   ctx!.globalAlpha=1;serial++;if(serial%10===0)canvas!.dataset.frame=String(serial)
  }
  function resize(){
   const rect=canvas!.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);const dpr=Math.min(1.5,window.devicePixelRatio||1);
   canvas!.width=Math.round(w*dpr);canvas!.height=Math.round(h*dpr);ctx!.setTransform(dpr,0,0,dpr,0,0);ctx!.lineCap='round';
   particles=Array.from({length:Math.round(Math.min(420,Math.max(150,w*h/3500)))},()=>{const p={x:0,y:0,life:0,color:0,width:1};reset(p);return p});
   for(let n=0;n<45;n++)tick(1.8)
  }
  function animate(now:number){if(!running)return;if(now-previous>32){const step=Math.min(2,(now-(previous||now))/33.33)||1;previous=now;tick(step)}frame=requestAnimationFrame(animate)}
  function visibility(){const next=!document.hidden&&!reduced;if(next&&!running){running=true;previous=0;frame=requestAnimationFrame(animate)}else if(!next&&running){running=false;cancelAnimationFrame(frame)}}
  const themeObserver=new MutationObserver(()=>{const value=document.documentElement.dataset.theme==='dark';if(value===dark)return;dark=value;shades=dark?['#b5dcd8','#ffa4a4','#ffbabb','#f9f7e8']:['#679a94','#aed6ce','#e58c8c','#f19c9e'];resize()});
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  resize();visibility();canvas.dataset.live=reduced?'static':'running';
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',visibility);
  return()=>{running=false;cancelAnimationFrame(frame);themeObserver.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility)};
 },[reduced]);
 return <canvas ref={ref} className="curl-field" aria-hidden="true"/>
}
