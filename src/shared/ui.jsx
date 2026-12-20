import React,{createContext,useContext,useState,useRef,useCallback,useEffect,useLayoutEffect,useMemo,useId} from 'react';
import {ChevronDown, Play, Pause, StepForward, RotateCcw, Info} from 'lucide-react';
import {restore,save} from './store.js';
import './ui.css';

export const LabContext=createContext(null);
export const useLab=()=>useContext(LabContext);
export function useParams(defaults) {
 const {ch,preset,notify,t,cinematic}=useLab(), key='params.'+ch+'.'+preset;
 const orig=useRef(defaults);
 // The unattended tour must never overwrite the user's last experiment.
 const [state,set]=useState(()=>restore(cinematic?'cinema.'+key:key,defaults));
 const warned=useRef(false);
 useEffect(()=>{if(!cinematic&&!save(key,state)&&!warned.current){notify(t('本地存储不可用，本次参数仅保留在内存中','Storage unavailable. Settings are temporary.'));warned.current=true}},[key,state,cinematic]);
 return [state,set,useCallback(()=>set(orig.current),[])];
}
export function useExport(get){
 const {exportRef}=useLab(),fn=useRef(get);
 fn.current=get;
 useLayoutEffect(()=>{const f=()=>fn.current();exportRef.current=f;return()=>{if(exportRef.current===f)exportRef.current=null}},[exportRef]);
}
export function useTicker(callback,intervalMs,playing=true){
 const {paused,active}=useLab();
 const ref=useRef(callback);ref.current=callback;
 useEffect(()=>{
  if(!active||paused||!playing||!Number.isFinite(intervalMs))return;
  const id=setInterval(()=>ref.current(),Math.max(8,intervalMs));
  return()=>clearInterval(id);
 },[active,paused,intervalMs,playing]);
}
export function Lab({rail,tools,bottom,badge,children,className='',style}){
 return <div className={'su-lab '+className} style={style}>
   <div className="su-main">
    {tools&&<div className="su-tools">{tools}</div>}
    <div className="su-stage">{children}{badge&&<span className="su-badge chip">{badge}</span>}</div>
    {bottom&&<div className="su-bottom">{bottom}</div>}
   </div>
   {rail&&<aside className="su-rail">{rail}</aside>}
 </div>
}
export function Panel({title,extra,children,className='',...props}){
 return <section className={'su-panel '+className} {...props}>
   {(title||extra)&&<div className="between su-heading"><h3>{title}</h3>{extra}</div>}{children}</section>
}
export function Btn({primary,active,children,className='',...attrs}){
 return <button type="button" className={['su-btn',primary?'primary':'',active?'active':'',className].join(' ')} {...attrs}>{children}</button>
}
export function Tabs({options,onChange,value,className='',...props}) {
 return <div className={'su-tabs '+className} role="group" {...props}>{options.map(([v,label,disabled])=>
  <button type="button" key={String(v)} disabled={!!disabled} aria-pressed={Object.is(value,v)} className={Object.is(value,v)?'on':''} onClick={()=>onChange(v)}>{label}</button>)}</div>
}
export function Select({label,value,onChange,options,className='',...props}){
 return <label className={'su-select '+className}>{label&&<span>{label}</span>}<span className="su-selbox">
  <select value={String(value)} onChange={e=>{const use=options.find(([v])=>String(v)===e.target.value);if(use)onChange(use[0])}} {...props}>
   {options.map(([v,name,disabled])=><option key={String(v)} value={String(v)} disabled={!!disabled}>{name}</option>)}
  </select><ChevronDown size={13}/></span></label>
}
export function Toggle({label,value,onChange,...props}){
 return <label className="su-toggle between">{label}<button type="button" aria-label={typeof label==='string'?label:undefined} role="switch" aria-checked={!!value} onClick={()=>onChange(!value)} {...props}><i/></button></label>
}
export function Slider({label,value,onChange,min=0,max=1,step=0.01,unit,format,disabled,className='',...props}) {
 const id=useId();
 const v=Math.max(min,Math.min(max,value));
 return <div className={'su-slider '+className}>
 <div className="between"><label htmlFor={id}>{label}</label><output htmlFor={id}>{format?format(value):Number(Number(value).toPrecision(8))}{unit&&<small> {unit}</small>}</output></div>
 <input id={id} type="range" min={min} max={max} step={step} value={v} disabled={disabled} onChange={e=>onChange(e.target.valueAsNumber)} style={{'--percent':100*(v-min)/Math.max(1e-12,max-min)+'%'}} {...props}/></div>
}
export function Stats({cols=2,children,className='',style}){
 return <div className={'su-stats '+className} style={{gridTemplateColumns:'repeat('+cols+', minmax(0,1fr))',...style}}>{children}</div>
}
export function Stat({label,value,unit,color,title,className=''}){
 return <div title={title} className={'su-stat '+className}><div>{label}</div><strong style={{color}}>{value}{unit&&<small> {unit}</small>}</strong></div>
}
export function Hint({children,className='',...props}){
 return <div className={'su-hint '+className} {...props}><Info size={14} strokeWidth={1.7}/><div>{children}</div></div>
}
export function Transport({playing,onPlay,onStep,onReset,speed=1,onSpeed,disabled=false}){
 const {paused,setPaused,t}=useLab();
 const name=t(playing&&!paused?'暂停':'播放',playing&&!paused?'Pause':'Play');
 return <div className="su-transport row">
 {onPlay&&<Btn primary disabled={disabled} aria-label={name} onClick={()=>{if(paused)setPaused(false);if(!paused||!playing)onPlay()}}>{playing&&!paused?<Pause size={14}/>:<Play size={14}/>} {name}</Btn>}
 {onStep&&<Btn disabled={disabled} onClick={onStep} title={t('单步','Step')}><StepForward size={15}/>{t('单步','Step')}</Btn>}
 {onReset&&<Btn onClick={onReset} aria-label={t('复位','Reset')} title={t('复位','Reset')}><RotateCcw size={14}/></Btn>}
 {onSpeed&&<Select value={speed} aria-label={t('速度','Speed')} onChange={onSpeed} options={Array.from(new Set([.25,.5,1,2,4,speed])).sort((a,b)=>a-b).map(n=>[n,n+'×'])}/>}
 </div>
}
const palette=['#73b8ff','#efb578','#5bdfcd','#c7b3ff','#f18a95'];
function tickText(n) {
 if(Math.abs(n)<1e-14)return '0';
 if(Math.abs(n)>=1e4||Math.abs(n)<1e-2)return n.toExponential(1).replace('e+','e');
 return Number(n.toPrecision(3)).toString()
}
export function Plot({series=[],xLabel='',yLabel='',height=160,marker,className='',style}){
 const el=useRef(),[w,setW]=useState(300),[probe,setProbe]=useState(null);
 useLayoutEffect(()=>{const ro=new ResizeObserver(([e])=>setW(Math.max(160,Math.round(e.contentRect.width))));ro.observe(el.current);return()=>ro.disconnect()},[]);
 const clean=series.map(s=>({...s,data:s.data.filter(([x,y])=>Number.isFinite(x)&&Number.isFinite(y))}));
 const pairs=clean.flatMap(s=>s.data);if(marker&&marker.every(Number.isFinite))pairs.push(marker);
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const [x,y] of pairs){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 if(!pairs.length){x0=y0=0;x1=y1=1}
 if(x1===x0){x0-=1;x1+=1} if(y1===y0){y0-=.5;y1+=.5}
 const l=49,r=w-17,b=height-29,u=22,xf=x=>l+(x-x0)/(x1-x0)*(r-l),yf=y=>b-(y-y0)/(y1-y0)*(b-u);
 const nearest=probe==null?null:clean[0]?.data.reduce((a,p)=>!a||Math.abs(p[0]-probe)<Math.abs(a[0]-probe)?p:a,null);
 const m=nearest||marker;
 return <div ref={el} className={'su-plot '+className} style={style}>
  <svg width="100%" height={height} viewBox={['0 0',w,height].join(' ')} onPointerLeave={()=>setProbe(null)} onPointerMove={e=>{
   const box=e.currentTarget.getBoundingClientRect();setProbe(x0+(x1-x0)*((e.clientX-box.left)*w/box.width-l)/(r-l))
  }}>
  {Array.from({length:5},(_,i)=>{
   const x=x0+i/4*(x1-x0),y=y0+i/4*(y1-y0);
   return <g key={i}><path d={'M'+xf(x)+' '+u+'V'+b+' M'+l+' '+yf(y)+'H'+r} fill="none" stroke="#8fbfff22"/>
    <text x={l-6} y={yf(y)+3.5} textAnchor="end">{tickText(y)}</text>
    {(!(i%2)||w>320)&&<text x={xf(x)} y={b+13} textAnchor="middle">{tickText(x)}</text>}</g>
  })}
  <text x={4} y={12}>{yLabel}</text><text x={(l+r)/2} y={height-1} textAnchor="middle">{xLabel}</text>
  {clean.map((s,i)=><polyline key={i} points={s.data.map(([x,y])=>xf(x).toFixed(2)+','+yf(y).toFixed(2)).join(' ')} fill="none" stroke={s.color||palette[i%5]} strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round"/>)}
  {m&&m.every(Number.isFinite)&&<g><path d={'M'+xf(m[0])+' '+b+'V'+yf(m[1])+'H'+l} fill="none" stroke="#bcd2ec" strokeDasharray="3 4"/><circle cx={xf(m[0])} cy={yf(m[1])} r="4" stroke="#fff" fill={nearest?'#58bdff':'#d68d54'}/></g>}
  {nearest&&<text x={w-6} y="12" textAnchor="end" style={{fill:'var(--cyan)'}}>{nearest.map(tickText).join(' , ')}</text>}
  </svg>
  <div className="row su-legend">{clean.map((s,i)=>s.name&&<span key={i}><i style={{background:s.color||palette[i%5]}}/>{s.name}</span>)}</div>
 </div>
}
export function Wave({rows,labels,className='',height=30}){
 const count=Math.max(1,...rows.map(x=>x.values.length)), step=Math.min(42,Math.max(12,570/count)),w=count*step+98;
 return <div className={'su-wave '+className}><svg viewBox={'0 0 '+w+' '+(height*rows.length+18)} width="100%" style={{minWidth:Math.min(w,count*13+88),maxHeight:Math.max(80,rows.length*height+38)}}>
  {Array.from({length:count+1},(_,i)=><g key={i}><path d={'M'+(88+i*step)+' 2v'+rows.length*height} stroke="#96bae424"/>{i<count&&(i%Math.ceil(23/step)===0)&&<text textAnchor="middle" y={height*rows.length+13} x={88+(i+.5)*step}>{labels?.[i]??i}</text>}</g>)}
  {rows.map(({name,values,color},i)=>{
   const path=values.map((v,j)=>{const y=Number(v)===1?4:Number(v)===0?height-5:height/2;
    return (j?'V':'M88 ')+y+'h'+step}).join(' ');
   return <g key={i} transform={'translate(0 '+i*height+')'}><text x={2} y={height/2+4}>{name}</text>
    <path d={path} fill="none" stroke={color||palette[i%5]} strokeWidth={1.8}/>
    {values.map((v,j)=>Number(v)!==1&&Number(v)!==0?<text key={j} x={88+(j+.5)*step} y={height/2-2} textAnchor="middle">{String(v)}</text>:null)}</g>
  })}</svg></div>
}
