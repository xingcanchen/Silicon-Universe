import React from 'react';
import {createRoot} from 'react-dom/client';
import {LabContext} from '../src/shared/ui.jsx';
import {Viewport} from '../src/gfx/Viewport.jsx';
import {hero} from '../src/city/hero.js';

// Use the application's real chip, reframed for the right-hand column.
function chip(ctx){
 const view=hero(ctx);
 ctx.controls.enableZoom=false;
 view.resize=(w,h)=>{
   ctx.camera.clearViewOffset();
   ctx.camera.aspect=w/Math.max(h,1);
   ctx.camera.fov=Math.min(42,Math.max(19,29/ctx.camera.aspect));
   ctx.camera.updateProjectionMatrix()
 };
 return view
}
export function mount(element,en){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const still=matchMedia('(pointer:coarse)').matches||reduced;
 if(still||!window.WebGL2RenderingContext)return ()=>{};
 const lab={settings:{motion:true,shadows:true,bloom:true,focus:true},quality:'high',lang:en?'en':'zh',t:(a,b)=>en?b:a,active:true,paused:false};
 const section=element.parentElement;
 const root=createRoot(element);
 const observer=new IntersectionObserver(([entry])=>{lab.active=entry.isIntersecting},{threshold:.01});
 observer.observe(section);
 const ready=({renderer})=>{
  const canvas=renderer.domElement;
  canvas.addEventListener('webglcontextlost',()=>section.classList.remove('live'));
  requestAnimationFrame(()=>{if(canvas.isConnected)section.classList.add('live')});
 };
 root.render(<LabContext.Provider value={lab}><Viewport build={chip} resetButton={false} onReady={ready} state={{}}/></LabContext.Provider>);
 return ()=>{observer.disconnect();root.unmount()}
}

