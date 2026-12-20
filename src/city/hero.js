import * as T from 'three';
import {carrier,silicon,glowSheet} from './package.js';
import {interconnect,tracePath} from './interconnect.js';
import {design} from './layout.js';
import {group,plate,pbr,lit,instances,paint,etch,brushed,clamp,mix,rgb} from '../gfx/parts.js';
export function crest(parent){
 const center=group(parent,0,.513,0);
 const plateMat=pbr(0x152438,.74,.27,{roughnessMap:brushed()});
 plate(center,pbr(0xe0b680,.88,.25),[3.08,.133,2.82],[0,0,0],.056);
 plate(center,plateMat,[3.035,.166,2.775],[0,.029,0],.063);
 const ink=paint(1024,920,(c,w,h)=>{
  c.strokeStyle='#dbd9ca';c.lineWidth=2.5;c.strokeRect(40,40,w-80,h-80);
  for(let i=0;i<15;i++)for(const y of [54,h-55])c.fillStyle='#dfa86f',c.fillRect(65+18*i,y,10,4);
  c.save();c.translate(349,115);c.scale(3.4,3.4);c.fillStyle='#dcecff';
  c.fill(new Path2D('M48 3 89 26.5 78 33 48 15.7 19 32.2v11.5l29 16.8 28.7-16.6 11 6.3L48 73.4 8 50.3V25.9Z M48 93 7 69.5 18 63l30 17.3 29-16.5V52.4l11-6.3v24L48 93Z'));
  c.fillStyle='#f1b06e';c.fill(new Path2D('m48 23 25 14.5L48 52 23 37.5Z'));c.restore();
  c.textAlign='center';c.font='bold 97px Space, sans-serif';c.fillStyle='#fbfbff';c.fillText('Silicon Universe',512,581);
  c.font='500 35px Plex, monospace';c.fillStyle='#b6d4f6';c.fillText('R V 3 2 I   /   0 1',512,680);
  c.fillStyle='#d3a570';for(let i=0;i<96;i++)c.fillRect(180+i*7,760,1+(i*127%5),52);
 });
 etch(center,3.02,2.767,0,.114,0,new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false}));
 return center
}
export function hero(ctx,initial){
 const {root,scene,camera,frame,controls,floor,key,rim,fx}=ctx;
 const d=design(245), carrierModel=carrier(root,true), chip=silicon(root,d,true),layers=interconnect(root,d,true);
 root.traverse(o=>{if(o.material?.color&&!o.material.userData.toned){o.material.userData.toned=true;const c=o.material.color;if(c.b>c.r*1.05)c.lerp(new T.Color().setScalar((c.g+c.r)*.4),.73)}if(o.instanceColor){const c=new T.Color();for(let i=0;i<o.count;i++){o.getColorAt(i,c);if(c.b>c.r*1.04)c.lerp(new T.Color().setScalar((c.r+c.g)*.4),.81);o.setColorAt(i,c)}}});
 const crestGroup=crest(root);
 const tracks=[4,14,24,53,79].map((_,i)=>tracePath(root,d,i===1||i===4?0xffbd68:0x6bcafb));
 const marks=[4,14,24,53,79].map(i=>d.nets.slice(i).find(n=>!n.local).id);
 // Etched, clear passivation and four exposed edge highlights.
 const glass=new T.MeshPhysicalMaterial({color:0x4d8fcc,roughness:.17,metalness:.44,opacity:.14,transparent:true,depthWrite:false,clearcoat:1,clearcoatRoughness:.09,side:T.FrontSide});
 const lid=plate(root,glass,[10.21,.31,8.52],[0,.315,0],.094,false);
 const rimItems=[];
 for(let s of [-1,1]){
  rimItems.push([s*5.052,.47,0,.017,.017,8.38,0x9cd6ff],[0,.47,s*4.196,10.08,.017,.017,0xe6b687]);
 }
 instances(root,lit(0xffffff,1.16),rimItems);
 layers.update(0,0,'overview',false,false);
 for(const x of [...layers.traces,layers.risers,chip.fin,chip.tops,chip.links]){x.material.color.multiplyScalar(.65);x.material.roughness=.47;x.material.metalness=.86}
 const reflection=glowSheet(root,21,18,0,-1.91,0,0x6e644f,.11);
 const point=new T.PointLight(0x9caaff,24,16,2);point.position.set(-6,2,-6);root.add(point);
 const warm=new T.PointLight(0xffb667,46,14,2);warm.position.set(6,3,7);root.add(warm);
 const line=new T.DirectionalLight(0xeaf9ff,1.7);line.position.set(-4,2,-4);scene.add(line);
 key.intensity=1.17;rim.intensity=1.92;scene.environmentIntensity=.78;
 floor.position.y=-1.88;floor.material.opacity=.33;fx.glow=.145;fx.aperture=8.3;fx.exposure=.79;
 controls.minDistance=10;controls.maxDistance=74;controls.enablePan=false;
 controls.minPolarAngle=.045;controls.maxPolarAngle=2.6;
 let freeze=false,turned=0;
 const position=()=>{frame([17.9,20.1,30.2],[0,-.16,0],35);freeze=false};
 position();
 const fit=(w,h)=>{
  camera.setViewOffset(w,h,-w*(w/h<1.35?.135:.185), .064*h,w,h);
  camera.fov=clamp(23.4/(w/h/1.8)**.44,18.8,35);camera.updateProjectionMatrix()
 };
 return {resize:fit,reset(){position();fit(ctx.size.width,ctx.size.height)},interrupt(){freeze=true},
 update(s,time,dt){
   if(ctx.motion&&!freeze)turned+=dt;
   root.rotation.y=-.195+Math.sin(turned*.154)*.17;
   root.rotation.z=.035*Math.sin(turned*.29);
   root.position.y=.11*Math.sin(turned*.86);
   if(ctx.motion){warm.position.x=4+Math.sin(turned*.36)*4;scene.environmentRotation.y=-.42+Math.sin(turned*.26)*.32}
   for(let i=0;i<tracks.length;i++)tracks[i].update(marks[i],0,time*.49+i*1.51);
   crestGroup.position.y=.562;
   lid.material.opacity=.09+.02*Math.sin(time*.47)
 },dispose(){layers.dispose()}}
}

