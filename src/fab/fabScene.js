import * as T from 'three';
import {mesh,plate,group,instances,pbr,lit,paint,etch,clamp,mix,ease,brushed} from '../gfx/parts.js';
import {carrier} from '../city/package.js';
import {crest} from '../city/hero.js';
import {layersAt} from './process.js';

const colors={si:0x566275,oxide:0x73c7ed,resist:0xd98959,expose:0xffcf81,implant:0x4991fc,film:0xacc6da,contact:0xcbd6df,copper:0xe39256};
function section(ctx){
 const {root,label}=ctx;
 const g=group(root,0,-.58,0);
 const q=group(g);
 const parts=[];
 const mat=Object.fromEntries(Object.entries(colors).map(([k,c])=>[k,pbr(c,['copper','contact'].includes(k)?.87:k==='si'?.65:.25,k==='copper'?.22:.32,{roughnessMap:k==='copper'?brushed():null})]));
 function slab(id,x,w,y,h,key,z=0,depth=5.1){
   const item=plate(q,mat[key],[w,h,depth],[x,y+h/2,z],.014);
   item.userData.pick=key;parts.push({id,item,y,h,key});return item
 }
 slab('base',0,10,-1.66,1.66,'si');
 const zones=[[-4.2,1.6],[-2.25,2.3],[0,2.2],[2.25,2.3],[4.2,1.6]];
 for(let i=0;i<zones.length;i++){
  const [x,w]=zones[i];const gap=i%2===1;
  slab(gap?'windowOxide':'oxide',x,w,0,.34,'oxide');
  slab(gap?'openResist':'resist',x,w,.34,.5,gap?'expose':'resist');
  if(gap){
   slab('implant',x,w,-.44,.447,'implant',.012,5.13);
   // Leave a narrow via opening within each wider implant window.
   for(const s of [-1,1])slab('film',x+s*.75,.8,0,1.11,'film');
   slab('removeContact',x,.7,0,1.11,'film');
   slab('contact',x,.7,0,1.11,'contact');
   slab('removeLine',x,w,1.11,.48,'film');
   slab('copper',x,w,1.11,.48,'copper');
  }else slab('film',x,w,.34,1.25,'film');
 }
 slab('excess',0,10,1.59,.34,'copper');
 const optics=group(g);
 const maskMat=pbr(0x9aacbd,.83,.26);
 for(const [i,[x,w]] of zones.entries()){
  if(i%2===0)plate(optics,maskMat,[w,.093,5.1],[x,2.61,0],.027);
  else plate(optics,new T.MeshBasicMaterial({color:0xa99cff,opacity:.17,depthWrite:false,transparent:true,blending:T.AdditiveBlending}),[w,2.87,5.06],[x,2.24,0],.008,false);
 }
 const beam=group(g);
 const balls=instances(beam,lit(0x90c6ff,2.8),Array.from({length:106},()=>[0,0,0,.1,.1,.1]),new T.SphereGeometry(.5,10,8));
 const pad=group(g);
 mesh(pad,new T.CylinderGeometry(3.3,3.3,.31,96),pbr(0xbfc1c8,.88,.28,{roughnessMap:brushed()}),0,.18,0);
 mesh(pad,new T.CylinderGeometry(3.25,3.25,.09,96),pbr(0xded3c4,.22,.5),0,0,0);
 const stripe=plate(pad,pbr(0x646468,.85,.28),[6.44,.015,.11],[0,.34,0],.005);
 const m=new T.Matrix4();
 const tagList=[
  ['Si',[-2.8,-1.43,2.62],'base'],['SiO₂',[.1,-.41,2.64],'oxide'],['PR',[3.95,.11,2.66],'resist'],
  ['n⁺',[-2.28,-.79,2.64],'implant'],['ILD',[.03,.39,2.64],'film'],['W',[-2.25,.02,2.64],'contact'],['Cu',[2.24,.82,2.64],'copper']
 ].map(([txt,pos,k])=>({tag:label(txt,pos),k}));
 let cached=-1;
 return {g,update(s,time,u){
    const a=layersAt(s.stage,u);
    const qty={base:1,...a,removeContact:a.film*(1-a.cut),removeLine:a.film*(1-a.cut)};
    for(const {item,id,y,h,key} of parts){
     const v=qty[id]??1;
     item.visible=v>.00001;item.scale.y=Math.max(.00001,v);
     item.position.y=id==='implant'?.005-h*v/2:y+h*v/2;
    }
    mat.expose.color.copy(mat.resist.color).lerp(new T.Color(colors.expose),a.exposed);
    mat.expose.emissive.set(0xf59927).multiplyScalar(a.exposed*.34);
    if(cached!==s.section){
     cached=s.section;q.scale.z=s.section?.34:1;
     for(const {tag} of tagList)tag.position.z=s.section?.9:2.64;
    }
    optics.visible=s.stage===2&&u>.15;
    optics.position.y=(1-ease((u-.15)*4))*.7+.04*Math.sin(time*1.6);
    beam.visible=s.stage===5;
    if(beam.visible)for(let i=0;i<balls.count;i++){
     const f=(time*.69+i*.618)%1,x=(i%2?2.25:-2.25)+Math.sin(i*49.19)*.86,z=Math.sin(i*8.31)*(s.section?.67:2.14);
     const y=mix(3.87,-.35,f);
     m.makeScale(.067,.105,.067);m.setPosition(x,y,z);balls.setMatrixAt(i,m);balls.instanceMatrix.needsUpdate=true
    }
    pad.visible=s.stage===8&&u<.97;
    pad.position.set(Math.sin(time*2.05)*2.55,1.97-.34*u+2*ease((u-.73)*4),0);
    pad.rotation.y=time*2.77;
    for(const {tag,k} of tagList)tag.visible=s.tags&&qty[k]>.72;
  }}
}
function wafer(ctx,s){
 const {root}=ctx;const g=group(root);
 const baseMesh=mesh(g,new T.CylinderGeometry(5.2,5.23,.165,192),pbr(0x8496ab,.92,.18),0,-.11,0);
 const surf=new T.MeshPhysicalMaterial({color:0x7e93b6,metalness:.86,roughness:.19,clearcoat:.9,iridescence:.98,iridescenceIOR:1.75,iridescenceThicknessRange:[180,560]});
 const disk=mesh(g,new T.CylinderGeometry(5.21,5.21,.025,192),surf,0,-.018,0);
 const rim=mesh(g,new T.TorusGeometry(5.207,.024,8,192),pbr(0xcfdeef,.84,.2));rim.rotation.x=-Math.PI/2;
 const polish=group(g);
 const arm=mesh(polish,new T.CylinderGeometry(4.65,4.65,.82,128),pbr(0x96969f,.88,.26,{roughnessMap:brushed()}),0,0,0);
 mesh(polish,new T.CylinderGeometry(1.56,1.56,.54,64),pbr(0x323233,.64,.2),0,.68,0);
 const dieMat=pbr(0xffffff,.7,.32);
 const dies=instances(g,dieMat,s.map.sites.map(p=>[0,0,0,1,1,1,0x3868a1]));
 dies.userData.pick='die';
 const inner=instances(g,pbr(0xffffff,.61,.32),s.map.sites.map(()=>[0,0,0,1,1,1,0x75a6c2]));
 const dieMarks=instances(g,pbr(0xe6bb7d,.76,.35),s.map.sites.flatMap(()=>[[0,0,0,1,1,1],[0,0,0,1,1,1]]));
 const tester=group(g);
 for(let j of [-1,1]){
   const pr=mesh(tester,new T.CylinderGeometry(.059,.006,.95,16),pbr(0xfcc779,.85,.18),j*.24,.47,0);
   pr.rotation.z=-j*.19;
 }
 plate(tester,pbr(0x9cacbe,.75,.34),[1.24,.11,.33],[0,.95,0],.035);
 const mark=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry()),lit(0xffffff,3));g.add(mark);
 const m=new T.Matrix4(),color=new T.Color();
 let key='';
 const place=(o,i,x,y,z,w,h,d)=>{m.makeScale(w,h,d);m.setPosition(x,y,z);o.setMatrixAt(i,m)};
 return {g,update(s,time,u){
   const raw=s.stage===0,test=s.stage===9,split=s.stage===10;
   const sites=s.map.sites,scale=10.4/s.map.diameter,pitch=scale*s.map.pitch;
   const gap=split?.15*u:0,off=pitch*(1+gap);
   disk.visible=baseMesh.visible=rim.visible=!split;dies.visible=inner.visible=dieMarks.visible=!raw;
   polish.visible=raw&&u<.99;polish.rotation.y=time*1.6;polish.position.y=.49+ease((u-.46)*2)*5;
   const scanned=test?Math.floor(u*sites.length):sites.length;
   const active=Math.min(sites.length-1,u<1&&test?scanned:s.probe);
   const b=sites[active];
   tester.visible=test;mark.visible=test||split;
   tester.position.set(b.i*off,.067+.052*Math.abs(Math.sin(time*6)),b.j*off);
   const h=split&&b.pass?1.05*u:0;
   mark.position.set(b.i*off,h+.075,b.j*off);mark.scale.set(.99*pitch,.06,.99*pitch);
   const id=[s.stage,scanned,active,gap,s.map.density].join('/');
   if(!raw&&id!==key){
    key=id;
    for(const p of sites){
     const i=p.id,x=p.i*off,z=p.j*off,y=i===active?h:0;
     place(dies,i,x,y+.019,z,pitch*.962,.079,pitch*.962);
     const code=i>=scanned?0x546c90:p.pass?0x39758b:0xc24240;
     dies.setColorAt(i,color.set(code));
     place(inner,i,x,y+.066,z,pitch*.74,.024,pitch*.74);
     inner.setColorAt(i,color.set(i>=scanned?0xa8b8c9:p.pass?0x6ccfbf:0xe87e6f));
     for(let j=0;j<2;j++)place(dieMarks,i*2+j,x+pitch*(j?.21:-.21),y+.082,z,pitch*.058,.011,pitch*.618)
    }
    for(const o of [dies,inner,dieMarks]){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;o.computeBoundingSphere()}
   }
  }}
}
function packageStage(ctx){
 const g=group(ctx.root);const pkg=carrier(g);
 const die=plate(g,pbr(0x284368,.8,.31),[10.2,.21,8.52],[0,.092,0],.065);
 const cap=group(g);
 plate(cap,pbr(0x777a80,.95,.3,{roughnessMap:brushed()}),[11.8,.49,10.13],[0,.465,0],.16);
 plate(cap,pbr(0xb8babc,.93,.26,{roughnessMap:brushed()}),[10.94,.226,9.26],[0,.735,0],.105);
 const mark=crest(cap);mark.position.y=.917;
 return {g,update(s,time,u){pkg.explode(1-ease(u*2.1));cap.position.y=4.8*(1-ease((u-.25)*1.36));die.position.y=.092+1.9*(1-ease(u*2.2))}}
}
export function fabrication(ctx,initial){
 const {camera,frame,controls,fly,fx,floor,scene,key}=ctx;
 const kind=initial.stage===0||initial.stage===9||initial.stage===10?'wafer':initial.stage===11?'pack':'section';
 const model=kind==='wafer'?wafer(ctx,initial):kind==='pack'?packageStage(ctx):section(ctx);
 let reset=()=>{},phase=initial.replay?0:1,old=initial.stage,token=initial.token,stop=false;
 const goal=s=>kind==='section'?(s.section?[[.02,1.3,20.2],[0,.01,0]]:[[9.6,9.5,18.9],[0,.18,0]]):kind==='wafer'?[[8,15.6,17.2],[0,0,0]]:[[15,16,23],[0,.19,0]];
 const align=(s,immediate)=>{const [v,a]=goal(s);let pos=v.map(x=>x/Math.min(1,ctx.size.aspect/1.42));
  if(immediate)frame(pos,a,27);else fly(pos,a,.85,27)};
 align(initial,true);
 floor.position.y=kind==='wafer'?-.54:kind==='pack'?-3.34:-2.31;
 floor.material.opacity=.4;key.intensity=1.8;scene.environmentIntensity=.86;fx.aperture=kind==='section'?2.8:4.4;fx.glow=.16;
 controls.minDistance=4;controls.maxDistance=58;
 let lastSection=initial.section,lastFraction=-1;
 return {reset(s){align(s,false);stop=false},interrupt(){stop=true},
  pick(hit,s){if(hit.object.userData.pick==='die')s.select(hit.instanceId);else s.material(hit.object.userData.pick)},
  update(s,time,dt){
   if(s.stage!==old||s.token!==token){phase=0;old=s.stage;token=s.token}
   if(s.section!==lastSection){lastSection=s.section;align(s,false)}
   phase=clamp(phase+dt/1.65);
   const amount=s.scrub!=null?s.scrub:s.replay?phase:1;
   if(ctx.motion){scene.environmentRotation.y=.36*Math.sin(time*.34);if(s.cinema&&!stop)model.g.rotation.y=.21*Math.sin(time*.5)}
   if(!s.cinema&&s.scrub==null){const f=Math.floor(amount*40)/40;if(f!==lastFraction){lastFraction=f;s.progress(f)}}
   model.update(s,time,amount)
  }}
}

