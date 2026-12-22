import {createViewer} from './viewer.js'
import {activity,details,stages,stepScene} from './workshop.js'
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)]
const icon=k=>'<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+
 (GLYPHS[k]||[]).map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([a,b])=>a+'="'+b+'"').join(' ')+'/>').join('')+'</svg></i>'
const order=[2,0,1,3,4],title=l=>l===0?'两殿勾连搭':LESSONS[l].title
const button=(action,t,k,cl='soft',locked=false)=>'<button data-act="'+action+'" class="'+cl+'" '+(locked?'disabled':'')+'>'+(k?icon(k):'')+t+'</button>'
const set=(id,html)=>{if($(id).innerHTML!==html)$(id).innerHTML=html}
const show=(id,x)=>$(id).hidden=!x
const toggle=(el,x)=>el.classList.toggle('active',x)
const pair=window.Pair, status=()=>pair.status, viewer=()=>status().role==='viewer'
const editable=()=>!viewer()&&(status().role==='solo'||status().connected)
const canLook=()=>!viewer()||!follow
let state={l:-1},pose=null,latest=null,view,loaded,parts=[],lookup={},follow=true,tab='guide',toastTimer,done=[],showRoom=false
let menu='',prevStatus=status(),cameraTask=0,pins=true
let device='screen',peerPanel='',marks=[],vrSupported=false,lanURLs=[],loadingRoom=false
const github=location.hostname==='yokoworldpeace-tech.github.io'
const lan=!!window.DOU_LAN
const cloud='https://douci-mugou.yokoworldpeace.chatgpt.site/'
const work=()=>state.work||0
const task=()=>activity(state,lookup)
const friendly=m=>m==='vr'?'VR 体验中':m==='ready'?'头显就绪':'平面浏览'
const setDevice=m=>{device=m;pair.setDevice?.(m)}
try{marks=[...new Set(JSON.parse(localStorage.getItem('dou.practice.03')||'[]').filter(n=>Number.isInteger(n)&&n>=0&&n<10))]}catch{}
if(navigator.xr?.isSessionSupported&&globalThis.isSecureContext){
 navigator.xr.isSessionSupported('immersive-vr').then(ok=>{
  vrSupported=ok
  if(device!=='vr')setDevice(ok?'ready':'screen')
 }).catch(()=>{})
}
const ids=()=>parts.map(x=>x.id)
const roofs=['roof','zRoof','rafter','zRafter','gutter']
const layers=['c1','c2','c3','c4','c5']
const fromList=list=>ids().filter(id=>!list.includes(id))
const fullState=(l,step=0)=>({l,step,amount:0,mark:[],sel:'',sub:-1,only:'',hidden:[],cut:false,quiz:false,choice:-1,lesson:false})
const points=[
 [[['献殿正脊',0,9,-3.8],['正殿正脊',0,10.55,-13.03]],[['两坡相接',0,6.25,-7.56]],[['西共柱',-3.74,2.02,-7.61],['东共柱',3.83,2.02,-7.59]]],
 [[['山花',3.9,7.8,-3.78],['侧坡',5.33,6.36,-1.85]],[['悬挑出山墙',10.2,8.16,-10.38]],[['歇山',3.9,7.83,-3.8],['悬山',10,8.86,-13]]],
 [[['前柱',3.8,1.92,0],['后角柱',-3.74,2,-7.61]],[['额枋',0,4.03,.08]],[['大抹角梁',-2.27,4.62,-1.52],['藻井',0,6.04,-3.73]]],
 [[['补间铺作',-.04,4.95,.61],['角柱',3.88,3.2,0]],[['外檐',0,4.8,1.08]],[['东南转角',4.19,4.9,.53]]],
 [[['方井',0,5.28,-1.83],['井心圆孔',0,7,-3.72]],[['天宫楼阁',0,5.8,-1.91]],[['第三层',0,6.35,-2.01],['第五层',0,7.71,-2.85]]]
]
let annotations=[]
function labelSet(){
 const p=state.cut?[['献殿',0,8.95,-3.78],['勾连搭',0,6.22,-7.47],['正殿',0,10.55,-13.03]]:state.lesson?points[state.l][state.step]:[]
 annotations=state.sel&&!state.only?[]:p
 let detail=false
 if(state.amount>=66&&localBracket()){
  detail=true
  const names=['栌斗','首层栱与头昂','次层栱与二昂','上部栱与承托','顶部构件']
  annotations=view.centers(state.only,state.sub).map(([x,y,z],i)=>[names[i],x,y+(i-2)*.004*state.amount,z])
 }else if(!work()&&state.amount>=66&&state.l===4&&state.hidden.length>=22&&!state.sel){
  detail=true
  annotations=layers.map((id,i)=>{
   const [x,y,z]=lookup[id].center
   return [lookup[id].name.split('与')[0],x,y+(i-2)*.0094*state.amount,z]
  }).filter((_,i)=>!state.hidden.includes(layers[i]))
 }
 $('labels').classList.toggle('tiers',detail)
 $('labels').innerHTML=annotations.map(([n])=>'<span hidden>'+n+icon('CircleDot')+'</span>').join('')
 show('labels',pins);toggle($('pin'),pins)
}
function placeLabels(project){
 const w=$('stage').clientWidth,h=$('stage').clientHeight
 const placed=[]
 annotations.forEach(([name,x,y,z],i)=>{
  const el=$('labels').children[i],v=project(x,y,z)
  const px=(1+v.x)*w/2,py=(1-v.y)*h/2
  if(!el)return
  if($('labels').classList.contains('tiers')){
   const left=Math.max(114,px-Math.min(w*.225,h*.43))
   el.hidden=v.z>1||v.z< -1||px<145||px>w-12||py<23||py>h-32||placed.some(([x,y])=>Math.abs(py-y)<28)
   if(!el.hidden){
    el.style.left=left+'px';el.style.top=py+'px'
    el.style.setProperty('--len',(px-left)+'px');placed.push([px,py])
   }
   return
  }
  el.hidden=v.z>1||v.z< -1||px<39||px>w-42||py<48||py>h-14||placed.some(([x,y])=>Math.abs(px-x)<(w<490?46:84)&&Math.abs(py-y)<(w<490?24:39))
  if(!el.hidden){el.style.left=px+'px';el.style.top=py+'px';placed.push([px,py])}
 })
}
const groups=[
 ['两殿交接',['shared','sharedTie','joint','gutter','link']],
 ['献殿',['post','tie','bracket','angle','beam','rafter','roof']],
 ['正殿',['zPost','zTie','porch','front','zBracket','zBeam','zRafter','zRoof','zWall']],
 ['献殿藻井',['c0',...layers]],['台基与陈设',['base','deco']]
]
const photos=['航拍 · 献殿与正殿屋面交接','献殿 · 山花与悬鱼','献殿 · 柱间梁架与抹角梁','献殿 · 柱头与转角铺作','献殿 · 藻井仰视']
const sourcePic=l=>'assets/'+(l===2?'column':LESSONS[l].id)+'.jpg'
const course=()=>LESSONS[state.l]
const selected=()=>lookup[state.sel]?.objects[state.sub]?.name||lookup[state.sel]?.name||''
const coverOff=()=>roofs.every(id=>state.hidden?.includes(id))
const localBracket=()=>!!view?.canSplit(state.only,state.sub)
function bracketCam(n){
 const center=lookup[state.only].objects[state.sub].center
 const a=state.only==='angle'
 const direction=a?[state.sub===0?-1:1,-.23,1]:state.sub>=8?[-.39,-.16,1]:state.sub>=4?[.39,-.16,1]:[1,-.16,.39]
 return view.project(center,direction,(a?6.3:4.8)+n*.017,1.17)
}
const current=()=>course().steps[state.step]
let ready
function prepare(){
 if(!ready)ready=fetch('./assets/parts.json').then(r=>{
  if(!r.ok)throw Error('构件索引载入失败')
  return r.json()
 }).then(data=>{parts=data.parts;lookup=Object.fromEntries(parts.map(p=>[p.id,p]))}).catch(e=>{ready=null;throw e})
 return ready
}
try{done=JSON.parse(localStorage.getItem('dou.studies.03')||'[]').filter(x=>order.includes(x))}catch{}
all('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
function notice(msg){
 clearTimeout(toastTimer);$('toast').textContent=msg;show('toast',true)
 toastTimer=setTimeout(()=>show('toast',false),3400)
}
function home(){
 set('courses',order.map(l=>'<button id="'+LESSONS[l].id+'" class="course '+(done.includes(l)?'done':'')+'" data-course="'+l+'"><div class="photo"><img alt="" draggable="false" src="assets/'+LESSONS[l].id+'.jpg"></div><h2>'+title(l)+'</h2><span class="go">'+(done.includes(l)?icon('CircleCheck')+'已研习':'进入研习'+icon('ArrowRight'))+'</span></button>').join(''))
 $('progress').textContent='自测 '+done.length+'/5　辨认 '+marks.length+'/10'
 $('homeHint').textContent=viewer()?'等待对方选择研习主题':'选择研习主题'
}
function shell(){
 const open=state.l>=0
 document.body.classList.toggle('open',open)
 show('study',open);show('home',!open);show('homeBtn',open);show('vr',open)
 view?.activate(open)
 if(!open)home()
}
function controls(){
 const {room,role,online,pending,connected}=status(),isViewer=viewer(),locked=!editable()
 show('modes',!room);show('roomInfo',!!room);show('follow',isViewer);show('request',isViewer)
 $('roomInfo').innerHTML=icon('UsersRound')+room+' · '+(!connected?'重连中':role==='host'?(online?'操作中':'等待加入'):'观看中')
 $('roomInfo').title=online?'同伴 · '+friendly(status().peerDevice):'房间与邀请'
 $('follow').innerHTML=icon('Eye')+(follow?'跟随中':'自由看')
 $('follow').title=follow?'关闭跟随，自己转动视角':'跟随对方视角'
 toggle($('follow'),follow)
 $('request').textContent=pending?'请求中':'请求操作'
 $('request').disabled=pending||!online||!connected
 show('approval',role==='host'&&pending&&connected)
 all('[data-edit],[data-course],#homeBtn').forEach(el=>el.disabled=locked)
 all('#viewBtns button:not([data-act=fullscreen]):not(#pin)').forEach(el=>el.disabled=!canLook())
 if(state.l<0){$('homeHint').textContent=isViewer?'等待对方选择研习主题':'选择研习主题';return}
 const w=work()
 show('tools',!w);show('practiceTools',!!w)
 all('#tabs button').forEach(b=>{b.disabled=(!view&&b.dataset.tab==='work')||(locked&&(w||b.dataset.tab==='work'))})
 if(w){
  const ex=task(),find=w<3
  const back=button('guide','回到研习','BookOpen','soft',locked)
  const actions=find?
   button('hint',ex.hint?'收起提示':'看提示','Lightbulb','soft',locked||ex.right)+button('advance',w===1?'下一题':'完成练习','CircleCheck','primary',locked||!ex.right):
   button('replaceLayer','装回一层','Layers','soft',locked||w===3)+button('peel',w===10?'全部装回':'拆下一层','Boxes','primary',locked)
  set('practiceTools',back+actions)
  show('selection',false);show('tip',true)
  $('tip').textContent=isViewer?(follow?'跟随中 · 申请接手后可操作':'自由观察 · 拆装与同伴同步'):find?'直接点选模型中的目标构件':'点选构件查看名称与作用'
  $('readout').textContent=find?(ex.right?'辨认正确':ex.choice?'已选 · '+ex.choice:'构件辨认 · '+w+'/2'):'已拆 '+(w-3)+'/7　'+ex.name
  show('readout',true)
  all('#subjects button').forEach(b=>toggle(b,+b.dataset.course===state.l))
  $('viewer').style.cursor=canLook()?'grab':'default'
  return
 }
 all('#subjects button').forEach(b=>toggle(b,+b.dataset.course===state.l))
 $('viewer').style.cursor=canLook()?'grab':'default'
 $('tip').textContent=isViewer?(follow?'跟随对方视角　·　关闭跟随可自由观察':'自由观察　·　模型拆解与对方同步'):'拖动旋转　·　滚轮缩放　·　点选构件'
 $('spread').value=state.amount
 $('pct').textContent=state.amount+'%'
 set('explode',icon(state.amount?'Layers':'Boxes')+(state.amount?'合拢':localBracket()?'拆解单朵':'分层拆解'))
 set('roofs',icon(coverOff()?'Eye':'EyeOff')+(coverOff()?'盖回':'揭盖'))
 toggle($('roofs'),coverOff());toggle($('cut'),state.cut)
 const s=selected()
 show('selection',!!s);show('tip',!s)
 if(s){
  set('selection','<b>'+s+'</b>'+(locked?'':button('isolate',state.only?'放回':'单看',null,'soft')+button('hide','隐藏组',null,'soft')+button('deselect','','X','icon')))
 }
 const flags=[state.cut?'中轴纵剖':'',localBracket()&&state.amount?'单朵铺作 · 分层示意':state.only?'单独观察':state.hidden.length?'已隐藏 '+state.hidden.length+' 组':'',state.mark.length&&!state.sel?'高亮 · '+state.mark.map(id=>id==='gutter'?'天沟示意':lookup[id]?.name).join('、'):''].filter(Boolean)
 $('readout').textContent=flags.join('　');show('readout',flags.length>0)
}
function componentCard(){
 if(!state.sel||!lookup[state.sel])return ''
 const p=lookup[state.sel]
 return '<section class="picked"><span class="kicker">'+p.name+' · '+p.objects.length+' 个对象</span>'+(state.sub>=0?'<strong>'+selected()+'</strong>':'')+'<p>'+details[state.sel]+'</p></section>'
}
function practicePanel(locked){
 const w=work(),ex=task()
 if(!w||!ex)return ''
 const find=w<3
 const choices='<div class="exerciseModes">'+button('find','构件辨认','Crosshair',find?'active':'',locked)+button('assemble','逐层拆装','Layers',!find?'active':'',locked)+'</div>'
 if(find){
  let h=choices+'<span class="kicker">'+title(state.l)+'　'+w+' / 2</span><h3>'+ex.question+'</h3>'
  h+='<p class="result '+(ex.right?'correct':ex.choice?'retry':'')+'" role="status">'+(ex.right?'找对了！'+ex.text:locked&&!ex.choice&&!ex.hint?'正在观看同伴找构件。请求操作后可以接手。':ex.text)+'</p>'
  h+=ex.options.map(({id,name},i)=>button('guess'+i,'<b>'+['A','B','C'][i]+'</b>'+name,null,'answer '+(ex.choice===name?(ex.right?'good':'bad'):''),locked||ex.right)).join('')
  return h+'<p class="muted">'+(ex.right?'可以换同伴接手下一步。':'点选模型或上面的一组构件。选错后可以重试。')+'</p>'
 }
 const bars=stages.map(([name],i)=>button('layer'+i,'<em>'+(i+1)+'</em>'+name+(i<ex.index?'<small>已拆</small>':i===ex.index?icon('Eye'):''),null,'layerRow '+(i===ex.index?'current':i<ex.index?'removed':''),locked)).join('')
 return choices+'<span class="kicker">两殿整体　·　已拆 '+ex.index+' / 7 层</span><h3>'+ex.name+'</h3><p>'+ex.text+'</p>'+componentCard()+'<div class="layersList">'+bars+'</div><p class="muted">点任意一层查看。顺序仅供观察，不代表实际施工工序。</p>'
}
function renderPanel(reset=false){
 if(!course())return
 const el=$('panel'),scroll=reset?0:el.scrollTop
 const l=state.l,lec=course(),s=state.step,locked=!editable()
 all('#tabs button').forEach(b=>toggle(b,b.dataset.tab===tab))
 let h=''
 if(tab==='work')h=practicePanel(locked)
 else if(tab==='guide'){
  h+=componentCard()
  h+='<span class="kicker">观察任务　0'+(s+1)+' / 03</span><h2>'+title(l)+'</h2><p style="margin-top:6px">'+lec.intro+'</p>'
  h+='<div class="steps">'+lec.steps.map((step,i)=>'<button class="step '+(s===i?'current':'')+'" data-step="'+i+'" '+(locked?'aria-disabled="true"':'')+'><span class="row"><em>0'+(i+1)+'</em>'+step.label+icon(s===i?'ChevronDown':'ChevronRight')+'</span>'+(s===i?'<p>'+step.text+'</p>':'')+'</button>').join('')+'</div>'
  h+='<div class="between">'+button('prev','上一步','ChevronLeft','soft',!s||locked)+button('next',s<2?'下一步':'开始自测',s<2?'ArrowRight':'CircleCheck','primary fill',locked)+'</div>'
  h+='<div class="exerciseModes shortcuts">'+button('find','找构件','Crosshair','',locked||!view)+button('assemble','逐层拆装','Layers','',locked||!view)+'</div>'
  h+='<button data-act="photo" class="photoLink"><img alt="" src="'+sourcePic(l)+'">对照实景'+icon('Expand')+'</button><div class="source">'+lec.source+'</div>'
 }else if(tab==='parts'){
  h='<div class="between"><h3>构件分组</h3>'+button('showAll','全部显示',null,'soft',locked)+'</div><p class="muted">'+(locked?'当前由对方操作。申请接手后可拆解。':'点名称定位构件，点眼睛隐藏或放回整组。')+'</p>'
  h+=componentCard()
  for(const [label,list] of groups){
   h+='<div class="partGroup">'+label+'</div>'
   for(const id of list){
    const off=state.only?state.only!==id:state.hidden.includes(id)
    h+='<div class="part '+(off?'off ':'')+(id===state.sel?'active':'')+'"><button class="fill" data-part="'+id+'" '+(locked?'disabled':'')+'>'+lookup[id].name+'</button><button class="icon" title="'+(off?'显示':'隐藏')+lookup[id].name+'" data-vis="'+id+'" '+(locked?'disabled':'')+'>'+icon(off?'EyeOff':'Eye')+'</button></div>'
   }
  }
 }else{
  const q=lec.quiz,c=state.choice,correct=c===q.answer
  h='<span class="kicker">'+title(l)+'　·　自测</span><h3>'+q.q+'</h3>'
  h+=q.options.map((a,i)=>button('answer'+i,'<b>'+['A','B','C'][i]+'</b>'+a,null,'answer '+(c===i?(correct?'good':'bad'):''),locked)).join('')
  if(c>=0)h+='<p class="feedback">'+(correct?'回答正确。'+q.explain:'再想一想。'+lec.intro)+'</p>'
  else if(locked)h+='<p class="muted">正在观看对方答题。请求操作权后可作答。</p>'
  h+='<div class="row">'+button('guide','回看模型','BookOpen','soft')+(correct?button('cycle','下一课','ArrowRight','primary',locked):'')+'</div>'
 }
 el.innerHTML=h;el.scrollTop=scroll
}
function publish(){
 if(status().role==='host'&&(state.l<0||pose))pair.send({s:state.l<0?{l:-1}:{...state,page:tab,quiz:tab==='quiz'},cam:pose})
}
function draw(reset=false){
 shell()
 if(state.l>=0){labelSet();view?.apply(state);renderPanel(reset)}
 controls()
}
function complete(){
 if(state.choice!==course()?.quiz.answer||done.includes(state.l))return
 done.push(state.l)
 try{localStorage.setItem('dou.studies.03',JSON.stringify(done))}catch{}
}
function move(to,t){
 pose=to
 view.go(to,t)
}
function update(change,to,reset=false){
 state={...state,lesson:false,...change}
 if(to)move(to)
 draw(reset);publish()
}
function config(l,step){
 const core=['base','shared','sharedTie','post','tie','zPost','zTie','zWall']
 const plans=[
  [
   [[0,3.7,-8.7],[1,.61,.55],42,{}],
   [[0,6.8,-7.3],[.38,1,.07],21,{mark:['gutter']}],
   [[0,2.1,-6.5],[.59,.39,1],28,{mark:['shared'],hidden:fromList(core)}]
  ],[
   [[0,4.85,-3.6],[1,.27,.4],25,{hidden:fromList(['post','tie','shared','sharedTie','bracket','beam','angle','rafter','roof','joint','c0',...layers])}],
   [[0,5,-12.8],[1,.23,.18],28,{hidden:fromList(['zRoof','zRafter','zWall','zPost','shared','sharedTie','zTie','link','zBeam','front','porch','zBracket','joint'])}],
   [[0,4.5,-8.6],[1,.37,.41],39,{}]
  ],[
   [[0,2.1,-3.8],[.46,1,.72],24,{hidden:fromList(['base','post','shared','tie','sharedTie']),mark:['post','shared']}],
   [[0,3.5,-1],[.24,.08,1],16,{hidden:fromList([...core,'bracket','angle','joint']),mark:['tie']}],
   [[0,4.7,-3.78],[.14,1,.34],19,{mark:['c0'],hidden:fromList([...core,'c0','bracket','angle','joint',...layers])}]
  ],[
   [[0,4.38,.1],[.11,-.1,1],14.4,{hidden:['deco'],mark:['bracket']}],
   [[-.03,4.92,0],[1,-.23,.35],4.8,{sel:'bracket',only:'bracket',sub:1}],
   [[3.54,4.92,-.18],[1,-.35,1],6.3,{sel:'angle',only:'angle',sub:1}]
  ],[
   [[0,5.77,-3.71],[0,-1,.035],9.7,{hidden:fromList(layers)}],
   [[0,5.5,-3.71],[.31,-.32,1],8.6,{hidden:fromList(['c1','c2']),amount:12}],
   [[0,6.74,-3.71],[.19,-.45,1],7.9,{hidden:fromList(layers.slice(2)),amount:42}]
  ]
 ]
 const [center,dir,d,extra]=plans[l][step]
 return {pose:view.project(center,dir,d,l===4?1.02:1.36),s:{...fullState(l,step),lesson:true,...extra}}
}
function wide(amount=0){
 const f=amount/100
 return view.project([0,3.8+6.3*f,-8.65],[1,.52,.64],42+17*f,1.36)
}
function choose(l,step,instant=false){
 if(!editable()||!view||!LESSONS[l])return
 const preset=config(l,step)
 tab='guide';state=preset.s
 move(preset.pose,instant?0:570)
 draw(true);publish()
}
function startTask(n){
 if(!view||!editable()||!course()||n<1||n>10)return
 const {l,step}=state,scene=stepScene(l,n,view,ids())
 state={...fullState(l,step),work:n,hint:false,hidden:scene.hidden,amount:scene.amount,mark:n>=3?stages[n-3][1]:[]}
 tab='work'
 move(scene.pose,410);draw(true);publish()
}
function attempt(id,i=-1){
 if(!id||!editable()||!lookup[id]||state.hidden.includes(id))return
 if(work()>=3){update({sel:id,sub:i,mark:[]},null,true);return}
 if(task().right)return
 update({sel:id,sub:-1},null,true)
 if(task().right){
  const k=state.l*2+work()-1
  if(!marks.includes(k)){marks.push(k);try{localStorage.setItem('dou.practice.03',JSON.stringify(marks))}catch{}}
 }
}
const api={
 device:active=>setDevice(active?'vr':vrSupported?'ready':'screen'),
 progress:v=>{
  $('loading').querySelector('progress').value=v*100
  $('loading').querySelector('strong').textContent=v>=.9?'正在还原木构模型':'正在载入模型　'+Math.round(v*100)+'%'
 },notice,act,canLook,placeLabels,
 pick:(id,i)=>{
  if(!editable())return notice('当前为观看模式，可请求操作权')
  if(work())return attempt(id,i)
  if(!id||state.only||id===state.sel&&i===state.sub){if(state.sel)act('deselect');return}
  update({sel:id,sub:i,only:'',mark:[]},null,true)
 },
 changedCam:value=>{if(!canLook())return;pose=value;publish()},
 vrState:()=>({
  title:course()?title(state.l):'研习目录',text:course()?current().text:'等待选择主题',step:state.step||0,stepLabel:course()?current().label:'',
  activity:task(),description:details[state.sel]||'',split:localBracket(),
  amount:state.amount,roofHidden:coverOff(),cut:state.cut,selected:selected(),only:!!state.only,
  ...status(),follow,quiz:course()&&tab==='quiz'?{...course().quiz,choice:state.choice}:null,
  toast:$('toast').hidden?'':$('toast').textContent
 })
}
async function initView(){
 if(view)return view
 if(!loaded){
  show('loading',true)
  loaded=prepare().then(()=>{renderPanel(true);return createViewer($('viewer'),parts,api)}).then(v=>{
   view=v;show('loading',false);v.activate(state.l>=0);return v
  }).catch(e=>{
   console.error(e)
   const gpu=/webgl|context|graphics/i.test(String(e))
   set('loading','<strong>模型未能载入</strong><p>'+(gpu?'请用支持 WebGL 2 的浏览器打开，并开启图形加速。':'请检查网络，稍后重试。首次加载约需 13 MB。')+'</p>'+button('reload','重新载入'))
   throw e
  })
 }
 return loaded
}
async function enter(l){
 if(!editable())return
 const id=++cameraTask,instant=!view||state.l<0
 if(!view){state=fullState(l);shell();controls();renderPanel(true)}
 try{await initView()}catch{return}
 if(id!==cameraTask||!editable())return
 if(state.l<0){state=fullState(l);shell()}
 choose(l,0,instant)
}
function spread(n){
 const prev=state.amount
 if(localBracket()){
  state={...state,amount:n,lesson:false}
  move(bracketCam(n),320)
  labelSet();view.apply(state);controls();publish();return
 }
 state={...state,amount:n,mark:[],sel:'',sub:-1,only:'',lesson:false,cut:false}
 if(state.l===4&&state.hidden.length>=22){
  state.hidden=fromList(layers)
  move(view.project([0,6,-3.73],[.55,-.33,1],9.4+n*.052,1.03),prev===n?0:260)
 }else{
  if(state.l===3||state.l===4||state.hidden.length>17)state.hidden=[]
  move(wide(n),prev===n?0:320)
 }
 labelSet();view.apply(state);controls();if(tab==='parts')renderPanel()
 publish()
}
function visibility(id){
 const hidden=state.hidden.filter(x=>x!==id)
 if(!state.hidden.includes(id)&&(!state.only||state.only===id))hidden.push(id)
 if(hidden.length>=parts.length)return notice('请保留至少一组构件')
 update({hidden,only:'',sel:'',sub:-1,mark:[],amount:localBracket()?0:state.amount},state.only?wide(localBracket()?0:state.amount):null)
}
function switchTab(t){
 if(t==='work'){
  if(!work())startTask(1)
  return
 }
 if(work()){
  if(!editable())return
  choose(state.l,state.step)
 }
 tab=t;renderPanel(true)
 if(editable()){state.quiz=t==='quiz';publish()}
}
function resetCam(){
 if(work()){move(stepScene(state.l,work(),view,ids()).pose);publish();return}
 if(localBracket()){move(bracketCam(state.amount));publish();return}
 const to=state.only?view.fit(state.only,state.sub):state.cut?view.project([0,4.8,-8.75],[1,.09,.065],31,1.54):!state.lesson?wide(state.amount):config(state.l,state.step).pose
 move(state.l===4&&state.hidden.length>=22&&state.amount?view.project([0,6,-3.73],[.52,-.34,1],10.4+state.amount*.05,1.04):to)
 publish()
}
async function act(a){
 try{
  if(a==='reload')return location.reload()
  if(a==='labels'){pins=!pins;show('labels',pins);toggle($('pin'),pins);return}
  if(a==='close')return $('dialog').close()
  if(a==='room'){
   if(github){location.assign(cloud+'#duo'+(state.l>=0?'-'+state.l+'-'+state.step+'-'+work():''));return}
   return roomDialog()
  }
  if(a==='help')return helpDialog()
  if(a==='photo')return dialog('<img alt="'+photos[state.l]+'" src="'+sourcePic(state.l)+'"><p>'+photos[state.l]+'</p>','photoView')
  if(a==='fullscreen')return await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
  if(a==='solo'){if(state.l<0)notice('选择任一主题即可开始单人学习');else notice('当前为单人学习');return}
  if(a==='create'||a==='join'){
   if(loadingRoom)return
   loadingRoom=true
   try{
    if(a==='create'){await pair.create();clearInvitation();publish();return roomDialog()}
    await pair.join($('roomInput').value.trim());$('dialog').close();clearInvitation();return
   }finally{loadingRoom=false}
  }
  if(a==='leave'){await pair.leave();$('dialog').close();notice('已回到单人学习');return}
  if(a==='copy'){
   try{await navigator.clipboard.writeText(inviteLink());$('copyLabel').textContent='已复制邀请链接'}catch{
    const range=document.createRange();range.selectNodeContents($('address'))
    const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range)
    $('copyLabel').textContent='请复制下方链接'
   }
   return
  }
  if(a==='request'){await pair.request();notice('操作请求已发送');return}
  if(a==='decline'||a==='accept')return await pair.respond(a==='accept')
  if(a==='follow'){
   follow=!follow
   if(follow&&latest&&view){move(latest,370);if(peerPanel){tab=peerPanel;renderPanel(true)}}
   controls();return notice(follow?'正在跟随演示视角':'可自行转动与缩放，拆解仍同步')
  }
  if(a==='home'&&editable()){
   ++cameraTask;state={l:-1};pose=null;tab='guide';shell();controls();publish();return
  }
  if(a==='vr'){
   if(!view)return notice('请等待模型载入')
   if(!navigator.xr||!isSecureContext)return vrHelp()
   try{await view.vr.enter()}catch(e){vrHelp(e.message)}return
  }
  if(!view||state.l<0)return
  if(a==='guide'||a==='quiz')return switchTab(a)
  if(canLook()){
   if(a==='resetCam')return resetCam()
   if(a==='zoomIn'||a==='zoomOut')return view.zoom(a==='zoomIn'?.79:1.27)
  }
  if(!editable())return notice('请先请求操作权')
  const {l,step,amount,sel,sub,only}=state
  if(a==='find')return startTask(1)
  if(a==='assemble')return startTask(3)
  if(a==='cycle')return choose(order[(order.indexOf(l)+1)%5],0)
  if(work()){
   const w=work()
   if(/^layer[0-7]$/.test(a))return startTask(3+Number(a.slice(-1)))
   if(w>=3){
    if(a==='peel'||a==='next')return startTask(w===10?3:w+1)
    if(a==='replaceLayer'||a==='prev')return startTask(Math.max(3,w-1))
   }else{
    if(/^guess[0-2]$/.test(a))return attempt(task().options[+a.slice(-1)].id)
    if(a==='hint')return update({hint:!state.hint},null,true)
    if((a==='advance'||a==='next')&&task().right)return w===1?startTask(2):switchTab('quiz')
    if(a==='prev'&&w===2)return startTask(1)
   }
   return
  }
  if(a==='next')return step===2?switchTab('quiz'):choose(l,step+1)
  if(a==='prev')return choose(l,Math.max(0,step-1))
  if(a==='explode')return spread(amount?0:100)
  if(a==='restore')return update({...fullState(l,step),quiz:state.quiz,choice:state.choice},wide())
  if(a==='roofs'){
   const hidden=coverOff()?[]:[...roofs]
   return update({only:'',hidden,mark:[],sel:'',sub:-1,cut:false,amount:0},view.project([0,4,-8.4],[.8,.95,1],40,1.34))
  }
  if(a==='cut'){
   const cut=!state.cut
   return update({cut,only:'',sel:'',sub:-1,mark:[],hidden:[],amount:0},cut?view.project([0,4.8,-8.75],[1,.09,.065],31,1.54):wide())
  }
  if(a==='showAll')return update({hidden:[],only:'',mark:[],sel:'',sub:-1,cut:false},wide(amount))
  if(a==='hide'&&sel)return visibility(sel)
  if(a==='deselect')return update({only:'',sel:'',sub:-1,amount:localBracket()?0:amount},only?wide(localBracket()?0:amount):null)
  if(a==='isolate'&&sel){
   const nextAmount=view.canSplit(sel,sub)?0:amount
   const to=only?(state.l===4&&state.hidden.length>=22?config(4,state.step).pose:wide(nextAmount)):view.fit(sel,sub,nextAmount)
   return update({only:only?'':sel,cut:false,mark:[],sel:only?'':sel,sub:only?-1:sub,amount:nextAmount},to)
  }
  if(/^answer[0-2]$/.test(a)){
   tab='quiz';state.quiz=true;state.choice=Number(a.slice(-1));complete();renderPanel();publish();return
  }
 }catch(e){
  if($('dialog').open&&$('roomError'))$('roomError').textContent=e.message
  else notice(e.message)
 }
}

function dialog(html,kind=''){
 const d=$('dialog')
 d.className=kind;set('dialogBody',html)
 if(!d.open)d.showModal()
}
const inviteLink=()=>(lanURLs[0]||location.origin+'/')+'#room='+status().room
const inviteCode=()=>/^#room=(\d{6})$/.exec(location.hash)?.[1]
function clearInvitation(){
 if(inviteCode()&&location.protocol!=='file:')history.replaceState(null,'',location.pathname)
}
function roomDialog(){
 menu='room'
 const {room,role,online}=status()
 if(!room){
  const code=inviteCode()
  const create=button('create','创建房间','UsersRound',code?'soft wide':'primary wide')
  const join='<form class="row" id="joinForm"><input aria-label="六位房间号" id="roomInput" autocomplete="off" inputmode="numeric" maxlength="6" placeholder="输入六位房间号"><button type="submit" class="'+(code?'primary':'soft')+'">加入房间</button></form>'
  dialog('<span class="kicker">两人同看一座模型</span><h2>'+(code?'同伴邀请你一起研习':'双人交互')+'</h2><p>创建者先操作，加入者可以跟随观看，也可以请求接手。'+(lan?'两台设备请连接同一个局域网。':'两人可在不同网络下访问。')+'</p>'+
    (code?join+'<p id="roomError"></p><hr>'+create:create+'<hr>'+join+'<p id="roomError"></p>')+'<p class="muted">房间限两人使用。请只把邀请链接发给你的同伴。</p>')
  if(code)$('roomInput').value=code
  $('joinForm').onsubmit=e=>{e.preventDefault();act('join')}
  return
 }
 dialog('<span class="kicker">双人交互　·　'+(role==='host'?'你正在操作':'你正在观看')+'</span><h2>'+(online?'两人已连接':'等待同伴加入')+'</h2>'+
  '<div class="between"><strong id="code">'+room+'</strong>'+button('copy','<span id="copyLabel">复制邀请链接</span>','Copy')+'</div>'+
  '<div class="devices"><span>自己 · '+friendly(device)+'</span><span>同伴 · '+(online?friendly(status().peerDevice):'未连接')+'</span></div>'+
  (!online?'<div id="inviteQR"></div>':'')+
  '<p>'+(online?'观看者可以自由观察或请求接手，操作者同意后交接。':'把邀请链接发给同伴。对方点开后选择“加入房间”，也可以从首页输入上方六位房号。')+'</p><p class="muted" id="address"></p>'+
  '<p class="muted">使用两台头显时，先加入同一房间，选好课程后分别点“进入 VR”。</p><hr><div class="row">'+button('leave','离开房间','LogOut')+button('close','返回研习','ArrowRight','primary fill')+'</div>')
 const localOnly=lan&&!lanURLs.length
 $('address').textContent=localOnly?'本机预览。请确认网络连接后重新打开房间面板。':[inviteLink(),...lanURLs.slice(1).map(x=>x+'#room='+room)].join('\n')
 if($('inviteQR')&&!localOnly&&window.roomQR)$('inviteQR').innerHTML=window.roomQR(inviteLink())
 if(localOnly&&pair.info)pair.info().then(showLAN).catch(()=>{})
}
function showLAN(d){
 const options=[...d.https,...d.urls].filter(url=>!/^https?:\/\/(?:127\.|localhost)/.test(url))
 if(!options.length)return
 lanURLs=options
 if(menu==='room'&&$('dialog').open&&status().room)roomDialog()
}
function helpDialog(){
 dialog('<h2>研习指南</h2><h3>从模型入手</h3><p>选择主题，再按右侧任务观察。左键拖动旋转，右键拖动平移，滚轮缩放。触屏用单指旋转，双指缩放和平移。</p>'+
 '<h3>拆开看，再装回</h3><p>拖动拆解滑杆分层。点选构件后按“单看”查看局部，按“放回”返回。构件列表可逐组隐藏和显示。纵剖沿两殿中轴切开，复原恢复整殿。</p>'+
 '<h3>实操练习</h3><p>每课有两道辨认题，直接点击模型作答，或选择构件名称。在「逐层拆装」里，从屋顶拆到台明，再逆向装回。双人学习时可以轮流操作。</p>'+
 '<h3>与同伴配合</h3><p>创建房间后，让同伴用同一服务地址和房号加入。观看者点“跟随中”切换为自由观察。点“请求操作”，对方同意后即可接手。</p>'+
 '<h3>资料与使用范围</h3><p class="muted">模型取自窦大夫祠献殿与正殿第三版，实景取自毕设照片。拆解距离、天沟细部和隐蔽搭接仅作教学示意，不能据此判定实际榫卯与受力。每课列有参考文献。</p>'+
 button('close','开始研习','ArrowRight','primary wide'))
}
function vrHelp(error){
 dialog('<h2>在头显中进入 VR</h2><p>请用支持沉浸式 WebXR 的头显浏览器打开本网站，并允许访问空间跟踪。普通电脑和手机可直接进行平面学习。</p><p>两人先加入同一房间，选择主题后，各自点“进入 VR”。跟随同步模型的朝向与大小，头部仍可独立转动。</p><p id="xrError" class="muted"></p>'+button('close','继续平面学习',null,'primary wide'))
 if(error)$('xrError').textContent=error
}
$('dialog').addEventListener('close',()=>{menu=''})
$('dialog').addEventListener('click',e=>{
 if(e.target===$('dialog')){
  const r=e.target.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
 }
})
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn||btn.disabled)return
 const {act:a,course:l,part:id,step,tab:t,vis}=btn.dataset
 if(a)return act(a)
 if(l!=null)return enter(+l)
 if(t&&parts.length)return switchTab(t)
 if(!editable()||!view||!course())return
 if(step!=null)return choose(state.l,+step)
 if(vis)return visibility(vis)
 if(id){
  const to=view.fit(id)
  update({sel:id,mark:[],sub:-1,only:'',hidden:state.hidden.filter(h=>h!==id),cut:false},to,true)
 }
})
$('spread').oninput=e=>{if(editable()&&view&&!work())spread(+e.target.value)}
document.addEventListener('keydown',e=>{
 if($('dialog').open||!view||state.l<0||e.target.matches('input,textarea'))return
 if(e.key==='Escape'&&editable())act('deselect')
 if(e.key==='ArrowRight'&&editable())act('next')
 if(e.key==='ArrowLeft'&&editable())act('prev')
 if(e.key.toLowerCase()==='r'&&canLook())act('resetCam')
})
document.addEventListener('fullscreenchange',()=>{
 all('[data-act=fullscreen]').forEach(b=>b.innerHTML=icon(document.fullscreenElement?'Minimize':'Maximize'))
})
set('subjects',order.map(l=>'<button data-course="'+l+'">'+title(l)+'</button>').join(''))
function valid(s,cam){
 if(!s||!Number.isInteger(s.l)||s.l< -1||s.l>4)return false
 if(s.l===-1)return true
 if(s.work!=null&&(!Number.isInteger(s.work)||s.work<0||s.work>10))return false
 if(s.page!=null&&!['guide','parts','quiz','work'].includes(s.page))return false
 const ok=id=>typeof id==='string'&&Object.hasOwn(lookup,id)
 return Number.isInteger(s.step)&&s.step>=0&&s.step<=2&&Number.isInteger(s.amount)&&s.amount>=0&&s.amount<=100
  &&[s.hidden,s.mark].every(a=>Array.isArray(a)&&a.length<=parts.length&&a.every(ok))
  &&(s.sel===''||ok(s.sel))&&(s.only===''||s.only===s.sel)
  &&Number.isInteger(s.sub)&&(s.sub===-1||(s.sub>=0&&s.sub<lookup[s.sel]?.objects.length))
  &&typeof s.cut==='boolean'&&typeof s.lesson==='boolean'&&typeof s.quiz==='boolean'&&[-1,0,1,2].includes(s.choice)
  &&Array.isArray(cam)&&cam.length===6&&cam.every(v=>Number.isFinite(v)&&Math.abs(v)<500)
}
let receiveId=0,forcePanel=false
pair.onState=async packet=>{
 const serial=++receiveId
 try{await prepare()}catch{notice('构件索引加载失败，请刷新重试');return}
 if(!valid(packet?.s,packet?.cam)||serial!==receiveId||!status().room)return
 const next=packet.s
 latest=packet.cam
 const change=next.l!==state.l||next.step!==state.step
 const targetPanel=next.work?'work':next.quiz?'quiz':next.page==='parts'?'parts':'guide'
 const reset=change||state.quiz!==next.quiz||peerPanel!==targetPanel||forcePanel||work()!==(next.work||0)
 const updateDOM=JSON.stringify(state)!==JSON.stringify(next)
 const fromHome=state.l<0
 peerPanel=targetPanel
 if(reset)tab=targetPanel
 forcePanel=false
 state=next
 if(next.l<0){
  if(view?.vr.active)try{await view.vr.exit()}catch{notice('请在头显中退出沉浸模式')}
  if(serial!==receiveId||!status().room)return
  pose=null;shell();controls();return
 }
 if(!view){shell();try{await initView()}catch{return};if(serial!==receiveId||!status().room)return}
 if(fromHome||updateDOM||!viewReady||reset){draw(reset);viewReady=true}
 if(follow||!viewer()||fromHome||!pose)move(latest,fromHome?0:change?470:82)
}
let viewReady=false
pair.onStatus=s=>{
 const changed=prevStatus.role!==s.role
 if(changed){follow=true;forcePanel=true}
 if(prevStatus.room&&prevStatus.room!==s.room){receiveId++;latest=null;peerPanel='';if(menu==='room'&&$('dialog').open)$('dialog').close()}
 if(s.role==='viewer'&&changed)notice('已跟随操作者，可请求接手')
 if(s.role==='host'&&prevStatus.role==='viewer')notice('已接手操作')
 if(s.online&&!prevStatus.online&&s.role==='host')notice('同伴已加入')
 if(s.pending&&s.role==='host'&&$('dialog').open)$('dialog').close()
 controls()
 if(course()&&parts.length)renderPanel()
 if(menu==='room'&&$('dialog').open&&s.room)roomDialog()
 prevStatus=s
}
pair.onNotice=notice
home();shell();controls()
function openSharedLesson(){
 if(github){
  if(inviteCode())location.replace(cloud+'#room='+inviteCode())
  return
 }
 const duo=/^#duo(?:-([0-4])(?:-([0-2])-(10|[0-9]))?)?$/.exec(location.hash)
 if(duo){
  history.replaceState(null,'',location.pathname)
  if(duo[1]!==undefined&&editable()){
   const l=Number(duo[1])
   enter(l).then(()=>{
    if(view&&editable()&&state.l===l){
     if(+duo[2])choose(l,+duo[2],true)
     if(+duo[3])startTask(+duo[3])
    }
   })
  }
  roomDialog()
  return
 }
 if(inviteCode()&&!status().room)roomDialog()
 else pair.resume()
}
openSharedLesson()
if(lan&&pair.info)pair.info().then(showLAN).catch(()=>{})
window.addEventListener('hashchange',openSharedLesson)
prepare().catch(()=>{})


