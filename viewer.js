import * as T from './vendor/three.module.js'
import {OrbitControls} from './vendor/addons/controls/OrbitControls.js'
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js'
import {makeVR} from './xr.js'
import {makeBrackets} from './brackets.js'

const V=(...a)=>new T.Vector3(...a)
const clip=new T.Plane(V(-1,0,0),0)
const lifts={base:0,post:.45,shared:.45,zPost:.45,zWall:.1,deco:.4,sharedTie:1.7,tie:1.7,zTie:1.7,bracket:3.55,angle:3.55,joint:3.55,porch:3.55,front:3.55,zBracket:3.55,link:4.85,beam:6.5,zBeam:6.5,rafter:9.2,zRafter:9.2,roof:11.7,zRoof:11.7,gutter:10.1,c0:3.6,c1:4.3,c2:4.95,c3:5.55,c4:6.2,c5:6.85}
const subFloor=id=>/^c[1-5]$/.test(id)
async function fetchHalls(progress){
 const path='./assets/halls-03.bin'
 for(let i=0;i<2;i++){
  const ctl=new AbortController()
  let timer
  const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(),25000)}
  try{
   reset()
   const res=await fetch(path,{signal:ctl.signal,cache:i?'reload':'default'})
   if(!res.ok)throw new Error('HTTP '+res.status)
   const size=Number(res.headers.get('Content-Length'))||13086750
   const reader=res.body.getReader(),chunks=[]
   let count=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    reset();chunks.push(value);count+=value.length
    progress(.9*Math.min(1,count/size))
   }
   clearTimeout(timer)
   const blob=new Blob(chunks)
   const bytes=new Uint8Array(await blob.slice(0,2).arrayBuffer())
   let raw
   if(bytes[0]===0x67&&bytes[1]===0x6c)raw=await blob.arrayBuffer()
   else if(typeof DecompressionStream==='function'){
    raw=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   }else{
    const {gunzipSync}=await import('./vendor/fflate.module.js')
    const expanded=gunzipSync(new Uint8Array(await blob.arrayBuffer()))
    raw=expanded.buffer.slice(expanded.byteOffset,expanded.byteOffset+expanded.byteLength)
   }
   if(raw.byteLength!==38707204||new DataView(raw).getUint32(0,true)!==0x46546c67)throw Error('模型文件不完整')
   progress(.97)
   return raw
  }catch(e){
   if(i)throw e
   progress(0)
   await new Promise(resolve=>setTimeout(resolve,650))
  }finally{clearTimeout(timer)}
 }
}
export function offset(id,amount,caisson){
 const f=amount/100
 if(caisson&&subFloor(id))return V(0,(Number(id[1])-3)*.94*f,0)
 return V(0,(lifts[id]||0)*f,(['roof','rafter','beam'].includes(id)?1:['zRoof','zRafter','zBeam'].includes(id)?-1:0)*2.2*f)
}
export async function createViewer(el,parts,api){
 const scene=new T.Scene(), orbit=new T.PerspectiveCamera(34,1,.035,450)
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
 renderer.xr.enabled=true
 renderer.localClippingEnabled=true
 renderer.xr.setReferenceSpaceType('local')
 el.append(renderer.domElement)
 const c=new OrbitControls(orbit,renderer.domElement)
 c.minDistance=.38;c.maxDistance=158;c.enableDamping=false;c.zoomSpeed=1.04;c.rotateSpeed=.74
 orbit.position.set(28,19,21)
 c.target.set(0,4,-8)
 c.update()
 const root=new T.Group()
 scene.add(root)
 const light=new T.HemisphereLight(0xfff6ea,0xffe2ca,1.38)
 const key=new T.DirectionalLight(0xffead2,2.68),fill=new T.DirectionalLight(0xe4f0ff,1.64)
 const bounce=new T.DirectionalLight(0xffebd2,1.15)
 key.position.set(13,19,8);fill.position.set(-6,7,-9);bounce.position.set(-4,-5,2)
 key.target.position.set(0,3,-8)
 scene.add(light,key,fill,bounce,key.target)
 const shadow=matchMedia('(pointer:fine)').matches
 if(shadow){
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-18,right:18,bottom:-18,top:18,near:.1,far:60})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.022;key.shadow.bias=-.0002;key.shadow.intensity=.78
 }
 const gltf=await new GLTFLoader().parseAsync(await fetchHalls(api.progress),'')
 api.progress(1)
 root.add(gltf.scene)
 const meshes={},drawables=[]
 for(const p of parts){
  const m=gltf.scene.getObjectByName(p.id)
  if(!m?.isMesh)throw Error('构件数据不匹配 '+p.id)
  m.geometry.computeBoundingSphere()
  m.castShadow=shadow;m.receiveShadow=shadow
  m.material.roughness=.94
  const highlight=m.material.clone()
  highlight.emissive.set(0xef801d);highlight.emissiveIntensity=.53
  m.userData.norm=m.material;m.userData.high=highlight
  meshes[p.id]=m;drawables.push(m)
 }
 const brackets=await makeBrackets(meshes,parts)
 let detail=null,gap=0
 const ray=new T.Raycaster()
 let dirty=true,anim=null,active=true,poseChanging=false,st={},lastFrame=0,shadowsDirty=true
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const resize=()=>{
   if(!el.clientWidth||!el.clientHeight||renderer.xr.isPresenting)return
  if(orbit.aspect===el.clientWidth/el.clientHeight&&renderer.domElement.clientWidth===el.clientWidth&&renderer.domElement.width===Math.floor(el.clientWidth*renderer.getPixelRatio()))return
   renderer.setSize(el.clientWidth,el.clientHeight,false)
   orbit.aspect=el.clientWidth/el.clientHeight;orbit.updateProjectionMatrix()
   dirty=true
 }
 new ResizeObserver(resize).observe(el);resize()
 const pose=()=>[...c.target.toArray(),...orbit.position.toArray()].map(x=>+x.toFixed(5))
 function move(a){
  poseChanging=true
  c.target.fromArray(a)
  orbit.position.fromArray(a,3)
  c.update();poseChanging=false;dirty=true
 }
 function go(a,duration=560){
  if(!a||a.length!==6||!a.every(x=>Number.isFinite(x)&&Math.abs(x)<500))return
  anim=null
  if(reduced||!duration){move(a);return}
  const src=pose()
  const sphere=q=>new T.Spherical().setFromVector3(V(...q.slice(3)).sub(V(...q.slice(0,3))))
  const b=sphere(src),e=sphere(a)
  e.theta+=Math.round((b.theta-e.theta)/Math.PI/2)*Math.PI*2
  anim={t:performance.now(),duration,src,dst:a,b,e}
 }
 function project(center,dir,d,r=1.22){
  const eye=V(...dir).normalize().multiplyScalar(d*Math.max(1,r/orbit.aspect)).add(V(...center))
  return [...center,...eye.toArray()]
 }
 function fit(id,index=-1,amount=st.amount){
  const p=parts.find(p=>p.id===id)
  const obj=p?.objects[index]||p
  if(!obj)return
  let mid=V(...obj.center).add(offset(id,amount,st.l===4&&st.hidden.length>=22)),span=V(...obj.max).sub(V(...obj.min))
  return project(mid.toArray(),orbit.position.clone().sub(c.target).toArray(),Math.max(.8,span.length()*1.86),1)
 }
 function zoom(k){
  anim=null;const delta=orbit.position.clone().sub(c.target)
  orbit.position.copy(c.target).add(delta.setLength(T.MathUtils.clamp(delta.length()*k,c.minDistance,c.maxDistance)));c.update()
 }
 function rotate(dx,dy){
  anim=null;const s=new T.Spherical().setFromVector3(orbit.position.clone().sub(c.target))
  s.theta+=dx;s.phi+=dy;s.makeSafe()
  orbit.position.copy(c.target).add(V().setFromSpherical(s));c.update()
 }
 c.addEventListener('start',()=>{anim=null})
 c.addEventListener('change',()=>{dirty=true;if(!poseChanging)api.changedCam(pose())})
 function apply(state){
  const changedCut=st.cut!==state.cut
  st=state
  const mode=brackets.supported(state.only,state.sub)?state.only+':'+state.sub:null
  if(mode!==detail){brackets.apply(null,-1,0);gap=0;detail=mode}
  // A single draw call per visible group. Draw only the selected source object's index interval when isolated.
  for(const p of parts){
   const id=p.id,m=meshes[id],geo=m.geometry
   if(changedCut)for(const mat of [m.userData.norm,m.userData.high]){
    mat.clippingPlanes=state.cut?[clip]:null;mat.needsUpdate=true
   }
   m.visible=state.only?state.only===id:!state.hidden.includes(id)
   const sel=st.sel===id,piece=sel&&p.objects[st.sub]
   geo.clearGroups()
   geo.setDrawRange(0,Infinity)
   m.material=m.userData.norm
   if(piece&&st.only===id){geo.setDrawRange(piece.start*3,piece.count*3)}
   else if(piece){
    const a=piece.start*3,n=piece.count*3,b=geo.index.count-a-n
    if(a)geo.addGroup(0,a,0)
    geo.addGroup(a,n,1)
    if(b>0)geo.addGroup(a+n,b,0)
    m.material=[m.userData.norm,m.userData.high]
   }else if(!st.only&&(sel||state.mark.includes(id)))m.material=m.userData.high
   if(!st.sel&&state.mark.includes(id))m.material=m.userData.high
   const v=offset(id,detail?0:state.amount,state.l===4&&state.hidden.length>=22)
   m.userData.dest=v
   if(reduced||!m.visible)m.position.copy(v)
  }
  dirty=true;shadowsDirty=true
 }
 function pick(r){
  root.updateMatrixWorld(true)
  const hits=r.intersectObjects(drawables.filter(m=>m.visible),false)
  const hit=hits.find(x=>!st.cut||root.worldToLocal(x.point.clone()).x<=.001)
  if(!hit)return api.pick('',-1)
  const id=hit.object.name,p=parts.find(p=>p.id===id)
  api.pick(id,p.objects.findIndex(q=>q.start<=hit.faceIndex&&q.start+q.count>hit.faceIndex))
 }
 let point=null
 el.addEventListener('pointerdown',e=>{point=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null})
 el.addEventListener('pointercancel',()=>point=null)
 el.addEventListener('pointerup',e=>{
  if(!point||!e.isPrimary||Math.hypot(e.clientX-point[0],e.clientY-point[1])>4)return
  const rect=el.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-rect.x)/rect.width*2-1,y:1-(e.clientY-rect.y)/rect.height*2},orbit)
  pick(ray);point=null
 })
 const vr=makeVR({renderer,root,scene,orbit,c,zoom,rotate,pick,api,resize})
 renderer.xr.addEventListener('sessionstart',()=>{renderer.shadowMap.enabled=false})
 renderer.xr.addEventListener('sessionend',()=>{renderer.shadowMap.enabled=shadow;dirty=true;shadowsDirty=true})
 renderer.setAnimationLoop(now=>{
  if(!active&&!renderer.xr.isPresenting)return
  const dt=Math.min(.09,Math.max(.001,(now-lastFrame)/1000));lastFrame=now
  if(anim){
   const {t,duration,src,dst,b,e}=anim
   const f=T.MathUtils.clamp((performance.now()-t)/duration,0,1),u=f*f*(3-2*f)
   const lerp=(a,b)=>T.MathUtils.lerp(a,b,u)
   const mid=V(...src.slice(0,3)).lerp(V(...dst.slice(0,3)),u)
   move([...mid.toArray(),...V().setFromSphericalCoords(lerp(b.radius,e.radius),lerp(b.phi,e.phi),lerp(b.theta,e.theta)).add(mid).toArray()])
   if(f===1)anim=null
  }
  let animating=false
  if(detail&&gap!==st.amount){
   gap+= (st.amount-gap)*(1-Math.exp(-dt*8.5))
   if(reduced||Math.abs(st.amount-gap)<.16)gap=st.amount
   brackets.apply(st.only,st.sub,gap/100)
   animating=dirty=shadowsDirty=true
  }
  for(const m of drawables){
   const d=m.userData.dest
   if(!m.visible||!d||m.position.equals(d))continue
   m.position.lerp(d,1-Math.exp(-dt*8))
   if(m.position.distanceToSquared(d)<.000002)m.position.copy(d)
   dirty=true;animating=true;shadowsDirty=true
  }
  c.enabled=api.canLook()&&!renderer.xr.isPresenting
  if(renderer.xr.isPresenting){
   vr.render(dt)
   if(st.cut)clip.set(V(-1,0,0),0).applyMatrix4(root.matrixWorld)
   renderer.render(scene,vr.camera);dirty=true
  }else if(dirty){
   clip.set(V(-1,0,0),0)
   const cast=shadow&&!st.cut&&!animating
   if(cast&&shadowsDirty){renderer.shadowMap.needsUpdate=true;shadowsDirty=false}
   key.shadow.intensity=cast?.78:0
   renderer.render(scene,orbit)
   api.placeLabels((x,y,z)=>V(x,y,z).project(orbit))
   dirty=animating
  }
 })
 return {apply,pose,go,project,fit,zoom,rotate,vr,resize,canSplit:brackets.supported,centers:brackets.centers,
  activate(x){active=x;dirty=true;if(x)resize()},
  get aspect(){return orbit.aspect}}
}
