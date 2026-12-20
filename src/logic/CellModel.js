import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {physicalCell,netColor,connected} from './layout.js'

// Batches by material and geometry keep the whole cell under ~20 draw calls.
// M1 follows local contacts, M2 runs orthogonally. Layer separation stretches
// studs and vias, retaining the exact switch net labels through the animation.
export function buildCell(ctx,initial) {
  const {root,frame,label}=ctx
  const cell=physicalCell(initial.r)
  const {width:w,depth:d}=cell
  const span=Math.max(w*.75,d*1.08)
  const aspect=Math.max(.5,ctx.size.aspect)
  const distance=span*Math.max(1,1.46/aspect)
  frame([distance*.59,distance*1.41,distance*1.55],[0,-.22,0],32)
  ctx.fx.exposure=.78
  ctx.fx.aperture=.8
  ctx.floor.position.y=-1.04
  ctx.controls.autoRotateSpeed=.74
  const cube=new T.BoxGeometry()
  const soft=new RoundedBoxGeometry(1,1,1,2,.064)
  const stud=new T.CylinderGeometry(.5,.5,1,16)
  const batches=new Map()
  const mats={
    silicon:new T.MeshStandardMaterial({roughness:.34,metalness:.42}),
    cap:new T.MeshStandardMaterial({roughness:.25,metalness:.69}),
    oxide:new T.MeshPhysicalMaterial({roughness:.17,metalness:.07,clearcoat:.86,transparent:true,opacity:.80}),
    contact:new T.MeshStandardMaterial({roughness:.34,metalness:.78}),
    trace:new T.MeshStandardMaterial({roughness:.32,metalness:.75}),
    accent:new T.MeshStandardMaterial({roughness:.36,metalness:.28}),
    light:new T.MeshBasicMaterial({toneMapped:false})
  }
  // Dynamic descriptors map an exploded separation e to y, height and color.
  function box(mat,kind,x,y,z,sx,sy,sz,color,pick=null,layer=0,stretch=0,level=0){
    const key=mat+'-'+kind+'-'+level
    if(!batches.has(key))batches.set(key,{mat:mats[mat],geo:kind==='stud'?stud:kind==='soft'?soft:cube,items:[],level})
    batches.get(key).items.push({x,y,z,sx,sy,sz,color,pick,layer,stretch})
  }
  box('silicon','soft',0,-.50,0,w,1,d,'#233447')
  box('cap','soft',0,-.47,0,w+.05,.076,d+.05,'#8e9aa5')
  box('silicon','soft',0,-.04,0,w+.02,.128,d+.02,'#344b65')
  for(const side of [-1,1]) {
    box('silicon','soft',0,.041,side*cell.rowZ,w-.41,.092,2.28,side===-1?'#594754':'#284d68')
    box('trace','soft',0,-.14,side*(d/2+.013),w-.56,.045,.026,'#a78668')
    for(let tick=0;tick<Math.floor(w/.36)-2;tick++) {
      box('contact','box',-w/2+.5+.36*tick,-.30,side*(d/2+.013),.061,tick%5?.08:.17,.027,'#607c95')
    }
  }
  for(const a of cell.devices) {
    const pick={device:a.id}, isP=a.type==='p'
    const {x,z}=a
    const active=(s,d)=>d.on?isP?'#ffcb94':'#70dded':isP?'#92694b':'#456b86'
    box('silicon','soft',x,.125,z,2.56,.17,1.78,isP?'#744d49':'#355d80',pick)
    box('silicon','soft',x,.216,z,2.16,.101,1.35,isP?'#a86852':'#477ea7',pick)
    for(const k of [-1,1]) {
      box('cap','soft',x+k*.72,.298,z,.745,.158,1.21,isP?'#db8b64':'#6ba1cf',pick)
      box('contact','soft',x+k*.72,.398,z,.477,.06,.96,'#c6c5be',pick)
      for(const j of [-1,1])box('contact','stud',x+k*.72,.52,z+j*.30,.19,.24,.19,'#d8c7a9',pick)
      box('trace','soft',x+k*.72,.656,z,.371,.102,.986,'#d1aa82',pick)
    }
    // Inversion channel indicator, thin dielectric, side spacers and gate.
    box('light','soft',x,.283,z,.69,.086,1.55,active,pick)
    box('oxide','soft',x,.361,z,.612,.095,1.68,'#a8eaf0',pick)
    for(const k of [-1,1])box('oxide','soft',x+k*.288,.524,z,.114,.326,1.5,'#97bad7',pick)
    box('cap','soft',x,.566,z,.444,.324,1.65,(s,v)=>v.on?'#e0b578':'#8398a9',pick)
    box('contact','soft',x,.736,z,.286,.044,1.47,'#dac9b0',pick)
    box('light','soft',x,.769,z,.084,.022,.62,(s,v)=>v.active?'#a6eae3':v.on?'#9a9f97':'#374151',pick)
    for(const k of [-1,1]){
      box('accent','soft',x,.193,z+k*.97,2.46,.08,.079,(s,v)=>s.selected===v.id?'#d3f6ff':isP?'#aa7759':'#4e7096',pick)
    }
  }
  const pinColor=(s,v,pin,net)=>s.selected===v.id?'#ffe2ad':v.active?netColor(net,s.r):'#b38a65'
  for(const p of cell.contacts) {
    const pick={device:p.id}
    const y0=p.pin==='gate'?.756:.704
    const get=(s,v)=>pinColor(s,v,p.pin,p.net)
    box('contact','stud',p.x,(.98+y0)/2,p.z,.151,.98-y0,.151,'#d8cfbc',pick,.45,.90,1)
    box('trace','soft',p.x,.993,(p.z+p.toZ)/2,.176,.088,Math.abs(p.z-p.toZ)+.182,get,pick,.9,0,1)
    box('contact','stud',p.x,1.145,p.toZ,.146,.26,.146,'#c4d8e7',pick,1.27,.74,2)
    box('accent','soft',p.x,1.408,p.toZ,.145,.032,.145,'#dcd5ca',pick,1.64,0,2)
  }
  const tags=[]
  for(const bus of cell.tracks) {
    const c=(s)=>s.linked.includes(bus.net)?'#f0cc8a':netColor(bus.net,s.r)
    const pick=bus.net in initial.r.inputs?{input:bus.net}:null
    box('trace','soft',(bus.x1+bus.x0)/2,1.33,bus.z,bus.x1-bus.x0,.139,bus.isRail?.35:.216,c,pick,1.64,0,2)
    if(bus.isRail || pick || bus.net==='Y') {
      const x=bus.net==='Y'||bus.isRail?bus.x1:bus.x0
      box('cap','soft',x,1.325,bus.z,.40,.18,.364,'#c19367',pick,1.64,0,2)
      box('light','soft',x,1.423,bus.z,.26,.035,.245,c,pick,1.64,0,2)
      if(bus.isRail||bus.net==='Y'||bus.net==='A') {
        const tag=label(bus.net,[x,1.8,bus.z],{color:netColor(bus.net,initial.r),size:12})
        tags.push({tag,net:bus.net})
      }
    }
  }
  const selected=label('P1',[0,1,0],{color:'#deedf8',size:13})
  const tmp=new T.Object3D(),color=new T.Color()
  for(const batch of batches.values()) {
    const m=batch.mesh=new T.InstancedMesh(batch.geo,batch.mat,batch.items.length)
    m.castShadow=true
    m.receiveShadow=true
    if(batch.items.some(o=>o.pick))m.userData.pick=batch.items.map(o=>o.pick)
    m.frustumCulled=false
    root.add(m)
  }
  let applied=null, separation=initial.explode, orbit=true
  function update(s,time,dt) {
    const motion=ctx.motion && s.cinematic && orbit && !ctx.paused
    ctx.controls.autoRotate=motion
    const target=motion?.48+.4*Math.sin(time*.42):s.explode
    if(s!==applied || Math.abs(separation-target)>.001) {
      separation=T.MathUtils.damp(separation,target,9,dt||1/60)
      const state={...s,linked:connected(s.r,s.selected)}
      const dict=Object.fromEntries(s.r.devices.map(v=>[v.id,v]))
      for(const b of batches.values()){
        const m=b.mesh
        m.visible=b.level<=s.layers
        for(const [i,o] of b.items.entries()){
          tmp.position.set(o.x,o.y+o.layer*separation,o.z)
          tmp.scale.set(o.sx,o.sy+o.stretch*separation,o.sz)
          tmp.updateMatrix()
          m.setMatrixAt(i,tmp.matrix)
          const col=typeof o.color==='function'?o.color(state,dict[o.pick?.device]):o.color
          m.setColorAt(i,color.set(col))
        }
        m.instanceMatrix.needsUpdate=true
        m.instanceColor.needsUpdate=true
        m.computeBoundingSphere()
      }
      for(const {tag,net} of tags){
        tag.position.y=1.86+1.64*separation
        tag.visible=s.labels&&s.layers===2
        tag.element.textContent=net+' · '+s.r.nodes[net]
        tag.element.style.color=netColor(net,s.r)
      }
      const a=cell.devices.find(v=>v.id===s.selected)
      selected.visible=s.labels&&!!a
      if(a){
        selected.position.set(a.x,1.25,a.z+a.side*1.3)
        const d=dict[a.id]
        selected.element.textContent=d.id+' · '+d.gate+' = '+s.r.nodes[d.gate]
        if(applied && s.focus!==applied.focus && s.focus) {
          orbit=false
          ctx.fly([a.x+2.35,3.04,a.z+a.side*4.2],[a.x,.61,a.z],.86,34)
        }
      }
      applied=s
    }
  }
  update(initial,0,1)
  return {update,interrupt(){orbit=false},pick(hit,s){
    const p=hit.object.userData.pick?.[hit.instanceId]
    if(p?.device)s.onDevice(p.device)
    if(p?.input)s.onInput(p.input)
  }}
}

