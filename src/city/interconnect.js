import * as T from 'three';
import {coord,PITCH} from './layout.js';
import {group,instances,pbr,lit,mesh,beamBox,plate,clamp,mix} from '../gfx/parts.js';
const colors=[0xd19664,0x91c4df,0xd0975f,0xe4c794];
const metalHeight=.175,dy=.067;
export const yMetal=(m,explosion=0)=>metalHeight+(dy+explosion*.77)*m;
function segItem(s,th,color,height=th,y=0){
 const [x,z]=coord((s.x+s.ex)/2,(s.z+s.ez)/2);
 return [x,y,z,Math.abs(s.ex-s.x)*PITCH+th,height,Math.abs(s.ez-s.z)*PITCH+th,color];
}
export function interconnect(parent,d,hero=false){
 const signal=group(parent),vias=group(parent),power=group(parent),clock=group(parent);
 const layers=[],traces=[],ids=[],riserItems=[],riserIds=[];
 const lum=[0x4377a5,0x4887b7,0xd0a570,0xbc7847];
 for(let k=0;k<4;k++){
  const layer=group(signal);layers.push(layer);
  const lines=[],lookup=[];
  for(const net of d.nets){
   for(const s of net.segs)if(s.m===k+1){
    const size=(k<2?.009:.0145)*(hero?1.14:1);
    lines.push(segItem(s,size,net.id%5?colors[k]:lum[k],.012));
    lookup.push(net.id);
   }
   if(k===0)for(const v of net.vias){
    const [x,z]=coord(v.x,v.z);
    riserItems.push([x,(v.from+v.to)*.5,z,.018,Math.abs(v.from-v.to),.018,net.id%5?0xc8844f:0x96c9fb]);riserIds.push(net.id);
   }
  }
  const mat=pbr(0xffffff,.77,.285);
  const inst=instances(layer,mat,lines);inst.userData.pick='net';inst.userData.ids=lookup;
  traces.push(inst);ids.push(lookup)
 }
 const risers=instances(vias,pbr(0xffffff,.68,.34),riserItems);
 risers.userData.pick='net';risers.userData.ids=riserIds;vias.position.y=metalHeight;
 const pgmat=pbr(0xffffff,.76,.31),busmat=lit(0xffffff,1.15);
 const tinted=[0xe79a5c,0x74bcff];
 const pgItems=s=>s.map(m=>segItem(m,.043,tinted[m.rail],.028));
 const vertical=instances(power,pgmat,pgItems(d.power.v)),horizontal=instances(power,pgmat,pgItems(d.power.h));
 const studs=instances(power,pgmat,d.power.vias.map(p=>{
  const [x,z]=coord(p.x,p.z);return [x,0,z,.058,1,.058,tinted[p.rail]]
 }),new T.CylinderGeometry(.5,.5,1,8));
 const branches=instances(clock,lit(0x75e6df,1.6),d.clock.segments.map(s=>segItem(s,.015+.011*s.k,null,.018)));
 const out=instances(clock,pbr(0xc2f4ff,.46,.21),d.clock.leaves.map(p=>{const [x,z]=coord(p.x,p.z);return [x,0,z,.083,.063,.083]}));
 const center=plate(clock,lit(0xffd297,1.72),[.19,.082,.19],[0,.004,0],.021,false);
 let oldMode;
 function update(amount,layer,mode='overview',pgOn=true,clkOn=false,detail=false){
   const sep=dy+amount*.77;
   for(let i=0;i<4;i++){layers[i].position.y=yMetal(i+1,amount);layers[i].visible=layer===0||layer===i+1}
   signal.visible=!detail&&!['power','clock','heat','placement'].includes(mode);
   vias.visible=signal.visible&&layer===0;vias.scale.y=sep;
   power.visible=!detail&&(pgOn||mode==='power')&&layer===0&&!['heat','placement'].includes(mode);
   clock.visible=!detail&&(clkOn||mode==='clock')&&layer===0;
   vertical.position.y=yMetal(5,amount);horizontal.position.y=yMetal(6,amount);
   studs.position.y=yMetal(5.5,amount);studs.scale.y=sep;
   clock.position.y=yMetal(7,amount);
   if(oldMode!==mode){
    for(const o of [...traces,risers]){
     o.material.transparent=mode==='route';o.material.opacity=mode==='route'?.19:1;
     o.material.depthWrite=mode!=='route';o.material.needsUpdate=true
    }
    for(const o of [vertical,horizontal,studs])o.material=mode==='power'?busmat:pgmat;
    oldMode=mode;
   }
 }
 update(0,0);
 return {signal,vias,power,clock,layers,traces,risers,branches,out,center,update,dispose(){busmat.dispose();pgmat.dispose()}}
}
export function tracePath(parent,d,light=0x86f9ed){
 const netGroup=group(parent);
 const mat=lit(light,2.4),pinMat=lit(0xffdd96,1.65);
 const lines=Array.from({length:5},(_,i)=>mesh(netGroup,new T.BoxGeometry(),i===0||i===4?pinMat:mat,0,0,0,false));
 const head=mesh(netGroup,new T.SphereGeometry(.061,12,8),lit(0xdfffff,4),0,0,0,false);
 const ends=Array.from({length:2},()=>mesh(netGroup,new T.TorusGeometry(.112,.014,6,24),pinMat,0,0,0,false));
 for(const o of ends)o.rotation.x=-Math.PI/2;
 let last='',length=0,steps=[];
 function update(id,ex,time,mask=0){
  const key=[id,ex,mask].join('/');
  if(key!==last){
   const n=d.nets[id],pts=[];
   for(const v of n.vias){
    const [x,z]=coord(v.x,v.z);
    for(let m of [v.from,v.to])pts.push(new T.Vector3(x,m===0?.148:yMetal(m,ex),z));
   }
   length=0;steps=[];
   for(let i=0;i<5;i++){
    const a=pts[i],b=pts[i+1],len=a.distanceTo(b);
    const line=lines[i];
    line.position.lerpVectors(a,b,.5);line.scale.subVectors(a,b);
    for(const ax of ['x','y','z'])line.scale[ax]=Math.abs(line.scale[ax])+.032;
    line.visible=!mask||(i===1&&n.segs[0].m===mask)||(i===3&&n.segs[1].m===mask);
    steps.push({a,b,len,offset:length});length+=len
   }
   ends[0].position.copy(pts[0]);ends[1].position.copy(pts[5]);
   last=key;
  }
  const u=(time*.42%1)*length;
  const i=steps.findIndex(s=>s.offset+s.len>=u);
  const s=steps[i];
  if(s){head.position.lerpVectors(s.a,s.b,clamp((u-s.offset)/Math.max(.00001,s.len)));head.visible=lines[i].visible}
 }
 return {group:netGroup,update}
}

