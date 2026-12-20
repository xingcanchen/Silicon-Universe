import React,{useRef,useLayoutEffect,useState} from 'react';
import {useLab} from './ui.jsx';
import './ruler.css';
// Inertial ruler shared by the process traveler and the instruction microscope.
export function Ruler({names,value,onChange,id='ruler'}){
 const {t}=useLab(),wrap=useRef(null),start=useRef(null),last=useRef(0);
 const [delta,D]=useState(null);
 const width=()=>wrap.current.querySelector('button').getBoundingClientRect().width;
 const select=n=>onChange(Math.min(names.length-1,Math.max(0,Math.round(n))));
 return <div ref={wrap} className="su-ruler" data-ruler={id}
   onPointerDown={e=>{start.current=[e.clientX,value];D(0);e.currentTarget.setPointerCapture(e.pointerId)}}
   onPointerMove={e=>{if(start.current)D(e.clientX-start.current[0])}}
   onPointerCancel={()=>{D(null);start.current=null}}
   onPointerUp={e=>{if(!start.current)return;const rect=e.currentTarget.getBoundingClientRect(),dist=e.clientX-start.current[0];const x=Math.abs(dist)<5?value+(e.clientX-rect.left-rect.width/2)/width():start.current[1]-dist/width();start.current=null;D(null);select(x)}}
   onWheel={e=>{if(performance.now()-last.current<170)return;last.current=performance.now();select(value+Math.sign(e.deltaY||e.deltaX))}}>
  <div className="su-needle"/>
  <div className="su-ticks" style={{transform:'translateX(calc(('+(-value-.5)+') * var(--tick) + '+(delta||0)+'px))',transition:delta===null?undefined:'none'}}>
   {names.map((name,i)=><button key={i} aria-current={i===value?'step':undefined} onClick={e=>{if(e.detail===0)select(i)}} tabIndex={i===value?0:-1} onKeyDown={e=>{if(e.key==='ArrowLeft')select(value-1);if(e.key==='ArrowRight')select(value+1)}}><span className="mono">{String(i+1).padStart(2,'0')}</span> {name}</button>)}
  </div>
 </div>
}

