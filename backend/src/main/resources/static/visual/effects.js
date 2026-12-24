(()=>{
 function instrumentChart(root){
   const plot=root.querySelector('.plot')
   if(plot){
   let tooltip=plot.querySelector('.pointValue')
   if(!tooltip){
     tooltip=document.createElement('span')
     tooltip.className='pointValue'
     tooltip.hidden=true
     plot.append(tooltip)
   }
   plot.querySelectorAll('circle').forEach(dot=>{
     const label=dot.getAttribute('aria-label')||dot.querySelector('title').textContent
     dot.querySelector('title')?.remove()
     dot.setAttribute('tabindex',0)
     dot.setAttribute('aria-label',label)
     dot.onfocus=dot.onpointerenter=dot.onclick=()=>{
       const point=dot.getBoundingClientRect(),box=plot.getBoundingClientRect()
       tooltip.textContent=label
       tooltip.hidden=false
       const half=tooltip.offsetWidth/2
       tooltip.style.left=Math.max(half,Math.min(box.width-half,point.left-box.left+point.width/2))+'px'
       tooltip.style.top=point.top-box.top-10+'px'
     }
     dot.onblur=dot.onpointerleave=()=>tooltip.hidden=true
   })
   }
   const ring=root.querySelector('.ring')
   const hole=ring?.querySelector('.hole')
   if(!hole)return
   const label=hole.querySelector('small'),value=hole.querySelector('b')
   const original=L('Total spent'),spent=money(expenses())
   root.querySelectorAll('.legend .row').forEach((cell,i)=>{
     cell.tabIndex=0
     cell.setAttribute('aria-label',L(cats[i])+' '+money(category(cats[i])))
     cell.onfocus=cell.onpointerenter=()=>{
       label.textContent=L(cats[i])
       value.textContent=money(category(cats[i]))
       value.style.color=colors[i]
       cell.classList.add('preview')
     }
     cell.onblur=cell.onpointerleave=()=>{
       label.textContent=original
       value.textContent=spent
       value.style.color=''
       cell.classList.remove('preview')
     }
   })
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let release,scroller,ctx,previousMode
 const curtain=document.querySelector('.opening')
 function dismiss(){curtain?.remove()}
 curtain?.addEventListener('animationend',e=>{if(e.animationName==='finishReveal')dismiss()})
 if(reduced.matches)dismiss()
 window.addEventListener('pointerdown',dismiss,{once:true})
 window.addEventListener('keydown',dismiss,{once:true})
 function clean(){
   if(release){release();release=null}
   if(scroller){scroller.destroy();scroller=null}
   if(ctx){ctx.revert();ctx=null}
 }
 function show(mode){
   const first=previousMode===undefined
   const entering=mode==='view'&&previousMode!=='view'
   previousMode=mode
   if(reduced.matches)dismiss()
   const delay=first&&curtain?.isConnected?Math.max(0,.62-performance.now()/1000):0
   const old=document.querySelector('.ribbon.live')
   old?.classList.remove('live')
   clean()
   const root=document.querySelector('main')
   if(mode==='view'&&root.querySelector('.hero'))instrumentChart(root)
   if(reduced.matches)return
   const host=root.querySelector('.ribbon')
   if(host&&window.WebGL2RenderingContext){
     import('./ribbon.js').then(m=>{if(host.isConnected&&!reduced.matches)release=m.sculpture(host)}).catch(()=>{})
   }
   if(window.Lenis&&mode!=='auth'&&matchMedia('(pointer:fine)').matches){
     scroller=new Lenis({autoRaf:true,lerp:.17,prevent:n=>n.closest('aside,dialog,.table,[data-lenis-prevent]')!==null})
   }
   if(!window.gsap)return
   ctx=gsap.context(()=>{
      const intro={ease:'power3.out',duration:.6,clearProps:'transform,opacity'}
      if(mode==='auth'){
        gsap.from('.introText,.entry',{...intro,y:24,opacity:0,stagger:.07,delay})
      }else{
        const hero=root.querySelector('.hero')
        const drop=entering&&hero
        const cards=root.querySelectorAll(drop?'#content .card:not(.hero)':'#content .card')
        if(drop)gsap.from(hero,{...intro,delay,y:-68,scale:.97,opacity:0,duration:.78,ease:'back.out(1.15)'})
        if(cards.length)gsap.from(cards,{...intro,y:10,opacity:0,stagger:.04,delay:delay+(drop?.14:0)})
        const progress=root.querySelectorAll('.track i')
        if(progress.length)gsap.from(progress,{...intro,scaleX:0,duration:.75,stagger:.04})
        const line=root.querySelector('.chart polyline')
        if(line){
          const length=line.getTotalLength()
          const start=delay+(drop?.26:0)
          gsap.fromTo(line,{strokeDasharray:length,strokeDashoffset:length},{strokeDashoffset:0,ease:'power2.out',duration:1,delay:start})
          gsap.from('.chart circle',{...intro,opacity:0,stagger:.06,delay:start})
          gsap.from('.ring',{...intro,scale:.9,opacity:0,delay:start})
        }
      }
   },root)
 }
 reduced.addEventListener('change',()=>show(document.querySelector('.auth')?'auth':'view'))
 window.wwMotion=show
})()
