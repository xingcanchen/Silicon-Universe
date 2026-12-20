import React,{useEffect,useState,useReducer} from 'react';
import {Database,FastForward, ArrowRight, CircleCheck} from 'lucide-react';
import {useLab,Lab,Panel,Tabs,Select,Btn,Slider,Stats,Stat,Transport,Hint,useTicker,useExport,useParams} from '../shared/ui.jsx';
import {latestTraffic,trafficPending,acceptTraffic} from '../cpu/session.js';
import {cacheDefaults,normalizedConfig} from './cache.js';
import {traceFor,scenarios} from './patterns.js';
import {MemoryRun} from './session.js';
import {CacheVisual} from './CacheVisual.jsx';
import {CellLab} from './CellLab.jsx';
import './memory.css';

export const experiments=scenarios.map(({id,title,goal,steps})=>({id,title,goal,steps}));
const findScenario=id=>scenarios.find(x=>x.id===id)||scenarios[0];
const input32=s=>/^(0x[0-9a-f]+|-?\d+)$/i.test(s.trim())&&Number.isSafeInteger(Number(s))&&Number(s)>=-2147483648&&Number(s)<2**32;
const sizeName=n=>n>=1024?n/1024+' KiB':n+' B';
const sizeOptions=[64,128,256,512,1024,2048,4096,8192].map(n=>[n,sizeName(n)]);
const blockOptions=[4,8,16,32,64].map(n=>[n,n+' B']);
function readInitial(pref,cinematic,preset) {
  const handoff=trafficPending()&&latestTraffic()&&!preset;
  const id=handoff?'mem-recent':findScenario(pref.id).id;
  let settings;
  try {settings=normalizedConfig({...pref.cache,ways:pref.cache.ways===0?'full':pref.cache.ways});}
  catch {settings={...cacheDefaults,...findScenario(id).config};}
  const run=new MemoryRun(settings,handoff?latestTraffic():traceFor(id));
  if(!cinematic&&!preset&&!handoff&&id==='mem-row')for(let i=0;i<53;i++)run.next();
  return {run,id};
}

function Manual({apply,limit}) {
  const {t}=useLab();
  const [address,setAddress]=useState('0x100');
  const [width,setWidth]=useState(4);
  const [value,setValue]=useState('42');
  const valid=input32(address)&&Number(address)>=0&&Number(address)%width===0;
  const send=write=>apply({address:Number(address),width,write,value:Number(value)});
  return <Panel title={t('手动访存','Manual access')}>
    <label className="mem6-input">{t('地址','Address')}<input value={address} onChange={e=>setAddress(e.target.value)} maxLength={12} className="mono" placeholder="0x00000000"/></label>
    <label className="mem6-input">{t('写数据','Write data')}<input value={value} onChange={e=>setValue(e.target.value)} maxLength={12} className="mono"/></label>
    <Tabs value={width} onChange={setWidth} options={[[1,'8 bit'],[2,'16 bit'],[4,'32 bit']]}/>
    <div className="mem6-cell-buttons"><Btn disabled={!valid||limit} onClick={()=>send(false)}>{t('读取','Read')}</Btn>
      <Btn disabled={!valid||!input32(value)||limit} onClick={()=>send(true)}>{t('写入','Write')}</Btn></div>
    {!valid&&<span className="mem6-error">{t('地址须为 32 位无符号整数，并按访问宽度对齐。','Use an unsigned 32-bit address aligned to the access width.')}</span>}
    {!input32(value)&&<span className="mem6-error">{t('写数据须为 32 位整数。','Write data must fit 32 bits.')}</span>}
    <Hint>{t('输入十进制或 0x 前缀的十六进制。仅写入所选宽度的低位。手动访问计入统计，不推进预设序列。','Decimal or 0x hex. Writes use the low bits for the chosen width. Manual accesses count toward statistics but do not advance the preset.')}</Hint>
  </Panel>;
}

function CachePanel({tabs,entry,setEntry,pref,setPref}) {
  const {t,cinematic}=useLab();
  const {run,id}=entry;
  const [playing,play]=useState(cinematic);
  const [,refresh]=useReducer(n=>n+1,0);
  const config=run.config;
  const speed=[.25,.5,1,2,4].includes(pref.speed)?pref.speed:1;
  const limit=run.history.length>=12000;
  const hasRecent=latestTraffic()!=null;
  const reset=()=>{play(false);setEntry({id,run:new MemoryRun(config,run.trace)})};
  const configure=(change,nextId=id)=>{
    const next={...config,...change};
    if(next.ways!=='full')next.ways=Math.min(next.ways,next.size/next.block);
    const trace=nextId==='mem-recent'?latestTraffic():traceFor(nextId);
    play(false);
    setEntry({id:nextId,run:new MemoryRun(next,trace)});
    setPref(p=>({...p,id:nextId==='mem-recent'?p.id:nextId,cache:{...next,ways:next.ways==='full'?0:next.ways}}));
  };
  const apply=manual=>{
    play(false);
    if(manual)run.next(manual);
    else if(!run.done)run.next();
    refresh();
  };
  const step=()=>apply(null);
  const finish=()=>{play(false);run.finish();refresh()};
  const start=()=>{
    if(run.done||limit)setEntry({id,run:new MemoryRun(config,run.trace)});
    play(!playing);
  };
  useEffect(()=>{play(cinematic)},[cinematic]);
  useTicker(()=>{
    if(run.done||limit) {
      if(cinematic)setEntry({id,run:new MemoryRun(config,run.trace)});
      else play(false);
      return;
    }
    run.next();
    if(run.done&&!cinematic)play(false);
    refresh();
  },(cinematic?335:405)/speed,playing);
  useExport(()=>run.export());
  const tools=<>{tabs}<div className="row mem6-actions">
    <Transport playing={playing} onPlay={start} onStep={step} onReset={reset} speed={speed} onSpeed={speed=>setPref({...pref,speed})}/>
    <Btn disabled={run.done||limit} onClick={finish}><FastForward size={14}/>{t('执行到底','Finish')}</Btn>
  </div></>;
  const options=scenarios.map(x=>[x.id,t(...x.title)]);
  if(hasRecent)options.push(['mem-recent',t('刚才的 CPU 访存','Recent CPU run')]);
  const maxWays=config.size/config.block;
  const waysOptions=[1,2,4,8,16,32].filter(v=>v<=maxWays).map(n=>[n,n===1?t('直接映射','Direct mapped'):n+t(' 路组相联','-way')]);
  waysOptions.push(['full',t('全相联','Fully associative')]);
  const s=run.cache.stats;
  const rail=<>
    <Panel title={<span className="row"><Database size={16}/>{t('访问序列','Access trace')}</span>} extra={<span className="chip">{t('数字仿真','Logic simulation')}</span>}>
      <Select className="mem6-scenario" value={id} aria-label={t('访问序列','Access trace')} onChange={newId=>configure({...cacheDefaults,...findScenario(newId).config},newId)} options={options}/>
      <div className="mem6-progress"><i style={{width:100*run.index/run.trace.requests.length+'%'}}/></div>
      <div className="between">
        <span className="mono muted">{run.index} / {run.trace.requests.length}</span>
        <span className="mono"><span style={{color:'var(--cyan)'}}>{s.hits} HIT</span> · <span style={{color:'var(--copper)'}}>{s.misses} MISS</span></span>
      </div>
      {run.verified&&<div className="row mem6-verified"><CircleCheck size={15}/>{t('读取值与最终内存均匹配','Reads and final RAM matched')}</div>}
      {run.error&&<span className="mem6-error">{t('重放不一致','Replay mismatch')} · {run.error}</span>}
      {run.mixed&&run.trace.expected&&<Hint>{t('混入手动请求，已停止与 CPU 对比。','CPU comparison is off for mixed traffic.')}</Hint>}
      {limit&&<span className="mem6-error">{t('达到 12,000 次请求上限。请复位。','12,000 requests reached. Reset to continue.')}</span>}
    </Panel>
    <Panel title={t('缓存配置','Cache configuration')} extra={<span className="mono muted">L1 · 1 cyc</span>}>
      <Select label={t('L1 容量','L1 size')} value={config.size} onChange={size=>configure({size})} options={sizeOptions}/>
      <Select label={t('块大小','Block size')} value={config.block} onChange={block=>configure({block})} options={blockOptions}/>
      <Select label={t('相联度','Associativity')} value={config.ways} onChange={ways=>configure({ways})} options={waysOptions}/>
      <Select label={t('替换策略','Replacement')} value={config.replacement} onChange={replacement=>configure({replacement})} options={[[ 'LRU','LRU'],['FIFO','FIFO'],['Random',t('随机','Random')]]}/>
      <Select label={t('写策略','Write policy')} value={config.write} onChange={write=>configure({write})} options={[
        ['WB',t('写回 · 写分配','Back · allocate')],['WT',t('直写 · 写分配','Through · allocate')],['WT-NWA',t('直写 · 不分配','Through · bypass')]]}/>
      <Select label={t('L2 容量','L2 size')} value={config.l2Multiplier} onChange={l2Multiplier=>configure({l2Multiplier})} options={[2,4,8].map(x=>[x,sizeName(x*config.size)+' · '+x+'×'])}/>
      <Slider label={t('L2 延迟','L2 latency')} value={config.l2Latency} onChange={l2Latency=>configure({l2Latency})} min={2} max={30} step={1} unit="cyc"/>
      <Slider label={t('主存延迟','Memory latency')} value={config.memoryLatency} onChange={memoryLatency=>configure({memoryLatency})} min={10} max={500} step={5} unit="cyc"/>
      <Hint>{t('修改参数会从冷缓存开始。L2 最多 4 路，与 L1 使用相同块大小、替换策略与写策略。','Changes restart cold. L2 uses up to four ways and shares L1 line size, replacement and write policy.')}</Hint>
    </Panel>
    <Manual apply={apply} limit={limit}/>
    <Panel title={t('时延与范围','Timing and scope')}>
      <Stats><Stat label={t('累计周期','Total cycles')} value={s.cycles}/><Stat label="RAM R / W" value={s.ramReads+' / '+s.ramWrites}/></Stats>
      <Hint>{t('AMAT = 总周期 / 请求数。每次探测、回写、填充按串行路径计时。L2 命中率包含内部写操作。无预取或并行，请勿视为硬件测速。','AMAT = cycles / requests. Probes, evictions and fills are serialized. L2 counts internal writes. No prefetch or overlap. Values are model estimates.')}</Hint>
      <Hint>{t('地址拆分针对所选层。图中每层最多 64 个格，较大的缓存按连续行分组。主存展示当前块所在的 64 块窗口。写回时下层数据可能滞后。','Address fields follow the selected tier. Larger arrays group consecutive lines into up to 64 tiles. RAM shows a 64-block window. Lower copies may lag with write-back.')}</Hint>
    </Panel>
  </>;
  return <Lab className="mem6" rail={rail} tools={tools}><CacheVisual run={run}/></Lab>;
}

export default function Ch06() {
  const {t,preset,cinematic}=useLab();
  const scenario=findScenario(preset);
  const [pref,setPref]=useParams({id:scenario.id,cache:{...cacheDefaults,...scenario.config},speed:1,dram:{tau:90,dt:10,ratio:10,auto:false}});
  const [entry,setEntry]=useState(()=>readInitial(pref,cinematic,preset));
  const [view,setView]=useState('cache');
  useEffect(()=>{if(!preset)acceptTraffic()},[]);
  const tabs=<Tabs value={view} onChange={setView} options={[[ 'cache',t('缓存层级','Cache')],['sram','6T SRAM'],['dram','DRAM'],['rf',t('寄存器文件','Register file')]]}/>;
  if(view!=='cache')return <CellLab view={view} tabs={tabs} params={pref.dram} setParams={dram=>setPref({...pref,dram})}/>;
  return <CachePanel {...{tabs,entry,setEntry,pref,setPref}}/>;
}

