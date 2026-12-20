import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const rgb=(v,amount=1)=>new T.Color(v).multiplyScalar(amount);
export const pbr=(color,metalness=.65,roughness=.3,options={})=>new T.MeshStandardMaterial({color,metalness,roughness,...options});
export const lit=(color,intensity=1,opacity=1)=>new T.MeshBasicMaterial({color:rgb(color,intensity),transparent:opacity<1,opacity,depthWrite:opacity>=1});
export function group(parent,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
export function mesh(parent,geo,mat,x=0,y=0,z=0,shadow=true){
 const o=new T.Mesh(geo,mat);parent.add(o);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=shadow;return o
}
export function plate(parent,mat,[w,h,d],[x,y,z],radius=.02,shadow=true){
 return mesh(parent,radius>0?new RoundedBoxGeometry(w,h,d,2,Math.min(w/2,h/2,d/2,radius)):new T.BoxGeometry(w,h,d),mat,x,y,z,shadow)
}
export function instances(parent,material,items,geo=new T.BoxGeometry(),shadows=false){
 const o=new T.InstancedMesh(geo,material,items.length);
 const m=new T.Matrix4(),c=new T.Color();
 for(let i=0;i<items.length;i++){
  const [x,y,z,w,h,d,color]=items[i];
  m.makeScale(w,h,d);m.setPosition(x,y,z);o.setMatrixAt(i,m);
  if(color!=null)o.setColorAt(i,c.set(color))
 }
 o.castShadow=shadows;o.receiveShadow=shadows;
 parent.add(o);return o
}
export function wire(parent,mat,points,radius=.02,sections=7){
 const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)),false,'catmullrom',.13),Math.max(6,points.length*4),radius,sections,false);
 return mesh(parent,geo,mat,0,0,0,false)
}
export function paint(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');draw(ctx,w,h);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex
}
export function etch(parent,w,d,x,y,z,material,ry=0){
 const o=mesh(parent,new T.PlaneGeometry(w,d),material,x,y,z,false);o.rotation.order='YXZ';o.rotation.x=-Math.PI/2;o.rotation.y=ry;return o;
}
export function beamBox(a,b,tint,th=.04){
 const [x,y,z]=a,[u,v,w]=b;
 return [(x+u)/2,(y+v)/2,(z+w)/2,Math.abs(u-x)+th,Math.abs(v-y)+th,Math.abs(w-z)+th,tint]
}
// Discrete low-amplitude roughness, for anisotropic machined surfaces.
export function brushed(seed=33){
 const arr=new Uint8Array(256*256*4);
 const next=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 for(let y=0;y<256;y++){
  const row=next();
  for(let x=0;x<256;x++){
   const v=Math.floor(133+row*72+next()*50);
   arr.set([v,v,v,255],(y*256+x)*4);
  }
 }
 const tex=new T.DataTexture(arr,256,256);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.repeat.set(1,4);tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 return tex
}
export function range(n,map){return Array.from({length:n},(_,i)=>map(i))}
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const ease=x=>(x=clamp(x))*x*(3-2*x);
export const mix=(x,y,t)=>x+(y-x)*t;

