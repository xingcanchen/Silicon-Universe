import * as THREE from 'three';
import {V,orbitWithin,material,clear,solid,group,box,mesh,instances,dynamic,instance,finish,
  glyphs,clamp,frac,noise,wireBox} from './parts.js';
import {atPosition} from './models.js';

const sx=4.85,sy=1.25,sz=1.50;
const copper=0xdd925d,blue=0x549adc,turq=0x68e9d9;
const colorP='#ffc28e',colorN='#8acaff',colorW='#d3d9ff';

function slab(parent,key,style) {
  const g=group(parent,key);
  const edge=material(style,.64,.25);
  const film=clear(style,.205);
  const sides=clear(style,.14,{side:THREE.BackSide});
  box(g,film,[1,2*sy,2*sz],[0,0,0],key,.035);
  box(g,sides,[.995,2*sy-.04,2*sz-.04],[0,0,0],undefined,.028);
  box(g,edge,[1,.105,2*sz],[0,-sy+.035,0],key,.023);
  box(g,edge,[1,2*sy,.071],[0,0,-sz+.023],key,.023);
  for(const z of [-1,1])box(g,edge,[1,.047,.047],[0,sy,z*(sz-.025)],key,.018);
  wireBox(g,[1,sy*2,sz*2],[0,0,0],style,.45);
  return (left,right)=>{g.position.x=(left+right)/2;g.scale.x=right-left};
}

function fixedIons(parent,sign) {
  const ion=dynamic(instances(parent,new THREE.BoxGeometry(.155,.037,.024),
    solid(sign>0?0x98d7ff:0xffb47d),80));
  return (lo,hi)=>{
    // Both sides integrate to the same charge. More tightly spaced symbols indicate
    // the denser side. Fade tiny footprints instead of growing ions past their slab.
    const w=hi-lo,nx=4,ny=4;
    const r=clamp(w/.82);
    let k=0;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const x=lo+w*(i+.5)/nx, y=(j-1.5)*.53;
      instance(ion,k++,x,y,sz-.1,r,r,r);
      if(sign>0)instance(ion,k++,x,y,sz-.1,r*.25,r*4.1,r);
    }
    finish(ion,k);
  };
}

export function buildSection(ctx,initial) {
  const {camera,root,frame,controls,fx}=ctx;
  const cell=group(root,'1D p–n cross-section');
  const setP=slab(cell,'p',copper),setN=slab(cell,'n',blue),setW=slab(cell,'w',0xa2aee8);
  const ions=group(cell,'ionized dopants');
  const markP=fixedIons(ions,-1),markN=fixedIons(ions,+1);
  const carrier=['electron','hole'].map(type=>glyphs(cell,type,80,{radius:.093}));
  const base=material(0x29415d,.68,.30);
  const contact=material(0xecac6b,.88,.24);
  const liner=material(0x9caec2,.8,.26);
  const wire=material(0x425d7d,.72,.26);
  box(cell,base,[10.52,.29,3.28],[0,-1.46,0],undefined,.063);
  box(cell,liner,[10.37,.038,3.16],[0,-1.303,0],undefined,.017);
  box(cell,wire,[10.43,.071,3.21],[0,-1.63,0],undefined,.028);
  const plane=clear(0xe9f8ff,.12,{side:THREE.DoubleSide});
  const join=mesh(cell,new THREE.PlaneGeometry(2*sz,2*sy),plane);
  join.rotation.y=Math.PI/2;
  box(cell,solid(0x9caecc),[.011,2.54,.011],[0,0,sz+.01],undefined,0);
  const ticks=instances(cell,new THREE.BoxGeometry(.012,.13,.017),liner,51);
  for(let i=0;i<=50;i++)instance(ticks,i,sx*(i/25-1),-1.446,1.641,1,i%5===0?1:.45,1);
  finish(ticks);
  const widthLine=group(cell,'W');
  const measure=solid(0xb8cde3);
  const bracket=box(widthLine,measure,[1,.014,.014],[0,sy+.475,sz+.04],undefined,0);
  const guides=[];
  for(const s of [-1,1]){
    const pick=s===-1?'p':'n';
    box(cell,contact,[.29,2.61,3.09],[s*(sx+.164),0,0],pick,.074);
    box(cell,liner,[.048,2.59,3.088],[s*(sx+.024),0,0],pick,.018);
    box(cell,base,[.04,2.14,2.58],[s*(sx+.314),0,0],pick,.017);
    const pads=instances(cell,new THREE.CylinderGeometry(.103,.103,.09,20),contact,12,pick);
    pads.rotation.z=Math.PI/2;
    for(let i=0;i<3;i++)for(let k=0;k<4;k++)instance(pads,i*4+k,.65*(i-1),-s*(sx+.359),.61*(k-1.5));
    finish(pads);
    const g=group(widthLine,'dimension');
    box(g,measure,[.014,.73,.014],[0,sy+.20,sz+.04],undefined,0);
    box(g,measure,[.022,.185,.022],[0,sy+.475,sz+.04],undefined,0).rotation.z=-.62;
    guides.push(g);
  }
  const probe=group(cell,'live probe');
  box(probe,clear(turq,.21),[.018,2*sy,2*sz],[0,0,0],'probe',0);
  wireBox(probe,[.021,2*sy,2*sz],[0,0,0],turq,.86);
  const location=ctx.label('',[0,1,0],{color:'#9ae9da'});
  const pText=ctx.label('',[-3,1.8,0],{color:colorP});
  const nText=ctx.label('',[3,1.8,0],{color:colorN});
  const wText=ctx.label('',[0,sy+.84,sz+.04],{color:colorW});
  const EArrow=group(cell,'E');
  const arrow=solid(0xbed5f8);
  const shaft=box(EArrow,arrow,[1,.032,.032],[0,0,0],undefined,0);
  const tip=mesh(EArrow,new THREE.ConeGeometry(.083,.19,12),arrow);
  tip.rotation.z=Math.PI/2;
  EArrow.position.set(0,-1.051,sz+.085);
  const pos=[4.14,3.9,15.78],aim=[0,.16,0],fov=26;
  const corners=[];
  for(const x of [-5.35,5.35])for(const y of [-1.69,1.63])for(const z of [-1.65,1.65])corners.push(V(x,y,z));
  corners.push(V(0,2.1,1.56));
  frame(pos,aim,fov);
  controls.minDistance=2.8;controls.maxDistance=38;
  fx.aperture=1.6;fx.glow=.095;
  ctx.floor.position.y=-1.83;
  let lastKey='',phase=0,chargeTravel=0,interrupted=false,wasCinema=false;
  const update=(state,time,dt)=>{
    const {j,p,probeX,cinematic}=state;
    if(cinematic&&!wasCinema)interrupted=false;
    wasCinema=cinematic;
    if(cinematic&&!interrupted&&ctx.motion){
      const angle=.33*Math.sin(time*.267+.54);
      camera.position.set(16.3*Math.sin(angle),3.15+1.6*Math.sin(time*.19),16.3*Math.cos(angle));
      orbitWithin(camera,controls.target,corners,.02,.90);
    }
    const l=-sx*j.xp/j.span,r=sx*j.xn/j.span;
    const key=[l,r,p.labels,p.fixed,ctx.lang].join(':');
    if(lastKey!==key){
      setP(-sx,l);setW(l,r);setN(r,sx);
      markP(l,0);markN(0,r);
      guides[0].position.x=l;guides[1].position.x=r;
      bracket.position.x=(l+r)/2;bracket.scale.x=r-l;
      pText.element.textContent=ctx.lang==='zh'?'P 区  ·  B':'P type  ·  B';
      nText.element.textContent=ctx.lang==='zh'?'N 区  ·  P':'N type  ·  P';
      wText.position.x=(l+r)/2;
      pText.position.x=Math.min(-3.25,(l-sx)/2);
      nText.position.x=Math.max(3.25,(r+sx)/2);
      EArrow.position.x=(l+r)/2;
      tip.position.x=-(r-l)*.36;
      shaft.scale.x=(r-l)*.72;
      lastKey=key;
    }
    const scale=(j.width*1e7);
    const str='W  '+(scale>=1000?(scale/1000).toFixed(3)+' µm':scale.toFixed(1)+' nm');
    if(wText.element.textContent!==str)wText.element.textContent=str;
    pText.visible=nText.visible=wText.visible=widthLine.visible=p.labels;
    EArrow.visible=ions.visible=p.fixed;
    probe.visible=location.visible=probeX!=null;
    if(probe.visible) {
      probe.position.x=sx*probeX;
      const pt=atPosition(j,j.span*probeX);
      location.position.set(probe.position.x,-1.98,sz);
      location.element.textContent='φ  '+pt.phi.toFixed(3)+' V';
    }
    phase+=dt*Math.sqrt(p.temp/300);
    const intensity=clamp(Math.log10(1+Math.abs(j.currentDensity)/1e-15)/14);
    chargeTravel+=dt*(.103+.237*intensity);
    for(let k=0;k<2;k++) {
      const marks=carrier[k], s=k===0?1:-1;
      marks.root.visible=p.flow;
      if(!p.flow)continue;
      marks.begin(camera);
      const edge=k===0?r:-l;
      const count=Math.round(14+19*((k===0?p.logNd:p.logNa)-15));
      const span=sx-edge;
      for(let i=0;i<count;i++){
        const seed=77*k+i;
        const f=phase*(.8+noise(seed+.31)*1.48);
        const fraction=.06+.88*noise(seed+.298)+.04*Math.sin(f+.53*i);
        const x=s*(edge+fraction*span);
        const y=1.94*(noise(seed+72.99)-.5)+Math.sin(1.54*f+i)*.152;
        const z=2.43*(noise(seed+44.89)-.5)+Math.cos(f+1.2*i)*.13;
        marks.put(i,x,y,z,.84+.34*noise(seed+.294));
      }
      let total=count;
      if(j.bias!==0) {
        const forward=j.bias>0;
        const moving=forward?Math.round(2+11*intensity):1;
        for(let i=0;i<moving;i++){
          const f=frac(chargeTravel+i/moving+.2*k);
          const x=s*(forward?1:-1)*(1-2*f)*sx;
          const y=(noise(i+14*k+.41)-.5)*1.9+Math.sin(5*f+i)*.08;
          const z=.24+Math.cos(i*1.34)*.51;
          marks.put(total++,x,y,z,clamp(Math.sin(Math.PI*f)*4)*(forward?1.22:1.0));
        }
      }
      marks.end(total);
    }
  };
  return {
    update,
    pick(hit,state){
      const local=cell.worldToLocal(hit.point.clone());
      state.onProbe(clamp(local.x/sx,-1,1));
    },
    interrupt(){interrupted=true},
    reset(){ctx.fly(pos,aim,.75,fov)},
  };
}

