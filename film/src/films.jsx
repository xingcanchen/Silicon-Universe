import React from 'react';
import {AbsoluteFill,Sequence,staticFile,useCurrentFrame,interpolate} from 'remotion';
import {Audio} from '@remotion/media';
import {Opening,Wordmark,Compare,Shot,Caption} from './motion';
import plan from './timeline.json';
export const lengthOf=k=>plan[k].reduce((a,s)=>a+s.dur,0);
function Scene({s,short}){
 const f=useCurrentFrame(),{name,dur,cues}=s;
 const fade=name==='end'?Math.min(1,(dur-f)/52):short?1:Math.min(1,(dur-f)/9,(f+3)/12);
 return <AbsoluteFill style={{opacity:fade}}>
  {name==='question'?<Opening dur={dur} short={short}/>:name==='end'?<Wordmark en={short} dur={dur}/>:name==='bento'?<Compare dur={dur} en={short}/>:<Shot name={name} dur={dur} from={s.fromFrame||0} tag={s.tag} rate={name==='silicon'&&!short?540/dur:1}/>}
  {cues.map(c=><Caption key={c.start} {...c}/>)}
 </AbsoluteFill>
}
export function Film({edition='demo'}){
 const short=edition==='trailer';
 return <AbsoluteFill style={{background:'#000'}}>
  <Audio src={staticFile(edition+'.wav')}/>
  {plan[edition].map(s=><Sequence key={s.name} from={s.at} durationInFrames={s.dur} name={s.name}><Scene s={s} short={short}/></Sequence>)}
 </AbsoluteFill>
}
