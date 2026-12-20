import React,{useId,useState,useEffect,useRef} from 'react';
import {CheckCircle2,ArrowUpRight,ArrowRight,ChevronRight,Cpu,ScanLine,Layers,Code2,Microchip,CornerRightDown,MoveRight} from 'lucide-react';
import {binary,hex32,gateFor,levels,pipeline,pins} from './trace.js';
import {CellView} from '../logic/CellView.jsx';
import {AdderDiagram,SwitchDiagram} from '../logic/Diagrams.jsx';
import {Btn,Hint,useLab} from '../shared/ui.jsx';
const keys={a:'A',b:'B',p:'P',g:'G',h:'H',cin:'Cin'};
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
export function LightField({pulse=0}){
 const id='field'+useId().replaceAll(':','');
 return <svg className="ju-field" viewBox="0 0 1440 720" fill="none" preserveAspectRatio="none" aria-hidden="true">
  <defs>
   <filter id={id} x="-70%" width="240%" y="-100%" height="300%"><feGaussianBlur stdDeviation="5" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
   <linearGradient id={id+'metal'} x2="1" y2=".4"><stop stopColor="#fff" stopOpacity=".16"/><stop offset=".45" stopColor="#666670" stopOpacity=".17"/><stop offset="1" stopColor="#efa355" stopOpacity=".4"/></linearGradient>
  </defs>
  {[0,1].map(side=><g key={side} transform={side?'translate(1440 720) rotate(180)':''}>
   {seq(22,i=>{
    const d='M-100 '+(70+i*6.1)+' C 540 '+(-120+13*i)+' 900 '+(190-8*i)+' 1540 '+(58+6*i);
    return <g key={i}><path d={d} stroke={'url(#'+id+'metal)'} strokeWidth=".68"/>
     {!((i+side)%6)&&<path d={d} stroke="#feb34e" strokeWidth="1.8" opacity=".78" pathLength="1" strokeDasharray=".022 .978" filter={'url(#'+id+')'} className="ju-signal" style={{animationDelay:(-i*2.132+side*3.1)+'s'}}/>}
    </g>})}</g>)}
 </svg>
}
function Program({m,stage}){
 const {t}=useLab(),{cpu}=m;
 return <div className="ju-program">
   <div><div className="ju-brow">RV32I　/　{cpu.program.length} {t('条指令','INSTRUCTIONS')}</div>
    <h2 className="metal">{t('装入两个数。','Load the pair.')}<br/>{t('相加。','Add.')}</h2>
    <p>{t('用 x1 和 x2 保存操作数，目标寄存器为 x3。较大的立即数由多条指令构造。','x1 and x2 hold the operands. The result goes to x3. Large operands may need more than one instruction.')}</p></div>
  <div className="ju-glass ju-code">{cpu.program.map((p,i)=><div className={p.op==='ADD'?'on':''} key={p.pc} style={{animationDelay:i*.11+'s'}}><span>{p.pc.toString(16).padStart(4,'0')}</span><code><em>{p.op}</em>{p.text.slice(p.op.length)}</code><small>{hex32(p.word)}</small></div>)}</div>
 </div>
}
function Word({m,index,pick,decode}){
 const {t}=useLab();
 const txt=decode?['ADD','x2','x1','ADD','x3','OP']:m.masks.map(x=>x.bits);
 const explanations=[['与 funct3 一起把 ADD 和 SUB 区分开。','Works with funct3 to distinguish ADD from SUB.'],['第二源寄存器，选择 x2。','The second source register is x2.'],['第一源寄存器，选择 x1。','The first source register is x1.'],['配合 funct7 选择加法。','Selects integer addition together with funct7.'],['写回目的寄存器 x3。','Write the result into destination x3.'],['0110011 选择寄存器到寄存器运算。','0110011 selects a register-register operation.']];
 return <div className="ju-word">
  <div className="ju-brow">{decode?t('译码器 · 控制信号','DECODER · CONTROL'):t('R 型指令 · 32 位','R-TYPE · 32 BITS')}</div>
  <h2 className="metal">{decode?m.cpu.add.text:hex32(m.cpu.add.word)}</h2>
  <div className="ju-fields">{m.masks.map((f,i)=><button key={f.name} className={i===index?'sel':''} onClick={()=>pick(i)} style={{flex:f.width+1}}>
   <small>{f.high} .. {f.low}</small><code>{txt[i]}</code><b>{f.name}</b></button>)}</div>
  <p className="ju-word-info"><code>{m.masks[index].name} = {m.masks[index].bits}</code>　{t(...explanations[index])}</p>
  {decode&&<div className="ju-control">{Object.entries(m.cpu.add.control).map(([k,v])=><span key={k}>{k} <b>{typeof v==='boolean'?+v:v}</b></span>)}</div>}
 </div>
}
function Fetch({m,wb}){
 const {t}=useLab();const {stages,cpu}=m;
 const focus=wb?'WB':'IF';const active=stages[focus];const p=cpu.add;
 return <div className="ju-fetch">
   <div className="ju-brow">{t('时钟周期','CYCLE')} {active.cycle}　/　{wb?'WB':'IF'}</div>
   <div className="ju-bus">
    <div className="ju-glass"><span>{wb?t('访存级直通','MEM pass-through'):'PC'}</span><b>{hex32(wb?stages.MEM.MEM.value:p.pc)}</b><small>{wb?t('无需读写数据内存','No data access'):t('字节地址','Byte address')}</small></div>
    <div className="ju-pipe"><i/></div>
    <div className="ju-glass lit"><span>{wb?t('寄存器写端口','Register write port'):t('指令存储器','Instruction memory')}</span><b>{wb?'x3 ← '+active.registers[3]:hex32(p.word)}</b><small>{wb?'RegWrite = 1':p.text}</small></div>
   </div>
   <div className="ju-stagelist">{pipeline.map(key=><div key={key} className={key===focus?'focus':''}><b>{key}</b><code>{active[key]?.text||'—'}</code></div>)}</div>
   <p>{wb?t('ADD 沿 MEM 级传递计算结果，写回时钟沿之后读取 x3 的新值。','ADD passes the ALU result through MEM. The new x3 value is visible after the write edge.'):t('PC 指向本次 ADD 的实际地址。下方是这一拍流水线中同时工作的指令。','PC points to this ADD. The row shows the other instructions sharing the pipeline during this cycle.')}</p>
 </div>
}
function RegisterRead({m}){
 const {t}=useLab(),{stages}=m;
 return <div className="ju-register">
  <div className="ju-brow">{t('从译码到执行','DECODE TO EXECUTE')}　·　{stages.ID.cycle} → {stages.EX.cycle}</div>
  <h2 className="metal">{t('操作数，从哪里来？','Where do the operands come from?')}</h2>
  <div className="ju-fwd">{['a','b'].map((port,i)=>{
   const f=stages.EX.forwards.find(v=>v.port===port);
   return <div key={port} className="ju-glass">
    <span>ID　/　x{i+1}</span><b>{stages.ID.ID[port]}</b><div className="ju-pipe"><i/></div><em>{f?f.from+' → EX':'ID → EX'}</em><b>{stages.EX.EX[port]}</b><small>ALU {port.toUpperCase()}</small>
   </div>})}</div>
  <p>{t('左边是译码时读出的值，右边是执行级实际使用的值。旁路能在写回完成前提供新数据。','On the left are the values read in ID. On the right are the actual EX operands after forwarding.')}</p>
 </div>
}
function ALU({m,idx,setIdx}){
 const {t}=useLab(),{alu,stages}=m;
 const group=idx>15?1:0;
 return <div className="ju-alu">
  <div className="ju-brow">RV32I　/　{t('32 位整数加法','32-BIT INTEGER ADDITION')}</div>
  <h2 className="metal">{stages.EX.EX.a} + {stages.EX.EX.b}</h2>
  <div className="ju-alu-grid">
    {['i','a','b','cin','sum','cout'].map((k,j)=><div key={k} className={k==='sum'?'sum':''}>
     <strong>{['BIT','A','B','Cin','Σ','Cout'][j]}</strong>
     {seq(16,x=>{const i=15-x+group*16;const b=alu.bits[i];return <button key={x} data-bit={i} onClick={()=>setIdx(i)} className={(i===idx?'on ':'')+((k==='cin'||k==='cout')&&b[k]?'carry':'')}><span>{j?b[k]:i}</span></button>})}
    </div>)}
  </div>
  <div className="row"><Btn active={group===1} onClick={()=>setIdx(idx%16+16)}>[31 : 16]</Btn><Btn active={!group} onClick={()=>setIdx(idx%16)}>[15 : 0]</Btn><span className="muted">{t('选择一列进入全加器','Select a column to inspect its full adder')}</span></div>
 </div>
}
function Final({m,s}){
 const {t}=useLab();
 const val=s.signed?m.cpu.signed:m.stages.WB.registers[3];
 return <><LightField/><div className="ju-end">
  <div className="ju-brow">x3　/　{m.cpu.cycles} {t('个周期','CYCLES')}</div>
  <div className="ju-formula">{s.a} ＋ {s.b} {s.a+s.b!==val?'≡':'='}</div>
  <h2 className="metal" style={{fontSize:'min('+(String(val).length>6?9:15)+'vw,26vh)'}}>{val}</h2>
  <code>{hex32(val)}　{binary(val).match(/.{8}/g).join(' ')}</code>
  <div className={'ju-pass '+(m.verified?'ok':'')}><CheckCircle2 size={17}/>{m.verified?t('流水线、解释器、逐位加法和开关网络一致','Pipeline, reference, bit sums and switch networks agree'):t('模型交叉验证失败','Model mismatch')}</div>
  {(m.alu.carry||m.alu.overflow||s.a+s.b!==val)?<p>mod 2³²　·　C = {m.alu.carry}　·　V = {+m.alu.overflow}</p>:null}
 </div></>
}
export function Scene({s,m,stage,bit,gate,field,setField,selected,chooseDevice,setGate,setIdx,entry}){
 const {lang,t,cinematic,notify}=useLab();
 switch(stage){
 case 0:return <><LightField/>{entry}</>;
 case 1:return <Program m={m}/>;
 case 2:case 4:return <Word m={m} index={field} pick={setField} decode={stage===4}/>;
 case 3:case 10:return <Fetch m={m} wb={stage===10}/>;
 case 5:return <RegisterRead m={m}/>;
 case 6:return <ALU m={m} idx={s.idx} setIdx={setIdx}/>;
 case 7:return <div className="ju-diagram"><AdderDiagram bit={bit} lang={lang} selected={gate.id} onGate={setGate} critical={['a','b','p','cin','sum']}/></div>;
 case 8:return <div className="ju-diagram"><SwitchDiagram name={gate.name} inputs={gate.inputs} result={gate.result} lang={lang} selected={selected} onDevice={chooseDevice}/></div>;
 case 9:return <CellView r={gate.result} selected={selected} onDevice={chooseDevice} onInput={k=>notify(k+" = "+gate.inputs[k]+t(" · 由上游运算决定"," · Driven by the selected bit"))} layers={2} explode={s.explode} labels={s.tags} cinematic={cinematic}/>;
 case 11:return <Final m={m} s={s}/>;
 }
}

