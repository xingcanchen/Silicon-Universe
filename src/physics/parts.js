import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const frac=v=>v-Math.floor(v);
export const noise=i=>frac(45678.719*Math.sin(19.3137*i+7.178));
export const V=(...a)=>new THREE.Vector3(...a);
export const Y=V(0,1,0);

/** Preserve the artist's bearing while fitting a moving set of spheres into a
 * perspective view. Used only by automatic framing, never by user navigation. */
const basisEye=V(),basisUp=V(),basisRight=V(),relative=V();
export function orbitWithin(camera,target,points,radius=0,margin=.89) {
  const distance=basisEye.subVectors(camera.position,target).length();
  basisEye.normalize();
  basisRight.crossVectors(Y,basisEye).normalize();
  basisUp.crossVectors(basisEye,basisRight);
  const slopeY=1/(margin*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5)));
  const slopeX=slopeY/camera.aspect;
  const rimX=radius*Math.hypot(1,slopeX),rimY=radius*Math.hypot(1,slopeY);
  let required=distance;
  for(const p of points) {
    relative.subVectors(p,target);
    const x=Math.abs(relative.dot(basisRight))*slopeX+rimX;
    const y=Math.abs(relative.dot(basisUp))*slopeY+rimY;
    required=Math.max(required,relative.dot(basisEye)+Math.max(x,y));
  }
  if(required>distance)camera.position.copy(target).addScaledVector(basisEye,required);
  camera.lookAt(target);
}

/** Original procedural microsurface. Gently brushed contacts, etched bulk silicon.
 * Geometry UVs of the machined panels are planar. Filtered mip levels avoid
 * shimmering lines at grazing angles or when the whole device is zoomed out. */
export function finishTexture(brushed=false) {
  const n=192,bytes=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i;
    const fine=noise(k*.39);
    const grain=brushed?
      .51*noise(i)+.17*Math.sin(i*.55)*Math.sin(Math.PI*j/n)+.32*fine:
      .38*noise(2.13*Math.floor(i/3)+Math.floor(j/3)*12.7)+.62*fine;
    const edge=Math.min(i,j,n-1-i,n-1-j);
    const shade=1-.12*Math.exp(-edge*.115);
    const sheen=brushed?.85+.13*Math.cos(1.8+i*.028+j*.008):.94+.055*Math.cos(j*.018-.7);
    const gray=Math.round(255*clamp((.86+.235*grain)*shade*sheen));
    bytes[4*k]=bytes[4*k+1]=bytes[4*k+2]=gray;
    bytes[4*k+3]=255;
  }
  const tex=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.anisotropy=4;
  tex.needsUpdate=true;
  return tex;
}

export function material(color,metalness=.45,roughness=.28,options={}) {
  return new THREE.MeshStandardMaterial({color,metalness,roughness,...options});
}
export function clear(color,opacity=.25,options={}) {
  return material(color,.2,.22,{transparent:true,opacity,depthWrite:false,...options});
}
export function solid(color,options={}) {
  return new THREE.MeshBasicMaterial({color,toneMapped:false,...options});
}
export function lightSurface(color,power=.65,options={}) {
  return material(color,.28,.26,{emissive:color,emissiveIntensity:power,...options});
}

export function group(parent,name) {
  const g=new THREE.Group();
  g.name=name||'';
  parent.add(g);
  return g;
}
export function mesh(parent,geometry,mat,xyz=[0,0,0],pick=null,shadow=true) {
  const m=new THREE.Mesh(geometry,mat);
  m.position.fromArray(xyz);
  m.castShadow=m.receiveShadow=shadow&&!mat.transparent;
  if(pick!=null) m.name=m.userData.pick=pick;
  parent.add(m);
  return m;
}
export function box(parent,mat,size,xyz,pick,radius=.045,segments=2) {
  const geometry=radius>0? new RoundedBoxGeometry(...size,segments,radius) : new THREE.BoxGeometry(...size);
  return mesh(parent,geometry,mat,xyz,pick);
}
export function instances(parent,geometry,mat,count,pick=null,shadow=false) {
  const m=new THREE.InstancedMesh(geometry,mat,count);
  if(pick!=null) m.name=m.userData.pick=pick;
  m.castShadow=m.receiveShadow=shadow;
  parent.add(m);
  return m;
}
export function dynamic(m) {
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled=false;
  return m;
}

const transform=new THREE.Object3D();
export function instance(m,i,x,y,z,sx=1,sy=sx,sz=sx) {
  transform.position.set(x,y,z);
  transform.scale.set(sx,sy,sz);
  transform.quaternion.identity();
  transform.updateMatrix();
  m.setMatrixAt(i,transform.matrix);
}
const delta=V();
export function segment(m,i,a,b,r=1) {
  delta.subVectors(b,a);
  transform.position.lerpVectors(a,b,.5);
  transform.scale.set(r,delta.length(),r);
  transform.quaternion.setFromUnitVectors(Y,delta.normalize());
  transform.updateMatrix();
  m.setMatrixAt(i,transform.matrix);
}
export function finish(m,count) {
  if(count!==undefined) m.count=count;
  m.instanceMatrix.needsUpdate=true;
  if(m.instanceColor) m.instanceColor.needsUpdate=true;
}
export function line(parent,mat,points) {
  const m=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p=>V(...p))),mat);
  parent.add(m);
  return m;
}
export function wireBox(parent,size,xyz,color,opacity=.55) {
  const box=new THREE.BoxGeometry(...size);
  const geo=new THREE.EdgesGeometry(box);
  box.dispose();
  const wire=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false}));
  wire.position.fromArray(xyz);
  parent.add(wire);
  return wire;
}

/** Instanced spheres for electrons or annuli for holes with soft camera-facing halo.
 * No sprites or image assets. Every position and size is supplied by the model view. */
export function glyphs(parent,type,capacity,{fill,halo=true,radius=1,glowStrength=.23}={}) {
  const root=group(parent,type+'-markers');
  const hole=type==='hole';
  const color=fill || (hole?0xffad6b:0x66f6e5);
  const core=dynamic(instances(root,hole?new THREE.TorusGeometry(.75,.21,8,26):
    new THREE.SphereGeometry(.76,14,10),solid(color),capacity));
  const glow=halo?dynamic(instances(root,new THREE.PlaneGeometry(2,2),
    new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
      uniforms:{tint:{value:new THREE.Color(color)},intensity:{value:glowStrength}},
      vertexShader:`
        varying vec2 v;
        void main() {
          v=uv*2.-1.;
          vec4 view=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          float r=length((modelViewMatrix*instanceMatrix)[0].xyz);
          view.xy+=position.xy*r*3.1;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        uniform float intensity;
        varying vec2 v;
        void main(){
          float a=dot(v,v);
          gl_FragColor=vec4(tint,intensity*max(0.,exp(-4.8*a)-.009));
          #include <colorspace_fragment>
        }`
    }),capacity)):null;
  const quatern=new THREE.Quaternion(),rootInv=new THREE.Quaternion();
  function begin(camera) {
    if(hole && camera) {
      root.getWorldQuaternion(rootInv).invert();
      camera.getWorldQuaternion(quatern).premultiply(rootInv);
    }
  }
  function put(i,x,y,z,s=1) {
    transform.position.set(x,y,z);
    transform.scale.setScalar(radius*s);
    transform.quaternion.copy(quatern);
    transform.updateMatrix();
    core.setMatrixAt(i,transform.matrix);
    if(glow) glow.setMatrixAt(i,transform.matrix);
  }
  function end(n) {
    finish(core,n);
    if(glow) finish(glow,n);
  }
  return {root,begin,put,end};
}
