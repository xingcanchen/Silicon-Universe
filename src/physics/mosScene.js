import * as THREE from 'three';
import {createMos} from './mosGeometry.js';
import {V,instance,segment,finish,dynamic,instances,solid,orbitWithin} from './parts.js';

export const deviceParts={
  source:['源极','Source'],gate:['栅极','Gate'],drain:['漏极','Drain'],
  oxide:['栅介质','Oxide'],channel:['沟道','Channel'],depletion:['耗尽区','Depletion'],body:['衬底','Body'],
};
const labelData={source:['S','#94c9ff'],gate:['G','#ffd997'],drain:['D','#94c9ff']};

export function buildMos(ctx,initial) {
  const {root,camera,frame,controls,fx}=ctx;
  const {kind,type}=initial.p;
  const planar=kind==='planar',n=type==='n';
  const device=createMos({kind,type,compact:false,on:initial.m.on});
  root.add(device.root);
  const pos=planar?[6.35,4.37,13.46]:[6.1,3.72,13.18];
  const target=[0,.105,0];
  const fov=planar?26:27;
  const viewFrames={iso:[pos,target,fov],front:[[0,1.52,13.15],[0,.28,0],25],
    cut:[[-11.85,.46,.13],[0,.07,0],26]};
  const view=(p)=>p.view==='cut'&&planar?'front':p.view;
  const currentFrame=(p)=>viewFrames[view(p)]??viewFrames.iso;
  frame(...currentFrame(initial.p));
  controls.minDistance=.78;controls.maxDistance=34;
  ctx.floor.position.y=-2.2;
  ctx.hemi.intensity=.88;
  fx.aperture=2.65;
  fx.glow=.118;
  fx.exposure=1.06;

  const labels={};
  for(const [name,[,color]] of Object.entries(labelData)) {
    labels[name]=ctx.label('',[0,0,0],{color:name!=='gate'&&!n?'#ffbe9a':color});
  }
  const corners=[];
  for(const x of [-4,4])for(const y of [-1.73,1.95])for(const z of [-2.08,2.08])corners.push(V(x,y,z));
  corners.push(V(-3,2.68,0),V(3,2.68,0),V(0,2.87,0));
  const cutTags=planar?[]:[
    ['gate',V(-.83,kind==='fin'?.67:.97,-1.32),V(-1.60,1.12,-2.76),'#ffd997'],
    ['oxide',V(-1.04,.36,kind==='fin'?1.185:1.21),V(-1.60,.89,2.76),'#a0e2ed'],
    ['channel',V(-1.48,kind==='fin'?-.15:-.25,.87),V(-1.60,-.46,2.76),'#8de8d5'],
    ['body',V(-1.50,-1.18,-1.18),V(-1.60,-1.08,-2.76),'#abc2e4'],
  ].map(([key,start,end,color])=>({key,start,end,label:ctx.label('',end.toArray(),{color})}));
  const pins=dynamic(instances(root,new THREE.SphereGeometry(1,10,8),solid(0xbacee5),4));
  const stems=dynamic(instances(root,new THREE.CylinderGeometry(1,1,1,6),
    solid(0x9db5d2,{transparent:true,opacity:.78}),4));
  const from=V(),to=V();
  let lastLang='',interrupted=false,wasCinema=false,lastView=view(initial.p);
  let explode=initial.p.exploded;
  const update=(state,time,dt)=>{
    const {p,m,selected,cinematic}=state;
    const cut=view(p)==='cut';
    if(lastView!==view(p)){
      lastView=view(p);
      const [v,t,f]=currentFrame(p);
      ctx.fly(v,t,ctx.motion?.74:0,f);
    }
    if(cinematic&&!wasCinema)interrupted=false;
    wasCinema=cinematic;
    if(cinematic&&!cut&&ctx.motion&&!interrupted){
      const phi=.52*Math.sin(.24*time+.75);
      const dist=14.9+Math.sin(time*.27)*.92;
      camera.position.set(Math.sin(phi)*dist,3.45+1.28*Math.sin(time*.21+.42),Math.cos(phi)*dist);
      orbitWithin(camera,controls.target,corners,.035,.893);
    }
    const smoothing=dt>0&&ctx.motion?1-Math.exp(-9*dt):1;
    const targetEx=cut?0:p.exploded;
    explode+=smoothing*(targetEx-explode);
    if(Math.abs(explode-targetEx)<.0005)explode=targetEx;
    const fit=1/(1+explode*(planar?.22:.55));
    device.root.scale.setScalar(fit);
    device.root.position.set(planar?0:1.28*explode*fit,planar?-.36*explode:0,0);
    device.part.source.visible=device.part.drain.visible=!cut;
    device.part.body.scale.x=cut?.37:1;
    device.update({...m,selected,ghost:!cut&&p.ghost,flow:p.flow&&!cut,exploded:explode,camera},time);
    if(ctx.lang!==lastLang){
      for(const [key,tag] of Object.entries(labels)){
        tag.element.textContent=labelData[key][0]+'   '+deviceParts[key][ctx.lang==='zh'?0:1];
      }
      for(const {key,label} of cutTags)label.element.textContent=deviceParts[key][ctx.lang==='zh'?0:1];
      lastLang=ctx.lang;
    }
    pins.visible=stems.visible=p.labels;
    let i=0;
    for(const [key,tag] of Object.entries(labels)){
      tag.visible=p.labels&&!cut;
      if(!tag.visible)continue;
      from.fromArray(device.anchors[key]).multiplyScalar(fit).add(device.root.position);
      from.y+=.025*fit;
      const dir=key==='source'?-1:key==='drain'?1:0;
      to.copy(from);
      to.x+=dir*.28;to.y+=dir===0?.88:.70;
      // A lifted gate makes it possible to follow oxide and metal separately.
      if(key==='gate'&&!planar)to.y+=explode*.42;
      tag.position.copy(to);
      instance(pins,i,from.x,from.y,from.z,.043);
      segment(stems,i,from,to,.009);
      i++;
    }
    const frontFacing=from.subVectors(camera.position,controls.target).normalize().x<-.94;
    for(const {start,end,label} of cutTags){
      label.visible=cut&&frontFacing&&p.labels;
      if(!label.visible)continue;
      instance(pins,i,start.x,start.y,start.z,.035);
      segment(stems,i,start,end,.009);
      i++;
    }
    finish(pins,i);finish(stems,i);
  };
  return {
    update,
    pick(hit,state){state.onSelect(hit.object.userData.pick)},
    interrupt(){interrupted=true},
    reset(state){const [v,t,f]=currentFrame(state.p);ctx.fly(v,t,.75,f)},
  };
}

