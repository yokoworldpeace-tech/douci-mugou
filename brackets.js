// 来自《窦大夫祠·献殿与正殿_03》的原始网格。每个区间为 [相对结束面号（不含）, 教学组号]。
// 先按原模型连通形体辨认构件，再将斗身、斗耳等合成完整的斗，与相应的栱、昂同组。
// 1 栌斗，2 首层栱与头昂，3 次层栱与二昂，4 上部栱及承托，5 顶部构件。
// 转角的正向、侧向和斜向构件随对应组一起移动。五组供观察，不表示实际装配顺序或铺作等级。
const plans={
 bracket:[
  [108,1],[428,2],[748,3],[892,2],[1340,3],[1788,4],[2092,5],[2104,4],[2116,5],
  [2264,2],[2452,3],[2560,2],[2880,3],[3200,4],[3308,3],[3696,4],[3740,5],[3752,4]
 ],
 angle:[
  [108,1],[412,2],[716,3],[832,2],[956,3],[1064,2],[1384,3],[1704,4],[1812,3],[2168,4],
  [2212,5],[2224,4],[2528,2],[2832,3],[2948,2],[3072,3],[3180,2],[3500,3],[3820,4],[3928,3],
  [4284,4],[4328,5],[4340,4],[4456,2],[4580,3],[4688,2],[4796,3],[4820,4],[5052,3],[5076,4],
  [5112,5],[5124,4],[5160,5],[5172,4],[5208,5],[5220,4],[5232,3],[5256,4],[5372,2],[5496,3],
  [5604,2],[5712,3],[5736,4],[5968,3],[5992,4],[6028,5],[6040,4],[6076,5],[6088,4],[6124,5],
  [6136,4],[6148,3],[6172,4],[6396,2],[6764,3],[6928,4],[6952,5],[7208,3],[7464,4],[7720,5]
 ]
}
const allowed={bracket:[0,1,2,4,5,6,8,9,10],angle:[0,1]}

function indexGroup(mesh,part){
 const geo=mesh.geometry,attr=geo.attributes.position,index=geo.index.array
 const id=part.id,plan=plans[id],owner=new Int16Array(attr.count)
 const pieces=new Map(),offsets=new Int8Array(attr.count)
 const baseline=new Float32Array(attr.count)
 if(attr.itemSize!==3||attr.isInterleavedBufferAttribute)throw Error('铺作顶点格式不一致')
 if(!geo.boundingSphere)geo.computeBoundingSphere()
 if(!geo.boundingBox)geo.computeBoundingBox()
 const box=geo.boundingBox.clone(),sphere=geo.boundingSphere.clone()
 for(let i=0;i<attr.count;i++)baseline[i]=attr.getY(i)
 for(const [sub,obj] of part.objects.entries()){
  const active=allowed[id].includes(sub)
  const runs=active?plan:[[obj.count,3]]
  if(obj.count!==runs[runs.length-1][0])throw Error('单朵铺作面数与第三版模型不一致')
  let lo=Infinity,hi=-1,start=obj.start*3
  for(const [end,tier] of runs){
   const stop=(obj.start+end)*3,code=(sub+1)*8+tier
   for(let k=start;k<stop;k++){
    const v=index[k]
    if(v==null||v>=attr.count||owner[v]&&owner[v]!==code)throw Error('铺作分层存在共享顶点')
    owner[v]=code
    offsets[v]=tier-3
    if(v<lo)lo=v
    if(v>hi)hi=v
   }
   start=stop
  }
  if(active){
   const centers=Array.from({length:5},()=>[0,0,0,0])
   for(let i=lo;i<=hi;i++){
    const t=centers[offsets[i]+2]
    t[0]+=attr.getX(i);t[1]+=baseline[i];t[2]+=attr.getZ(i);t[3]++
   }
   pieces.set(sub,{lo,hi,centers:centers.map(p=>p.slice(0,3).map(x=>x/p[3]))})
  }
 }
 // The exporter packs each source object contiguously. Verify that before updating a range in-place.
 for(const [sub,{lo,hi}] of pieces){
  for(let i=lo;i<=hi;i++)if((owner[i]>>3)!==sub+1)throw Error('铺作顶点顺序与第三版模型不一致')
 }
 function move(sub,f){
  const {lo,hi}=pieces.get(sub)
  // Absolute offsets avoid drift, including after many cycles or a mid-animation reversal.
  const delta=.4*f
  for(let i=lo;i<=hi;i++)attr.array[3*i+1]=baseline[i]+offsets[i]*delta
  attr.addUpdateRange(lo*3,(hi-lo+1)*3)
  attr.needsUpdate=true
  // Conservative bounds avoid scanning the whole eaves mesh each VR frame.
  const lift=f>0 ? .8*f+1e-6 : 0
  geo.boundingBox.copy(box)
  geo.boundingBox.min.y-=lift;geo.boundingBox.max.y+=lift
  geo.boundingSphere.copy(sphere);geo.boundingSphere.radius+=lift
 }
 return {move,pieces}
}

export async function makeBrackets(meshes,parts){
 const entries=new Map()
 for(const id of Object.keys(plans)){
  const part=parts.find(p=>p.id===id)
  if(part&&meshes[id])entries.set(id,indexGroup(meshes[id],part))
 }
 let last=null,which=-1,prev=0
 const supported=(id,sub)=>entries.get(id)?.pieces.has(sub)===true
 function apply(id,sub,f){
  const value=Number.isFinite(f)?Math.min(1,Math.max(0,f)):0
  const now=value&&supported(id,sub)?entries.get(id):null
  if(last&&(last!==now||sub!==which))last.move(which,0)
  if(now&&(last!==now||which!==sub||value!==prev))now.move(sub,value)
  last=now;which=sub;prev=value
 }
 const centers=(id,sub)=>entries.get(id)?.pieces.get(sub)?.centers
 return {apply,supported,centers}
}
