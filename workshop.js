// A course can be studied by identifying parts or peeling back seven layers.
// The order is chosen for visibility and does not prescribe construction work.
export const stages=[
 ['瓦顶与交接',['roof','zRoof','gutter'],'先看两道屋脊和中间的天沟，再移开瓦顶，观察下面的椽子。'],
 ['檐椽与飞椽',['rafter','zRafter'],'近看密排的椽子如何顺着屋坡伸向檐口。与下方的檩对照，看看两者的方向。'],
 ['两殿梁架',['beam','zBeam','link'],'沿屋脊方向找檩，再看横跨在下方的梁。移开这些构件，就能俯看献殿藻井。'],
 ['藻井与承托',['c0','c1','c2','c3','c4','c5'],'由外向内数两层方井和三层八角井，注意四角斜跨的大抹角梁。'],
 ['斗栱铺作',['bracket','angle','joint','front','porch','zBracket'],'先看献殿檐下，再看两殿交接处。比较柱间和转角处铺作出挑的方向。'],
 ['额枋与围护',['tie','sharedTie','zTie','zWall','deco'],'先辨认两根柱头之间的额枋。这一步一并移开墙、门窗和陈设，便于观察柱网。'],
 ['两殿柱网',['post','shared','zPost'],'献殿后角与正殿前廊共用一对柱子。转到侧面观察它们与前柱的相对位置。'],
 ['台明与踏步',['base'],'现在只剩下台明与踏步。试着逆向装回柱网、额枋和上面的各组构件。']
]
const options=[
 [['roof','gutter','zRoof'],['shared','zPost','post']],
 [['zRoof','gutter','roof'],['gutter','zRoof','roof']],
 [['post','bracket','tie'],['c0','c1','angle']],
 [['angle','bracket','tie'],['bracket','tie','angle']],
 [['c2','c1','c3'],['c4','c2','c3']]
]
export function activity(s,parts){
 const n=s.work||0
 if(n===0)return null
 if(n>=3){
  const [name,groups,text]=stages[n-3]
  return {kind:'layers',index:n-3,name,groups,text,count:stages.length}
 }
 const q=window.PRACTICE[s.l][n-1]
 const right=q.answers.includes(s.sel)
 const choice=parts[s.sel]?.name||''
 const text=right?q.explain:(choice?'选中了「'+choice+'」，再观察一下。':'')+(s.hint?q.hint:!choice?'在模型上点选构件，或从下方选择一组。':'')
 return {kind:'find',index:n-1,question:q.question,options:options[s.l][n-1].map(id=>({id,name:parts[id].name})),choice,text,right,hint:s.hint}
}
export function stepScene(l,n,view,all){
 if(n>=3){
  const hidden=stages.slice(0,n-3).flatMap(stage=>stage[1])
  const center=[0,n===10?0:n>=8?2:3.65,-8.6]
  return {hidden,amount:0,pose:view.project(center,[1,n>=8?.84:.53,.72],n>=8?36:42,1.36)}
 }
 const front=['base','shared','sharedTie','post','tie','bracket','angle','joint']
 const core=['post','tie','shared','sharedTie','zPost','zTie','base']
 const plans=[
  n===1?[[0,6.2,-7.1],[.1,1,.12],14]:[[0,2.4,-7],[.7,.55,1],26,core],
  [[0,4,-8.7],[1,.5,.55],41],
  n===1?[[0,3.8,0],[.23,.08,1],16,front]:[[0,4.9,-3.7],[.15,1,.3],20,[...front,'c0','c1','c2','c3','c4','c5']],
  [[0,4.55,0],[.12,-.14,1],15,front],
  [[0,6,-3.72],[.49,-.27,1],14.5,['c1','c2','c3','c4','c5']]
 ]
 const [center,dir,dist,visible]=plans[l]
 return {hidden:visible?all.filter(id=>!visible.includes(id)):[],amount:l===4?86:0,pose:view.project(center,dir,dist,l===4?1.04:1.35)}
}
export const details={
 base:'沿南边的台阶看上去，台明托起整个殿身。柱子下方能看到柱础。',
 shared:'这对柱子既处在献殿后角，也处在正殿前廊中央一间的两端。',
 sharedTie:'这根横材跨在共柱之间，从献殿看是后额，从正殿看是前廊明间的前额。',
 post:'献殿前檐的两根角柱与后方共柱围成一间。下看柱础，上看转角铺作。',
 tie:'横跨在献殿柱头之间。前檐额枋的上边可见三朵补间铺作。',
 bracket:'献殿前檐有三朵补间铺作。选中其中一朵，点「单看」再拆解，可观察斗、栱和昂的层次。',
 angle:'转角铺作从角柱上向两面伸出，另有沿夹角中线斜出的斜栱。',
 joint:'沿两殿共柱向上看，可见交接处兼顾不同方向的铺作。',
 beam:'顺着献殿正脊的方向找脊槫，再往坡下找檩槫。它们与横向的梁共同形成屋架。',
 rafter:'檐椽顺坡排布，飞椽继续向檐外伸出。注意翼角处排列方向的变化。',
 roof:'看山面三角形山花的下方，另一片侧坡延伸到侧檐，这是歇山顶的辨认要点。',
 gutter:'两片屋坡落向同一处低点。天沟用来指示相接位置，模型未复原真实断面。',
 zPost:'从前廊向后依次观察前壁、内柱和后檐柱列。内柱位置仍待核实。',
 zTie:'沿正殿前檐横向寻找额枋，再与共柱间的额枋比较位置。',
 porch:'沿正殿前廊观察柱顶与柱间的铺作，向中间找与献殿相接的部分。',
 front:'正殿前壁上方另有一列铺作。转到侧面，可辨认其与前廊铺作的间隔。',
 zBracket:'沿正殿后檐和内柱向上观察，比较柱顶承托的组合。',
 link:'从前廊望向前壁，观察横向联系的枋与沿进深连接的搭牵。',
 zBeam:'在正殿内部观察主梁和沿屋脊方向布置的檩槫，再对照献殿的屋架。',
 zRafter:'正殿椽子分布在前、后两坡，檐口外侧可见飞椽。',
 zRoof:'正殿前后两坡越过山墙悬挑，山面下方没有献殿那样的侧坡。',
 zWall:'沿正殿山墙向上看屋顶悬出的部分，再转到正面辨认门窗与柱列。',
 deco:'观察题额、楹联和碑石的位置，把这些陈设与柱、枋等木构件区分开。',
 c0:'四角斜跨的大抹角梁与转角铺作、垂莲柱相连，围住藻井外围。',
 c1:'最外圈、最下方的第一层方井，四边排列着小斗栱。',
 c2:'第二层仍呈方形，四边有天宫楼阁。每面中央三间升高。',
 c3:'第三层开始转为八角，斜枋外留下三角形角蝉。',
 c4:'第四层八角井进一步向中心收拢。每边两角之间可数出四朵正身铺作。',
 c5:'第五层最靠近井心，每边两角之间有三朵正身铺作，圆孔在上方背板。'
}

