import React,{useLayoutEffect,useRef,useState} from 'react';
import {Clock3, ChevronLeft,ChevronRight,CornerDownLeft} from 'lucide-react';
import {useLab,Tabs,Btn,Wave} from '../shared/ui.jsx';
import {stageNames} from './core.js';
import {stageColors} from './Datapath.jsx';
import {hex} from './isa.js';

function shape(frames,single) {
  const rows = new Map();
  for (const f of frames) for (const [i,n] of stageNames.entries()) {
    const d = f[n];
    if (!d || (single && i!==4)) continue;
    if (!rows.has(d.uid)) rows.set(d.uid,{d,cells:new Map()});
    const discarded=f.squashed.includes(d);
    const hold=f.stall && i<2;
    rows.get(d.uid).cells.set(f.cycle,{stage:n,label:single?'1C':n,color:stageColors[i],hold,discarded,fault:d.fault});
  }
  return [...rows.values()].sort((a,b)=>a.d.uid-b.d.uid);
}

export function eventName(f,t) {
  if (!f) return t('就绪，下一拍从 PC 0 开始取指。','Ready. The first fetch starts at PC 0.');
  if (f.trap) return f.trap.reason;
  if (f.flush) return t('重定向至 ','Redirect to ')+'0x'+hex(f.flush.target,4)+'  ·  '+t('冲刷 ','Squash ')+f.flush.count;
  if (f.stall) return 'Load-use  ·  x'+f.stall.rs+'   '+t('保持 PC 和 IF/ID，向 EX 插入气泡','Hold PC and IF/ID. Insert a bubble in EX.');
  if (f.forwards.length) return t('旁路  ','Bypass  ')+f.forwards.map(x=>x.from+' → EX.'+x.port.toUpperCase()+' (x'+x.rs+')').join('   /   ');
  if (f.done) return t('已执行至程序末尾','End of program');
  if (f.MEM?.width) return (f.MEM.store?t('写入 ','Store '):t('读取 ','Load '))+'@ 0x'+hex(f.MEM.address,4);
  if (f.write) return t('写回 ','Writeback ')+'x'+f.write.rd+'  ←  0x'+hex(f.write.value);
  return t('顺序推进','Sequential flow');
}

export function Timeline({session,move,detail=false,stage}) {
  const {t}=useLab();
  const [width,setWidth]=useState(900);
  const box=useRef(null), rowPane=useRef(null);
  const current=session.cursor, frames=session.frames;
  const [mode,setMode]=useState('trace');
  const single=session.mode==='single';
  useLayoutEffect(()=>{
    if(!box.current) return;
    const obs=new ResizeObserver(es=>setWidth(es[0].contentRect.width));
    obs.observe(box.current);
    return ()=>obs.disconnect();
  },[]);
  const count=Math.min(30,Math.max(6,Math.floor((width-252)/49)));
  const start=Math.max(0,Math.min(frames.length-count,current-count+3));
  const range=frames.slice(start,start+count);
  const rows=shape(range,single);
  const columns=Array.from({length:count},(_,i)=>i+start+1);
  const style={'--cpu-cols':count};
  useLayoutEffect(()=>{
    const pane=rowPane.current;if(!pane)return;
    const active=pane.querySelector('.cpu5-tr.current');
    if (active) {
      const r=active.getBoundingClientRect(),p=pane.getBoundingClientRect();
      if (r.bottom>p.bottom-1) pane.scrollTop+=r.bottom-p.bottom+5;
      if (r.top<p.top+28) pane.scrollTop-=p.top+30-r.top;
    } else pane.scrollTop=0;
  },[current,stage,mode,start]);
  const eventFrames=frames.slice(0,current).filter(f=>f.stall||f.flush||f.forwards.length||f.trap).reverse();
  return <div className={'cpu5-timeline'+(detail?' detail':'')} ref={box} style={style}>
    <div className="between cpu5-track-head">
      <div className="row"><Clock3 size={15}/><strong>{t('时空图','Space–time')}</strong>
        {detail&&<Tabs value={mode} onChange={setMode} options={[[ 'trace',t('指令','Trace')],['wave',t('波形','Waveforms')],['events',t('冒险','Hazards')]]}/>}
        {!detail&&<span className="muted cpu5-subtle">{t('点选任一流水格回看','Select a cell to revisit a cycle')}</span>}
      </div>
      <div className="row cpu5-key">
        {mode==='trace'&&!single&&<><span><i className="hold"/>{t('停顿','Stall')}</span><span><i className="flush"/>{t('冲刷','Flush')}</span></>}
        <span className="mono">{current} / {frames.length}</span>
        <Btn aria-label={t('上一拍','Previous cycle')} title={t('上一拍','Previous cycle')} onClick={()=>move(current-1)} disabled={!current}><ChevronLeft size={14}/></Btn>
        <Btn aria-label={t('下一拍','Next cycle')} title={t('下一拍','Next cycle')} onClick={()=>move(current+1)} disabled={session.finished}><ChevronRight size={14}/></Btn>
      </div>
    </div>
    {detail&&<input className="cpu5-seek" type="range" min="0" max={Math.max(1,frames.length)} value={current} aria-label={t('时间游标','Cycle cursor')} onChange={e=>move(+e.target.value)} style={{'--percent':(100*current/Math.max(1,frames.length))+'%'}}/>}
    {mode==='trace'&&<div className="scroll cpu5-grid" ref={rowPane}>
      <div className="cpu5-tr cpu5-th">
        <span className="mono cpu5-pc">#  ·  PC</span><span>{t('动态指令','Instruction')}</span>
        {columns.map(i=><button key={i} disabled={i>frames.length} onClick={()=>move(i)} className={current===i?'now':''}>{i}</button>)}
      </div>
      {!rows.length&&<div className="cpu5-blank">{t('从第 1 拍开始记录动态指令。','The first clock edge starts the trace.')}</div>}
      {rows.map(({d,cells})=><div key={d.uid} className={'cpu5-tr'+(cells.get(current)?.stage===stage?' current':'')}>
        <span className="mono cpu5-pc">{d.uid} · {hex(d.pc,4)}</span>
        <span className="mono cpu5-inst" title={d.text}>{d.text}</span>
        {columns.map(i=>{
          const c=cells.get(i);
          if(!c)return <span key={i} className={'cpu5-empty'+(i===current?' now':'')}/>;
          return <button key={i} className={'cpu5-tile '+(c.hold?'hold':c.discarded||c.fault?'flush':'')+(i===current?' now':'')+(i===current&&c.stage===stage?' marked':'')}
            title={'#'+d.uid+' · '+d.text+' · '+i+' · '+c.stage+(c.discarded?' ×':'')}
            style={{'--tile':c.color}} onClick={()=>move(i,c.stage)}>{c.label}{c.discarded?' ×':c.hold?' ‖':''}</button>;
        })}
      </div>)}
    </div>}
    {mode==='wave'&&<div className="cpu5-waves scroll">
      {range.length?<Wave labels={range.map(f=>f.cycle)} rows={[
        ...stageNames.map((n,i)=>({name:n+'.valid',color:stageColors[i],values:range.map(f=>Number(!!f[n]&&!f.squashed.includes(f[n])))})),
        ...[['Stall',f=>f.stall],['Flush',f=>f.flush],['MEM→EX',f=>f.forwards.some(x=>x.from==='MEM')],['WB→EX',f=>f.forwards.some(x=>x.from==='WB')],['RegWrite',f=>f.write],['MemRead',f=>f.MEM?.load&&!f.MEM.fault],['MemWrite',f=>f.store]].map(([name,fn])=>({name,values:range.map(f=>Number(!!fn(f)))}))
      ]}/>:<div className="cpu5-blank">{t('执行后显示波形。','Run to collect waveforms.')}</div>}
    </div>}
    {mode==='events'&&<div className="cpu5-events scroll">
      {!eventFrames.length&&<div className="cpu5-blank">{t('当前游标前尚无冒险。单周期没有流水线冒险。','No hazards through this cycle. Single-cycle execution has no pipeline hazards.')}</div>}
      {eventFrames.slice(0,500).map(f=><button key={f.cycle} onClick={()=>move(f.cycle,'EX')}>
        <span className="mono">C{f.cycle}</span><span className="mono">{f.EX?.text??'—'}</span>
        <span style={{color:f.flush||f.stall?'var(--copper)':'var(--cyan)'}}>{eventName(f,t)}</span><CornerDownLeft size={13}/>
      </button>)}
      {eventFrames.length>500&&<div className="cpu5-blank">{t('仅列出最近 500 条，可向前拖动游标。','Showing the latest 500. Move the cursor back for earlier events.')}</div>}
    </div>}
  </div>;
}

