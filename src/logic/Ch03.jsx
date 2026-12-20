import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Focus,Layers3} from 'lucide-react'
import {useLab,Lab,Panel,Tabs,Slider,Select,Toggle,Btn,Stat,Stats,Transport,Hint,useTicker,useExport,useParams} from '../shared/ui.jsx'
import {GATES,SIGNALS,EQUATIONS,DIGITAL_DEFAULTS,solveGate,truthTable,transferCurve,inverterDC} from './cmos.js'
import {SwitchDiagram,GateDiagram,C,signal} from './Diagrams.jsx'
import {Scope,LogicPin} from './Scope.jsx'
import {CellView,Layout,Curve} from './CellView.jsx'
import './logic.css'

export const experiments=[
  {id:'cmos-xor',title:['异或的两条路径','Inside XOR'],
    goal:['验证异或门只在两输入不同时上拉。','Verify that XOR pulls high only for unequal inputs.'],
    steps:[['翻转 A、B，查看互补输入与 12 个开关。','Toggle A and B and inspect the two complements and 12 switches.'],
      ['切到真值表，逐行核对输出 0、1、1、0。','Check the four truth rows against 0, 1, 1, 0.']]},
  {id:'cmos-vtc',title:['反相器的噪声容限','Noise margins'],
    goal:['从电压传输曲线读出输入判据，观察器件强度比对翻转点的影响。','Read input limits from the VTC and test how the strength ratio shifts the trip point.'],
    steps:[['令 βp / βn 为 1，核对 VM = VDD / 2。','At βp / βn = 1, check that VM equals VDD / 2.'],
      ['增大 βp / βn，观察 VM 右移，低电平噪声容限增加。','Increase βp / βn. Observe VM moving right and the low noise margin growing.']]},
  {id:'cmos-tg',title:['关断与高阻态','High impedance'],
    goal:['区分传输门输出的 0 与高阻态 Z。','Distinguish a driven zero from a floating output.'],
    steps:[['让 S 为 0。翻转 A 时，输出保持 Z。','Hold S low. Toggle A and verify that Y stays at Z.'],
      ['让 S 为 1。核对两个互补器件都导通，Y 跟随 A。','Set S high. Check both channels conduct and Y follows A.']]},
  {id:'cmos-cell',title:['从版图到器件','From mask to cell'],
    goal:['在同一 NAND 网络上对应扩散区、栅极、接触孔和金属走线。','Map diffusion, gates, contacts and metals in one NAND network.'],
    steps:[['切换至器件层并选择 N1，观察其源极与栅极。','Isolate devices, select N1 and examine its source and gate.'],
      ['显示 M2 并拉开层间距，再切换到版图追踪下拉串联路径。','Reveal M2 and separate the layers. Trace the series pull-down path in Layout.']]},
  {id:'cmos-power',title:['电容与切换功耗','Charging a load'],
    goal:['判断负载电容翻倍对动态功耗与 RC 延迟的影响。','Predict changes in switching power and RC delay when load doubles.'],
    steps:[['保持电压、频率和活动因子不变，记录 10 fF 时的读数。','Keep supply, frequency and activity unchanged. Record values at 10 fF.'],
      ['将负载调为 20 fF，核对外部功耗翻倍，寄生电容让延迟增幅稍小。','Raise load to 20 fF. Power doubles, while parasitic capacitance keeps the delay ratio below two.']]}
]

const presets={
  'cmos-xor':{gate:'XOR',view:'switch'},
  'cmos-vtc':{gate:'INV',view:'vtc'},
  'cmos-tg':{gate:'TG',view:'switch',S:0},
  'cmos-cell':{gate:'NAND',view:'3d',A:1,B:1,explode:.58},
  'cmos-power':{gate:'INV',view:'gate',load:10}
}
const defaults={gate:'XOR',view:'switch',A:1,B:0,S:1,...DIGITAL_DEFAULTS,beta:1,vin:.47,explode:.33,layers:2,labels:true,speed:1}

function rowOf(r,n) {
  return {n,...r.nodes,up:+r.up,down:+r.down}
}
function formatPath(r) {
  const chain=r.paths.map(p=>{
    const path=['Y',...p.via.map(d=>d.id),p.source]
    return (r.output===1?path.reverse():path).join(' → ')
  })
  return chain.length?chain:['Y = Z']
}
function truthKeys(r) {
  return [...SIGNALS[r.name],...r.stages.slice(0,-1).map(s=>s.out),'Y']
}

function TruthView({r,table,onRow}) {
  const {t}=useLab()
  const fields=truthKeys(r)
  return <div className="lg-truth">
    <div className="between"><h3>{t('穷举开关网络','Exhaustive switch evaluation')}</h3><span className="chip mono">{table.length} {t('组输入','vectors')}</span></div>
    <table>
      <thead><tr>{fields.map(k=><th key={k}>{k}</th>)}<th>{t('驱动源','Driven by')}</th><th>tₚ / ps</th></tr></thead>
      <tbody>{table.map((s,i)=>{
        const active=SIGNALS[r.name].every(k=>s.inputs[k]===r.inputs[k])
        return <tr key={i} className={active?'current':''} onClick={()=>onRow(s.inputs)} tabIndex="0"
          onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onRow(s.inputs)}}}>
          {fields.map(k=><td key={k} style={{color:k==='Y'?signal(s.output):undefined}}>{s.nodes[k]}</td>)}
          <td>{s.up?'VDD':s.down?'GND':s.pass??'Z'}</td><td>{s.delay?.toFixed(2)??'—'}</td>
        </tr>
      })}</tbody>
    </table>
    <Hint>{t('选择任意一行载入输入组合。','Select any row to load that input vector.')}</Hint>
  </div>
}

function RailVTC({p,curve,vout,change,setProbe}) {
  const {t}=useLab()
  const v=p.vdd*p.vin
  return <>
    <Panel title={t('静态工作点','DC operating point')} extra={<span className="chip">INV</span>}>
      <Stats><Stat label="Vin" value={v.toFixed(3)} unit="V" color={C.high}/><Stat label="Vout" value={vout.toFixed(3)} unit="V" color={C.n}/></Stats>
      <Slider label={t('输入 Vin','Input Vin')} min={0} max={1} step={.001} value={p.vin} format={()=>v.toFixed(3)} unit="V" onChange={setProbe}/>
      <Slider label={t('电源 VDD','Supply VDD')} min={.65} max={1.8} step={.01} value={p.vdd} unit="V" onChange={vdd=>change({vdd})}/>
      <Slider label="βp / βn" min={.25} max={3} step={.05} value={p.beta} onChange={beta=>change({beta})}/>
    </Panel>
    <Panel title={t('噪声容限','Noise margins')}>
      <Stats>
        <Stat label="NML = VIL − VOL" value={curve.nml.toFixed(3)} unit="V" color={C.n}/>
        <Stat label="NMH = VOH − VIH" value={curve.nmh.toFixed(3)} unit="V" color={C.high}/>
        <Stat label="VOL = F(VIH)" value={curve.vol.toFixed(3)} unit="V"/>
        <Stat label="VOH = F(VIL)" value={curve.voh.toFixed(3)} unit="V"/>
      </Stats>
      <Hint>{t('VIL 和 VIH 对应斜率 −1，夹在两者之间的输入不保证逻辑电平。VM 是输入与输出相等的翻转点。','VIL and VIH mark slope −1. Inputs between them are undefined. At VM, input and output are equal.')}</Hint>
    </Panel>
    <Panel title={t('长沟道工程近似','Long-channel approximation')}>
      <div className="mono lg-form">Iₙ(Vin,Vout) = |Iₚ|<br/>|VTH| = 0.26 V · λ = 0.08 V⁻¹</div>
      <Hint>{t('按平方律和沟道长度调制求静态电流平衡。忽略漏电、体效应及瞬态，β 比仅影响此曲线。','DC balance uses square-law currents with channel-length modulation. Leakage, body effect and transients are omitted. The β ratio applies to the VTC only.')}</Hint>
    </Panel>
  </>
}

function GateRail({p,r,device,setDevice,change,onInput,onFocus}) {
  const {t}=useLab()
  const layerView=['3d','layout'].includes(p.view)
  const inspect=['3d','layout','switch'].includes(p.view)
  const high=r.output===1
  const driven=r.up?t('上拉','Pull-up'):r.down?t('下拉','Pull-down'):r.pass?t('传输','Pass')+' '+r.pass:t('高阻态','High Z')
  return <>
    <Panel title={t('逻辑端口','Logic ports')} extra={<span className="chip mono">{r.devices.length}T</span>}>
      <div className="lg-pins">
        {SIGNALS[p.gate].map(key=><LogicPin key={key} label={key} value={p[key]} onClick={()=>onInput(key)}/>)}
        <ArrowRight size={14} color={C.dim}/>
        <LogicPin label="Y" value={r.output} output/>
      </div>
      <div className="lg-paths">
        <div className="between"><span className="muted">{t('输出路径','Output path')}</span><strong style={{color:high?C.high:C.n}}>{driven}</strong></div>
        {formatPath(r).map(text=><span className="mono" key={text}>{text}</span>)}
      </div>
      <Hint>{r.output==='Z'?t('高阻态没有有效驱动，理想开关模型不存储电荷。','A floating node has no driver. This ideal model stores no charge.'):
        t('高亮表示可充放电的通路。静态平衡后不再有理想直流电流。','Highlights show available charge paths. An ideal gate draws no DC current after settling.')}</Hint>
    </Panel>
    {layerView&&<Panel title={t('器件与走线','Devices and routing')} extra={<Layers3 size={16} color={C.dim}/>}>
      <Tabs value={p.layers} options={[[0,t('器件','Active')],[1,'+ M1'],[2,'+ M2']]} onChange={layers=>change({layers})}/>
      {p.view==='3d'&&<Slider label={t('层间展开','Separation')} min={0} max={1.2} step={.01} value={p.explode} onChange={explode=>change({explode})}/>}
      <Toggle label={t('显示标注','Labels')} value={p.labels} onChange={labels=>change({labels})}/>
      <Hint>{t('M1 连接接触孔。方形过孔将 M1 与正交的 M2 相连。几何仅表示连接关系。','M1 runs from contacts to vias on orthogonal M2. This geometry represents connectivity only.')}</Hint>
    </Panel>}
    {inspect&&<Panel title={t('器件探针','Device probe')} extra={
      <Select aria-label={t('选择晶体管','Select transistor')} value={device.id} onChange={setDevice} options={r.devices.map(d=>[d.id,d.id+' · '+d.type.toUpperCase()+'MOS'])}/>}>
      <div className="between"><span className="mono" style={{color:device.on?C.high:C.dim}}>{device.on?'ON':'OFF'} · {device.gate} = {r.nodes[device.gate]}</span>
        <span className="muted">{device.active?t('完整通路','Driven path'):device.on?t('局部导通','Partial path'):t('关断','Open')}</span></div>
      <div className="lg-devnets">
        {[[t('源','S'),device.source],[t('栅','G'),device.gate],[t('漏','D'),device.drain]].map(([term,net])=>
          <div key={term}><small>{term}</small><strong>{net}</strong><span style={{color:signal(r.nodes[net])}}>{r.nodes[net]}</span></div>)}
      </div>
      {p.view==='3d'&&<Btn onClick={onFocus}><Focus size={14}/>{t('聚焦所选器件','Focus device')}</Btn>}
    </Panel>}
    <Panel title={t('开关与负载','Switching and load')} extra={<span className="chip">{t('工程近似','Estimate')}</span>}>
      <Stats>
        <Stat label={t('传播延迟 tₚ','Delay tₚ')} value={r.delay?.toFixed(2)??'—'} unit="ps" color={C.n}/>
        <Stat label={t('外部动态功耗','Load power')} value={r.power.toFixed(3)} unit="µW" color={C.p}/>
      </Stats>
      <Slider label={t('负载 CL','Load CL')} min={1} max={60} step={1} unit="fF" value={p.load} onChange={load=>change({load})}/>
      <Slider label={t('电源 VDD','Supply VDD')} min={.65} max={1.8} step={.01} unit="V" value={p.vdd} onChange={vdd=>change({vdd})}/>
      <Slider label={t('工作频率 f','Frequency f')} min={0} max={2400} step={10} unit="MHz" value={p.frequency} onChange={frequency=>change({frequency})}/>
      <Slider label={t('活动因子 α','Activity α')} min={0} max={1} step={.01} value={p.activity} onChange={activity=>change({activity})}/>
      <div className="mono lg-form">tₚ ≈ ∑ ln(2) Rₑq Cₜ<br/>Pdyn ≈ α CL VDD² f</div>
      <Hint>{t('RC 延迟计入输出扩散和内部扇出。α 为每周期预期 0→1 次数。功耗仅计外部负载，忽略漏电及短路。','RC includes output diffusion and internal fanout. α counts expected rises per cycle. Power covers the external load only and excludes leakage and short-circuit power.')}</Hint>
    </Panel>
  </>
}

export default function Ch03(){
  const {t,lang,preset,cinematic}=useLab()
  const initial={...defaults,...presets[preset]}
  const [p,setP,reset]=useParams(initial)
  const [playing,setPlaying]=useState(cinematic)
  useEffect(()=>{setPlaying(cinematic)},[cinematic])
  const [selected,setSelected]=useState('')
  const [focus,setFocus]=useState(0)
  const r=useMemo(()=>solveGate(p.gate,p,p),[p])
  const table=useMemo(()=>truthTable(p.gate,p),[p.gate,p.vdd,p.load,p.frequency,p.activity])
  const [records,record]=useState(()=>[rowOf(r,0)])
  const curve=useMemo(()=>transferCurve(p.vdd,p.beta,384),[p.vdd,p.beta])
  const analog=p.view==='vtc'
  const vout=inverterDC(p.vin*p.vdd,p.vdd,p.beta)
  const direction=useRef(1)
  const device=r.devices.find(d=>d.id===selected)||r.paths[0]?.via[0]||r.devices[0]
  const fields=truthKeys(r)
  const gateLabel=name=>name==='INV'?t('反相器','Inverter'):name==='TG'?t('传输门','Transmission gate'):name
  const change=update=>{
    const next={...p,...update}
    if(update.gate&&update.gate!==p.gate){
      setSelected('')
      setFocus(0)
      record([rowOf(solveGate(next.gate,next,next),0)])
    } else if(SIGNALS[p.gate].some(k=>k in update)){
      const sample=solveGate(next.gate,next,next)
      record(list=>[...list.slice(-127),rowOf(sample,list.at(-1).n+1)])
    }
    setP(next)
  }
  const onInput=k=>{setPlaying(false);change({[k]:1-p[k]})}
  const onGate=gate=>change({gate,view:analog?'switch':p.view})
  const onView=view=>change(view==='vtc'?{view,gate:'INV'}:{view})
  const probe=vin=>{setPlaying(false);change({vin})}
  const step=()=>{
    if(analog){
      if(p.vin>=1)direction.current=-1
      if(p.vin<=0)direction.current=1
      change({vin:Math.max(0,Math.min(1,p.vin+.01*direction.current))})
    }else {
      const i=table.findIndex(v=>SIGNALS[p.gate].every(k=>v.inputs[k]===p[k]))
      change(table[(i+1)%table.length].inputs)
    }
  }
  useTicker(step,(analog?54:1100)/p.speed,playing)
  const onReset=()=>{
    setPlaying(false);setSelected('');setFocus(0);direction.current=1
    record([rowOf(solveGate(initial.gate,initial,initial),0)])
    reset()
  }
  useExport(()=>({
    data:analog?[['Vin_V','Vout_V','VDD_V','beta_ratio','VIL_V','VIH_V','VOL_V','VOH_V','NML_V','NMH_V'],
      ...curve.data.map(([x,y])=>[x,y,p.vdd,p.beta,curve.vil,curve.vih,curve.vol,curve.voh,curve.nml,curve.nmh])]:
      [['gate',...fields,'VDD_V','CL_fF','frequency_MHz','activity','Req_kOhm','delay_ps','P_load_uW','active_devices','on_devices','selected_row'],
        ...table.map(s=>[p.gate,...fields.map(k=>s.nodes[k]),p.vdd,p.load,p.frequency,p.activity,s.resistance,s.delay,s.power,
          s.devices.filter(d=>d.active).map(d=>d.id).join(' '),s.devices.filter(d=>d.on).map(d=>d.id).join(' '),
          +SIGNALS[p.gate].every(k=>s.inputs[k]===p[k])])],
    waves:analog?undefined:[['sample',...fields,'PUN','PDN'],...records.map(s=>[s.n,...fields.map(k=>s[k]),s.up,s.down])]
  }))
  const views=[['switch',t('晶体管','Switches')],['gate',t('逻辑门','Gate')],['3d',t('三维器件','3D cell')],
    ['layout',t('版图','Layout')],['table',t('真值表','Truth')],['wave',t('波形','Waveforms')],['vtc','VTC']]
  const tools=<>
    <Select aria-label={t('逻辑门类型','Gate type')} value={p.gate} options={GATES.map(n=>[n,gateLabel(n)])} onChange={onGate}/>
    <Tabs value={p.view} options={views} onChange={onView}/>
  </>
  const rail=analog?<RailVTC {...{p,curve,vout,change}} setProbe={probe}/>:<GateRail {...{p,r,device,change,onInput}}
    setDevice={setSelected} onFocus={()=>setFocus(f=>f+1)}/>
  const common={r,selected:device.id,onDevice:setSelected,onInput,layers:p.layers,labels:p.labels}
  const plot3d=p.view==='3d'
  const full=p.view==='table'||p.view==='wave'
  const heading=analog?t('反相器电压传输特性','Inverter voltage transfer'):p.gate+'  /  Y = '+EQUATIONS[p.gate]
  const chip=analog?t('直流求解','DC sweep'):plot3d||p.view==='layout'?t('教学几何','Illustration'):t('开关逻辑','Switch model')
  return <Lab tools={tools} rail={rail} className="lg-lab">
    <div className={'lg-work'+(plot3d?' cell':'')}>
      <div className="lg-header">
        <div className="row"><span className="chip">{chip}</span><h2 className={analog?'':'mono'}>{heading}</h2></div>
        {!analog&&<div className="row muted"><span className="lg-dot" style={{background:signal(r.output)}}/>
          <span className="mono">Y = {r.output}</span></div>}
      </div>
      <div className={'lg-visual'+(full?' scroll':'')+(p.view==='layout'?' lg-layout':'')}>
        {p.view==='switch'&&<SwitchDiagram {...common} result={r} lang={lang}/>}
        {p.view==='gate'&&<GateDiagram name={p.gate} inputs={r.inputs} lang={lang} onInput={onInput}/>}
        {plot3d&&<CellView {...common} explode={p.explode} cinematic={cinematic&&playing} focus={focus}/>}
        {p.view==='layout'&&<Layout {...common}/>}
        {p.view==='table'&&<TruthView r={r} table={table} onRow={inputs=>{setPlaying(false);change(inputs)}}/>}
        {p.view==='wave'&&<div className="lg-wave-area">
          <div className="between"><h3>{t('逻辑采样','Digital samples')}</h3><Btn onClick={()=>record([rowOf(r,0)])}>{t('清空记录','Clear trace')}</Btn></div>
          <Scope rows={fields.map(k=>({key:k,color:k==='Y'?C.high:undefined}))} records={records}/>
          <Hint>{t('每次翻转输入或单步都会记录一列。横轴按事件排序，不表示器件的真实延迟。','Toggle or step to add a column. Samples follow event order and do not represent physical delays.')}</Hint>
        </div>}
        {analog&&<Curve {...{curve,vout}} vin={p.vin*p.vdd} onChange={probe}/>}
      </div>
      <div className="lg-bottom">
        <Transport playing={playing} onPlay={()=>setPlaying(x=>!x)} onStep={()=>{setPlaying(false);step()}} onReset={onReset}
          speed={p.speed} onSpeed={speed=>change({speed})}/>
        <div className="lg-foot">
          {analog?<span className="mono">Vin { (p.vin*p.vdd).toFixed(3) } V → Vout {vout.toFixed(3)} V</span>:
            <><span className="mono">{r.devices.filter(d=>d.on).length}/{r.devices.length} ON</span><i/>
            <span className="mono">tₚ {r.delay==null?'—':r.delay.toFixed(2)+' ps'}</span><i/>
            <span className="mono">P {r.power.toFixed(3)} µW</span></>}
        </div>
      </div>
    </div>
  </Lab>
}

