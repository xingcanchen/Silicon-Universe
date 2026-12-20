import * as THREE from 'three';
import {diamond,SI} from './models.js';
import {Y,V, material, solid, glyphs, instance, segment, finish, instances,
  group, noise, clamp, frac, wireBox, line, orbitWithin} from './parts.js';

// Four conventional cells across the crop, exactly four nearest neighbours inside it.
const scale=2.31;
export const lattice=diamond(4,2,2);
const sites=lattice.atoms.map(a=>V(...a.coord).multiplyScalar(scale));
// A rectangular cut of a diamond lattice contains four corner sites with every
// neighbour outside the crop. They belong to the crystal but are omitted from
// the ball-and-stick display to prevent them being read as detached carriers.
const renderedSites=lattice.atoms.filter(a=>a.neighbors.length>0).map(a=>a.id);
const frameSites=renderedSites.map(id=>sites[id]);
const Si=new THREE.Color(0x89a9ce),SiDim=new THREE.Color(0x273a51),Focal=new THREE.Color(0xffe0ae);
const B=new THREE.Color(0xff8d4e),P=new THREE.Color(0x4ed7e5);
const Bond=new THREE.Color(0x829bb4),BondHot=new THREE.Color(0xffc788);

function possibleDopants(sign) {
  return lattice.atoms
   .filter(a=>a.coord[0]*sign>.04&&a.neighbors.length===4)
   .sort((a,b)=>noise(a.id+.19)-noise(b.id+.19)).map(a=>a.id);
}
const potential={boron:possibleDopants(-1),phosphorus:possibleDopants(1)};
const center=sites.reduce((best,p,i)=>p.lengthSq()<sites[best].lengthSq()?i:best,0);
export const latticeCenter=center;
export function siteSpecies(p) {
  const species=new Array(sites.length).fill('Si');
  for(const [name,symbol,val] of [['boron','B',p.logNa],['phosphorus','P',p.logNd]]){
    if(p.sample==='si'||p.sample===(symbol==='P'?'p':'n'))continue;
    const count=Math.round(2+4*(val-15));
    const source=potential[name];
    for(let i=0;i<count;i++)species[source[i]]=symbol;
    if(p.sample!=='pn'){
      const other=potential[name==='boron'?'phosphorus':'boron'];
      for(let i=0;i<count;i++)species[other[i]]=symbol;
    }
  }
  return species;
}

export function buildLattice(ctx,initial) {
  const {root,camera,frame,fx,controls}=ctx;
  const model=group(root,'diamond');
  const sphere=new THREE.SphereGeometry(1,ctx.quality==='eco'?18:32,ctx.quality==='eco'?14:22);
  const atoms=instances(model,sphere,material(0xffffff,.72,.24),sites.length,'atom',true);
  const bonds=instances(model,new THREE.CylinderGeometry(1,1,1,12),material(0xffffff,.69,.26),lattice.edges.length,'bond');
  const crystal=wireBox(model,[scale,scale,scale],[.5*scale,.5*scale,.5*scale],0x86bdff,.68);
  const focus=group(model,'bond-centre');
  const pairs=instances(focus,new THREE.SphereGeometry(.034,12,9),solid(0xffe4ab),8);
  const hoop=new THREE.Mesh(new THREE.TorusGeometry(.347,.01,8,54),solid(0xffd196));
  focus.add(hoop);
  const info=ctx.label('',[0,0,0],{color:'#ffe1ba'});
  const carriers=['electron','hole'].map(type=>glyphs(model,type,48,{radius:.096}));
  const spotlight=new THREE.PointLight(0x81cbff,1.45,4.1,1.7);
  spotlight.position.set(.3,1.4,2.6);
  model.add(spotlight);
  const basePos=[5.5,3.5,15.55],baseTarget=[0,-.36,0],fov=29;
  frame(basePos,baseTarget,fov);
  controls.minDistance=1.3;
  controls.maxDistance=42;
  fx.aperture=4.35;
  fx.glow=.15;
  fx.exposure=.98;
  const angleLine=line(focus,new THREE.LineBasicMaterial({color:0xffce88,toneMapped:false}),
    Array.from({length:35},()=>[0,0,0]));
  const bondLabel=ctx.label('',[0,0,0],{color:'#f1bc84'});
  const angleLabel=ctx.label('',[0,0,0],{color:'#f1bc84'});
  let lastKey='',interrupted=false,wasCinema=false,phase=0;
  const visibleAtoms=[],visibleEdges=[];
  const tmp=new THREE.Color(),mid=V(),off=V();
  function recolor(state) {
    const {p,selected}=state;
    const atom=lattice.atoms[selected];
    const species=siteSpecies(p);
    const seen=atom?new Set([selected,...atom.neighbors]):null;
    visibleAtoms.length=0;
    visibleEdges.length=0;
    for(const i of renderedSites){
      const a=sites[i],s=species[i],hot=seen?.has(i);
      if(state.isolated&&seen&&!hot)continue;
      const r=s==='Si'?.214:.283;
      const idx=visibleAtoms.push(i)-1;
      instance(atoms,idx,a.x,a.y,a.z,hot?r*1.15:r);
      tmp.copy(s==='B'?B:s==='P'?P:Si);
      tmp.multiplyScalar(.7+.27*(a.z/scale+.3)+.12*noise(i));
      if(seen&&!hot)tmp.lerp(SiDim,.69);
      if(i===selected)tmp.copy(Focal);
      atoms.setColorAt(idx,tmp);
    }
    finish(atoms,visibleAtoms.length);
    atoms.boundingSphere=null;
    for(let i=0;i<lattice.edges.length;i++){
      const [a,b]=lattice.edges[i];
      const hot=a===selected||b===selected;
      if(state.isolated&&seen&&!hot)continue;
      const idx=visibleEdges.push(i)-1;
      segment(bonds,idx,sites[a],sites[b],hot?.063:.044);
      tmp.copy(hot?BondHot:Bond);
      if(seen&&!hot)tmp.lerp(SiDim,.72);
      bonds.setColorAt(idx,tmp);
    }
    finish(bonds,visibleEdges.length);
    bonds.boundingSphere=null;
    focus.visible=!!atom;
    if(!atom)return;
    const c=sites[selected];
    hoop.position.copy(c);
    let count=0;
    for(const k of atom.neighbors){
      mid.lerpVectors(c,sites[k],.5);
      off.subVectors(sites[k],c).cross(Y).normalize().multiplyScalar(.10);
      for(const sign of [-1,1])instance(pairs,count++,mid.x+sign*off.x,mid.y+sign*off.y,mid.z+sign*off.z);
    }
    finish(pairs,count);
    info.position.copy(c);info.position.y+=state.isolated?1.32:.59;
    info.element.textContent=species[selected]+'  ·  '+(ctx.lang==='zh'?'近邻 ':'bonds ')+atom.neighbors.length;
    angleLine.visible=state.isolated&&atom.neighbors.length>=2;
    if(angleLine.visible){
      // Choose two bonds meeting at the visible lower face of the isolated tetrahedron.
      const sorted=atom.neighbors.map(k=>V().subVectors(sites[k],c)).sort((a,b)=>a.y-b.y);
      const va=sorted[0].normalize(),vb=sorted[1].normalize(),angle=va.angleTo(vb);
      const data=angleLine.geometry.attributes.position;
      for(let i=0;i<data.count;i++){
        const v=V().lerpVectors(va,vb,i/(data.count-1)).normalize().multiplyScalar(.63).add(c);
        data.setXYZ(i,v.x,v.y,v.z);
      }
      data.needsUpdate=true;
      angleLine.geometry.computeBoundingSphere();
      angleLabel.position.copy(c).addScaledVector(V().addVectors(va,vb).normalize(),1.20);
      angleLabel.element.textContent=THREE.MathUtils.radToDeg(angle).toFixed(2)+'°';
    }
    bondLabel.position.copy(c).add(V(1.37,.26,0));
    bondLabel.element.textContent=(ctx.lang==='zh'?'键长 ':'Bond ')+((sites[atom.neighbors[0]].distanceTo(c)/scale)*SI.a).toFixed(4)+' nm';
  }
  const eyeInverse=new THREE.Quaternion();
  function update(state,time,dt){
    const {p,j,selected,cinematic}=state;
    if(cinematic&&!wasCinema)interrupted=false;
    wasCinema=cinematic;
    if(cinematic&&!interrupted&&ctx.motion&&!state.isolated) {
      const angle=.4+Math.sin(time*.17)*.45;
      const dist=16.48+Math.cos(time*.2)*.86;
      camera.position.set(Math.sin(angle)*dist,3.2+.87*Math.sin(time*.26),Math.cos(angle)*dist);
      orbitWithin(camera,controls.target,frameSites,.286,.917);
    }
    phase+=dt*Math.sqrt(p.temp/300);
    const key=[p.logNa,p.logNd,p.sample,selected,ctx.lang,state.isolated].join(':');
    if(lastKey!==key){recolor(state);lastKey=key}
    crystal.visible=p.cell&&!state.isolated;
    bonds.visible=p.bonds;
    pairs.visible=p.bonds;
    info.visible=focus.visible&&p.labels;
    angleLabel.visible=focus.visible&&p.labels&&angleLine.visible&&p.bonds;
    bondLabel.visible=focus.visible&&p.labels&&state.isolated&&p.bonds;
    angleLine.visible=focus.visible&&state.isolated&&p.bonds&&lattice.atoms[selected]?.neighbors.length>=2;
    if(focus.visible) {
      model.getWorldQuaternion(eyeInverse).invert();
      hoop.quaternion.copy(camera.quaternion).premultiply(eyeInverse);
    }
    const thermal=clamp((Math.log10(j.ni)-7.5)/5.5);
    for(let k=0;k<2;k++){
      const marks=carriers[k];
      marks.root.visible=p.flow&&!state.isolated;
      if(!marks.root.visible)continue;
      marks.begin(camera);
      const sign=k===0?1:-1;
      const logN=k===0?p.logNd:p.logNa;
      const majority=p.sample==='pn'||p.sample===(k===0?'n':'p');
      const normal=majority?Math.round(7+7*(logN-15)):0;
      const count=normal+Math.round(2+8*thermal);
      for(let i=0;i<count;i++){
        const id=i+k*83;
        let x=(noise(id+.35)-.5)*8.8;
        const y=(noise(id+47.36)-.5)*4.44;
        const z=(noise(id+20.025)-.5)*4.52;
        const f=phase*(.57+.71*noise(id+.76));
        if(p.sample==='pn'&&i<normal){
          const limb=(k===0?j.xn:j.xp)/j.span*3.7;
          x=sign*(limb+noise(id+.39)*(4.47-limb));
        }
        marks.put(i,x+Math.cos(f*2.16+id)*.28,y+Math.sin(f*2+.8*id)*.31,
          z+Math.cos(f*1.82+.34*id)*.31,.91+.16*Math.cos(f+id));
      }
      let used=count;
      if(p.sample==='pn'&&j.bias!==0){
        // Rare reverse minority crossings are exaggerated, as are all atomic symbols here.
        const forward=j.bias>0;
        const moving=forward?Math.ceil(6*j.bias/.55):1;
        for(let i=0;i<moving;i++){
          const f=frac(phase*(forward?.11+.19*j.bias:.075)+i/moving+.14*k);
          const amp=clamp(Math.sin(Math.PI*f)*5);
          marks.put(used++,sign*(forward?1:-1)*8*(.5-f),1.45*Math.sin(.91*i+1.37*k+f),
            1.31*Math.sin(5*i+1.2*k+.3)+.70,1.12*amp);
        }
      }
      marks.end(used);
    }
  }
  function focusSite(id,isolated) {
    const target=sites[id];
    if(!target)return;
    const delta=isolated?V(2,.93,6.61):V().subVectors(camera.position,controls.target).normalize().multiplyScalar(6.45);
    ctx.fly(target.clone().add(delta).toArray(),target.toArray(),ctx.motion?.76:0,31);
  }
  let lastFocus=initial.focusSerial;
  return {
    update(s,time,dt){
      if(lastFocus!==s.focusSerial){
        lastFocus=s.focusSerial;
        if(s.selected!=null)focusSite(s.selected,s.isolated);
        else ctx.fly(basePos,baseTarget,ctx.motion?.7:0,fov);
      }
      update(s,time,dt);
    },
    pick(hit,state){
      const id=hit.object.userData.pick==='atom'?visibleAtoms[hit.instanceId]:lattice.edges[visibleEdges[hit.instanceId]]?.[0];
      if(id!=null)state.onAtom(id);
    },
    interrupt(){interrupted=true},
    reset(s){if(s.isolated)focusSite(s.selected,true);else ctx.fly(basePos,baseTarget,.72,fov)},
  };
}

