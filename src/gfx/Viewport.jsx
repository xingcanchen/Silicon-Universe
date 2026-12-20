import * as THREE from 'three';
import React,{useRef,useState,useLayoutEffect} from 'react';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {useLab} from '../shared/ui.jsx';
import {studio,optics} from './optics.js';
import {Crosshair} from 'lucide-react';
import './viewport.css';

const pools=[];
function acquire(){
 let slot=pools.find(x=>!x.busy);
 if(!slot){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true,premultipliedAlpha:false});
  renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  renderer.info.autoReset=false;
  renderer.domElement.className='sugl';
  slot={renderer,env:studio(renderer)};pools.push(slot)
 }
 slot.busy=true;return slot;
}
function freeObjects(scene,env){
 const assets=new Set();
 scene.traverse(o=>{
  if(o.isLight&&o.shadow)assets.add(o.shadow);
  if(o.isInstancedMesh)assets.add(o);
  if(o.geometry)assets.add(o.geometry);
  if(o.material)for(const m of [].concat(o.material)){
   assets.add(m);
   for(const t of Object.values(m))if(t?.isTexture&&t!==env)assets.add(t);
  }
 });
 for(const a of assets) a.dispose?.()
}
const tm=()=>performance.now();
const extent=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function Viewport({build,state,sceneKey='main',className='',style,resetButton=true,interactive=true,onReady}){
 const wrap=useRef(),labels=useRef(),reset=useRef(),latest=useRef(state);
 const lab=useLab(),{quality,t}=lab;
 const labRef=useRef(lab);labRef.current=lab;latest.current=state;
 const [error,setError]=useState('');
 useLayoutEffect(()=>{
  const parent=wrap.current,layer=labels.current;
  let pool;
  try{pool=acquire()}catch(e){console.error(e);setError(String(e));return}
  const {renderer,env}=pool;
  const canvas=renderer.domElement;parent.prepend(canvas);
  renderer.transmissionResolutionScale=quality==='ultra'?1:.55;
  renderer.shadowMap.enabled=quality!=='eco'&&labRef.current.settings.shadows;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=true;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.025,400);
  scene.environment=env.texture;scene.environmentIntensity=.95;
  const root=new THREE.Group();scene.add(root);
  const hemi=new THREE.HemisphereLight(0xb5d6ff,0x52607c,.65);
  const key=new THREE.DirectionalLight(0xfff4e6,2.1);
  key.position.set(-6,13,7);key.castShadow=true;
  const ss=quality==='ultra'?2048:1024;key.shadow.mapSize.set(ss,ss);
  Object.assign(key.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.2,far:46});key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.0003;key.shadow.normalBias=.014;key.shadow.radius=3;
  const rim=new THREE.DirectionalLight(0x68b7ff,2.3);rim.position.set(4,5,-8);
  const fill=new THREE.DirectionalLight(0xe6f3ff,.55);fill.position.set(8,3,4);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(75,75),new THREE.ShadowMaterial({opacity:.3,transparent:true,depthWrite:false}));
  floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;floor.position.y=-3.1;
  scene.add(hemi,key,rim,fill,floor);
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.12;
  controls.enabled=interactive;controls.rotateSpeed=.62;controls.zoomSpeed=1.05;
  controls.minDistance=.25;controls.maxDistance=90;
  const fx={aperture:1.7,glow:.145,focus:null,exposure:1};
  const post=optics(renderer,quality);
  let width=0,height=0,time=0,prior=null,tween=null,frameID=null,disposed=false,lastSim=null;
  let builder={},home=null,dirty=true,interactionUntil=0,dragging=false;
  const invalidate=()=>{dirty=true;interactionUntil=tm()+680};
  const orbitStart=()=>{dragging=true;invalidate()};
  const orbitEnd=()=>{dragging=false;invalidate()};
  controls.addEventListener('start',orbitStart);
  controls.addEventListener('end',orbitEnd);
  function frame(pos,target=[0,0,0],fov=34){
    camera.fov=fov;camera.position.set(...pos);controls.target.set(...target);
    camera.updateProjectionMatrix();camera.lookAt(controls.target);controls.update();
    home={pos:[...pos],target:[...target],fov};controls.saveState()
  }
  function fly(pos,target=[0,0,0],seconds=.85,fov=camera.fov){
    tween={p:camera.position.clone(),a:controls.target.clone(),s:camera.fov,d:0,t:seconds,to:new THREE.Vector3(...pos),end:new THREE.Vector3(...target),fov}
  }
  frame([8,6.5,11]);
  const tags=[];
  function label(str,pos,opts={}){
   const o=new THREE.Object3D(),e=document.createElement('div');
   e.className='su-tag'+(opts.className?' '+opts.className:'');e.textContent=str;
   if(opts.color)e.style.setProperty('--tag',opts.color);
   if(opts.size)e.style.fontSize=typeof opts.size==='number'?opts.size+'px':opts.size;
   o.position.set(...pos);o.element=e;root.add(o);layer.append(e);tags.push(o);return o;
  }
  const ctx={THREE,scene,root,renderer,camera,controls,frame,fly,label,quality,fx,floor,key,rim,fill,hemi,
    get size(){return {width,height,aspect:width/Math.max(1,height)}},get motion(){return labRef.current.settings.motion},
    get lang(){return labRef.current.lang},get paused(){return labRef.current.paused},get lab(){return labRef.current}};
  function resize(){
    const w=parent.clientWidth,h=parent.clientHeight;
    if(!w||!h)return;
    dirty=true;width=w;height=h;
    const dpr=quality==='eco'?Math.min(devicePixelRatio,.78):quality==='ultra'?Math.min(devicePixelRatio*1.15,2):Math.min(devicePixelRatio,1.35);
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
    post.resize(canvas.width,canvas.height);
    camera.aspect=w/h;camera.updateProjectionMatrix();builder.resize?.(w,h)
  }
  resize();
  try{builder=build(ctx,latest.current)||{};builder.resize?.(width,height);onReady?.(ctx)}
  catch(e){console.error(e);setError(String(e))}
  reset.current=()=>{invalidate();if(builder.reset)builder.reset(latest.current);else if(home)fly(home.pos,home.target,.68,home.fov)};
  const resizer=new ResizeObserver(resize);resizer.observe(parent);
  let down=null;
  const press=e=>{down=[e.clientX,e.clientY];tween=null;builder.interrupt?.(latest.current)};
  const wheel=()=>{tween=null;builder.interrupt?.(latest.current)};
  const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
  const release=e=>{
   if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5||!builder.pick)return;
   const r=canvas.getBoundingClientRect();
   mouse.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
   ray.setFromCamera(mouse,camera);
   const pickables=[];root.traverseVisible(o=>{if(o.userData.pick!==undefined)pickables.push(o)});
   const hit=ray.intersectObjects(pickables,false)[0];if(hit) builder.pick(hit,latest.current);
   down=null
  };
  canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointerup',release);canvas.addEventListener('wheel',wheel,{passive:true});
  const tagPos=new THREE.Vector3();
  function paint(now,manualDt){
    if(disposed||!width||!height)return;
    const lab=labRef.current;
    const dt=manualDt??(prior==null?0:extent((now-prior)/1000,0,.075));prior=now;
    const interacting=dragging||now<interactionUntil;
    const unchanged=!dirty&&lastSim===latest.current&&manualDt===undefined;
    if(unchanged&&(!lab.active||(lab.paused&&!interacting&&!tween&&!builder.settling?.())))return;
    dirty=false;
    const ticks=lab.paused||!lab.active?0:dt;
    time+=ticks;
    if(tween){
     const u=tween.t>0?Math.min(1,(tween.d+=dt)/tween.t):1;
     const w=u*u*(3-2*u);
     camera.position.lerpVectors(tween.p,tween.to,w);controls.target.lerpVectors(tween.a,tween.end,w);
     camera.fov=tween.s+(tween.fov-tween.s)*w;camera.updateProjectionMatrix();
     if(u===1)tween=null
    }
    if(ticks&&lab.settings.motion)rim.position.x=4+Math.sin(time*.45)*1.1;
    lastSim=latest.current;
    builder.update?.(latest.current,time,ticks);
    if(!lab.paused||interacting)controls.update(ticks);
    else camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    renderer.info.reset();
    post.draw(scene,camera,lab.settings,camera.position.distanceTo(controls.target),fx);
    const info=renderer.info.render;
    if(lab.sceneInfo)lab.sceneInfo.current={calls:info.calls,triangles:info.triangles,width:canvas.width,height:canvas.height,geometries:renderer.info.memory.geometries};
    for(const obj of tags){
      let shown=true,p=obj;
      while(p){if(!p.visible){shown=false;break}p=p.parent}
      const el=obj.element;
      if(shown){
        obj.getWorldPosition(tagPos).project(camera);
        shown=Math.abs(tagPos.z)<=1&&Math.abs(tagPos.x)<1.1&&Math.abs(tagPos.y)<1.05;
        if(shown)el.style.transform='translate3d('+((tagPos.x+1)*.5*width).toFixed(1)+'px,'+((1-tagPos.y)*.5*height).toFixed(1)+'px,0) translate(-50%,-50%)'
      }
      el.hidden=!shown;
    }
  }
  const loop=now=>{
    if(disposed)return;
    try{paint(now)}catch(e){console.error(e);setError(String(e));return}
    frameID=requestAnimationFrame(loop);
  };
  loop(tm());
  return ()=>{
    disposed=true;cancelAnimationFrame(frameID);resizer.disconnect();controls.removeEventListener('start',orbitStart);controls.removeEventListener('end',orbitEnd);controls.dispose();
    canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('pointerup',release);canvas.removeEventListener('wheel',wheel);
    builder.dispose?.();post.dispose();freeObjects(scene,env.texture);renderer.renderLists.dispose();renderer.setRenderTarget(null);
    layer.replaceChildren();canvas.remove();pool.busy=false;reset.current=null;
    if(labRef.current.sceneInfo)labRef.current.sceneInfo.current=null
  }
 },[build,sceneKey,quality,lab.settings.shadows,interactive]);
 return <div ref={wrap} className={'su-viewport fill '+className} style={style}>
  <div className="su-labels fill" ref={labels}/>
  {error?<div className="su-glerror">{t('三维场景加载失败。请检查 WebGL2 和显卡驱动。','3D scene failed. Check WebGL2 and the graphics driver.')}<pre>{error}</pre></div>:
  interactive&&resetButton&&<button className="su-reframe" onClick={()=>reset.current?.()} title={t('恢复相机视角','Recenter camera')} aria-label={t('恢复相机视角','Recenter camera')}><Crosshair size={17}/></button>}
 </div>
}

