import React,{useEffect,useRef,useState,useReducer} from 'react';
import {ArrowRight,FastForward, Cpu, ShieldCheck, TriangleAlert} from 'lucide-react';
import {useLab,Lab,Panel,Tabs,Select,Btn,Transport,Hint,useTicker,useExport,useParams} from '../shared/ui.jsx';
import {programs} from './programs.js';
import {AsmError,hex} from './isa.js';
import {trapReasons} from './core.js';
import {Session,MAX_CYCLES,offerTraffic} from './session.js';
import {Datapath} from './Datapath.jsx';
import {Timeline,eventName} from './Timeline.jsx';
import {Editor,StateView,Inspector} from './Inspect.jsx';
import './cpu.css';

export const experiments=programs.map(({id,title,goal,steps})=>({id,title,goal,steps}));
const findProgram=id=>programs.find(x=>x.id===id)||programs[0];
function init(settings,warm) {
  let id=settings.id;
  let source=id==='custom'?settings.custom:findProgram(id).source;
  const mode=settings.mode==='single'?'single':'pipeline';
  let session;
  try {session=new Session(source,mode);}
  catch {session=new Session(programs[0].source,mode);}
  if(warm&&id==='cpu-load'&&mode==='pipeline')session.move(6);
  return session;
}
function Headline({session}) {
  const {t}=useLab();
  const f=session.frame;
  const c=session.cursor, r=f?.retired||0;
  const metrics=[
    ['PC →','0x'+hex(f?.nextPc??0,4),'var(--blue)'],
    [t('周期','Cycles'),c], [t('已提交','Retired'),r],['CPI',r?(c/r).toFixed(2):'—'],['IPC',c?(r/c).toFixed(2):'—','var(--cyan)'],
    [t('停顿','Stalls'),f?.stalls??0], [t('重定向','Redirects'),f?.flushes??0], [t('旁路','Bypasses'),f?.forwarded??0]
  ];
  return <div className="cpu5-metrics">{metrics.map(([label,v,color])=><div key={label}><span>{label}</span><b style={{color}}>{v}</b></div>)}</div>;
}

function Status({session}) {
  const {t}=useLab();
  const f=session.frame;
  let label=eventName(f,t);
  const limited=session.cursor===MAX_CYCLES&&!f?.done;
  const fault=!!f?.trap||session.failed||limited;
  if (limited) label=t('达到 10,000 拍上限。请检查循环并复位。','10,000-cycle limit. Check loops and reset.');
  if (f?.trap) label=t(...trapReasons[f.trap.reason])+' · PC 0x'+hex(f.trap.pc,4)+(f.trap.address!=null?' → 0x'+hex(f.trap.address):'');
  if (session.failed) label=t('参考模型不一致','Reference mismatch')+' · '+session.check.error.field;
  return <div className="between cpu5-status">
    <div style={{color:fault?'var(--red)':f?.flush||f?.stall?'var(--copper)':f?.forwards.length?'var(--cyan)':'var(--text)'}}>
      {fault?<TriangleAlert size={16}/>:<ArrowRight size={16}/>}<span>{label}</span>
    </div>
    {!session.failed&&<div className={'cpu5-check'+(session.verified?' checked':'')}>
      <ShieldCheck size={15}/>{session.verified?t('参考模型一致','Reference matched'):f?.retired?t('已校验 ','Checked ')+f.retired:t('等待提交','Awaiting retirement')}
    </div>}
  </div>;
}

export default function Ch05() {
  const {t,preset,cinematic,openChapter,notify}=useLab();
  const [p,setP]=useParams({id:findProgram(preset).id,custom:'',mode:'pipeline',format:'signed',speed:1});
  const [session,setSession]=useState(()=>init(p,!preset&&!cinematic));
  const [,refresh]=useReducer(n=>n+1,0);
  const [view,setView]=useState('core');
  const [stage,setStage]=useState('EX');
  const [draft,setText]=useState(session.source);
  const [error,setError]=useState(null);
  const [playing,play]=useState(cinematic);
  const lastCinema=useRef(cinematic);
  const speed=[.25,.5,1,2,4].includes(p.speed)?p.speed:1;
  const dirty=draft!==session.source;
  const patch=changes=>setP(prev=>({...prev,...changes}));
  const fmt=n=>n==null?'—':p.format==='hex'?hex(n):p.format==='unsigned'?String(n>>>0):String(n|0);
  const setDraft=text=>{setText(text);setError(null);play(false)};
  const move=(target,slot)=>{
    play(false);
    session.move(target);refresh();
    if(slot)setStage(slot);
  };
  const replace=(source,id,mode=session.mode)=>{
    try {
      const next=new Session(source,mode);
      setSession(next);
      setDraft(source);setStage('EX');
      patch({id,mode,...(id==='custom'?{custom:source}:{})});
      return true;
    }catch(e) {
      if(e instanceof AsmError) {setError(e);return false;}
      throw e;
    }
  };
  const reset=()=>{
    play(false);
    setSession(new Session(session.source,session.mode));
  };
  const compile=()=>{
    const same=programs.find(x=>x.source===draft);
    if(replace(draft,same?.id||'custom'))notify(t('已装载 ','Loaded ')+t('机器码','machine code'));
  };
  const onBridge=()=>{
    play(false);
    if(offerTraffic(session))openChapter(6);
  };
  useEffect(()=>{
    if(lastCinema.current!==cinematic) {
      lastCinema.current=cinematic;
      play(cinematic);
      if(cinematic){setView('core');setStage('EX');}
    }
  },[cinematic]);
  useTicker(()=>{
    if(session.finished) {
      if(cinematic){session.move(0);refresh();}
      else play(false);
      return;
    }
    session.move(session.cursor+1);refresh();
    if(session.finished&&!cinematic)play(false);
  },(cinematic?710:560)/speed,playing&&!dirty);

  useExport(()=>session.export());
  const tools=<>
    <Tabs value={view} onChange={next=>{setView(next);if(next==='edit')play(false)}} options={[
      ['core',t('数据通路','Datapath')],['timeline',t('时空图与冒险','Timeline')],['edit',t('汇编','Assembly')],['state',t('寄存器与内存','Registers & RAM')]
    ]}/>
    <div className="row cpu5-actions">
      <Transport playing={playing} onPlay={()=>{if(session.finished)session.move(0);play(!playing);refresh()}}
        onStep={()=>move(session.cursor+1)} onReset={reset} speed={speed} onSpeed={speed=>patch({speed})}/>
      <Btn disabled={session.finished} title={t('运行至停止或 10,000 拍','Run to stop or 10,000 cycles')} onClick={()=>move(MAX_CYCLES)}><FastForward size={14}/>{t('执行到底','Finish')}</Btn>
    </div>
  </>;
  const rail=<>
    <Panel title={<span className="row"><Cpu size={17}/>RV32I</span>} extra={<span className="chip">{t('数字仿真','Logic simulation')}</span>}>
      <Select value={p.id} label={t('程序','Program')} aria-label={t('选择程序','Program')} disabled={dirty} onChange={id=>replace(id==='custom'?p.custom:findProgram(id).source,id)}
        options={[...programs.map(x=>[x.id,t(...x.title)]),...(p.custom?[['custom',t('自定义','Custom')]]:[])]}/>
      <Tabs value={session.mode} onChange={mode=>{if(mode!==session.mode)replace(session.source,p.id,mode)}} options={[
        ['pipeline',t('五级流水线','5-stage pipeline'),dirty],['single',t('单周期','Single cycle'),dirty]]}/>
      <Tabs value={p.format} onChange={format=>patch({format})} options={[[ 'signed',t('有符号','Signed')],['unsigned',t('无符号','Unsigned')],['hex','HEX']]}/>
      {dirty&&<Hint>{t('正在查看已装载程序。请先汇编或还原编辑内容。','Showing the loaded image. Assemble or restore your edits to switch programs.')}</Hint>}
    </Panel>
    <Inspector {...{session,stage,setStage,fmt,view,setView,onBridge}}/>
    <Panel title={t('时序约定','Timing model')}>
      <Hint>{t('五级顺序核。依赖前条加载的指令停一拍。EX 解析分支，跳转时清空较年轻指令。寄存器先写后读。','In order. A load-use dependence stalls one cycle. A taken transfer resolved in EX squashes younger instructions. WB writes before ID reads.')}</Hint>
      <Hint>{t('PC 箭头指向下一次取指。每条指令在 WB 提交，存储在 MEM 写入。CPI 包含填充和排空。','PC points to the next fetch. Retirement is in WB, stores take effect in MEM. CPI includes fill and drain.')}</Hint>
    </Panel>
  </>;
  return <Lab className="cpu5" tools={tools} rail={rail}>
    <div className="cpu5-content fill">
      <Headline session={session}/>
      {dirty&&view!=='edit'&&<div className="cpu5-unsaved between">{t('以下数据来自已汇编版本。','The loaded image is shown.')}<Btn onClick={()=>setView('edit')}>{t('继续编辑','Continue editing')}</Btn></div>}
      {view==='core'&&<>
        <Datapath session={session} stage={stage} onSelect={setStage} fmt={fmt}/>
        <Status session={session}/>
        <Timeline session={session} move={move} stage={stage}/>
      </>}
      {view==='timeline'&&<>
        <Status session={session}/>
        <Timeline detail session={session} move={move} stage={stage}/>
      </>}
      {view==='edit'&&<Editor {...{session,draft,setDraft,compile,dirty,error}} revert={()=>setDraft(session.source)}/>}
      {view==='state'&&<>
        <StateView {...{session,fmt,stage}}/>
        <Status session={session}/>
      </>}
    </div>
  </Lab>;
}

