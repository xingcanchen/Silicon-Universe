import React from 'react';
import {AbsoluteFill,OffthreadVideo,staticFile,useCurrentFrame,useVideoConfig,interpolate,Easing,spring} from 'remotion';
import '../../node_modules/@fontsource-variable/inter/index.css';
import '../../node_modules/@fontsource-variable/noto-sans-sc/index.css';
import pair from './matrix.json';
const rule={extrapolateRight:'clamp',extrapolateLeft:'clamp'};
const curve=Easing.bezier(.16,1,.3,1);
const ramp=(f,x,y,a=0,b=1)=>interpolate(f,[x,y],[a,b],{...rule,easing:curve});
const linear=(f,x,y,a=0,b=1)=>interpolate(f,[x,y],[a,b],rule);
const p=(f,fps,delay=0)=>spring({frame:f-delay,fps,config:{mass:1.05,stiffness:85,damping:17}});
export const type={fontFamily:'"Inter Variable","Noto Sans SC Variable",sans-serif',fontWeight:570,letterSpacing:'-.038em',color:'#f5f5f7',WebkitFontSmoothing:'antialiased'};
const fill={...type,backgroundColor:'#000',alignItems:'center',justifyContent:'center'};
const silver={background:'linear-gradient(175deg,#fff 12%,#e7e8ed 55%,#86868b 95%)',backgroundClip:'text',WebkitTextFillColor:'transparent'};
const copper='#efb579',gray='#a1a1a6';
const enter=t=>({opacity:Math.min(1,t),filter:'blur('+Math.max(0,13*(1-t))+'px)',transform:'translateY('+(1-t)*32+'px) scale('+(.94+.06*t)+')'});
function Wave({u}){return <svg viewBox="0 0 1920 1080" style={{position:'absolute',inset:0}}>
 <defs><linearGradient id="signal"><stop stopColor="#985230" stopOpacity="0"/><stop offset=".25" stopColor="#a66337"/><stop offset=".75" stopColor="#f7be80"/><stop offset="1" stopOpacity="0" stopColor="#a66337"/></linearGradient><filter id="light"><feGaussianBlur stdDeviation="10"/></filter></defs>
 {Array.from({length:23},(_,i)=>{
  const d='M-160 '+(826+i*8)+' C 400 '+(502-i*6+70*Math.cos(u*4))+' 1420 '+(1350-i*15)+' 2080 '+(500+i*12);
  return <g key={i}><path d={d} fill="none" stroke="url(#signal)" opacity={.11+i*.006}/>
  {i%4===0&&[0,1].map(k=><path key={k} d={d} pathLength="1000" fill="none" stroke={k?'#ffe2be':copper} filter={k?'':'url(#light)'} strokeWidth={k?2:10} strokeLinecap="round" opacity={k?.75:.6} strokeDasharray="1 999" strokeDashoffset={-u*1490+3*i*i}/>)}</g>})}
 </svg>}
export function Wordmark({dur,en=false,lines,opening=false}){
 const f=useCurrentFrame(),{fps}=useVideoConfig(),u=f/dur;
 const title=lines?.[0]||(en?'Silicon Universe':'硅基宇宙');
 return <AbsoluteFill style={fill}><Wave u={u*.68}/>
  <div style={{textAlign:'center',transform:'translateY(-60px) scale('+(1+.025*u)+')'}}>
   <div style={{...enter(p(f,fps)),fontSize:en?140:164,letterSpacing:en?'-.075em':'-.045em',fontWeight:675,...silver}}>{title}</div>
   <div style={{...enter(p(f,fps,15)),marginTop:31,color:gray,fontSize:en?39:42,fontWeight:510,letterSpacing:'.005em'}}>{lines?.[1]||(en?'From a Single Electron to a Computing Universe':'从一个电子，到一个计算宇宙')}</div>
  </div>
 </AbsoluteFill>
}
export function Opening({dur=550,short=false}){
 const f=useCurrentFrame(),{fps}=useVideoConfig(),u=f/dur;
 const n=short?Math.floor(dur*.6):Math.floor(dur*.555);
 const tok=['7','+','5',short?'':'=',short?'':'12'];
 return <AbsoluteFill style={fill}>
  <Wave u={u}/>
  <div style={{display:'flex',position:'absolute',top:306,gap:56,justifyContent:'center',alignItems:'center',transform:'scale('+(1+.047*u)+')',opacity:1-linear(f,n-15,n)}}>
   {tok.map((v,i)=><div key={i} style={{...enter(p(f,fps,short?i*6:[0,11,19,50,70][i])),fontSize:i%2?175:278,fontWeight:i%2?300:640,letterSpacing:'-.068em',...(i%2?{color:copper}:silver)}}>{v}</div>)}
  </div>
  {f>=n&&<div style={{...enter(p(f,fps,n)),position:'absolute',top:398,fontSize:short?118:113,fontWeight:650,...silver}}>{short?'Inside the chip.':'一块硅，怎样算出 12？'}</div>}
 </AbsoluteFill>
}
export function Compare({dur=545,en=false}){
 const f=useCurrentFrame(),{fps}=useVideoConfig(),u=f/dur;
 const rows=en?['Row order','Column order']:['逐行读取','逐列读取'];
 return <AbsoluteFill style={fill}><div style={{display:'flex',gap:24,width:1580,height:642,marginBottom:94}}>
  <div style={{width:830,background:'radial-gradient(ellipse at 10% 18%,#262629 2%,#161618 62%)',borderRadius:56,padding:'64px 68px',...enter(p(f,fps,1))}}>
   <div style={{fontSize:39,color:gray,letterSpacing:'-.01em'}}>{en?'One cache line':'一条缓存行'}</div>
   <div style={{fontSize:153,fontWeight:655,...silver,letterSpacing:'-.07em'}}>16 <span style={{fontSize:95}}>B</span></div>
   <div style={{display:'flex',gap:8,margin:'42px 0 29px'}}>
    {[0,1,2,3].map(i=>{
     const t=p(f,fps,11+i*6),lit=ramp(f,dur*(.32+.077*i),dur*(.32+.077*i)+25);
     return <div key={i} style={{display:'grid',placeItems:'center',height:124,width:168,borderRadius:20,fontSize:40,letterSpacing:'-.02em',background:'rgba(235,171,106,'+(.065+.104*lit)+')',border:'1px solid rgba(235,171,106,'+(.1+lit*.55)+')',color:lit>.4?copper:'#88888a',...enter(t)}}>4 B</div>})}
   </div><div style={{fontSize:31,letterSpacing:0,color:gray}}>{en?'Four neighboring 32-bit words':'连续的四个 32 位字'}</div>
  </div>
  <div style={{flex:1,display:'flex',flexDirection:'column',gap:24}}>{pair.map((s,i)=>{
   const t=p(f,fps,8+i*9),rise=ramp(f,15+i*7,Math.min(dur*.7,123)+i*6);
   return <div key={i} style={{flex:1,borderRadius:55,background:'#161618',padding:'40px 60px',...enter(t)}}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:34,fontWeight:540,letterSpacing:'-.016em'}}>
   <span>{rows[i]}</span><span style={{color:gray,fontSize:27}}>L1 {en?'hit rate':'命中率'}</span></div>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginTop:5}}><span style={{fontSize:113,fontWeight:620,letterSpacing:'-.05em',color:i?'#d2d2d7':copper}}>{Math.round(s.hitRate*rise*100)}%</span><span style={{fontSize:30,color:gray}}>{Math.round(s.hits*rise)} / {s.accesses}</span></div>
   <div style={{height:7,borderRadius:10,background:'#333335',marginTop:12}}><div style={{width:s.hitRate*rise*100+'%',height:'100%',borderRadius:10,background:copper}}/></div></div>
  })}</div></div>
  <div style={{position:'absolute',bottom:167,color:'#9e9ea1',fontWeight:460,fontSize:26,letterSpacing:0,opacity:ramp(f,24,66)}}>16 × 16 &nbsp; · &nbsp; L1 256 B &nbsp; · &nbsp; 2-way &nbsp; · &nbsp; LRU &nbsp; · &nbsp; {en?'cold cache':'冷启动'}</div>
 </AbsoluteFill>
}
const box=['home','mos','junction','alu','sequential','xor','cpu','stall','cache'];
export function Shot({name,dur,from=0,rate=1,showcase=false,tag=null,proof=false}){
 const f=useCurrentFrame(),u=f/dur,framed=box.includes(name)&&!showcase;
 const start=framed?.842:1.001,zoom=framed?.026:name==='route'?.34:.048;
 const scale=start+zoom*(name==='route'?ramp(f,0,dur):u);
 const dy=framed?-48:name==='route'?113*ramp(f,0,dur):0;
 return <AbsoluteFill style={fill}>
  <AbsoluteFill style={{transform:'translateY('+dy+'px) scale('+scale+')',borderRadius:framed?29:0,overflow:'hidden',outline:framed?'1px solid #2d2d31':undefined}}>
   <OffthreadVideo src={staticFile('clips/'+name+'.mp4')} muted trimBefore={from} playbackRate={rate} style={{width:'100%',height:'100%',objectFit:'cover'}}/>
  </AbsoluteFill>
  {tag&&<div style={{...enter(ramp(f,1,35)),position:'absolute',left:110,bottom:98,fontSize:50,fontWeight:600,letterSpacing:'-.04em',textShadow:'0 2px 20px #000,0 0 70px #000'}}>{tag}</div>}
 </AbsoluteFill>
}
export function Caption({text,start=0,end}){
 const f=useCurrentFrame();
 if(!text||f<start||f>=end)return null;
 const a=Math.min(1,(f-start+1)/5,(end-f)/5);
 return <AbsoluteFill style={{...type,justifyContent:'end',alignItems:'center',background:'linear-gradient(transparent 82%,rgba(0,0,0,.15) 89%,rgba(0,0,0,.9))'}}>
  <div style={{fontSize:42,fontWeight:540,marginBottom:48,color:'#fafafa',letterSpacing:'.005em',opacity:a,textShadow:'0 2px 12px #000'}}>{text}</div>
 </AbsoluteFill>
}
