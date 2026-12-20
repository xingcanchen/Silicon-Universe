import * as T from 'three';
import {carrier,silicon} from './package.js';
import {interconnect,tracePath,yMetal} from './interconnect.js';
import {coord,PITCH} from './layout.js';
import {distances,zoomAspect,scaleAt,nearestCell,approachWeight} from './scale.js';
import {plate,group,pbr,instances,lit,clamp,ease,mix,mesh,wire} from '../gfx/parts.js';
import {createMos} from '../physics/mosGeometry.js';

function detailInverter(parent){
 const local=group(parent),n=createMos({kind:'planar',type:'n',compact:true}),p=createMos({kind:'planar',type:'p',compact:true});
 local.add(n.root,p.root);n.root.position.z=2.39;p.root.position.z=-2.39;
 const gold=pbr(0xd9a070,.83,.27),hi=lit(0x64e3e1,1.5),oxide=pbr(0x285277,.45,.37);
 plate(local,oxide,[9.5,.36,9.04],[0,-2.03,0],.14);
 for(const s of [-1,1]){
  plate(local,gold,[8.94,.3,.44],[0,2.6,s*4.47],.05);
  plate(local,gold,[.33,1,.32],[-2.6,2.15,s*2.39],.04);
  plate(local,gold,[.33,.29,2.15],[-2.6,2.6,s*3.4],.045);
  plate(local,gold,[.32,1.08,.32],[2.6,2.08,s*2.39],.04);
  plate(local,gold,[.31,.86,.31],[0,2.22,s*2.39],.04);
 }
 const gate=plate(local,hi,[.38,.27,5.08],[0,2.61,0],.04);gate.userData.pick='toggle';
 const input=plate(local,hi,[4.69,.27,.31],[-2.23,2.61,0],.04);input.userData.pick='toggle';
 const vout=lit(0xffb862,1.45);
 plate(local,vout,[.32,.27,5.1],[2.6,2.61,0],.04);
 plate(local,vout,[2.15,.27,.33],[3.52,2.61,0],.04);
 return {local,refresh(c,A,time){
  const [x,z]=coord(c.x,c.z);local.position.set(x,.163,z);
  const w=.0096;
  local.scale.set(w*(1+(c.w-1)*.24),w,w);
  n.update({on:!!A},time);p.update({on:!A},time);
  hi.color.set(A?0x65eadd:0x46617c);vout.color.set(A?0x4b6480:0xffca78);
 }}
}
function heatScale(v,out){const a=clamp(v/1.35);return out.set(0x173c87).lerp(new T.Color(0x42d4d5),clamp(a*2.1)).lerp(new T.Color(0xffbb54),clamp((a-.45)*4)).lerp(new T.Color(0xff4350),clamp((a-.71)*3.5))}
const V=(a,b,c)=>new T.Vector3(a,b,c);
const pointAt=(x,z,y=.16)=>{const [u,v]=coord(x,z);return V(u,y,v)};
export {distances};
export function chipScene(ctx,initial){
 const {root,camera,controls,renderer,frame,label,fx,floor,key,rim,scene}=ctx;
 const d=initial.d;
 const pkg=carrier(root),chip=silicon(root,d),stack=interconnect(root,d),trace=tracePath(root,d),unit=detailInverter(root);
 const cells=chip.cells;cells.userData.pick='cell';pkg.io.userData.pick='io';
 for(const b of chip.banks){b.cover.userData.pick='bank';b.body.userData.pick='bank';b.cover.userData.bank=b.b.id;b.body.userData.bank=b.b.id}
 scene.environmentIntensity=.76;key.intensity=1.43;rim.intensity=1.8;
 floor.position.y=-3.55;fx.glow=.118;fx.aperture=1.12;fx.exposure=.94;
 const heat=instances(root,new T.MeshBasicMaterial({color:0xffffff,opacity:.81,transparent:true,depthWrite:false}),initial.heat.bins.map(b=>{const [x,z]=coord(b.x,b.z);return [x,.235,z,PITCH*7.93,.052,PITCH*7.93,0xffffff]}));
 heat.userData.pick='bin';
 const hotMaterial=lit(0xcbe9ff,1.28),hot=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(.836,.062,.836)),hotMaterial);root.add(hot);
 const selected=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),lit(0x9ceeff,2.1));root.add(selected);
 const labels=[...Array.from({length:7},(_,i)=>label('M'+(i+1),[0,0,0],{color:i%2?'#9dcff9':'#f5c395'}))];
 const anchor=label('',[0,0,0],{color:'#9fe3ff'}),target=label('',[0,0,0],{color:'#f7c894'});
 const tags=d.blocks.filter(b=>[0,4,7,10,12,16,20].includes(b.id)).map(b=>({tag:label(b.name,[0,0,0]),b}));
 const planes=[new T.Plane(V(0,0,-1),0)];
 const darkFrame=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(11.13,1,.02)),lit(0x82d5ff,1.12));root.add(darkFrame);
 const binCol=new T.Color();
 let prevHeat=null,transition,oldState='',lastZoom=-1,amount=initial.explode,interrupted=false,lastAuto=false;
 let landing=null,previousDistance=Infinity;
 controls.minDistance=.065;controls.maxDistance=60;controls.maxPolarAngle=2.68;controls.enablePan=true;controls.zoomSpeed=1.7;
 function locate(s){
  const c=d.cells[s.cell],level=s.level;
  const aim=level>=2?pointAt(c.x,c.z,level>=3?.172:.124):V(0,s.view==='section'?.8:s.explode*.68-.28,0);
  if(level===4)aim.z+=.0225;
  const dir=(s.view==='section'&&level<2?V(.17,.14,1):s.view==='heat'&&level<2?V(0,1,.002):level>=2?V(.53,1,.82):V(.91,1.09,1.25)).normalize();
  const aspect=zoomAspect(ctx.size.aspect);
  const dist=(s.view==='section'&&level<2?20.4:distances[level]+(level<2?s.explode*3:0))/aspect;
  if(s.view==='section'&&level<2)aim.y=1;
  const pos=aim.clone().addScaledVector(dir,dist);
  return {pos,aim,dir,dist}
 }
 function jump(s,now=false){
  landing=null;
  const goal=locate(s);
  if(now||!ctx.motion){frame(goal.pos.toArray(),goal.aim.toArray(),34);transition=null;return}
  const start=camera.position.clone().sub(controls.target),dist=start.length();
  transition={...goal,from:controls.target.clone(),start:start.normalize(),d0:dist,t:0,dur:clamp(.66+Math.abs(Math.log(goal.dist/dist))*.18,.58,1.95)}
 }
 function approach(dt){
  if(!transition)return;
  const q=transition;const f=ease((q.t+=dt)/q.dur);
  const dist=Math.exp(mix(Math.log(q.d0),Math.log(q.dist),f));
  const frac=q.dist<q.d0?1-(1-f)**3:f**3;
  controls.target.lerpVectors(q.from,q.aim,frac);
  camera.position.lerpVectors(q.start,q.dir,f).normalize().multiplyScalar(dist).add(controls.target);
  if(f>=1)transition=null
 }
 function mark(el,label,pos,enabled){
  el.visible=!!enabled;if(!enabled)return;
  el.position.copy(pos);
  if(el.element.textContent!==label)el.element.textContent=label
 }
 jump(initial,true);
 return {
  settling(){return !!transition&&!ctx.lab.cinematic},
  reset(s){interrupted=false;jump(s)},interrupt(s){transition=null;interrupted=true;if(s.auto)s.change({auto:false})},
  pick(hit,s){
    const {pick,ids,bank}=hit.object.userData,id=hit.instanceId;
    if(pick==='cell')s.change({level:Math.max(2,Math.min(s.level,3)),cell:id,auto:false,view:'placement',bank:-1});
    if(pick==='net'){const net=d.nets[ids[id]];s.change({net:net.id,cell:net.source,view:'route',auto:false,pg:false,clock:false,bank:-1})}
    if(pick==='bin')s.change({bin:id});
    if(pick==='bank')s.change({bank});
    if(pick==='toggle')s.change({A:1-s.A});
    if(pick==='io')s.change({bank:-2});
  },
  update(s,time,dt){
   if(s.auto&&!lastAuto)interrupted=false;
   lastAuto=s.auto;
   const designKey=[s.level,s.level>1?s.cell:0,s.view==='section',s.view==='heat',s.focusKey].join('.');
   if(oldState&&oldState!==designKey){interrupted=false;jump(s)}
   oldState=designKey;
   const auto=s.auto&&!interrupted;
   if(auto&&!ctx.paused&&s.level<2&&s.view!=='section'){
    controls.autoRotate=true;controls.autoRotateSpeed=.75;
   }else controls.autoRotate=false;
   amount=ctx.motion&&!(ctx.paused&&!ctx.lab.cinematic)?mix(amount,s.explode,1-Math.exp(-dt*6.8)):s.explode;
   if(Math.abs(amount-s.explode)<.0005)amount=s.explode;
   approach(ctx.paused&&!ctx.lab.cinematic?1/60:dt);
   const dist=camera.position.distanceTo(controls.target);
   const level=scaleAt(dist,ctx.size.aspect,amount);
   const close=level>=2,inside=level>=3,section=s.view==='section'&&!close;
   if(!transition&&lastZoom!==level){lastZoom=level;s.onLevel(level)}
   const distance=dist*zoomAspect(ctx.size.aspect);
   // Move the eye and orbit centre together, preserving the user's angle and dolly.
   // This matters when the initial ray hits a macro or the space between two rows.
   if(!close||transition||s.level>=2)landing=null;
   else if(interrupted&&Math.abs(previousDistance-distance)>1e-5){
    const origin=controls.target;
    if(!landing||origin.distanceTo(landing.last)>.042){
     const id=nearestCell(d.cells,origin.x,origin.z);
     const cell=d.cells[id];
     landing={from:origin.clone(),to:pointAt(cell.x,cell.z,.172),last:origin.clone()};
     if(id!==s.cell)s.change({cell:id});
    }
    const goal=landing.from.clone().lerp(landing.to,approachWeight(distance));
    goal.z+=.0225*clamp((.29-distance)/.125);
    camera.position.add(goal).sub(origin);origin.copy(goal);landing.last.copy(goal)
   }
   previousDistance=distance;
   const near=Math.max(.00024,dist*.0025);
   if(Math.abs(camera.near-near)>near*.05){camera.near=near;camera.far=Math.max(3,dist+50);camera.updateProjectionMatrix()}
   scene.environmentRotation.y=-.42+(ctx.motion?.19*Math.sin(time*.2):0);
   pkg.explode(amount);
   pkg.base.visible=!inside;pkg.mount.visible=!inside;
   chip.l2.visible=close;chip.fin.visible=dist<20;chip.tops.visible=dist<23;
   chip.cells.castShadow=dist<22&&dist>1.2;
   stack.update(amount,s.layer,s.view,s.pg,s.clock,close&&(!['route'].includes(s.view)||inside));
   trace.group.visible=s.view==='route'&&!inside;
   if(trace.group.visible)trace.update(s.net,amount,time,s.layer);
   heat.visible=s.view==='heat'&&!close;hot.visible=heat.visible;
   if(heat.visible&&s.heat!==prevHeat){
     prevHeat=s.heat;
     for(const b of s.heat.bins)heat.setColorAt(b.id,heatScale(b.ratio,binCol));
     heat.instanceColor.needsUpdate=true
   }
   if(heat.visible){const b=s.heat.bins[s.bin];hot.position.copy(pointAt(b.x,b.z,.244))}
   darkFrame.visible=section;
   if(section){
    planes[0].constant=s.cut;renderer.clippingPlanes=planes;
    darkFrame.scale.y=1.72+yMetal(6,amount);darkFrame.position.set(0,(yMetal(6,amount)-1.72)*.5,s.cut-.012)
   }else if(renderer.clippingPlanes.length)renderer.clippingPlanes=[];
   const c=d.cells[s.cell],pos=pointAt(c.x,c.z);
   unit.local.visible=inside;
   if(inside)unit.refresh(c,s.A,time);
   selected.visible=(close&&!inside)||(s.view==='placement'&&!inside);
   selected.position.copy(pos);selected.scale.set(c.w*PITCH,.093,PITCH);
   const show=s.tags;
   tags.forEach(({b,tag})=>mark(tag,b.name,pointAt(b.cx,b.cz,.57),show&&!close&&s.view==='placement'));
   labels.forEach((label,i)=>{
    const m=i+1;
    const present=m<5?stack.signal.visible&&(s.layer===0||s.layer===m):m<7?stack.power.visible:stack.clock.visible;
    mark(label,(m===7?'CLK':'M'+m),V(-5.39,yMetal(m,amount)+(m-1)*.31-.3,section?s.cut-.04:3.93),show&&present&&!close&&amount>.23)
   });
   let one='',two='',a=pos,b=pos;
   if(inside){
    one='PMOS · '+(s.A?'OFF':'ON');two='NMOS · '+(s.A?'ON':'OFF');
    const span=Math.min(.046,.156*dist);
    a=pos.clone().add(V(-span,.032,-.022));b=pos.clone().add(V(span,.032,.022));
   }else if(close){
    one=c.name+' · U'+c.id;a=pos.clone().add(V(0,.17,0))
   }else if(s.view==='route'){
    const n=d.nets[s.net],p=d.cells[n.source],q=d.cells[n.sink];
    a=pointAt(p.x,p.z,.5);b=pointAt(q.x,q.z,.5);one='U'+n.source+' · Y';two='U'+n.sink+' · A'
   }else if(s.view==='power'){
    a=V(3,yMetal(6,amount)+.2,-3);b=V(-3,yMetal(6,amount)+.2,2);one='VDD';two='VSS'
   }else if(s.view==='clock'){
    one='CLK';a=V(0,yMetal(7,amount)+.31,0)
   }else if(s.view==='overview'){
    one='SRAM 0';a=pointAt(11,10,.99);two=ctx.lang==='zh'?'I/O 焊盘':'I/O pads';b=V(5.42,.55,2.55)
   }
   mark(anchor,one,a,show&&one);mark(target,two,b,show&&two);
  },
  dispose(){renderer.clippingPlanes=[];stack.dispose()}
 }
}

