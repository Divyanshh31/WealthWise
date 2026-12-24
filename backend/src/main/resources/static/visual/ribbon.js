import * as THREE from './three.module.min.js'

// A continuous figure eight with a twisted, elliptical cross-section.
class Loop extends THREE.Curve {
  getPoint(t,v=new THREE.Vector3()){
    const u=2*Math.PI*t
    return v.set(2.05*Math.cos(u),.89*Math.sin(2*u),.78*Math.sin(u))
  }
}
const shader={
 vertexShader:`
 varying vec3 vN;
 varying vec3 vP;
 varying vec2 vUV;
 void main(){
   vN=normalMatrix*normal;
   vP=(modelViewMatrix*vec4(position,1.)).xyz;
   vUV=uv;
   gl_Position=projectionMatrix*vec4(vP,1.);
 }`,
 fragmentShader:`
 varying vec3 vN;
 varying vec3 vP;
 varying vec2 vUV;
 uniform float t;
 float strip(float v,float width){return exp(-abs(v)/width);}
 void main(){
    vec3 n=normalize(vN);
    if(!gl_FrontFacing)n=-n;
    vec3 view=normalize(-vP);
    vec3 r=reflect(-view,n);
    float fresnel=pow(1.-max(dot(n,view),0.),2.);
    float phi=vUV.x*6.283185;
    float arc=vUV.y*6.283185;
    float gloss=.5+.5*sin(2.2*r.y+1.7*r.x+phi+0.6*t);
    float wave=.5+.5*cos(2.*phi+2.*arc+.28*t);
    float bevel=.5+.5*cos(arc*32.);
    float y=r.y+.30*r.x+.07*cos(4.*r.z+t);
    vec3 base=mix(vec3(.20,.13,.66),vec3(.56,.5,.99),.55+.45*n.y);
    vec3 c=mix(base,vec3(.82,.60,.99),gloss*.66);
    c=mix(c,vec3(.16,.82,1.),smoothstep(.45,1.,wave)*.83);
    c=mix(c,vec3(.14,.10,.54),.46*strip(y+.36,.34));
    c*=.61+.39*smoothstep(-8.8,-7.4,vP.z);
    c=mix(c,vec3(.87,.91,1.),.83*strip(y-.28,.32));
    c+=vec3(.47,.52,.60)*strip(y-.35,.055);
    c+=vec3(.27,.35,.42)*strip(y+.53,.045);
    c+=vec3(.62,.48,.25)*strip(r.x-.68,.11)*gloss;
    c+=vec3(.45,.38,.42)*strip(r.x+.8,.09);
    c+=vec3(.60,.57,.50)*fresnel;
    c+=.045*bevel+.115*pow(bevel,10.);
    c-=vec3(.09,.09,.08)*pow(1.-bevel,6.);
    c=max(c,vec3(0.));
    c=c*.88+vec3(.045,.028,.042);
    c=mix(c,vec3(1.)-.13*exp(-5.*(c-.87)),step(.87,c));
    gl_FragColor=vec4(c,1.);
 }`
}
function geometry(){
  const curve=new Loop(),steps=320,rings=160
  const frame=curve.computeFrenetFrames(steps,true)
  const pos=[],uv=[],index=[]
  for(let i=0;i<=steps;i++){
    const u=i/steps,theta=u*Math.PI*2,p=curve.getPointAt(u)
    const twist=theta+.8*Math.sin(theta*2+.6)
    const a=frame.normals[i].clone().applyAxisAngle(frame.tangents[i],twist)
    const b=frame.binormals[i].clone().applyAxisAngle(frame.tangents[i],twist)
    for(let j=0;j<=rings;j++){
      const v=j/rings,angle=v*Math.PI*2
      const w=1+.09*Math.sin(theta*4)
      const point=p.clone().addScaledVector(a,.57*Math.cos(angle)*w).addScaledVector(b,.34*Math.sin(angle)*w)
      pos.push(...point.toArray());uv.push(u,v)
      const k=i*(rings+1)+j
      if(i<steps&&j<rings)index.push(k,k+1,k+rings+1,k+1,k+rings+2,k+rings+1)
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
export function sculpture(host){
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-3,3,2,-2,.1,30)
 camera.position.z=8
 const material=new THREE.ShaderMaterial({...shader,side:THREE.DoubleSide,uniforms:{t:{value:0}}})
 const mesh=new THREE.Mesh(geometry(),material)
 scene.add(mesh)
 renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio))
 let pointerX=0,pointerY=0,nowX=0,nowY=0,handle,active=true,elapsed=0,prev=0
 const resize=()=>{
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    renderer.setSize(w,h,false)
    const width=Math.max(5.9,3.95*w/h)
    camera.left=-width/2;camera.right=width/2;camera.top=width*h/w/2;camera.bottom=-camera.top
    camera.updateProjectionMatrix()
 }
 const pointer=e=>{pointerX=e.clientX/innerWidth-.5;pointerY=e.clientY/innerHeight-.5}
 const tick=ms=>{
   if(!active||!host.isConnected)return
   handle=requestAnimationFrame(tick)
   if(ms-prev<1000/30)return
   elapsed+=Math.min(.05,(ms-prev)/1000);prev=ms
   nowX+=(pointerX-nowX)*.075;nowY+=(pointerY-nowY)*.075
   mesh.rotation.set(-.20+.12*Math.sin(.55*elapsed)+nowY*.28,.07+.22*Math.sin(elapsed*.38)+nowX*.4,.225+.045*Math.cos(elapsed*.47))
   mesh.position.y=.055*Math.sin(elapsed*.84)
   material.uniforms.t.value=.62*elapsed
   renderer.render(scene,camera)
 }
 const ro=new ResizeObserver(resize)
 host.appendChild(renderer.domElement);ro.observe(host);resize()
 window.addEventListener('pointermove',pointer,{passive:true})
 tick(50);host.classList.add('live')
 return ()=>{active=false;cancelAnimationFrame(handle);ro.disconnect();window.removeEventListener('pointermove',pointer)
    mesh.geometry.dispose();material.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()}
}
