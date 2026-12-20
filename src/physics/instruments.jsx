import React,{useId,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useLab, Tabs} from '../shared/ui.jsx';
import {profile, atPosition, sweepMos, carriers} from './models.js';

const superscriptMap={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const superscript=n=>String(n).split('').map(k=>superscriptMap[k]).join('');
export function sci(x,d=2) {
  if(x===0)return '0';
  const [mant,exp]=x.toExponential(d).split('e');
  return (+mant).toString().replace('-','−')+'×10'+superscript(+exp);
}
export function numeric(v,precision=3) {
  return Number(v.toPrecision(precision)).toString().replace('-','−');
}
export const lengthNm=cm=>cm*1e7;
export function spatial(cm) {
  const nm=lengthNm(cm);
  return Math.abs(nm)<1000 ? numeric(nm,4)+' nm' : numeric(nm/1000,4)+' µm';
}
export function smallSI(v,unit) {
  if(v===0)return '0 '+unit;
  const n=Math.abs(v);
  for(const [threshold,prefix] of [[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n'],[1e-12,'p'],[1e-15,'f']]){
    if(n>=threshold*.999999)return numeric(v/threshold,4)+' '+prefix+unit;
  }
  return sci(v,2)+' '+unit;
}
function tick(v){
  if(Math.abs(v)<1e-11)return '0';
  if(Math.abs(v)<.001||Math.abs(v)>=10000)return v.toExponential(1).replace('e+','e');
  return numeric(v,3);
}
const colors={blue:'#85c3ff',cyan:'#64e5cc',copper:'#f0ad77',dull:'#7f90ad',violet:'#a998ef'};
export const regions={
  cutoff:['截止','Cutoff',colors.dull],linear:['线性','Linear',colors.cyan],saturation:['饱和','Saturation',colors.copper],
};

function useSize(ref) {
  const [s,set]=useState([460,120]);
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(entries=>{
      const b=entries[0].contentRect;
      set([Math.max(174,Math.round(b.width)),Math.max(78,Math.round(b.height))]);
    });
    observer.observe(ref.current);
    return()=>observer.disconnect();
  },[]);
  return s;
}

/** Linked axes use the same model function for the data, operating point and CSV. */
function Graph({heading,meta,aria,series,xTitle,yUnit,bands=[],points=[],probe,onProbe,
  onHover,step,flatScale=.05,valueText,log=false,children}) {
  const svg=useRef(null);
  const holder=useRef(null);
  const [width,height]=useSize(holder);
  const id=useId().replaceAll(':','_');
  const xs=series.flatMap(s=>s.data.map(d=>d[0]));
  const ys=series.flatMap(s=>s.data.map(d=>d[1]));
  const minX=Math.min(...xs), maxX=Math.max(...xs);
  let minY=Math.min(...ys),maxY=Math.max(...ys);
  if(minY===maxY){minY-=flatScale;maxY+=flatScale}
  if(log){minY=Math.floor(minY);maxY=Math.ceil(maxY)}
  const showRegions=bands.some(b=>b[3])&&height>=104;
  const l=width>410?55:47,r=width-18,t=showRegions?23:10,b=height-28;
  const x=v=>l+(v-minX)/(maxX-minX)*(r-l);
  const y=v=>b-(v-minY)/(maxY-minY)*(b-t);
  const clipX=v=>Math.max(minX,Math.min(maxX,v));
  const move=(e,forced=false)=>{
    const bounds=svg.current.getBoundingClientRect();
    const val=clipX(minX+((e.clientX-bounds.left)*width/bounds.width-l)/(r-l)*(maxX-minX));
    if(forced||e.currentTarget.hasPointerCapture(e.pointerId))onProbe?.(val);
    else onHover?.(val);
  };
  const key=e=>{
    let value;
    if(e.key==='ArrowRight'||e.key==='ArrowUp')value=probe+step;
    else if(e.key==='ArrowLeft'||e.key==='ArrowDown')value=probe-step;
    else if(e.key==='Home')value=minX;
    else if(e.key==='End')value=maxX;
    else return;
    e.preventDefault();
    e.stopPropagation();
    onProbe?.(clipX(value));
  };
  const rows=log?(maxY-minY)%2===0?(maxY-minY)/2:1:b-t>=87?4:2;
  const cols=width<360?2:4;
  const active=Number.isFinite(probe)&&probe>=minX&&probe<=maxX;
  return <section className="phy-graph">
    <div className="phy-graph-head">
      <div className="row"><strong>{heading}</strong>{children}</div>
      <span className="mono">{meta}</span>
    </div>
    <div className="phy-graph-area" ref={holder}>
      <svg width="100%" height="100%" viewBox={['0 0',width,height].join(' ')} ref={svg}
        role="slider" tabIndex={0} aria-label={aria} aria-valuemin={minX} aria-valuemax={maxX}
        aria-valuenow={active?probe:0} aria-valuetext={valueText}
        onKeyDown={key} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e,true)}}
        onPointerMove={e=>move(e)} onPointerLeave={()=>onHover?.(null)}>
        <defs>
          <clipPath id={id+'c'}><rect x={l-.5} y={t-2} width={r-l+1} height={b-t+4}/></clipPath>
          <linearGradient id={id+'f'} x2="0%" y2="100%">
            <stop offset="0%" stopColor={series[0].color} stopOpacity=".16"/>
            <stop offset="100%" stopColor={series[0].color} stopOpacity=".015"/>
          </linearGradient>
        </defs>
        {bands.map(([a,z,c,caption],i)=>{
          const start=x(clipX(Math.min(a,z))),end=x(clipX(Math.max(a,z)));
          if(end<=start)return null;
          return <g key={i}>
            <rect x={start} y={t} width={end-start} height={b-t} fill={c} opacity=".053"/>
            <rect x={start} y={t-5} width={Math.max(0,end-start-1.25)} height="2.3" rx="1" fill={c} opacity=".74"/>
            {showRegions&&caption&&end-start>Math.max(56,caption.length*6.6+11)&&<text style={{fill:c,opacity:.88}} x={(start+end)/2} y={t-10} textAnchor="middle">{caption}</text>}
          </g>;
        })}
        {Array.from({length:rows+1},(_,i)=>{
          const val=minY+i/rows*(maxY-minY);
          return <g key={i}>
            <line x1={l} x2={r} y1={y(val)} y2={y(val)} stroke="#9cb5d530" strokeDasharray={i===0?'':'3 4'}/>
            <text x={l-8} y={y(val)+3.6} textAnchor="end">{log?'10'+superscript(Math.round(val)):tick(val)}</text>
          </g>;
        })}
        {Array.from({length:cols+1},(_,i)=>{
          const val=minX+i/cols*(maxX-minX);
          return <g key={i}>
            <line x1={x(val)} x2={x(val)} y1={t} y2={b} stroke="#91b1da2e"/>
            <text x={x(val)} y={b+13} textAnchor="middle">{tick(val)}</text>
          </g>;
        })}
        <g clipPath={'url(#'+id+'c)'}>
          {series.map(({data,color,dashed},i)=>{
            const path=data.map(([a,v],i)=>(i?'L':'M')+x(a).toFixed(2)+' '+y(v).toFixed(2)).join('');
            const axis=y(Math.max(minY,Math.min(0,maxY)));
            return <g key={i}>
              {series.length===1&&<path d={path+'L'+r+' '+axis+'H'+l+'Z'} fill={'url(#'+id+'f)'}/>}
              <path d={path} stroke={color} strokeWidth={dashed?1.35:1.95} fill="none"
                strokeDasharray={dashed?'5 4':''} strokeLinejoin="round" strokeLinecap="round"/>
            </g>;
          })}
        </g>
        {active&&<>
          <line x1={x(probe)} x2={x(probe)} y1={t} y2={b} stroke="#a4c1de" strokeDasharray="3 3"/>
          {points.map(([value,c],k)=><g key={k}>
            <circle cx={x(probe)} cy={y(value)} r="7.5" fill={c} opacity=".19"/>
            <circle cx={x(probe)} cy={y(value)} r="3.5" fill={c} stroke="#0b1220" strokeWidth="1.25"/>
          </g>)}
        </>}
        <text x={l-8} y={height-3} textAnchor="end" className="phy-axis">{yUnit}</text>
        <text x={(l+r)/2} y={height-3} textAnchor="middle" className="phy-axis">{xTitle}</text>
      </svg>
    </div>
  </section>;
}

function regionsFor(m,axis,t) {
  const boundary=axis==='vgs'?Math.abs(m.vth)+m.vd:m.vov;
  const threshold=axis==='vgs'?Math.abs(m.vth):m.on?0:2;
  const band=(a,b,key)=>{
    const [zh,en,c]=regions[key];
    return [a*m.sign,b*m.sign,c,t(zh,en)];
  };
  if(!m.on&&axis==='vds')return [band(0,2,'cutoff')];
  if(axis==='vgs')return [band(0,threshold,'cutoff'),band(threshold,boundary,'saturation'),band(boundary,2,'linear')];
  return [band(0,boundary,'linear'),band(boundary,2,'saturation')];
}

export function MosPlots({m,reference,change}) {
  const {t}=useLab();
  const active=useMemo(()=>[sweepMos(m,'vgs'),sweepMos(m,'vds')],[m]);
  const saved=useMemo(()=>reference?[sweepMos(reference,'vgs'),sweepMos(reference,'vds')]:null,[reference]);
  return <div className="phy-graphs">
    {['vgs','vds'].map((axis,i)=>{
      const label=i?'VDS':'VGS',other=i?'VGS':'VDS';
      const fixed=i?m.vgs:m.vds;
      const current=active[i],hist=saved?.[i];
      const maxId=Math.max(...current.map(a=>Math.abs(a.id)),...(hist||[]).map(a=>Math.abs(a.id)));
      const small=maxId<.002;
      const mul=small?1e6:1e3;
      const series=[{data:current.map(a=>[a[axis],a.id*mul]),color:i?colors.copper:colors.cyan}];
      if(hist)series.push({data:hist.map(a=>[a[axis],a.id*mul]),color:colors.dull,dashed:true});
      return <Graph key={axis} heading={'ID – '+label} meta={other+' = '+fixed.toFixed(2)+' V'}
        xTitle={label+' (V)'} yUnit={small?'µA':'mA'} series={series}
        probe={m[axis]} step={.01} onProbe={v=>change(axis,m.sign*Math.round(Math.abs(v)*100)/100)}
        points={[[m.id*mul,series[0].color]]} bands={regionsFor(m,axis,t)}
        aria={t('拖动设置 '+label,'Drag to set '+label)}
        valueText={m[axis].toFixed(2)+' V, ID '+smallSI(m.id,'A')}>
        {reference&&<span className="phy-key-ref">{t('参考','Ref')}</span>}
      </Graph>;
    })}
  </div>;
}

export function JunctionPlots({j,probeX,onProbe,metric,onMetric}) {
  const {t}=useLab();
  const data=useMemo(()=>profile(j),[j]);
  const [hover,setHover]=useState(null);
  const dx=j.span>1.2e-4?1e4:1e7;
  const axis='x ('+(dx===1e4?'µm':'nm')+')';
  const pos=(hover??probeX??0)*j.span;
  const point=atPosition(j,pos);
  const shared={
    xTitle:axis,probe:pos*dx,step:.01*j.span*dx,
    onProbe:v=>onProbe(v/(dx*j.span)),
    onHover:v=>setHover(v===null?null:v/(dx*j.span)),
    bands:[
      [-j.span*dx,-j.xp*dx,colors.copper],
      [-j.xp*dx,j.xn*dx,colors.violet],
      [j.xn*dx,j.span*dx,colors.blue],
    ]
  };
  const field=metric==='field',charge=metric==='charge';
  const value=d=>field?d.field/1e3:charge?d.charge*1e3:d.phi;
  const unit=field?'kV/cm':charge?'mC/cm³':'V';
  const meta=(field?'E ':charge?'ρ ':'φ ')+numeric(value(point),4)+' '+unit;
  const aColor=field?colors.copper:charge?colors.violet:colors.cyan;
  const rhoSteps=[-j.span,-j.xp,-j.xp,0,0,j.xn,j.xn,j.span];
  const rhoValues=[0,0,value(atPosition(j,-.5*j.xp)),value(atPosition(j,-.5*j.xp)),value(atPosition(j,.5*j.xn)),value(atPosition(j,.5*j.xn)),0,0];
  return <div className="phy-graphs">
    <Graph {...shared} heading={null} yUnit={unit} meta={meta}
      series={[{data:charge?rhoSteps.map((v,i)=>[v*dx,rhoValues[i]]):data.map(d=>[d.x*dx,value(d)]),color:aColor}]}
      points={[[value(point),aColor]]}
      aria={t('沿 x 轴探测','Probe across junction')} valueText={spatial(pos)+', '+meta}>
      <Tabs value={metric} onChange={onMetric} options={[
        ['phi',t('电势 φ','Potential φ')],['field',t('电场 E','Field E')],['charge',t('电荷 ρ','Charge ρ')]]}/>
    </Graph>
    <Graph {...shared} heading={t('能带边缘','Band edges')} yUnit="eV" meta={'x = '+spatial(pos)}
      series={[{data:data.map(d=>[d.x*dx,d.ec]),color:colors.blue},{data:data.map(d=>[d.x*dx,d.ev]),color:colors.copper}]}
      points={[[point.ec,colors.blue],[point.ev,colors.copper]]}
      aria={t('探测导带和价带','Probe band energies')}
      valueText={spatial(pos)+', Ec '+point.ec.toFixed(3)+' eV, Ev '+point.ev.toFixed(3)+' eV'}>
      <span style={{color:colors.blue}}>Ec {point.ec.toFixed(2)}</span>
      <span style={{color:colors.copper}}>Ev {point.ev.toFixed(2)}</span>
    </Graph>
  </div>;
}

export function BulkPlots({bulk,change}) {
  const {t}=useLab();
  const data=useMemo(()=>Array.from({length:76},(_,i)=>{
    const temp=250+2*i;
    return carriers({na:Math.max(0,-bulk.net),nd:Math.max(0,bulk.net),temp});
  }),[bulk.net]);
  const shared={xTitle:'T (K)',probe:bulk.temp,step:1,onProbe:v=>change('temp',Math.round(v)),aria:t('设置温度','Set temperature')};
  return <div className="phy-graphs">
    <Graph {...shared} heading={t('本征浓度','Intrinsic density')} meta={'nᵢ '+sci(bulk.ni)} log yUnit="cm⁻³"
      series={[{data:data.map(d=>[d.temp,Math.log10(d.ni)]),color:colors.cyan}]}
      points={[[Math.log10(bulk.ni),colors.cyan]]}/>
    <Graph {...shared} heading={t('禁带宽度','Silicon bandgap')} meta={'Eg '+bulk.eg.toFixed(4)+' eV'} yUnit="eV"
      series={[{data:data.map(d=>[d.temp,d.eg]),color:colors.copper}]}
      points={[[bulk.eg,colors.copper]]}/>
  </div>;
}

