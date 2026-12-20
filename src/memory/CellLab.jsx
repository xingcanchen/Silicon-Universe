import React,{useState,useEffect} from 'react';
import {Play,Pause,RotateCcw} from 'lucide-react';
import {useLab,Lab,Panel,Tabs,Select,Btn,Stats,Stat,Toggle,Slider,Hint,Wave,Plot,useTicker,useExport} from '../shared/ui.jsx';
import {sram6T,dramDefaults,dramStep,clockRF} from './cells.js';
import {hex} from '../cpu/isa.js';

const high='#67ddcc',low='#80b2ec',off='#5b738c',warm='#ecb779';
const tint=b=>b==null?off:b?high:low;
const pos=(x,y)=>'translate('+x+' '+y+')';
const control=(t,m)=>({hold:t('保持','Hold'),read:t('读取','Read'),write:t('写入','Write')})[m];
const rfOptions=Array.from({length:32},(_,n)=>[n,'x'+n]);


function Shell({tabs,playing,play,reset,rail,children,title,subtitle,extra,footer}) {
  const {t,paused,setPaused}=useLab();
  return <Lab className="mem6 mem6-cells" tools={<>{tabs}<div className="row mem6-actions">
    <Btn primary onClick={()=>{if(paused)setPaused(false);play(paused||!playing)}}>
      {playing&&!paused?<Pause size={14}/>:<Play size={14}/>}{playing&&!paused?t('暂停','Pause'):t('演示','Demo')}
    </Btn><Btn onClick={reset}><RotateCcw size={14}/>{t('复位','Reset')}</Btn>
  </div></>} rail={rail}>
    <div className="mem6-cell-main fill">
      <div className="between mem6-cell-title">
        <div><h2>{title}</h2><div className="muted">{subtitle}</div></div>{extra}
      </div>
      {children}
      {footer}
    </div>
  </Lab>;
}

function Poly({x,y,pmos=false,on=false,mirror=false,name}) {
  const color=on?high:off;
  return <g transform={pos(x,y)} strokeWidth="2.5" strokeLinecap="round">
    <g transform={'scale('+(mirror?-1:1)+' 1)'} fill="none" stroke={color}>
      <path d="M0 -44V-23H16V23H0V44M24 -28V28"/>
      {pmos&&<circle cx="30" cy="0" r="6"/>}
      <path d={pmos?'M36 0H68':'M24 0H68'}/>
      {on&&<path d="M16 -23V23" strokeWidth="5"/>}
    </g>
    <text x={mirror?18:-18} y="6" fontSize="17" fill={color} textAnchor={mirror?'start':'end'}>{name}</text>
  </g>;
}

function Access({x,y,on,name}) {
  const color=on?high:off;
  return <g transform={pos(x,y)}>
    <path d="M-57 0H-26V-17H26V0H57M-30 -26H30M0 -26V-54" fill="none" stroke={color} strokeWidth="2.5"/>
    {on&&<path d="M-26 -17H26" stroke={color} strokeWidth="5"/>}
    <text textAnchor="middle" y="30" fill={color} fontSize="17">{name}</text>
  </g>;
}
function Pin({x,y,label,value,color}) {
  return <g transform={pos(x,y)}>
    <rect x="-49" y="-16" width="98" height="32" rx="6" fill="#112135" stroke={color||tint(value)}/>
    <text x="0" y="6" fontSize="17" textAnchor="middle" fill={color||tint(value)}>{label}{value==null?'':' '+value}</text>
  </g>;
}

function SRAM({tabs}) {
  const {t,cinematic}=useLab();
  const [playing,play]=useState(cinematic);
  const initial={q:1,operation:'hold',input:0,wordline:false};
  const [p,setP]=useState(initial);
  const state=sram6T(p);
  const [history,save]=useState([state]);
  const change=(patch,manual=true)=>{
    if(manual)play(false);
    const next={...p,...patch};
    if(next.operation==='hold')next.wordline=false;
    const result=sram6T(next);
    setP({...next,q:result.q});
    save(prev=>[...prev.slice(-127),result]);
  };
  const reset=()=>{play(false);setP(initial);save([sram6T(initial)])};
  useEffect(()=>{play(cinematic)},[cinematic]);
  useTicker(()=>{
    const op=[
      {operation:'hold',wordline:false},
      {operation:'write',input:1-state.q,wordline:false},
      {operation:'write',wordline:true},
      {operation:'hold',wordline:false},
      {operation:'read',wordline:false},
      {operation:'read',wordline:true}
    ];
    if(history.length>=127){save([state]);return}
    change(op[history.length%6],false);
  },1100,playing);
  const rows=[['wl','WL'],['bl','BL'],['blb','BLB'],['q','Q'],['qb','QB']];
  useExport(()=>{
    const data=[['sample',...rows.map(x=>x[1])],...history.map((s,i)=>[i,...rows.map(([key])=>Number(s[key]))])];
    return {data,waves:data};
  });
  const {q,qb,wl,bl,blb,on}=state;
  const rail=<>
    <Panel title={t('读写控制','Read and write')} extra={<span className="chip">{t('理想逻辑','Ideal logic')}</span>}>
      <Tabs value={p.operation} onChange={operation=>change({operation,wordline:operation!=='hold'})} options={['hold','read','write'].map(s=>[s,control(t,s)])}/>
      <Toggle value={wl} label={t('字线 WL','Wordline WL')} disabled={p.operation==='hold'} onChange={wordline=>change({wordline})}/>
      <Tabs value={p.input} onChange={input=>change({input})} options={[[0,t('写入位 0','Input 0')],[1,t('写入位 1','Input 1')]]}/>
      <Stats><Stat label="Q" value={q} color={tint(q)}/><Stat label="Q̅" value={qb} color={tint(qb)}/></Stats>
      <Hint>{p.operation==='write'?t('写驱动器强制 BL 和 BLB 互补。WL 拉高后，输入位覆盖存储状态。','Write drivers force complementary bitlines. Raising WL overwrites the cell with the chosen input.'):
        p.operation==='read'?t('先将两根位线预充至高电平。WL 拉高后，低电平节点使对应位线略微放电，图中为判决后的逻辑值。','Both bitlines precharge high. With WL asserted the low node partially discharges its bitline. The diagram shows the resolved logic level.'):
        t('访问管关闭。两个交叉耦合反相器互相维持状态，只要持续供电就无需刷新。','Access FETs are off. Two cross-coupled inverters retain state as long as power is supplied.')}</Hint>
    </Panel>
    <Panel title={t('导通状态','Conducting switches')}>
      <div className="mem6-gategrid">{Object.entries(on).map(([k,v])=><div key={k} style={{color:v?high:'#91a6be'}}><i/>{k} · {v?'ON':'OFF'}</div>)}</div>
      <Hint>{t('此处仅表示导通关系，不计算噪声裕量、读扰动、模拟电压或器件尺寸。','Connectivity only. This model omits noise margins, read disturb, analog voltages and transistor sizing.')}</Hint>
    </Panel>
  </>;
  return <Shell {...{tabs,playing,play,reset,rail}} title={t('6T 静态存储单元','6T static RAM cell')}
    subtitle={t('双稳态锁存器 · 两个访问晶体管','Bistable latch · Two access transistors')}
    extra={<span className="mem6-result mono">{control(t,p.operation)}{state.read!=null?' → '+state.read:''}</span>}
    footer={<div className="mem6-cell-foot">
      <Wave height={24} rows={rows.map(([k,name],i)=>({name,values:history.slice(-32).map(s=>Number(s[k])),color:[warm,low,low,high,high][i]}))}/>
    </div>}>
    <div className="mem6-cell-art">
      <svg viewBox="0 0 1000 508">
        <g strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M164 56H836M185 56V212M815 56V212" stroke={wl?high:off}/>
          <path d="M80 83V424M80 266H128" stroke={tint(bl)}/>
          <path d="M920 83V424M920 266H872" stroke={tint(blb)}/>
          <path d="M333 149V110H667V149M500 93V110" stroke={warm}/>
          <path d="M333 385V433H667V385M500 433V451M475 451H525M482 458H518M490 465H510" stroke="#7b94ab"/>
          <path d="M242 266H333M333 237V297M333 266H450V312H599M599 193V341" stroke={tint(q)}/>
          <path d="M758 266H667M667 237V297M667 266H550V220H401M401 193V341" stroke={tint(qb)}/>
          {[333,667].map((x,i)=><circle key={x} cx={x} cy="266" r="5" fill={tint(i?qb:q)}/>)}
        </g>
        <Poly x={333} y={193} name="P1" pmos on={on.P1}/>
        <Poly x={333} y={341} name="N1" on={on.N1}/>
        <Poly x={667} y={193} name="P2" pmos mirror on={on.P2}/>
        <Poly x={667} y={341} name="N2" mirror on={on.N2}/>
        <Access x={185} y={266} name="A1" on={on.A1}/>
        <Access x={815} y={266} name="A2" on={on.A2}/>
        <Pin x={80} y={66} label="BL" value={bl}/><Pin x={920} y={66} label="BLB" value={blb}/>
        <Pin x={500} y={37} label="WL" value={Number(wl)}/>
        <text x="500" y="89" fill={warm} textAnchor="middle" fontSize="17">VDD</text>
        <text x="500" y="491" fill="#98aec5" textAnchor="middle" fontSize="17">GND</text>
        <Pin x={274} y={237} label="Q" value={q}/><Pin x={726} y={237} label="QB" value={qb}/>
        <text x="500" y="273" textAnchor="middle" fontSize="15" fill="#a4b9cf">{t('反馈','Feedback')}</text>
      </svg>
    </div>
  </Shell>;
}

function DRAM({tabs,params,setParams}) {
  const {t,cinematic}=useLab();
  const [playing,play]=useState(cinematic);

  const [history,save]=useState([{...dramDefaults,time:0}]);
  useEffect(()=>play(cinematic),[cinematic]);
  const state=history.at(-1);
  const push=(action,manual=true)=>{
    if(manual)play(false);
    save(prev=>{
      const last=prev.at(-1);
      const next={...dramStep(last,action,params),time:last.time+(action==='wait'?params.dt:0)};
      return [...prev.slice(-255),next];
    });
  };
  const reset=()=>{play(false);save([{...dramDefaults,time:0}])};
  useTicker(()=>{
    if(params.auto&&state.elapsed>=30)push('refresh',false);
    else if(cinematic&&state.voltage<.18)push('write1',false);
    else push('wait',false);
  },630,playing);
  const actionNames={write0:t('写入 0','Write 0'),write1:t('写入 1','Write 1'),wait:t('等待','Wait'),read:t('读取并恢复','Read & restore'),refresh:t('刷新','Refresh')};
  const accessing=state.action!=='wait';
  const stateColor=state.voltage>.58?high:state.voltage<.42?low:warm;
  const rail=<>
    <Panel title={t('电容与位线','Cell and bitline')} extra={<span className="chip">{t('教学近似','Approximation')}</span>}>
      <div className="mem6-cell-buttons">
        {['write0','write1','read','refresh'].map(action=><Btn key={action} active={state.action===action} onClick={()=>push(action)}>{actionNames[action]}</Btn>)}
      </div>
      <Btn onClick={()=>push('wait')}>{t('等待 ','Wait ')}+{params.dt} ms</Btn>
      <Slider label={t('等待步长','Time step')} value={params.dt} onChange={dt=>setParams({...params,dt})} min={1} max={30} unit="ms" step={1}/>
      <Slider label={t('泄漏时间常数 τ','Leakage constant τ')} value={params.tau} onChange={tau=>setParams({...params,tau})} min={30} max={180} step={5} unit="ms"/>
      <Slider label="Cbit / Ccell" value={params.ratio} onChange={ratio=>setParams({...params,ratio})} min={2} max={32} step={1}/>
      <Toggle label={t('演示中每 ≥ 30 ms 刷新','Demo refresh at ≥ 30 ms')} value={params.auto} onChange={auto=>setParams({...params,auto})}/>
    </Panel>
    <Panel title={t('归一化电压','Normalized voltage')}>
      <Stats>
        <Stat label="Vcell / VDD" value={state.voltage.toFixed(3)} color={stateColor}/>
        <Stat label="Vshare / VDD" value={state.shared?.toFixed(3)??'—'}/>
        <Stat label={t('距恢复','Since restore')} value={state.elapsed} unit="ms"/>
        <Stat label={t('判决值','Sensed bit')} value={state.shared==null?'—':state.sensed??'?'}/>
      </Stats>
      <div className="mem6-equation mono">V(t) = V₀ exp(−t/τ)<br/>Vshare = (Vcell + r/2) / (1+r)</div>
      <Hint>{t('位线预充为 0.5。读或刷新时共享电荷再判决，距 0.5 不超过 0.008 记作不确定。过晚刷新可能恢复成错误值。模型数值不代表真实保持时间。','Bitline precharge is 0.5. Read or refresh shares charge, then senses. Values within 0.008 of 0.5 are indeterminate. Late refresh can restore a wrong bit. Times are illustrative.')}</Hint>
    </Panel>
  </>;
  useExport(()=>({
    data:[['sample','time_ms','action','voltage_VDD','shared_VDD','sensed','since_restore_ms'],...history.map((s,i)=>[i,s.time,s.action,s.voltage,s.shared??'',s.sensed??'',s.elapsed])],
    waves:[['sample','WL','read','refresh','sensed'],...history.map((s,i)=>[i,Number(s.action!=='wait'),Number(s.action==='read'),Number(s.action==='refresh'),s.sensed])]
  }));
  const series=history.slice(-56).map(({time,voltage})=>[time,voltage]);
  const first=series[0][0],last=Math.max(first+1,state.time);
  return <Shell {...{tabs,playing,play,reset,rail}}
    title={t('1T1C 动态存储单元','1T1C dynamic RAM cell')}
    subtitle={t('位线预充 · 电荷共享 · 感测与恢复','Precharge · Charge sharing · Sense and restore')}
    extra={<span className="mem6-result mono">{actionNames[state.action]} · {state.time} ms</span>}
    footer={<div className="mem6-cell-foot">
      <Plot height={135} xLabel="t (ms)" yLabel="V / VDD" marker={[state.time,state.voltage]} series={[
        {name:'Vcell',color:high,data:series},
        {name:t('位线预充','Bitline precharge'),color:warm,data:[[first,.5],[last,.5]]},
        {data:[[first,0],[first,1]],color:'#314355'}
      ]}/>
    </div>}>
    <div className="mem6-cell-art">
      <svg viewBox="0 0 1000 408">
        <defs><linearGradient id="mem6-charge" x1="0" y1="0" x2="0" y2="1"><stop stopColor={stateColor}/><stop offset="1" stopColor="#224675"/></linearGradient></defs>
        <g fill="none" strokeWidth="2.7" strokeLinejoin="round">
          <path d="M110 154H338M268 154V238" stroke={accessing?stateColor:off}/>
          <path d="M211 238H325L268 320zM268 320V352" stroke={warm}/>
          <path d="M395 100V61H685" stroke={accessing?high:off}/>
          <path d="M452 154H569V240M503 240H635M503 256H635M569 256V338M542 338H596M550 347H588M559 356H579" stroke={stateColor}/>
          <path d="M645 248H732" strokeDasharray="4 5" stroke="#526b83"/>
          <rect x="748" y="86" width="117" height="242" rx="9" stroke={stateColor} opacity=".68"/>
        </g>
        <Access x={395} y={154} on={accessing} name="T₁"/>
        <Pin x={111} y={154} label="BL"/>
        <Pin x={692} y={61} label="WL" value={Number(accessing)}/>
        <Pin x={268} y={363} label={state.shared==null?'—':state.sensed==null?'?':'D'} value={state.sensed}/>
        <rect x="756" y={320-226*state.voltage} width="101" height={226*state.voltage} fill="url(#mem6-charge)" opacity=".86" rx="3" style={{transition:'height .31s, y .31s'}}/>
        <path d="M732 207H883" stroke={warm} strokeDasharray="4 4"/>
        <text x="894" y="213" fill={warm} fontSize="16">0.5</text>
        <text x="807" y="362" fill={stateColor} textAnchor="middle" fontSize="20">{state.voltage.toFixed(3)} VDD</text>
        <text x="115" y="120" fill="#9eb1c7" textAnchor="middle" fontSize="17">Cbit</text>
        <text x="480" y="254" fill="#9eb1c7" textAnchor="end" fontSize="17">Ccell</text>
        <text x="268" y="270" fill={warm} textAnchor="middle" fontSize="16">SA</text>
        <text x="200" y="275" fill="#a4bbd4" textAnchor="end" fontSize="17">{t('感测放大器','Sense amp')}</text>
        <text x="807" y="62" fill="#b1c5d9" textAnchor="middle" fontSize="17">{t('电容电压','Cell voltage')}</text>
      </svg>
    </div>
  </Shell>;
}

function RegisterFile({tabs}) {
  const {t,cinematic}=useLab();
  const [playing,play]=useState(cinematic);
  const [p,setP]=useState({a:1,b:2,d:3,value:'12',enabled:true,select:'a'});
  const start=()=>{const file=new Uint32Array(32);file[1]=7;file[2]=5;return file};
  const [words,setWords]=useState(start);
  const [history,save]=useState([]);
  const [count,setCount]=useState(0);
  const value=Number(p.value);
  const valid=/^(-?\d+|0x[\da-f]+)$/i.test(p.value.trim())&&Number.isInteger(value)&&value>=-2147483648&&value<4294967296;
  const tick=(q=p)=>{
    const file=clockRF(words,q.d,Number(q.value),q.enabled);
    setWords(file);
    const step=count+1;
    save(prev=>[...prev.slice(-255),[step,Number(q.enabled),q.d,Number(q.value)>>>0,q.a,file[q.a],q.b,file[q.b]]]);
    setCount(step);
  };
  const change=next=>{play(false);setP({...p,...next})};
  const reset=()=>{play(false);setWords(start());setP({a:1,b:2,d:3,value:'12',enabled:true,select:'a'});save([]);setCount(0)};
  useEffect(()=>play(cinematic),[cinematic]);
  useTicker(()=>{
    const a=1+(count%30), b=a+1, d=1+(a+1)%31;
    const q={...p,a,b,d,enabled:true,value:String((words[a]+words[b])>>>0)};
    setP(q);tick(q);
  },920,playing);
  useExport(()=>{
    const data=[['cycle','WE','rd','write_data','rs1','read_A','rs2','read_B'],...history];
    return {data:[['register','value','signed'],...[...words].map((n,i)=>[i,n,n|0])],waves:data};
  });
  const rail=<>
    <Panel title={t('双读单写','Two reads, one write')} extra={<span className="chip">{t('数字仿真','Logic simulation')}</span>}>
      {[[ 'a','A · rs1'],['b','B · rs2'],['d','D · rd']].map(([key,label])=>
        <Select key={key} label={label} value={p[key]} options={rfOptions} onChange={v=>change({[key]:v})}/>)}
      <Toggle label={t('写使能 WE','Write enable WE')} value={p.enabled} onChange={enabled=>change({enabled})}/>
      <label className="mem6-input">{t('写数据','Write data')}<input type="text" className="mono" value={p.value} maxLength={12} onChange={e=>change({value:e.target.value})}/></label>
      {!valid&&<span className="mem6-error">{t('输入 32 位整数。','Enter a 32-bit integer.')}</span>}
      <div className="row"><Btn onClick={()=>change({value:String((words[p.a]+words[p.b])>>>0)})}>D ← A + B</Btn>
        <Btn primary disabled={!valid} onClick={()=>{play(false);tick()}}>{t('上升沿 ↑','Clock ↑')}</Btn></div>
      <Hint>{t('读取组合输出，写入在时钟上升沿生效。x0 恒为 0。演示模式自动将 A+B 写入下一个寄存器。','Reads are combinational. A rising edge updates the destination. x0 is fixed to zero. Demo writes A+B into successive registers.')}</Hint>
    </Panel>
    <Panel title={t('点击寄存器连接端口','Select a port, then a register')}>
      <Tabs value={p.select} onChange={select=>change({select})} options={[[ 'a','A'],['b','B'],['d','D']]}/>
      <Hint>{t('此独立实验初始设置 x1=7、x2=5。可前往第 5 章查看实际指令驱动的寄存器文件。','This standalone experiment initializes x1=7 and x2=5. Chapter 5 shows an instruction-driven register file.')}</Hint>
    </Panel>
  </>;
  return <Shell {...{tabs,playing,play,reset,rail}} title={t('寄存器文件','Register file')} subtitle={t('32 个 32 位寄存器 · 异步读 · 同步写','32 × 32 bits · Combinational reads · Synchronous writes')}
    extra={<span className="mem6-result mono">{t('时钟','Cycle')} {count}</span>}
    footer={<div className="mem6-cell-foot mem6-rf-foot">
      <div className="between"><b>{t('最近写入','Recent writes')}</b><span className="mono muted">WE · rd · D</span></div>
      <div className="row">{history.length?history.slice(-5).reverse().map(([i,en,rd,d])=><span className="chip mono" key={i}>#{i} {en&&rd?'x'+rd+' ← '+hex(d):t('无写入','No write')}</span>):
        <span className="muted">{t('点击上升沿提交写入。','Pulse the clock to commit a write.')}</span>}</div>
    </div>}>
    <div className="mem6-rf-main scroll">
      <div className="mem6-ports">
        {[['a','A',words[p.a],high],['b','B',words[p.b],low],['d','D',valid?value:null,warm]].map(([key,name,n,c])=>
          <button key={key} className={p.select===key?'on':''} onClick={()=>change({select:key})} style={{'--port':c}}>
            <span>{name} · x{p[key]}</span><b>{n==null?'—':'0x'+hex(n)}</b><small>{n==null?'—':n|0}</small>
          </button>)}
      </div>
      <div className="mem6-rf-grid">
        {[...words].map((v,i)=><button key={i} onClick={()=>change({[p.select]:i})} style={{'--port':i===p[p.select]?{a:high,b:low,d:warm}[p.select]:i===p.a?high:i===p.b?low:i===p.d?warm:'#34495f'}}>
          <span>x{i}</span><b>{hex(v)}</b><small>{i===p.a?'A':''}{i===p.b?'B':''}{i===p.d?'D':''}</small>
        </button>)}
      </div>
    </div>
  </Shell>;
}

export function CellLab({view,tabs,params,setParams}) {
  if(view==='sram')return <SRAM tabs={tabs}/>;
  if(view==='dram')return <DRAM {...{tabs,params,setParams}}/>;
  return <RegisterFile tabs={tabs}/>;
}


