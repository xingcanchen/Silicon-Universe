import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {box, clamp, dynamic, finish, glyphs, group, instance, instances, lightSurface,
  material, mesh, noise, frac, solid, finishTexture} from './parts.js';

const PARTS=['source','drain','body','gate','oxide','channel','depletion'];
const pbr=(color,m,r)=>material(color,m,r);

// Extrude a dielectric or metal sleeve along x. Its profile lies in the yz plane.
// The open bottom of a fin gate leaves the fin connected to the underlying body.
function sleeve(parent,mat,{width,height,thickness,depth,y,z=0,open=false,part,segments}) {
  const w=width/2,h=height/2,t=thickness;
  const shape=new THREE.Shape();
  const round=(p,l,b,r,a,s)=>{
    p.moveTo(l+s,b);p.lineTo(r-s,b);p.quadraticCurveTo(r,b,r,b+s);
    p.lineTo(r,a-s);p.quadraticCurveTo(r,a,r-s,a);
    p.lineTo(l+s,a);p.quadraticCurveTo(l,a,l,a-s);
    p.lineTo(l,b+s);p.quadraticCurveTo(l,b,l+s,b);
  };
  if(open){
    const r=.085;
    shape.moveTo(-w,-h);
    shape.lineTo(-w,h-r);shape.quadraticCurveTo(-w,h,-w+r,h);
    shape.lineTo(w-r,h);shape.quadraticCurveTo(w,h,w,h-r);
    shape.lineTo(w,-h);shape.lineTo(w-t,-h);shape.lineTo(w-t,h-t-r);
    shape.quadraticCurveTo(w-t,h-t,w-t-r,h-t);
    shape.lineTo(-w+t+r,h-t);shape.quadraticCurveTo(-w+t,h-t,-w+t,h-t-r);
    shape.lineTo(-w+t,-h);shape.closePath();
  }else{
    round(shape,-w,-h,w,h,.12);
    const inner=new THREE.Path();
    round(inner,-w+t,-h+t,w-t,h-t,.08);
    shape.holes.push(inner);
  }
  const bevel=.008;
  const geometry=new THREE.ExtrudeGeometry(shape,{
    depth:depth-2*bevel,steps:1,bevelEnabled:true,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:segments,curveSegments:segments+2,
  });
  geometry.translate(0,0,-depth/2+bevel);
  geometry.rotateY(Math.PI/2);
  return mesh(parent,geometry,mat,[0,y,z],part);
}

function contactArray(parent,mat,part,x,y,h,w,d,compact) {
  if(compact) return box(parent,mat,[w*.65,h,d*.7],[x,y,0],part,0);
  const nx=2,nz=6;
  const geo=new RoundedBoxGeometry(.29,h,.29,2,.055);
  const m=instances(parent,geo,mat,nx*nz,part,true);
  for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){
    instance(m,i*nz+j,x+w*.48*(i-.5),y,d*.84*(j/(nz-1)-.5));
  }
  finish(m);
}

/**
 * Surface charge proxy for the ideal gradual channel approximation. At pinch-off
 * the drain end goes to zero. Amplitude scaled for legibility, not vertical depth.
 */
export function inversionAt(fraction,vov,vd) {
  if(vov<=0) return 0;
  const d=Math.min(vd,vov);
  // Interpolate the squares of the two endpoint charges. This grouped form
  // avoids cancellation as the drain-end charge approaches zero.
  return Math.sqrt((1-fraction)*vov*vov+fraction*(vov-d)**2);
}

function chargeRibbon(parent,mat,width,z0,y0,depth,compact,maxThickness=.185) {
  const geometry=new THREE.BoxGeometry(width,1,depth,compact?8:48,1,1);
  const pos=geometry.attributes.position;
  const initial=pos.array.slice();
  const obj=mesh(parent,geometry,mat,[0,y0,z0],'channel',false);
  let lastVov,lastVd;
  function deform(vov,vd){
    if(vov===lastVov&&vd===lastVd) return;
    lastVov=vov;lastVd=vd;
    obj.visible=vov>0;
    for(let i=0;i<pos.count;i++){
      const t=clamp(initial[3*i]/width+.5);
      const q=inversionAt(t,vov,vd);
      const amp=maxThickness*Math.tanh(1.45*q);
      pos.setY(i,(initial[3*i+1]-.5)*amp);
    }
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  return deform;
}

function markerBelt(parent,color,compact) {
  const count=compact?7:11;
  const groupArrow=group(parent,'conventional-current');
  const shape=new THREE.Shape();
  shape.moveTo(.12,0);
  shape.lineTo(-.04,.10);shape.lineTo(-.13,.10);
  shape.lineTo(.03,0);shape.lineTo(-.13,-.10);shape.lineTo(-.04,-.10);
  shape.closePath();
  const symbols=dynamic(instances(groupArrow,new THREE.ShapeGeometry(shape),
    solid(color,{side:THREE.DoubleSide}),count));
  function update(progress,direction,show){
    groupArrow.visible=show;
    if(!show) return;
    for(let i=0;i<count;i++){
      const a=frac(i/count+progress*.82);
      const scale=.85*Math.min(1,Math.sin(Math.PI*a)*4);
      instance(symbols,i,(a-.5)*5.2,0,0,scale,scale,scale);
    }
    finish(symbols);
    groupArrow.rotation.y=direction<0?Math.PI:0;
  }
  return {root:groupArrow,update};
}

/**
 * Reusable model. Frame: source −x, drain +x, body −y. Anchor positions are
 * in root coordinates. Full inspection mode uses detailed contact plugs,
 * current markers and a non-destructive exploded view.
 */
export function createMos({kind='planar',type='n',compact=true,on=false}={}) {
  if(!['planar','fin','gaa'].includes(kind)) throw new TypeError('Invalid geometry');
  if(!['n','p'].includes(type)) throw new TypeError('Invalid polarity');
  const planar=kind==='planar',fin=kind==='fin',n=type==='n';
  const root=new THREE.Group();
  root.name=(n?'NMOS':'PMOS')+'·'+kind;
  const part={};
  for(const k of PARTS)part[k]=group(root,k);
  const mat={
    substrate:pbr(n?0x374b61:0x505c75,.57,.30),
    epi:pbr(n?0x63788f:0x69798f,.43,.31),
    isolation:pbr(0x809bad,.45,.29),
    barrier:pbr(0x263341,.7,.3),
    silicide:pbr(0xa9bac8,.88,.235),
    copper:pbr(0xe7a16b,.8,.29),
    darkCopper:pbr(0xb4714b,.85,.27),
    rim:pbr(0xffc68e,.77,.23),
    diffusion:pbr(n?0x5994bd:0xc88e76,.57,.32),
    channel:pbr(n?0x4c7fa7:0xb77969,.45,.27),
    depletion:pbr(n?0x667299:0x736491,.43,.34),
    oxide:pbr(0xb9e6f1,.22,.26),
    gate:pbr(0xe1b782,.79,.3),
    spacer:pbr(0x697e98,.45,.31),
    charge:lightSurface(n?0x2bd6c5:0xff9d62,.7),
  };
  if(!compact){
    const brushed=finishTexture(true),etched=finishTexture(false);
    for(const part of ['substrate','epi','diffusion','isolation','depletion','channel']){
      Object.assign(mat[part],{map:etched,bumpMap:etched,bumpScale:.008});
    }
    for(const part of ['silicide','copper','gate','darkCopper']){
      Object.assign(mat[part],{map:brushed,roughnessMap:brushed,bumpMap:brushed,bumpScale:.012});
    }
  }
  const plinth=-1.64;
  const edge=planar?1.24:1.46;
  const bulkTop=planar?-.82:-.83;
  const sdTop=planar?0:1.06;
  const gateTop=planar?.98:1.385;
  const cap=planar?1.52:1.91;
  const gateCap=cap-.045;
  const zDepth=planar?4:3.72;
  const chanColor=n?0x7bfff1:0xffb581;
  const seg=compact?1:3;
  const bind=(partName,mat,size,xyz,r=.045)=>{
    const item=box(part[partName],mat,size,xyz,partName,compact?Math.min(r,.038):r,seg);
    return item;
  };
  const anchors={
    source:[-2.6,cap,0], drain:[2.6,cap,0], gate:[0,gateCap,0],
    oxide:[0,planar?.07:fin?.88:1.10,planar?1.97:fin?1.11:1.26],
    channel:[0,planar?-.075:fin?.65:.36,planar?2.02:fin?1.18:1.19],
    depletion:[0,planar?-.43:-.53,planar?2.01:1.82],
    body:[0,-1.26,2],
  };
  const initialAnchors=Object.fromEntries(Object.entries(anchors).map(([k,v])=>[k,[...v]]));
  bind('body',mat.substrate,[8,bulkTop-plinth,4],[0,(bulkTop+plinth)/2,0],.085);
  if(!compact){
    bind('body',mat.barrier,[7.92,.081,3.92],[0,plinth-.012,0]);
    bind('body',mat.silicide,[7.83,.035,3.83],[0,plinth-.069,0],.016);
    bind('body',mat.epi,[7.996,.22,3.998],[0,bulkTop-.10,0],.032);
    // Crystalline reference ticks on the substrate face. The rendering is not a ruler.
    const marks=instances(part.body,new THREE.BoxGeometry(.015,.10,.012),mat.silicide,49,'body');
    for(let i=0;i<49;i++) instance(marks,i,7.2*(i/48-.5),plinth+.17,2.001,1,i%6===0?1:.44,1);
    finish(marks);
  }
  for(const s of [-1,1]){
    const key=s<0?'source':'drain', x=s*2.6, baseY=planar?bulkTop:-.54;
    const width=4-edge;
    bind(key,mat.diffusion,[width,sdTop-baseY,zDepth],[s*(edge+width/2),(sdTop+baseY)/2,0],.108);
    bind(key,mat.silicide,[1.82,.095,3.49],[x,sdTop+.04,0],.038);
    const railThickness=.21;
    const lower=sdTop+.08,upper=cap-railThickness;
    contactArray(part[key],mat.silicide,key,x,(lower+upper)/2,upper-lower,1.70,3.47,compact);
    bind(key,mat.copper,[1.72,railThickness,3.59],[x,cap-railThickness/2,0],.067);
    if(!compact) {
      // Implanted extension bands and the silicide/semiconductor interface.
      bind(key,mat.channel,[width-.171,.020,zDepth+.004],[s*(edge+width/2),sdTop-.166,0],.01);
      bind(key,mat.channel,[width-.171,.024,zDepth+.004],[s*(edge+width/2),baseY+.126,0],.011);
      const rowCount=planar?2:5;
      const dopants=instances(part[key],new THREE.SphereGeometry(.028,9,7),mat.silicide,16*rowCount,key);
      for(let row=0;row<rowCount;row++)for(let i=0;i<16;i++){
        const dx=(i+.5*(row%2)-7.75)*(width-.45)/16;
        const y=baseY+.22+(sdTop-baseY-.49)*(row+.5)/rowCount;
        instance(dopants,16*row+i,s*(edge+width/2)+dx,y,zDepth*.5-.013,.78);
      }
      finish(dopants);
      bind(key,mat.barrier,[1.68,.052,3.55],[x,upper-.003,0],.018);
      bind(key,mat.rim,[1.675,.024,3.52],[x,cap-.033,0],.01);
      bind(key,mat.darkCopper,[1.45,.022,3.31],[x,cap+.003,0],.011);
      bind(key,mat.copper,[1.415,.025,3.275],[x,cap+.008,0],.011);
      // Flush copper stud tops. Orientation agrees with contact plugs below.
      const dots=instances(part[key],new THREE.CylinderGeometry(.107,.107,.011,24),mat.rim,12,key);
      for(let i=0;i<2;i++)for(let j=0;j<6;j++) instance(dots,i*6+j,x+1.7*.48*(i-.5),cap+.022,3.47*.84*(j/5-.5));
      finish(dots);
    }
  }
  const deforms=[];
  const tracks=[];
  let dep;
  if(planar){
    bind('body',mat.epi,[2*edge,.82,3.865],[0,-.41,0],.025);
    dep=bind('depletion',mat.depletion,[2*edge-.012,1,3.966],[0,-.29,0],.045);
    // Dark material below the variable depletion face prevents a through-hole.
    bind('body',mat.epi,[2*edge-.03,.815,3.908],[0,-.412,0],.021);
    deforms.push(chargeRibbon(part.channel,mat.charge,2*edge,0,-.006,4.025,compact));
    bind('oxide',mat.oxide,[2.78,.132,3.98],[0,.066,0],.039);
    bind('gate',mat.gate,[2.43,gateTop-.132,3.86],[0,(gateTop+.132)/2,0],.058);
    if(!compact) {
      for(const s of [-1,1]) {
        bind('gate',mat.spacer,[.197,.61,3.86],[1.31*s,.437,0],.07);
        bind('gate',mat.silicide,[.078,.097,3.675],[1.18*s,gateTop+.025,0],.027);
      }
      bind('gate',mat.rim,[2.44,.04,3.87],[0,.22,0],.015);
      bind('gate',mat.rim,[2.44,.027,3.87],[0,gateTop-.095,0],.012);
    }
    for(let k=0;k<5;k++)tracks.push({y:-.075,z:2.077-.011*k,spread:.026});
  }else{
    bind('body',mat.isolation,[7.98,.29,3.98],[0,-.685,0],.047);
    dep=bind('depletion',mat.depletion,[2*edge,.15,3.65],[0,-.515,0]);
    if(fin) {
      for(const z of [-.87,.87]){
        bind('channel',mat.channel,[2*edge,1.38,.54],[0,.15,z],.071);
        deforms.push(chargeRibbon(part.channel,mat.charge,2*edge+.014,z,.85,.556,compact,.076));
        sleeve(part.oxide,mat.oxide,{width:.716,height:1.467,thickness:.079,depth:2.04,y:.1935,z,open:true,part:'oxide',segments:seg});
        sleeve(part.gate,mat.gate,{width:1.267,height:1.738,thickness:.26,depth:1.63,y:.329,z,open:true,part:'gate',segments:seg});
        for(const side of [-1,1]){
          bind('channel',mat.charge,[2*edge+.014,1.237,.028],[0,.162,z+side*.268],.009);
          tracks.push({y:.52,z:z+side*.292,spread:.21});
        }
      }
      bind('gate',mat.gate,[1.63,.215,3.40],[0,gateTop-.1075,0],.04);
    }else{
      for(const y of [-.25,.36,.97]){
        bind('channel',mat.channel,[2*edge,.176,2.35],[0,y,0],.078);
        deforms.push(chargeRibbon(part.channel,mat.charge,2*edge+.014,0,y+.093,2.363,compact,.054));
        sleeve(part.oxide,mat.oxide,{width:2.51,height:.333,thickness:.069,depth:2.04,y,part:'oxide',segments:seg});
        sleeve(part.gate,mat.gate,{width:2.765,height:.585,thickness:.11,depth:1.61,y,part:'gate',segments:seg});
        tracks.push({y:y+.028,z:1.192,spread:.02});
        tracks.push({y:y+.028,z:-1.192,spread:.02});
      }
      for(const s of [-1,1])bind('gate',mat.gate,[1.61,1.89,.251],[0,.423,s*1.498],.048);
      bind('gate',mat.gate,[1.61,.15,3.238],[0,gateTop-.075,0],.045);
    }
    if(!compact) {
      for(const s of [-1,1])bind('gate',mat.rim,[.065,.084,3.15],[.722*s,gateTop+.035,0],.026);
    }
  }
  const gPlugHeight=gateCap-.205-gateTop;
  contactArray(part.gate,mat.silicide,'gate',0,gateTop+gPlugHeight/2,gPlugHeight,1.35,3.19,compact);
  bind('gate',mat.copper,[1.41,.205,3.38],[0,gateCap-.1025,0],.055);
  if(!compact){
    bind('gate',mat.barrier,[1.36,.049,3.35],[0,gateCap-.2,0],.02);
    bind('gate',mat.rim,[1.18,.023,3.13],[0,gateCap+.003,0],.011);
    bind('gate',mat.copper,[1.146,.027,3.087],[0,gateCap+.009,0],.011);
  }

  const carriers=compact?null:glyphs(root,n?'electron':'hole',42,{radius:.059,fill:chanColor,glowStrength:.165});
  const belt=compact?null:markerBelt(root,0xf3d398,compact);
  if(belt) belt.root.position.set(0,-1.10,2.08);
  // Distinct materials per part permit highlighting one terminal without its twin.
  const unique=new Map();
  for(const [key,g] of Object.entries(part)){
    const owned=new Map();
    g.traverse(m=>{
      if(!m.isMesh)return;
      if(!unique.has(m.material))unique.set(m.material,key);
      else if(unique.get(m.material)!==key){
        if(!owned.has(m.material))owned.set(m.material,m.material.clone());
        m.material=owned.get(m.material);
      }
      m.material.userData.baseEmissive=m.material.emissive?.clone();
      m.material.userData.baseIntensity=m.material.emissiveIntensity;
      m.material.userData.baseColor=m.material.color.clone();
      m.material.userData.shadow=m.castShadow;
    });
  }

  let lastSelection=null,lastGhost=null;
  function style(selected,ghost) {
    if(lastSelection===selected&&lastGhost===ghost)return;
    lastSelection=selected;lastGhost=ghost;
    for(const [key,g] of Object.entries(part)){
      g.traverse(m=>{
        if(!m.isMesh)return;
        const a=m.material,ref=a.userData;
        if(a.emissive) {
          a.emissive.copy(ref.baseEmissive);
          a.emissiveIntensity=ref.baseIntensity;
          if(key===selected){
            a.emissive.copy(ref.baseColor);a.emissiveIntensity=.76;
          }
        }
        const fade=ghost&&(key==='gate'||key==='oxide');
        if(fade!==a.transparent){
          a.transparent=fade;
          a.depthWrite=!fade;
          a.opacity=fade?(key==='gate'?.19:.29):1;
          a.needsUpdate=true;
        }
        m.castShadow=ref.shadow&&!fade;
        m.renderOrder=fade?2:0;
      });
    }
  }
  let progress=0,lastTime;
  function update(state={},time=0) {
    const enabled=state.on??on;
    const {vov=enabled?.72:0,vd=enabled?.34:0,id=enabled?(n?1:-1)*.0004:0,
      exploded=0,selected='',ghost=false,flow=true,camera}=state;
    const ex=clamp(exploded);
    part.source.position.x=-(planar?.74:3.65)*ex;
    part.drain.position.x=(planar?.74:1.05)*ex;
    part.gate.position.set(planar?0:-3.95*ex,planar?1.25*ex:.25*ex,0);
    part.oxide.position.set(planar?0:-2.52*ex,planar?.68*ex:0,0);
    part.body.position.y=-.36*ex;
    for(const key of PARTS){
      const p=part[key].position;
      const init=initialAnchors[key];
      anchors[key][0]=init[0]+p.x;anchors[key][1]=init[1]+p.y;anchors[key][2]=init[2]+p.z;
    }
    style(selected,ghost);
    const drive=clamp(Math.max(vov,0)/1.1);
    if(planar) {
      dep.scale.y=.19+.41*clamp((vov+.45)/.85)+.105*clamp(vd/2);
      dep.position.y=-.5*dep.scale.y-.006;
      anchors.depletion[1]=dep.position.y;
    }
    const show=enabled&&vov>0;
    mat.charge.emissiveIntensity=show?(selected==='channel'?1.2:.36+drive*.65):0;
    for(const m of part.channel.children)if(m.material===mat.charge)m.visible=show;
    for(const deform of deforms)deform(show?vov:0,vd);
    if(compact)return;
    const dt=lastTime==null?0:Math.max(0,Math.min(.15,time-lastTime));
    lastTime=time;
    const motion=show&&flow&&Math.abs(id)>0&&vd>0;
    const intensity=clamp(Math.log1p(Math.abs(id)*1e6)/Math.log(25000));
    if(motion) progress=frac(progress+dt*(.12+intensity*.61));
    // With layers separated, the charge is still inspectable but a closed path would mislead.
    const moving=motion&&ex<.08;
    carriers.root.visible=moving;
    if(moving){
      carriers.begin(camera);
      const count=Math.min(42,Math.round(6+(planar?17:31)*intensity));
      for(let i=0;i<count;i++) {
        const track=tracks[i%tracks.length];
        const f=frac((i+.46*noise(i*5))/count+progress);
        const x=(f-.5)*(planar?5.04:2.99);
        const y=track.y+(noise(i*5+2)*2-1)*track.spread;
        const size=(.8+.46*noise(i+.25))*clamp(Math.sin(Math.PI*f)*6);
        carriers.put(i,x,y,track.z,size);
      }
      carriers.end(count);
    }
    belt.update(progress,n?-1:1,moving);
  }
  update({on},0);
  return {root,part,anchors,update};
}

