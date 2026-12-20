import React,{useState,useMemo} from 'react';
import {Layers3,LocateFixed,MoveDown,ArrowUpRight,Orbit,Undo2} from 'lucide-react';
import {useLab,Lab,Panel,Tabs,Slider,Select,Toggle,Btn,Stats,Stat,Hint,useExport,useParams} from '../shared/ui.jsx';
import {Viewport} from '../gfx/Viewport.jsx';
import {design,congestion} from './layout.js';
import {chipScene} from './cityScene.js';
import {solveGate} from '../logic/cmos.js';
import './city.css';
export const experiments=[
 {id:'city-route',title:['跟踪一根导线','Trace a net'],goal:['从驱动端 Y 追踪到接收端 A，辨认拐角过孔。','Trace output Y to input A through a turn via.'],steps:[['展开金属层，观察水平方向与垂直方向的分工。','Separate the horizontal and vertical layers.'],['分别选择 M3 和 M4，再返回全层，检查 N0005 的两个端点。','Isolate M3 and M4. Show all layers to check both ends of N0005.']]},
 {id:'city-grid',title:['电源和时钟','Power and clock'],goal:['区分供电网格和等长时钟树。','Distinguish a supply mesh from a balanced clock tree.'],steps:[['检查铜色电源线与蓝色地线的交叉点。异名网络之间没有过孔。','Inspect the crossings. Opposite rails have no connecting via.'],['切换到时钟树，检查 64 个叶节点的几何路径长度。','Switch to the clock tree and inspect the path length to all 64 leaves.']]},
 {id:'city-heat',title:['拥塞与资源','Congestion'],goal:['观察容量对超限区域数的影响。','Measure how track capacity affects overflow.'],steps:[['点选一个高需求区域，记录最忙金属层的需求。','Select a busy bin and note its peak layer demand.'],['将容量从 20 翻倍至 40，检查峰值利用率减半。','Double capacity from 20 to 40. Check that peak utilization halves.']]},
 {id:'city-cell',title:['进入标准单元','Inside an inverter'],goal:['从芯片定位一个反相器，核对其输出和导通的器件。','Locate an inverter and match its output to the conducting device.'],steps:[['选择标准单元，再将镜头拉近到晶体管。','Select a standard cell, then zoom to the device level.'],['翻转输入 A。核对 NMOS 和 PMOS 的互补状态。','Toggle A and check the complementary NMOS and PMOS states.']]},
 {id:'city-cut',title:['互连剖面','Interconnect section'],goal:['通过裁切面理解金属堆叠和过孔。','Use the cut plane to identify tracks and vias.'],steps:[['移动剖面位置，对比不同位置的局部走线。','Move the cut plane and compare routes.'],['降低分层间距，观察过孔如何连接相邻层。','Reduce separation to follow the vias between layers.']]}
];
const views=[['overview','封装','Package'],['placement','布局','Placement'],['route','信号','Signal'],['power','供电','Power'],['clock','时钟','Clock'],['heat','拥塞','Congestion'],['section','剖面','Section']];
const zoom=[['封装','Package'],['裸片','Die'],['单元行','Row'],['标准单元','Cell'],['晶体管','MOSFET']];
export default function Ch07(){
 const {t,lang,preset,cinematic,elapsed,openChapter}=useLab();
 const all=useMemo(()=>design(1450),[]);
 const overrides={'city-route':{view:'route',explode:.55,pg:false},'city-grid':{view:'power',explode:.34},'city-heat':{view:'heat',count:1100,level:1},'city-cell':{view:'placement',level:2},'city-cut':{view:'section',explode:.84}};
 const [p,setP]=useParams({view:'overview',level:0,layer:0,explode:.025,count:680,capacity:20,pg:true,clock:false,tags:true,net:5,bin:55,cell:all.nets[5].source,auto:false,A:0,cut:0,bank:-1,...overrides[preset]});
 const [physical,setPhysical]=useState(p.level),[focusKey,go]=useState(0),[manual,over]=useState(false);
 const movie=cinematic&&!manual;
 const s=movie?{...p,level:elapsed<5?0:elapsed<19?1:elapsed<22?2:elapsed<27?3:4,auto:true,layer:0,tags:false,pg:elapsed<7,view:elapsed<7?'overview':elapsed<13?'route':elapsed<16?'clock':elapsed<18?'heat':'placement',explode:Math.max(0,Math.min(.79,(elapsed-3)*.205,(16-elapsed)*.39)),A:Math.floor(elapsed/2)%2}:p;
 const change=patch=>{if(movie)over(true);setP({...s,...patch})};
 const d=useMemo(()=>({...all,nets:all.nets.slice(0,s.count)}),[all,s.count]);
 const heat=useMemo(()=>congestion(d.nets,s.capacity,s.layer),[d,s.capacity,s.layer]);
 const net=d.nets[s.net],c=d.cells[s.cell],r=solveGate('INV',{A:s.A});
 const hot=heat.bins[s.bin],block=d.blocks[c.block];
 const z=level=>{change({level,view:level>=2?'placement':s.view,auto:false,bank:-1,layer:0});go(x=>x+1)};
 const jump=view=>{change({view,level:view==='section'?0:view==='heat'||view==='placement'?1:0,explode:['section','route'].includes(view)?.68:view==='power'?.3:0,layer:0,pg:view==='power'||view==='overview',clock:view==='clock',auto:false,bank:-1});go(x=>x+1)};
 const route=id=>{const n=d.nets[id];change({net:id,cell:n.source,view:'route',pg:false,layer:0})};
 useExport(()=>({data:[['View',s.view,'Net count',s.count,'Capacity',s.capacity,'Isolated layer',s.layer],['Cell',c.id,c.name,block.name,'A',s.A,'Y',r.output],['Net','Output','Input','Metal','x0','z0','x1','z1','Length (pitch)'],...d.nets.flatMap(n=>n.segs.map(l=>[n.name,n.source,n.sink,'M'+l.m,l.x,l.z,l.ex,l.ez,Math.abs(l.x-l.ex)+Math.abs(l.z-l.ez)])),['Bin','M1','M2','M3','M4','Peak/capacity'],...heat.bins.map(h=>[h.id,...h.demand,h.ratio])]}));
 const state={...s,d,heat,lang,change,focusKey,onLevel:setPhysical};
 const rail=<>
  <Panel title={t('观察尺度','Scale')} extra={<span className="chip">{t(...zoom[physical])}</span>}>
   <div className="city-scales">{zoom.map((item,i)=><button key={i} data-scale={i} className={physical===i?'on':''} onClick={()=>z(i)}><i/>{t(...item)}</button>)}</div>
   <Toggle label={t('自动运镜','Orbit camera')} value={s.auto} onChange={auto=>change({auto})}/>
   <Toggle label={t('结构标注','Annotations')} value={s.tags} onChange={tags=>change({tags})}/>
  </Panel>
  {s.view==='placement'||physical>=2?<Panel title={'U'+c.id+' · '+c.name} extra={<span className="mono muted">{block.name}</span>}>
   <Slider label={t('选择单元','Select cell')} min={0} max={d.cells.length-1} value={c.id} step={1} onChange={cell=>change({cell,level:Math.max(2,s.level),bank:-1})}/>
   <div className="city-state"><button className={s.A?'hi':''} onClick={()=>change({A:1-s.A})}>A = {s.A}</button><span>▷○</span><b style={{color:r.output?'var(--copper)':'var(--muted)'}}>Y = {r.output}</b></div>
   <Stats><Stat label="PMOS" value={s.A?'OFF':'ON'}/><Stat label="NMOS" value={s.A?'ON':'OFF'}/></Stats>
   <Btn primary onClick={()=>z(3)}><LocateFixed size={15}/>{t('进入反相器','Inspect inverter')}</Btn>
   <Hint>{t('单击行中的单元可重新定位。近景中的输入金属线可切换逻辑值。','Click a cell to focus. Toggle the input metal in the close-up to invert Y.')}</Hint>
   <Btn onClick={()=>openChapter(3,'cmos-vtc','lab')}>{t('测量反相器传输曲线','Measure the inverter VTC')} <ArrowUpRight size={14}/></Btn>
  </Panel>:s.view==='route'?<Panel title={t('追踪网络','Net trace')} extra={<span className="chip mono">{net.name}</span>}>
   <Slider label={t('线网编号','Net index')} min={0} max={d.nets.length-1} step={1} value={net.id} onChange={route}/>
   <div className="city-pins">{[net.source,net.sink].map((id,i)=><button key={id} onClick={()=>{change({cell:id,level:3,view:'placement',layer:0});go(x=>x+1)}}><small>{t(...(i?['接收端','Sink']:['驱动端','Source']))}</small>U{id} · {i?'A':'Y'} <ArrowUpRight size={12}/></button>)}</div>
   <Stats><Stat label={t('线长 · 栅距','Length · pitches')} value={net.dist.toFixed(2)}/><Stat label={t('转接层','Metal pair')} value={'M'+net.segs[0].m+' → M'+net.segs[1].m}/></Stats>
   <Hint>{t('选中线网，观察明亮标记经过过孔。移动速度为示意。','Select a wire and trace the bright marker through the vias. Speed is illustrative.')}</Hint>
  </Panel>:s.view==='heat'?<Panel title={t('布线需求','Track demand')}>
   <Stats><Stat label={t('峰值利用率','Peak use')} value={(100*heat.peak).toFixed(1)} unit="%" color={heat.peak>1?'#ff9a91':'var(--cyan)'}/><Stat label={t('超限区域','Overflow bins')} value={heat.overflow+' / 120'}/></Stats>
   <Slider label={t('每层容量','Capacity per layer')} value={s.capacity} min={8} max={60} step={1} onChange={capacity=>change({capacity})}/>
   <div className="city-ramp"/><div className="between small muted"><span>0%</span><span>65%</span><span>135% +</span></div>
   <div className="between"><b>BIN {s.bin}</b><span className="mono">{(100*hot.ratio).toFixed(1)}%</span></div>
   {hot.demand.map((v,i)=><div key={i} className="city-bar"><span>M{i+1}</span><i style={{width:Math.min(100,100*v/s.capacity)+'%',background:v>s.capacity?'var(--copper)':'var(--cyan)'}}/><b>{v.toFixed(2)}</b></div>)}
   <Hint>{t('点选区域查看各层线长 ÷ 8。颜色为最忙层的等效轨道数与容量之比。','Click a bin to inspect layer lengths divided by 8. Color shows peak track demand divided by capacity.')}</Hint>
  </Panel>:s.view==='clock'?<Panel title={t('对称 H 树','Symmetric H-tree')}>
    <Stats><Stat label={t('叶节点','Leaves')} value={d.clock.leaves.length}/><Stat label={t('等长 · 栅距','Length · pitches')} value={d.clock.leaves[0].distance}/></Stats>
    <Hint>{t('各分支几何等长。负载、缓冲和 RC 延迟仍会造成时钟偏差。','Paths have equal geometric length. Loading, buffering and RC still affect skew.')}</Hint>
  </Panel>:s.view==='power'?<Panel title={t('电源网格','Supply grid')}>
    <Stats><Stat label={t('供电条带','Straps')} value={d.power.v.length+d.power.h.length}/><Stat label={t('同网过孔','Rail vias')} value={d.power.vias.length}/></Stats>
    <Hint>{t('M5 和 M6 分别沿两个方向铺设。VDD 与 VSS 各自连接，相互隔离。','M5 and M6 cross orthogonally. VDD and VSS have separate via networks.')}</Hint>
  </Panel>:<Panel title={t('芯片组成','Die composition')}>
    <Stats><Stat label={t('标准单元','Standard cells')} value={d.cells.length.toLocaleString('en-US')}/><Stat label={t('存储宏块','SRAM macros')} value={d.blocks.filter(b=>b.type==='sram').length}/></Stats>
    {s.bank!==-1&&<span className="chip">{s.bank===-2?t('I/O 焊盘环','I/O pad ring'):d.blocks[s.bank]?.name}</span>}
    {s.view==='section'?<Slider label={t('剖面位置','Cut position')} min={-4.1} max={4.1} step={.05} value={s.cut} onChange={cut=>change({cut})}/>:<Btn primary onClick={()=>jump('section')}><Layers3 size={16}/>{t('查看纵剖面','Open section view')}</Btn>}
  </Panel>}
  {physical<2&&<Panel title={t('金属堆叠','Metal stack')}>
   {!['heat','placement'].includes(s.view)&&<Slider label={t('分层展开','Separation')} min={0} max={1} step={.01} value={s.explode} format={v=>Math.round(v*100)+'%'} onChange={explode=>change({explode})}/>}
   {!['power','clock','placement'].includes(s.view)&&<Tabs options={[[0,t('全层','All')],...[1,2,3,4].map(x=>[x,'M'+x])]} value={s.layer} onChange={layer=>change({layer})}/>}
   {s.layer===0&&['overview','section','route'].includes(s.view)&&<>
   <Toggle label={t('电源网 M5 / M6','Power M5 / M6')} value={s.pg} onChange={pg=>change({pg})}/>
   <Toggle label={t('时钟分配','Clock distribution')} value={s.clock} onChange={clock=>change({clock})}/></>}
   {s.view==='heat'&&<Select label={t('布线数量','Signal count')} options={[260,680,1100,1450].map(x=>[x,String(x)])} value={s.count} onChange={count=>change({count,net:Math.min(count-1,s.net)})}/>}
   <Hint>{t('程序化教学布局，采用正交布线和夸张层距，未做工艺签核。','Procedural layout with Manhattan routes and exaggerated layer heights. No foundry sign-off.')}</Hint>
  </Panel>}
 </>;
 return <Lab className="city" tools={!cinematic&&<Tabs value={s.view} onChange={jump} options={views.map(([v,a,b])=>[v,t(a,b)])}/>} rail={!movie&&rail}>
  <Viewport build={chipScene} sceneKey={s.count} state={state}/>
  {!movie&&<div className="city-jump"><Btn onClick={()=>z(0)}><Undo2 size={14}/>{t('整颗芯片','Whole chip')}</Btn><Btn onClick={()=>z(3)}>{t('单元','Cell')} U{c.id} <MoveDown size={13}/></Btn></div>}
 </Lab>
}

