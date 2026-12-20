import React from 'react';
import {Film,lengthOf} from './films';
import {registerRoot,Composition,AbsoluteFill,Sequence,useCurrentFrame} from 'remotion';
import {Opening,Wordmark,Compare,Shot,Caption} from './motion';
function Proof(){
 return <AbsoluteFill style={{backgroundColor:'#000'}}>
 <Sequence from={0} durationInFrames={154} name="Typography"><Opening dur={154} short/></Sequence>
 <Sequence from={154} durationInFrames={145} name="Interface"><Shot name="home" dur={145} from={30}/><Caption text="打开硅基宇宙。" end={145}/></Sequence>
 <Sequence from={299} durationInFrames={145} name="Real-time 3D"><Shot name="lattice" dur={145} from={80}/><Caption text="一个硅原子和四个近邻形成共价键。" end={145}/></Sequence>
 <Sequence from={444} durationInFrames={175} name="Cache metrics"><Compare dur={175}/></Sequence>
 <Sequence from={619} durationInFrames={158} name="Device"><Shot name="mos" dur={158} from={156}/><Caption text="越过阈值，沟道开始导电。" end={158}/></Sequence>
 </AbsoluteFill>
}
const base={width:1920,height:1080,fps:60};
function Root(){return <>
 <Composition id="Opening" {...base} durationInFrames={300} component={Wordmark} defaultProps={{dur:300}}/>
 <Composition id="Proof" {...base} durationInFrames={777} component={Proof}/>
 <Composition id="Demo" {...base} durationInFrames={lengthOf("demo")} component={Film} defaultProps={{edition:"demo"}}/>
 <Composition id="Portfolio" {...base} durationInFrames={lengthOf("trailer")} component={Film} defaultProps={{edition:"trailer"}}/>
 </>}
registerRoot(Root);

