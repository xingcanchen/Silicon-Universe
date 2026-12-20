import React,{useEffect,useRef,useState} from 'react';
import {FileUp, RotateCcw, Check, ShieldCheck, ChevronLeft, ChevronRight, X, ArrowUpRight} from 'lucide-react';
import {useLab,Tabs,Panel,Btn,Hint} from '../shared/ui.jsx';
import {stageColors,stageTitles} from './Datapath.jsx';
import {stageNames,latchNames} from './core.js';
import {abi,hex,instructions,DATA_BYTES} from './isa.js';

const fields={
  R:[['funct7',7],['rs2',5],['rs1',5],['funct3',3],['rd',5],['opcode',7]],
  I:[['imm[11:0]',12],['rs1',5],['funct3',3],['rd',5],['opcode',7]],
  S:[['imm[11:5]',7],['rs2',5],['rs1',5],['funct3',3],['imm[4:0]',5],['opcode',7]],
  B:[['imm[12|10:5]',7],['rs2',5],['rs1',5],['funct3',3],['imm[4:1|11]',5],['opcode',7]],
  U:[['imm[31:12]',20],['rd',5],['opcode',7]],
  J:[['imm[20|10:1|11|19:12]',20],['rd',5],['opcode',7]]
};
function Encoding({d}) {
  const bits=d.word.toString(2).padStart(32,'0');
  let offset=0;
  const map=['#94c0f2','#82d7ca','#e8b77e','#93aecb','#a8d2ff','#8fbeed'];
  return <div className="cpu5-codebits">
    {(fields[d.format]).map(([name,width],i)=>{
      const bit=bits.slice(offset,offset+width);
      offset+=width;
      return <span key={i} style={{color:map[i]}}><small>{name}</small>{bit}</span>;
    })}
  </div>;
}

export function Inspector({session,stage,setStage,fmt,view,setView,onBridge}) {
  const {t}=useLab();
  const f=session.frame, d=f?.[stage], i=stageNames.indexOf(stage);
  const color=stageColors[i];
  const [tab,setTab]=useState('signal');
  const regs=f?.registers || Array(32).fill(0);
  const cancelled=!!d && f.squashed.includes(d);
  const using=(n)=>f?.forwards.find(x=>x.port===n)?.from;
  const values= !d?[]: [
    ...(i===0?[[t('取指字节地址','Byte address'),'0x'+hex(d.pc)],[t('顺序地址','Sequential PC'),'0x'+hex(d.pc+4)]]:[]),
    ...(i>=1&&d.rs1!=null?[[('rs1  ·  x'+d.rs1)+' '+(i===2&&using('a')||''),fmt(d.a)]]:[]),
    ...(i>=1&&d.rs2!=null?[[('rs2  ·  x'+d.rs2)+' '+(i===2&&using('b')||''),fmt(d.b)]]:[]),
    ...(i>=1&&d.format!=='R'?[[t('立即数','Immediate'),d.imm]]:[]),
    ...(i>=2&&d.address!=null?[[t('有效地址','Address'),'0x'+hex(d.address)]]:[]),
    ...(i>=2&&d.target!=null?[[t('分支目标','Target'),'0x'+hex(d.target)],[t('跳转','Taken'),Number(d.taken)]]:[]),
    ...(i>=3&&d.width&&!d.fault?[[d.load?t('读取','Load'):t('存入','Store'),fmt(d.memValue)]]:[]),
    ...(i>=2&&d.rd!=null&&!(d.load&&i===2)&&!d.fault&&d.value!=null?[[d.rd?'rd  ·  x'+d.rd:t('x0 丢弃','x0 discards'),fmt(d.value)]]:[])
  ];
  return <>
    <Panel title={t('信号探针','Signal probe')} extra={<span className="mono small" style={{color}}>{stage} / {t(...stageTitles[i])}</span>}>
      <Tabs value={stage} onChange={setStage} options={stageNames.map(n=>[n,n])}/>
      <Tabs value={tab} onChange={setTab} options={[[ 'signal',t('数据','Signals')],['control',t('控制','Control')],['latch',t('级间寄存器','Latches'),session.mode==='single']]}/>
      {(tab!=='latch'||session.mode==='single')&&(!d ? <Hint>{t('此级当前为空。选择另一级或推进时钟。','This stage is idle. Select another stage or advance the clock.')}</Hint> : <>
        <div>
          <div className="between"><strong className="mono" style={{color}}>{d.text}</strong><span className="mono muted">#{d.uid}</span></div>
          <div className="between mono cpu5-caption"><span>PC {hex(d.pc,4)} · {d.format}</span><span>0x{hex(d.word)}</span></div>
          {cancelled&&<span className="cpu5-error">{t('已冲刷，无架构效果','Squashed, no architectural effect')}</span>}
        </div>
        {tab==='control' ? <>
          <div className="cpu5-lines">
            {Object.entries(d.control).map(([k,v])=><div key={k} className="between mono"><span>{k}</span><b style={{color:v?'var(--cyan)':'var(--muted)'}}>{typeof v==='boolean'?Number(v):v}</b></div>)}
          </div>
          <Hint>{t('译码信号反映指令意图。x0 会丢弃写入，冲刷会取消副作用。','Decoded intent. Writes to x0 are discarded. Squashed operations have no effect.')}</Hint>
        </> : <>
          <div className="cpu5-lines">{values.map(([label,v])=><div key={label} className="between mono"><span>{label}</span><b>{v}</b></div>)}</div>
          {i===2&&f.forwards.length>0&&<div className="cpu5-bypass mono">
            {f.forwards.map(x=><div className="between" key={x.port}><span>{x.from} #{x.uid} → EX.{x.port.toUpperCase()}</span><span>{fmt(x.value)}</span></div>)}
          </div>}
          <Encoding d={d}/>
        </>}
      </>)}
      {tab==='latch'&&session.mode==='pipeline'&&<>
        <div className="cpu5-lines">{latchNames.map((name,j)=>{
          const x=f?.latches[j];
          return <div key={name} className="mono">
            <div className="between"><span style={{color:stageColors[j]}}>{name}</span><b>{x?.text||'—'}</b></div>
            {x&&<small>#{x.uid} · PC {hex(x.pc,4)} · {j===0?hex(x.word):j===1?'A '+fmt(x.a)+' B '+fmt(x.b):'Y '+fmt(x.value)}</small>}
          </div>;
        })}</div>
        <Hint>{t('显示本拍时钟沿之后锁存的指令。空项表示气泡。','Instructions latched after the current edge. Empty entries are bubbles.')}</Hint>
      </>}
    </Panel>
    <Panel title={t('寄存器变化','Register activity')} extra={<Btn onClick={()=>setView('state')}>{t('查看全部','All')}<ArrowUpRight size={13}/></Btn>}>
      <div className="cpu5-mini-rf">
        {Array.from(new Set([f?.write?.rd,d?.rd,d?.rs1,d?.rs2,...regs.map((v,index)=>v?index:null),1,2,3,4].filter(n=>n!=null))).slice(0,6).map(n=>
          <span key={n} className={f?.write?.rd===n?'written':''}><b>x{n}</b><span>{fmt(regs[n])}</span></span>)}
      </div>
      {!!session.traffic().length&&<Btn onClick={onBridge}>{t('在缓存中重放访存','Replay memory traffic')}<ArrowUpRight size={14}/></Btn>}
    </Panel>
    <Panel title={t('校验','Verification')} extra={<ShieldCheck size={17} color={session.failed?'var(--red)':'var(--cyan)'}/>}>
      <Hint>{t('独立解释器按机器码逐条校验 PC、寄存器和存储指令，程序停止后比对全部数据内存。','An independent word interpreter checks each retired PC, register file and store, then all data bytes at completion.')}</Hint>
      {view!=='edit'&&<Btn onClick={()=>setView('edit')}>{t('汇编与指令表','Assembly and ISA')}</Btn>}
    </Panel>
  </>;
}

export function Editor({session,draft,setDraft,compile,error,revert,dirty}) {
  const {t,notify}=useLab();
  const picker=useRef(), editor=useRef(), gutter=useRef(), list=useRef();
  const [help,setHelp]=useState(false);
  const current=session.frame;
  const program=session.image.program;
  const lines=draft.split('\n').length;
  const upload=async e=>{
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    if(file.size>262144)return notify(t('源码文件过大','Source file too large'));
    try {
      const text=await file.text();
      if(text.length>65536||text.includes('\0')) return notify(t('仅支持 65,536 字符以内的文本汇编。','Use assembly text up to 65,536 characters.'));
      setDraft(text.replace(/\r\n?/g,'\n'));
    }catch{notify(t('无法读取文件','Could not read file'))}
  };
  const selectLine=line=>{
    const box=editor.current;
    const before=draft.split('\n').slice(0,line-1).join('\n');
    const start=before.length+(line>1?1:0);
    box.focus();
    box.setSelectionRange(start,start+(draft.split('\n')[line-1]?.length||0));
    box.scrollTop=Math.max(0,(line-3)*parseFloat(getComputedStyle(box).lineHeight));
  };
  useEffect(()=>{
    if(error?.line)selectLine(error.line);
  },[error]);
  useEffect(()=>{
    const active=list.current?.querySelector('tr.cpu5-live');
    if (active) active.scrollIntoView({block:'nearest'});
  },[current]);
  return <div className="cpu5-editor">
    <div className="cpu5-source">
      <div className="between">
        <strong>{t('汇编源码','Assembly')}</strong>
        <div className="row">
          <input hidden type="file" ref={picker} accept=".s,.asm,.txt,text/plain" onChange={upload}/>
          <Btn onClick={()=>picker.current.click()}><FileUp size={14}/>{t('导入','Import')}</Btn>
          <Btn title={t('还原已装载源码','Restore assembled source')} disabled={!dirty} onClick={revert}><RotateCcw size={14}/></Btn>
          <Btn primary onClick={compile} title="Ctrl + Enter"><Check size={14}/>{t('汇编并装载','Assemble')}</Btn>
        </div>
      </div>
      <div className="cpu5-pad">
        <div ref={gutter} className="cpu5-gutter">{Array.from({length:Math.min(lines,65537)},(_,i)=>i+1).join('\n')}</div>
        <textarea ref={editor} aria-label={t('汇编源码','Assembly source')} spellCheck="false" autoComplete="off" wrap="off" maxLength={65536}
          value={draft} onChange={e=>setDraft(e.target.value)}
          onScroll={e=>{gutter.current.scrollTop=e.target.scrollTop}}
          onKeyDown={e=>{if(e.key==='Enter'&&e.ctrlKey){e.preventDefault();compile()}}}/>
      </div>
      {error?<div className="cpu5-error" role="alert">{error.line?'L'+error.line+' · ':''}{t(error.zh,error.en)}</div>:
        <span className="muted">{dirty?t('尚未装载改动。按 Ctrl + Enter 编译。','Changes not loaded. Press Ctrl + Enter to assemble.'):t('源码已装载。点击机器码表定位源码行。','Loaded. Select an encoded instruction to locate its source line.')}</span>}
    </div>
    <div className="cpu5-list">
      <div className="between"><strong>{t('指令存储器','Instruction memory')} · {program.length}</strong><Btn onClick={()=>setHelp(!help)}>{help?<X size={15}/>:'RV32I · '+t('语法','Syntax')}</Btn></div>
      {help?<div className="scroll stack cpu5-help">
        <p>{t('支持的指令和特殊处理','Supported instructions and special handling')}</p>
        <p className="mono">{instructions.join('  ')}</p>
        <p>{t('FENCE 仅支持无参数形式，在此顺序模型中为空操作。ECALL 和 EBREAK 在指令退休前停止。','Bare FENCE is a no-op in this ordered model. ECALL and EBREAK trap before retirement.')}</p>
        <p>{t('可用 x0 到 x31 或 ABI 名。分支和 JAL 接受标签或相对当前 PC 的字节偏移。I / S 立即数范围为 −2048 至 2047。','Use x0–x31 or ABI aliases. Branches and JAL take a label or byte displacement from the current PC. I / S immediates range from −2048 to 2047.')}</p>
        <p>{t('伪指令','Pseudoinstructions')}</p>
        <p className="mono">LI MV NOP NOT NEG J JR RET BEQZ BNEZ</p>
        <p>{t('默认 .text 段。可用 .data 地址、.word、.half 和 .byte 初始化独立的 4096 B 小端数据内存。地址按宽度自然对齐。注释以 #、分号或 // 开始。','Default .text section. Initialize separate 4096 B little-endian data memory with .data address, .word, .half and .byte. Use naturally aligned addresses. Comments start with #, a semicolon or //. ')}</p>
        <code>.data 16<br/>.word 7, 5<br/>.text<br/>LW x1, 16(x0)<br/>LW x2, 20(x0)<br/>ADD x3, x1, x2</code>
      </div>:<div className="scroll" ref={list}><table><thead><tr><th>PC</th><th>{t('编码','Word')}</th><th>{t('指令','Decoded')}</th><th>{t('级','Stage')}</th></tr></thead>
        <tbody>{program.map(d=>{
          const slot=stageNames.filter(n=>current?.[n]?.pc===d.pc);
          return <tr key={d.pc} className={slot.length?'cpu5-live':''} onClick={()=>!dirty&&selectLine(d.line)}>
            <td>{hex(d.pc,4)}</td><td>{hex(d.word)}</td><td>{d.text}</td><td>{session.mode==='single'&&slot.length?'1C':slot.join('/')}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    </div>
  </div>;
}

export function StateView({session,fmt,stage}) {
  const {t}=useLab();
  const [page,setPage]=useState(0);
  const [address,setAddress]=useState('0');
  const [selected,setSelected]=useState(0);
  const f=session.frame,d=f?.[stage];
  const regs=f?.registers||Array(32).fill(0);
  const memory=session.memory();
  const view=new DataView(memory.buffer);
  const jump=n=>{if(Number.isInteger(n)&&n>=0&&n<DATA_BYTES){setPage(Math.floor(n/128));setAddress(String(n))}};
  return <div className="cpu5-state">
    <div>
      <div className="between"><strong>{t('通用寄存器','Register file')}</strong><span className="mono muted">32 × 32</span></div>
      <div className="cpu5-rf scroll">
        {regs.map((n,i)=><button key={i} onClick={()=>setSelected(i)} className={(i===f?.write?.rd?'written':i===d?.rs1||i===d?.rs2?'read':'')+(selected===i?' selected':'')}>
          <span>x{i} <small>{abi[i]}</small></span><span>{fmt(n)}</span>
        </button>)}
      </div>
      <div className="cpu5-rf-detail mono"><span>x{selected} · {abi[selected]} · 0x{hex(regs[selected])} · {regs[selected]|0}</span><span>{regs[selected].toString(2).padStart(32,'0').match(/.{4}/g).join(' ')}</span></div>
    </div>
    <div>
      <div className="between"><strong>{t('数据内存','Data memory')}</strong><span className="mono muted">4 KiB · LE</span></div>
      <div className="row cpu5-address">
        <Btn onClick={()=>jump((page-1)*128)} disabled={page===0} aria-label={t('上一页','Previous page')}><ChevronLeft size={14}/></Btn>
        <input value={address} aria-label={t('字节地址','Byte address')} onChange={e=>setAddress(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')jump(Number(address))}}/>
        <Btn disabled={!/^(0x[\da-f]+|\d+)$/i.test(address)||Number(address)>=DATA_BYTES} onClick={()=>jump(Number(address))}>{t('定位','Go')}</Btn>
        <Btn onClick={()=>jump((page+1)*128)} disabled={page===31} aria-label={t('下一页','Next page')}><ChevronRight size={14}/></Btn>
        <Btn disabled={f?.MEM?.address==null||!!f?.MEM?.fault} onClick={()=>jump(f.MEM.address)}>MEM</Btn>
      </div>
      <div className="scroll">
        <table><thead><tr><th>{t('地址','Address')}</th><th>+0 · +1 · +2 · +3</th><th>{t('字','Word')}</th></tr></thead><tbody>
          {Array.from({length:32},(_,i)=>{
            const a=page*128+i*4, touched=Number.isInteger(f?.MEM?.address)&&((f.MEM.address>>>2)===a/4);
            return <tr key={a} className={touched?'cpu5-live':a===(Number(address)>>>2)*4?'cpu5-marked':''}>
              <td>0x{hex(a,4)}</td><td>{[0,1,2,3].map(n=>hex(memory[a+n],2)).join(' ')}</td><td>{fmt(view.getUint32(a,true))}</td>
            </tr>;
          })}
        </tbody></table>
      </div>
      <span className="muted">{t('主存数据地址与指令地址分离。','Data and instruction addresses are separate.')}</span>
    </div>
  </div>;
}

