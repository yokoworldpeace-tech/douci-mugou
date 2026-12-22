// The local headset pose stays private. Only the OrbitControls pose is shared.
// All controller actions pass through the same permissions as the desktop UI.
import * as T from './vendor/three.module.js'

const W=1080,H=1320
const cream='#fff0d5', gold='#f4c888', muted='#debf9c'
const sans='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
const serif='"STSong","Songti SC","SimSun","Noto Serif CJK SC",serif'

function makeBoard(){
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const ctx=canvas.getContext('2d')
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=false
 map.minFilter=T.LinearFilter
 const mesh=new T.Mesh(new T.PlaneGeometry(1, H/W),
  new T.MeshBasicMaterial({map,toneMapped:false,depthTest:false,depthWrite:false,transparent:true}))
 mesh.renderOrder=80
 mesh.position.set(.74,-.09,-1.31)
 mesh.rotation.y=-.514
 let buttons=[],previous='',hover=[]
 function label(value,x,y,size=35,color=cream,align='left',family=sans,max=980){
  ctx.font='500 '+size+'px '+family
  ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=color
  ctx.fillText(String(value||''),x,y,max)
 }
 function lines(value,x,y,size,width,dy,count,color=cream){
  ctx.font='500 '+size+'px '+sans
  const rows=[]
  let line=''
  for(const ch of String(value||'')){
   if(ch==='\n'||(line&&ctx.measureText(line+ch).width>width)){
    rows.push(line);line=''
    if(ch==='\n')continue
   }
   line+=ch
  }
  if(line)rows.push(line)
  if(rows.length>count)rows[count-1]=rows[count-1].slice(0,-1)+'…'
  rows.slice(0,count).forEach((row,i)=>label(row,x,y+i*dy,size,color,'left',sans,width))
 }
 function box(x,y,w,h,fill,stroke,lw=2){
  if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h)}
 }
 function button(id,text,x,y,w,h,enabled=true,accent=false,size=34){
  const hot=enabled&&hover.includes(id)
  const fill=hot?'#9b4a2b':accent?'#743721':enabled?'#493126':'#30231e'
  box(x,y,w,h,fill,hot?'#fff3ce':accent?'#edb379':enabled?'#936843':'#5a4332',hot?5:2)
  label(text,x+w/2,y+h/2+2,size,enabled?cream:accent?'#f7c590':'#a48e79','center',sans,w-24)
  buttons.push({id,x,y,w,h,enabled})
 }
 function row(y,h,items){
  const w=(976-16*(items.length-1))/items.length
  items.forEach(([id,txt,enabled,accent,size],i)=>button(id,txt,52+i*(w+16),y,w,h,enabled,accent,size))
 }
 function update(s,hot,canLook){
  const key=JSON.stringify([s,hot,canLook])
  if(key===previous)return
  previous=key;hover=hot;buttons=[]
  const observer=s.role==='viewer',edit=!observer&&(s.role==='solo'||s.connected!==false)
  const bg=ctx.createLinearGradient(0,0,0,H)
  bg.addColorStop(0,'#482c20');bg.addColorStop(.4,'#271a16');bg.addColorStop(1,'#1c1512')
  box(0,0,W,H,bg)
  box(9,9,W-18,H-18,null,'#c59465',3);box(20,20,W-40,H-40,null,'#866043')
  label('窦大夫祠',52,76,44,gold,'left',serif)
  const status=s.role==='solo'?'单人研习':(s.role==='host'?'操作方':'观察方')+'  ·  '+s.room+'  ·  '+(s.connected===false?'重连中':s.online?(s.peerDevice==='vr'?'双 VR 在线':'同伴在线'):'等待同伴')
  label(status,270,76,30,cream,'left',sans,514)
  button('exit','退出 VR',820,40,208,74,true,false,32)
  box(52,136,976,2,'#836046')
  label(s.title,52,199,61,cream,'left',serif,625)
  button('cycle','切换课程',752,160,276,82,edit,false,36)
  if(s.activity){
   const a=s.activity,find=a.kind==='find'
   row(273,84,[['find','构件辨认',edit,find],['assemble','逐层拆装',edit,!find],['guide','返回讲解',edit]])
   if(find){
    label('第 '+(a.index+1)+' / 2 题　·　用扳机点选模型或答案',52,403,31,gold)
    lines(a.question,52,462,37,976,47,2)
    a.options.forEach((o,i)=>button('guess'+i,'ABC'[i]+'　'+o.name,52,548+95*i,976,80,edit&&!a.right,o.name===a.choice,33))
    lines((a.right?'找对了！':'')+a.text,52,862,30,976,37,3,a.right?'#c3e4af':muted)
    row(969,77,[['hint',a.hint?'收起提示':'看提示',edit&&!a.right],['resetCam','原视角',canLook],['advance',a.index?'完成练习':'下一题',edit&&a.right,a.right]])
   }else{
    label(a.name,52,427,47,gold,'left',serif,606)
    label('已拆 '+a.index+' / 7 层',1020,427,34,cream,'right',sans,342)
    for(let k=0;k<8;k++)box(52+123*k,479,111,8,k===a.index?gold:k<a.index?'#855032':'#514032')
    lines(a.text,52,539,36,976,47,3)
    row(683,86,[['replaceLayer','装回一层',edit&&a.index>0],['peel',a.index===7?'全部装回':'拆下一层',edit,true]])
    label(s.selected||'扳机点选构件，可查看说明。',52,817,33,gold)
    lines(s.description||'按照观察需要分层，不能据此推断施工顺序。',52,867,30,976,38,2,muted)
    row(969,77,[['resetCam','原视角',canLook],['center','面板归位']])
   }
  }else if(s.quiz){
   const q=s.quiz,done=q.choice>=0
   lines(q.q,52,297,38,976,51,2,gold)
   q.options.forEach((text,i)=>{
    const correct=i===q.answer,chosen=i===q.choice
    const suffix=chosen?(correct?'对':'错'):''
    const id='answer'+i,y=390+i*112
    const enabled=edit&&q.choice!==q.answer
    const hot=enabled&&hover.includes(id)
    box(52,y,976,98,chosen&&correct?'#305b44':chosen?'#743721':hot?'#844425':'#473125',hot?cream:gold,hot?5:2)
    label('ABC'[i],75,y+49,35,gold)
    if(suffix)label(suffix,112,y+49,29,gold)
    ctx.font='500 32px '+sans
    const single=ctx.measureText(text).width<=839
    lines(text,160,y+(single?49:30),32,839,38,2)
    buttons.push({id,x:52,y,w:976,h:98,enabled})
   })
   lines(q.choice===q.answer?q.explain:done?'再想一想，也可以回到模型观察。':edit?'选择一项，核对刚观察到的结构。':'跟随操作方一起核对答案。',52,763,33,976,45,4,muted)
   row(937,80,[['guide','返回讲解',edit,true],['center','面板归位']])
  }else{
   label('第 '+(s.step+1)+' / 3 步   '+s.stepLabel,52,294,38,gold,'left',sans,750)
   for(let i=0;i<3;i++)box(820+72*i,291,64,6,i<=s.step?gold:'#775240')
   lines(s.description&&!s.only?s.description:s.text,52,357,35,976,47,5)
   row(593,83,[['prev','上一步',edit&&s.step>0],['next','下一步',edit&&s.step<2,s.step<2],['find','实操练习',edit,s.step===2],['quiz','随堂测验',edit]])
   label(s.selected?'选中  ·  '+s.selected:'分解程度  ·  '+s.amount+'%',52,728,33,gold,'left',sans,976)
   row(776,78,[['explode',s.amount?'合拢':s.split?'拆解单朵':'分层拆解',edit,!!s.amount],['roofs',s.roofHidden?'合盖':'揭盖',edit,s.roofHidden],['cut',s.cut?'取消剖切':'纵剖',edit,s.cut],['restore','复原',edit]])
   row(872,78,[['isolate',s.only?'返回整体':'单独看',edit&&!!s.selected,s.only],['deselect','取消选中',edit&&!!s.selected],['resetCam','原视角',canLook],['center','面板归位']])
   row(968,78,[['turnL','左转',canLook],['turnR','右转',canLook],['near','放大',canLook],['far','缩小',canLook]])
  }
  box(52,1069,976,2,'#7c5a40')
  if(observer){
   row(1094,84,[['follow',s.follow?'解除跟随':'跟随视角',true,s.follow],['request',s.pending?'已申请，等待回应':'请求操作权',!s.pending&&s.online&&s.connected!==false,true]])
  }else if(s.pending){
   row(1094,84,[['accept','同意交接',edit&&s.online,true],['decline','拒绝请求',edit]])
  }else{
   label('扳机点选  ·  按住侧握键转动模型',52,1117,32,gold)
   label('左摇杆上下缩放  ·  右摇杆旋转',52,1163,32,muted)
  }
  const tip=s.pending&&edit?'同伴正在申请操作权，请选择是否交接。':
    s.toast||(observer?(s.follow?'正在跟随模型视角。头部转动只影响自己。':'可自行观察，构件变化仍与同伴同步。'):'移动身体可以从不同角度观察模型。')
  lines(tip,52,1225,31,976,39,2,muted)
  map.needsUpdate=true
 }
 function hit(uv){
  const x=W*uv.x,y=H*(1-uv.y)
  return buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
 }
 return {mesh,update,hit}
}

// Keep close-up views inside the virtual work area and ray-pick only its interior.
function makeWindow(root){
 const axes=[[1,0,0,1.40],[-1,0,0,.30],[0,1,0,.86],[0,-1,0,.72],[0,0,1,2.60],[0,0,-1,-.69]]
 const original=axes.map(([x,y,z,w])=>new T.Plane(new T.Vector3(x,y,z),w))
 const world=original.map(p=>p.clone())
 const applied=new Map()
 root.traverse(node=>{
  if(!node.isMesh)return
  const mats=[node.userData.norm,node.userData.high,...(Array.isArray(node.material)?node.material:[node.material])]
  for(const m of mats)if(m)applied.set(m,null)
 })
 function refresh(){
  for(const [m,entry] of applied){
   if(entry&&m.clippingPlanes===entry.next)continue
   const prev=m.clippingPlanes,next=[...(prev||[]),...world]
   m.clippingPlanes=next
   m.needsUpdate=true
   applied.set(m,{prev,next})
  }
 }
 function align(matrix){
  for(let i=0;i<world.length;i++)world[i].copy(original[i]).applyMatrix4(matrix)
 }
 function restore(){
  for(const [m,entry] of applied){
   if(entry&&m.clippingPlanes===entry.next){m.clippingPlanes=entry.prev;m.needsUpdate=true}
   applied.set(m,null)
  }
 }
 function restrict(ray){
  for(const plane of world){
   const v=plane.normal.dot(ray.ray.direction)
   const dist=plane.distanceToPoint(ray.ray.origin)
   if(Math.abs(v)<1e-7){if(dist<0)return false;continue}
   if(v>0)ray.near=Math.max(ray.near,-dist/v)
   else ray.far=Math.min(ray.far,-dist/v)
   if(ray.near>=ray.far)return false
  }
  return true
 }
 return {refresh,align,restore,restrict}
}

export function makeVR({renderer,root,scene,orbit,c,zoom,rotate,pick,api,resize}){
 const xr=renderer.xr,camera=new T.PerspectiveCamera(55,1,.035,18)
 const anchor=new T.Group(), area=makeWindow(root), up=new T.Vector3(0,1,0)
 const center=new T.Vector3(-.49,-.075,-1.6),temp=new T.Vector3()
 // The model sits to the left of the course panel. Aim its nominal front at the learner.
 const faceHead=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),center.clone().normalize().negate())
 let board,saved,entering=false,recenter=true,exiting=false,windowed=false
 const controllers=[]
 const safe=fn=>Promise.resolve().then(fn).catch(e=>api.notice(e?.message||'操作暂时不可用'))
 const exit=async()=>{
  if(!xr.isPresenting||exiting)return
  exiting=true
  try{await xr.getSession()?.end()}catch(e){exiting=false;throw e}
 }
 function invoke(id){
  if(id==='exit')return safe(exit)
  if(id==='center'){recenter=true;return}
  if(['turnL','turnR','near','far'].includes(id)){
   if(!api.canLook())return
   if(id==='near'||id==='far')zoom(id==='near'?.8:1.25)
   else rotate(id==='turnL'?-.26:.26,0)
   return
  }
  safe(()=>api.act(id))
 }
 function cast(h){
  h.controller.updateWorldMatrix(true,false)
  const r=h.ray;r.near=0;r.far=10
  r.ray.origin.setFromMatrixPosition(h.controller.matrixWorld)
  r.ray.direction.set(0,0,-1).transformDirection(h.controller.matrixWorld)
  const p=r.intersectObject(board.mesh,false)[0]
  return p?{button:board.hit(p.uv),distance:p.distance}:null
 }
 function addHand(i){
  const controller=xr.getController(i)
  const color=i===0?0xffc580:0xb1e0e5
  const pointer=new T.Group()
  const lineGeom=new T.CylinderGeometry(.00145,.00145,1,8).rotateX(-Math.PI/2).translate(0,0,-.5)
  const line=new T.Mesh(lineGeom,new T.MeshBasicMaterial({color,transparent:true,opacity:.77,depthTest:false,depthWrite:false,toneMapped:false}))
  const dot=new T.Mesh(new T.SphereGeometry(.008,10,8),new T.MeshBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
  line.renderOrder=81;dot.renderOrder=82;pointer.add(line,dot);controller.add(pointer)
  const h={controller,pointer,line,dot,source:null,ray:new T.Raycaster(),drag:null}
  controller.addEventListener('connected',e=>{h.source=e.data})
  controller.addEventListener('disconnected',()=>{h.source=null;h.drag=null})
  controller.addEventListener('select',()=>{
   if(!saved||!board||exiting)return
   board.update(api.vrState(),[],api.canLook())
   const p=cast(h)
   if(p){if(p.button?.enabled)invoke(p.button.id);return}
   if(api.vrState().role==='viewer'){api.notice('请先请求操作权，再选择构件。');return}
   if(!windowed||area.restrict(h.ray))pick(h.ray)
  })
  controller.addEventListener('squeezestart',()=>{
   if(!saved||!api.canLook())return
   cast(h);h.drag=h.ray.ray.direction.clone()
  })
  controller.addEventListener('squeezeend',()=>{h.drag=null})
  return h
 }
 for(let i=0;i<2;i++)controllers.push(addHand(i))
 const dead=x=>Math.abs(x)>.19?Math.sign(x)*(Math.abs(x)-.19)/.81:0
 function input(h,dt,hot){
  const {controller,source,pointer,line,dot}=h
  pointer.visible=!!source&&controller.visible
  if(!pointer.visible)return
  const p=cast(h)
  if(p?.button?.enabled)hot.push(p.button.id)
  const d=p?.distance||2.8
  line.material.depthTest=!p
  line.scale.z=d;dot.position.z=-d+.004;dot.visible=!!p
  dot.scale.setScalar(p?.button?.enabled?1.45:1)
  if(!api.canLook()){h.drag=null;return}
  if(h.drag){
   const a=h.drag,b=h.ray.ray.direction
   const delta=Math.atan2(a.z*b.x-a.x*b.z,a.x*b.x+a.z*b.z)
   const pitch=Math.asin(T.MathUtils.clamp(b.y,-1,1))-Math.asin(T.MathUtils.clamp(a.y,-1,1))
   if(Math.abs(delta)+Math.abs(pitch)>.002){
    if(Math.abs(delta)+Math.abs(pitch)<.56)rotate(-delta,-pitch)
    a.copy(b)
   }
   return
  }
  const axes=source.gamepad?.axes
  if(!axes?.length)return
  const index=axes.length>=4?2:0
  const x=dead(axes[index]||0),y=dead(axes[index+1]||0)
  const left=source.handedness==='left'
  if(x||(!left&&y))rotate(x*dt*1.55,left?0:y*dt*1.32)
  if(left&&y)zoom(Math.exp(y*dt*1.1))
 }
 function align(){
  const pose=xr.getCamera()
  anchor.position.copy(pose.position)
  if(pose.cameras?.length===2)anchor.position.copy(pose.cameras[0].position).lerp(pose.cameras[1].position,.5)
  temp.set(0,0,-1).applyQuaternion(pose.quaternion)
  anchor.quaternion.setFromAxisAngle(up,Math.atan2(-temp.x,-temp.z))
  anchor.updateMatrixWorld(true);area.align(anchor.matrixWorld)
  recenter=false
 }
 function render(dt){
  if(!saved||exiting)return
  if(recenter)align()
  const state=api.vrState(),hot=[]
  for(const h of controllers)input(h,dt,hot)
  board.update(state,hot,api.canLook())
  const distance=Math.max(.38,orbit.position.distanceTo(c.target))
  root.scale.setScalar(Math.min(1.30,1.72/distance))
  root.quaternion.copy(orbit.quaternion).invert().premultiply(faceHead).premultiply(anchor.quaternion)
  root.position.copy(center).applyMatrix4(anchor.matrixWorld)
  root.position.sub(temp.copy(c.target).multiplyScalar(root.scale.x).applyQuaternion(root.quaternion))
  root.updateMatrixWorld(true)
  // Reserve a clipping volume for close study. A hysteresis band prevents shader churn.
  if(distance<(windowed?35:32)){area.refresh();windowed=true}
  else if(windowed){area.restore();windowed=false}
 }
 function start(){
  saved={position:root.position.clone(),scale:root.scale.clone(),q:root.quaternion.clone(),bg:scene.background,clip:renderer.localClippingEnabled}
  if(!board){board=makeBoard();anchor.add(board.mesh)}
  scene.background=new T.Color(0x211715)
  renderer.localClippingEnabled=true
  scene.add(anchor,...controllers.map(h=>h.controller))
  api.device?.(true)
  recenter=true;exiting=false;windowed=false
 }
 function stop(){
  if(!saved)return
  scene.remove(anchor,...controllers.map(h=>h.controller))
  for(const h of controllers){h.drag=null;h.source=null}
  root.position.copy(saved.position);root.quaternion.copy(saved.q);root.scale.copy(saved.scale)
  root.updateMatrixWorld(true)
  scene.background=saved.bg
  area.restore();renderer.localClippingEnabled=saved.clip
  saved=null;exiting=false;windowed=false
  api.device?.(false)
  resize()
 }
 xr.addEventListener('sessionstart',start)
 xr.addEventListener('sessionend',stop)
 async function enter(){
  if(xr.isPresenting||entering)return
  if(!globalThis.isSecureContext)throw Error('头显需要使用受信任的 HTTPS 地址进入 VR。')
  if(!navigator.xr?.requestSession)throw Error('请在支持 WebXR 的头显浏览器中打开页面。')
  entering=true
  let session
  try{
   session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']})
   xr.setFramebufferScaleFactor(.85)
   xr.setFoveation(.47)
   await xr.setSession(session)
  }catch(e){
   if(session)try{await session.end()}catch{}
   stop()
   if(e.name==='NotAllowedError'||e.name==='SecurityError')throw Error('未取得沉浸式显示权限，请检查站点和头显授权。')
   if(e.name==='NotSupportedError')throw Error('此设备或浏览器不支持沉浸式 VR。')
   throw e
  }finally{entering=false}
 }
 return {camera,render,enter,exit,get active(){return !!saved}}
}
