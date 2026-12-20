import React,{useState,useMemo,useRef} from 'react';
import {ArrowRight,Check,ChevronLeft,ChevronRight,Play,Pause,RotateCcw,ZoomIn,ZoomOut,Scan,PanelRightOpen,PanelRightClose,ArrowUpRight} from 'lucide-react';
import {Btn,Panel,Lab,Tabs,Stat,Stats,Slider,Select,Toggle,Hint,useExport,useTicker,useParams,useLab} from '../shared/ui.jsx';
import {journey,number32,levels,pins,dumpTrace,hex32} from './trace.js';
import {Ruler} from '../shared/Ruler.jsx';
import {Scene} from './Scenes.jsx';
import './journey.css';
export const experiments=[
 {id:'journey-add',title:['追踪 7 + 5','Follow 7 + 5'],goal:['从一条 ADD 指令检查到实际决定结果的晶体管。','Inspect ADD all the way down to its switches.'],steps:[['按播放跟踪指令。在全加器暂停，检查第 2 位及传入的进位。','Play to the full adder. Inspect bit 2 and its incoming carry.'],['继续到写回，核对 x3 = 12。','Continue to write-back and check x3 = 12.']]},
 {id:'journey-carry',title:['进位穿过字节','Carry through a byte'],goal:['解释为什么 255 加 1 的低八位全为零。','Explain why the low byte of 255 plus 1 is zero.'],steps:[['在 ALU 查看位 0 到 7 的 Cout。','Inspect Cout for bits 0 through 7 in the ALU.'],['查看第 8 位和写回值 256。','Inspect bit 8 and the write-back value 256.']]},
 {id:'journey-overflow',title:['跨过符号边界','Cross the sign bit'],goal:['区分有符号溢出与无符号进位。','Distinguish signed overflow from unsigned carry.'],steps:[['检查最高位输入与进位，写回后读取有符号值。','Inspect the sign bit and incoming carry. Read the signed result.'],['关闭有符号显示，对比同一组 32 位的两种解释。','Turn off signed display and compare the two readings of one word.']]}
];
const notes=[
 ['输入两个十进制整数。每次修改都将重新汇编并运行整个程序。','Enter two decimal integers. Changes reassemble and rerun the entire program.'],
 ['每一行都经过本地汇编。程序计数器按字节寻址，指令长度为 4 字节。','Each row is assembled locally. Addresses count bytes, with four bytes per instruction.'],
 ['点击字段，检查位号和含义。立即数位于前面的装载指令中。','Select a field to inspect its bits. The operand constants are in earlier instructions.'],
 ['下方五级显示同一拍的并发工作。空槽以短横线表示。','The five stages below operate concurrently. Dashes mark empty slots.'],
 ['译码只确定寄存器编号与控制信号，数值来自后续的数据通路。','Decoding determines register indices and control signals. The datapath supplies the values.'],
 ['译码读数尚未包含在途写入。旁路从更老指令的结果中选取最新值。','A pending write may be absent in ID. Forwarding supplies the newest valid producer.'],
 ['高位在左，最低位先接收进位 0。点击某列后继续下探。','Most significant bit on the left. Bit 0 starts with zero carry. Select a column to drill down.'],
 ['这里用行波进位加法器解释 ADD。点击任一门，下一层将展示它的晶体管。','This ADD is illustrated by a ripple adder. Pick a gate to inspect its switches in the next view.'],
 ['点击器件查看开关状态。高亮表示形成了从电源或地到节点的路径。','Pick a device. Highlighted channels form paths from a supply rail to a node.'],
 ['拖动旋转，滚轮缩放。所选逻辑门的三维接触区和金属连接来自开关网络。','Drag to orbit and scroll to zoom. Contacts and tracks follow the selected switch network.'],
 ['写回是寄存器值变更的时刻。算术指令不读写数据存储器。','Register contents change at retirement. Arithmetic does not access data memory.'],
 ['同一组位可按有符号或无符号数读取。交叉检查覆盖每一位的五个门。','Read the same bits as signed or unsigned. The check covers all five gates at every bit.']
];
export default function Ch09(){
 const {t,paused,setPaused,cinematic,elapsed,lang,preset,openChapter,notify,launchExample}=useLab();
 const [p,set]=useParams({a:7,b:5,idx:2,gate:'sum',signed:false,speed:1,explode:.18,tags:true,...(preset==='journey-carry'?{a:255,b:1,idx:7}:preset==='journey-overflow'?{a:2147483647,b:1,idx:31,signed:true}:{})});
 const [manualStep,S]=useState(0),[play,P]=useState(false),[manual,O]=useState(false);
 const [entryA,A]=useState(launchExample?'7':String(p.a)),[entryB,B]=useState(launchExample?'5':String(p.b)),[field,F]=useState(2),[device,D]=useState(''),[rail,R]=useState(true);
 const [view,V]=useState({x:0,y:0,k:1});const drag=useRef();
 const auto=cinematic&&!manual,stage=auto?Math.min(11,Math.floor(elapsed/4)):manualStep;
 const s=auto?{...p,a:7,b:5,idx:2,gate:'sum',signed:false}:p;
 const first=stage===0&&!auto?number32(entryA)??s.a:s.a,second=stage===0&&!auto?number32(entryB)??s.b:s.b;
 const m=useMemo(()=>journey(first,second),[first,second]);
 const bit=m.alu.bits[s.idx],gate=m.networks[s.idx].find(g=>g.id===s.gate);
 const selected=gate.result.devices.find(d=>d.id===device)??gate.result.devices.find(d=>d.active)??gate.result.devices[0];
 const stages=m.stages,cur=[null,null,null,'IF','ID','EX','EX','EX','EX','EX','WB','WB'][stage];
 const a=number32(entryA),b=number32(entryB),valid=a!==null&&b!==null,changed=valid&&(a!==p.a||b!==p.b);
 const update=patch=>{if(auto){S(stage);O(true);A('7');B('5')}set({...s,...patch})};
 function move(i,running=false){
  const index=Math.max(0,Math.min(11,i));
  if(auto){O(true);set(s);A('7');B('5')}
  S(index);P(running&&index<11);V({x:0,y:0,k:1});
 }
 function run(running=true){
  if(!valid)return;
  set({...p,a,b,signed:a<0||b<0||p.signed});D('');setPaused(false);move(1,running)
 }
 const toggle=()=>{
  if(paused){setPaused(false);if(play)return}
  if(stage===0||stage===11||changed){run();return}
  if(auto){setPaused(!paused);return}
  P(!play)
 };
 useTicker(()=>move(stage+1,true),3650/s.speed,play);
 useExport(()=>!auto&&stage===0&&!valid?null:dumpTrace(m));
 const changeBit=i=>{update({idx:i});D('');P(false)},changeGate=gate=>{update({gate});D('');P(false)};
 const zoom=k=>V(prev=>({...prev,k:Math.max(1,Math.min(3.4,Math.round(k*100)/100)),...(k<=1?{x:0,y:0}:{})}));
 const fieldInput=(value,onChange,key)=><input aria-label={key} data-field={key} type="text" inputMode="numeric" autoComplete="off" spellCheck="false" maxLength={12} value={value} onChange={e=>{P(false);onChange(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter')run()}} onFocus={e=>e.target.select()} aria-invalid={number32(value)===null}/>;
 const entry=<div className="ju-start"><div className="ju-brow">{t('追踪一次真实的加法','FOLLOW ONE ADDITION')}</div>
  <div className="ju-pair" style={{'--font':Math.max(3.15,Math.min(10.6,43/Math.max(entryA.length,entryB.length,1)))+'cqw'}}>
   {auto?7:fieldInput(entryA,A,'A')}<span>+</span>{auto?5:fieldInput(entryB,B,'B')}
  </div>
  <p>{valid?t('从一行汇编，到晶体管的开与关。','From one instruction to the switches below it.'):t('请输入 −2147483648 到 4294967295 的整数。','Enter integers between −2147483648 and 4294967295.')}</p>
  {!auto&&<button data-journey="start" className="hero-btn" disabled={!valid} onClick={()=>run()}><Play size={16} fill="currentColor"/>{t('开始追踪','Start journey')}</button>}
 </div>;
 const inspector=<>
  <Panel title={t(...levels[stage])} extra={<span className="mono muted">{String(stage+1).padStart(2,'0')} / 12</span>}>
   <p className="ju-explain">{t(...notes[stage])}</p>
   {stage===0?<Hint>{t('点击左侧的数字编辑，按回车运行。范围为 32 位有符号或无符号整数。','Click either number and press Enter to run. Signed and unsigned 32-bit values are accepted.')}</Hint>:<div className="ju-mini-edit">
    {fieldInput(entryA,A,'A')}<span>+</span>{fieldInput(entryB,B,'B')}<Btn onClick={()=>run(false)} disabled={!valid} title={t('重新计算','Recompute')}><RotateCcw size={14}/></Btn>
   </div>}
   {stage>0&&(!valid||changed)&&<small className="muted">{valid?t('按回车或重新计算以载入新输入。','Press Enter or recompute to load the new pair.'):t('请输入有效的 32 位整数。','Enter valid 32-bit integers.')}</small>}
   {cur&&<Stats><Stat label={t('时钟周期','Cycle')} value={stages[cur].cycle+' / '+m.cpu.cycles}/><Stat label={t('所在级','Stage')} value={cur} color="var(--copper)"/></Stats>}
   {stage>=2&&stage<=5&&<div className="ju-kv"><span>ADD · PC</span><code>{hex32(m.cpu.add.pc)}</code></div>}
   {stage>=6&&stage<=9&&<>
    <Slider label={t('跟踪位','Bit index')} min={0} max={31} step={1} value={s.idx} onChange={changeBit}/>
    <div className="ju-data-row">{['a','b','cin','sum','cout'].map(k=><span key={k}>{k}<b>{bit[k]}</b></span>)}</div>
    </>}
   {stage>=7&&stage<=9&&<>
    <Select label={t('门','Gate')} value={gate.id} onChange={changeGate} options={Object.entries(pins).map(([k,[name,x,y,label]])=>[k,label+' · '+name])}/>
    <code className="ju-logic">{gate.inputs.A} {gate.name} {gate.inputs.B} = {gate.result.output}</code>
    </>}
   {stage===11&&<><Toggle label={t('按有符号数解读','Signed interpretation')} value={s.signed} onChange={signed=>update({signed})}/>
    <Stats><Stat label={t('无符号进位','Carry')} value={m.alu.carry}/><Stat label={t('有符号溢出','Overflow')} value={+m.alu.overflow}/></Stats></>}
  </Panel>
  {(stage===8||stage===9)&&<Panel title={t('晶体管','Transistor')} extra={<span className="mono muted">{gate.result.devices.length} MOS</span>}>
   <Select label={t('器件','Device')} value={selected.id} onChange={D} options={gate.result.devices.map(x=>[x.id,x.id+' · '+x.type.toUpperCase()+'MOS'])}/>
   <div className="ju-kv"><code>G = {selected.gate}</code><b style={{color:selected.on?'var(--cyan)':'var(--muted)'}}>{selected.on?'ON':'OFF'}</b></div>
   <div className="ju-kv"><code>{selected.source} ↔ {selected.drain}</code><span>{selected.active?t('有效路径','Active path'):t('非有效路径','Inactive path')}</span></div>
   {stage===9&&<><Slider label={t('分层展开','Explode')} min={0} max={1} step={.01} value={s.explode} onChange={explode=>update({explode})}/><Toggle label={t('节点标注','Node labels')} value={s.tags} onChange={tags=>update({tags})}/></>}
  </Panel>}
  <Panel title={t('跨层核对','Consistency check')}><div className="ju-kv"><span>{t('执行模型','Execution')}</span><b>RV32I · 32 bit</b></div>
   <div className="ju-kv"><span>{t('门级网络','Gate networks')}</span><code>32 × 5</code></div>
   <Hint>{t('所有阶段来自同一条执行记录。单比特加法器是解释 ADD 的一种实现，结构和时间比例为示意。','Every view follows one execution trace. This adder is one possible implementation of ADD. Geometry and timing are illustrative.')}</Hint>
   {stage===11&&<Btn primary onClick={()=>openChapter(5)}>{t('进入处理器实验室','Open CPU lab')}<ArrowUpRight size={14}/></Btn>}
  </Panel>
 </>;
 const prev=()=>move(stage-1),next=()=>stage===0?run(false):move(stage+1);
 return <Lab className="journey" rail={!auto&&rail&&inspector} bottom={!auto&&
  <div className="ju-bottom">
   <div className="row"><Btn title={t('重新开始','Restart')} onClick={()=>move(0)}><RotateCcw size={15}/></Btn>
   <Btn data-journey="back" disabled={!stage} onClick={prev} title={t('后退','Back')}><ChevronLeft size={16}/></Btn>
   <Btn data-journey="play" primary onClick={toggle} disabled={!valid} title={t('播放或暂停','Play or pause')}>{play&&!paused?<Pause size={16}/>:<Play size={16}/>}</Btn>
   <Btn data-journey="next" disabled={stage===11||(stage===0&&!valid)} onClick={next} title={t('前进','Next')}><ChevronRight size={16}/></Btn></div>
   <Ruler names={levels.map(x=>t(...x))} value={stage} onChange={i=>{if(stage===0&&changed&&i>0){set({...p,a,b,signed:a<0||b<0||s.signed})}if(valid||stage!==0)move(i)}} id="journey"/>
   <Select aria-label={t('播放速度','Playback speed')} value={s.speed} options={[.25,.5,1,2,4].map(x=>[x,x+'×'])} onChange={speed=>update({speed})}/>
  </div>}>
   <div className="ju-meta"><span className="mono"> {String(stage+1).padStart(2,'0')} / 12 </span>{t(...levels[stage])}
   {stage>=7&&stage<=9&&<span className="mono">bit {s.idx}　·　{gate.label} = {gate.inputs.A} {gate.name} {gate.inputs.B}</span>}</div>
   {!auto&&<div className="ju-view-buttons row">{stage!==9&&<>
    <Btn onClick={()=>zoom(view.k-.25)} disabled={view.k<=1} title={t('缩小','Zoom out')}><ZoomOut size={15}/></Btn>
    <Btn onClick={()=>zoom(1)} title={t('居中','Recenter')}><Scan size={15}/></Btn>
    <Btn onClick={()=>zoom(view.k+.25)} title={t('放大','Zoom in')}><ZoomIn size={15}/></Btn></>}
    <Btn onClick={()=>R(!rail)} title={t('检查器','Inspector')}>{rail?<PanelRightClose size={15}/>:<PanelRightOpen size={15}/>}</Btn>
   </div>}
   <div className="ju-screen fill" key={stage} data-journey-frame={stage}
     onWheel={e=>{if(stage!==9)zoom(view.k*Math.exp(-e.deltaY*.0013))}}
     onPointerDown={e=>{if(stage===9||view.k===1||e.target.closest('button,input,[role="button"]'))return;drag.current=[e.clientX-view.x,e.clientY-view.y];e.currentTarget.setPointerCapture(e.pointerId)}}
     onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}
     onPointerMove={e=>{if(drag.current)V({...view,x:e.clientX-drag.current[0],y:e.clientY-drag.current[1]})}}>
    <div className="ju-canvas" style={{transform:stage===9?'none':'translate('+view.x+'px,'+view.y+'px) scale('+view.k+')',cursor:view.k>1?'grab':undefined}}>
     <Scene s={s} m={m} stage={stage} bit={bit} gate={gate} field={field} setField={F} selected={selected.id} chooseDevice={D} setGate={changeGate} setIdx={changeBit} entry={entry}/>
    </div>
   </div>
   {auto&&stage>0&&stage<11&&<div className="ju-caption">{t(...notes[stage])}</div>}
 </Lab>
}

