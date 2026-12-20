import React,{useMemo,useState} from 'react';
import {ChartLine,Eye,Layers3,Pin,PinOff,RotateCcw,ScanLine,X} from 'lucide-react';
import {useLab,Lab,Panel,Tabs,Slider,Toggle,Btn,Stat,Stats,Hint,useExport} from '../shared/ui.jsx';
import {deviceDefault} from './operatingPoints.js';
import {useOperatingPoint} from './useOperatingPoint.jsx';
import {Viewport} from '../gfx/Viewport.jsx';
import {mosfet,sweepMos} from './models.js';
import {buildMos,deviceParts} from './mosScene.js';
import {MosPlots,smallSI,regions,numeric} from './instruments.jsx';
import './physics.css';

export const experiments=[
  {id:'mos-threshold',title:['跨过阈值','At threshold'],
    goal:['确定反型沟道开始承载电流的条件。','Find when the inversion channel begins to carry current.'],
    steps:[
      ['把 VGS 置为 0.45 V，比较它与阈值及 ID。','Set VGS to 0.45 V and compare it with VTH and ID.'],
      ['在左图向右拖到 1.20 V，观察沟道和跨导。','Drag to 1.20 V in the left plot. Inspect the channel and transconductance.'],
      ['升高 VTH，查看导通起点如何右移。','Increase VTH and watch the turn-on point move right.'],
    ]},
  {id:'mos-pinch',title:['夹断与饱和','Pinch-off'],
    goal:['将输出曲线的拐点与漏端反型电荷消失联系起来。','Connect the knee of the output curve with pinch-off at the drain.'],
    steps:[
      ['保持 VGS = 1.20 V、VTH = 0.45 V，切换正视。','Keep VGS at 1.20 V and VTH at 0.45 V. Select the front view.'],
      ['把 VDS 从 0 缓慢扫到 0.75 V，观察青色沟道的厚度。','Sweep VDS slowly from 0 to 0.75 V. Inspect the cyan channel thickness.'],
      ['继续升到 1.50 V。验证理想饱和区的 ID 保持不变，功耗增加。','Continue to 1.50 V. Check that ideal saturation current stays flat while power rises.'],
    ]},
  {id:'mos-polarity',title:['镜像偏置','Mirror bias'],
    goal:['区分约定电流、载流子方向和端口符号。','Distinguish terminal signs, conventional current and carrier motion.'],
    steps:[
      ['记录 PMOS 的 VGS、ID 与功耗符号。','Note the signs of VGS, ID and power for PMOS.'],
      ['切换 NMOS，检查偏压绝对值、电子方向和电流方向。','Switch to NMOS. Check voltage magnitudes and electron and current directions.'],
      ['比较两种器件的电流绝对值，参照下方的迁移率设定。','Compare current magnitudes with the assumed mobilities below.'],
    ]},
  {id:'mos-stack',title:['栅极包覆','Gate coverage'],
    goal:['比较平面栅、三面栅和环绕栅的几何差异。','Compare planar, tri-gate and gate-all-around geometries.'],
    steps:[
      ['切换端面，观察包围三片纳米片的介质与金属。','Choose End cut to inspect dielectric and metal around three nanosheets.'],
      ['切换 FinFET，辨认每根鳍的顶面和两个侧面。','Choose FinFET. Find the top and two sides of each fin.'],
      ['回到透视，展开器件。固定等效 W/L 时，几何切换不会改变长沟道模型。','Return to perspective and explode the device. At fixed effective W/L, the same long-channel model is used.'],
    ]},
  {id:'mos-thermal',title:['固定阈值升温','Heat at fixed VTH'],
    goal:['量化迁移率和 W/L 对同一工作点的影响。','Quantify the effect of mobility and W/L at fixed bias.'],
    steps:[
      ['记录 300 K 时的参考曲线。','Pin the 300 K curves.'],
      ['把温度调至 400 K。核对 ID 的比值约为 0.65。','Raise temperature to 400 K. Check that the ID ratio is about 0.65.'],
      ['恢复 300 K，再将 W/L 从 8 调至 16，确认电流翻倍。','Restore 300 K, double W/L from 8 to 16 and check that ID doubles.'],
    ]},
];

const presetParams={
  'mos-threshold':{vgs:.22},
  'mos-pinch':{vds:.2,view:'front'},
  'mos-polarity':{type:'p',vgs:-1.2,vds:-1,vth:-.45},
  'mos-stack':{kind:'gaa',view:'iso'},
  'mos-thermal':{kind:'fin'},
};

function exportDevice(m,p,ref) {
  const headers=['curve','device','polarity','T_K','W_over_L','VTH_V','VGS_V','VDS_V','Vov_V','region',
    'ID_A','gm_S','gds_S','power_W','mu_cm2_Vs','Cox_F_cm2','beta_A_V2'];
  const rows=[headers];
  function row(axis,x,kind=p.kind) {
    rows.push([axis,kind,x.type,x.temp,x.ratio,x.vth,x.vgs,x.vds,x.vov,x.region,x.id,x.gm,
      x.gds,x.power,x.mu,x.cox,x.beta]);
  }
  row('operating_point',m);
  if(ref)row('pinned_point',ref,ref.kind);
  for(const axis of ['vgs','vds']){
    for(const sample of sweepMos(m,axis))row(axis,sample);
    if(ref)for(const sample of sweepMos(ref,axis))row('pinned_'+axis,sample,ref.kind);
  }
  return {data:rows};
}

function PartInfo({id,m,kind,close}) {
  const {t}=useLab(),n=m.type==='n';
  if(!id||!deviceParts[id])return null;
  const explanations={
    gate:kind==='planar'?t('金属栅隔着介质改变表面电势，在硅的顶面形成反型层。','The insulated gate controls the top surface of silicon and forms an inversion layer.')
      :kind==='fin'?t('金属栅包覆每根硅鳍的顶面和两侧，底部仍与衬底相连。','A tri-gate covers the top and two sides of each silicon fin. The base stays attached.')
      :t('金属栅和介质围绕每一片悬空沟道，端面视图可见完整包覆。','Metal and dielectric wrap each suspended sheet. End cut shows the closed gate cross sections.'),
    body:t('衬底为器件提供支撑。计算假定体端接源，忽略体效应。','The substrate supports the device. The model ties body to source and omits body effect.'),
    source:n?t('N⁺ 源区向沟道提供电子。VGS 和 VDS 都以源极为参考。','The n⁺ source supplies electrons and sets the reference for VGS and VDS.')
      :t('P⁺ 源区向沟道提供空穴，栅和漏电势相对源极更低。','The p⁺ source supplies holes. Gate and drain voltages are relative to it.'),
    drain:n?t('漏端收集电子。ID 以流入漏端为正，与电子净运动相反。','Electrons arrive at the drain. Positive ID enters this terminal, opposite their motion.')
      :t('空穴到达漏端。电流流出漏端时，带符号的 ID 为负。','Holes reach the drain. Current leaving this terminal gives negative ID.'),
    oxide:t('浅色介质隔离栅极。模型采用 10 nm 等效 SiO₂，栅电容密度决定电荷控制能力。','The pale dielectric insulates the gate. The model assumes a 10 nm equivalent SiO₂ thickness.'),
    channel:m.on?t('亮带表示反型电荷。平面器件中，带宽沿源到漏方向随局部反型电荷改变。','The bright ribbon marks inversion charge. Its planar thickness follows the local charge from source to drain.')
      :t('当前低于或恰好达到阈值。强反型电荷和理想漏电流均为零。','At or below threshold the ideal model sets strong-inversion charge and drain current to zero.'),
    depletion:t('紫色区域表示可移动多数载流子被排开的区域。形状和深度作示意，未求解二维电场。','Violet marks depletion of mobile majority carriers. The depicted depth is schematic.'),
  };
  return <div className="phy-part-info">
    <div className="between"><strong>{t(...deviceParts[id])}</strong>
      <button onClick={close} aria-label={t('关闭说明','Dismiss')}><X size={14}/></button></div>
    <p>{explanations[id]}</p>
  </div>;
}

function Equations({m}) {
  const {t}=useLab();
  return <Panel title={t('长沟道平方律','Long-channel square law')}>
    <div className="phy-math">
      <span>s = {m.sign>0?'+1':'−1'} · {m.type==='n'?'NMOS':'PMOS'}</span>
      <span>u = s (VGS − VTH) · v = s VDS</span>
      <span>β = μ Cₒₓ W/L</span>
      <p className={m.region==='cutoff'?'is-on':''}>u ≤ 0 → ID = 0</p>
      <p className={m.region==='linear'?'is-on':''}>0 ≤ v &lt; u → ID = s β (u v − v²/2)</p>
      <p className={m.region==='saturation'?'is-on':''}>v ≥ u &gt; 0 → ID = s β u²/2</p>
      <span>gm = ∂ID/∂VGS · P = ID VDS</span>
    </div>
    <div className="phy-list">
      <div><span>μ(T) ∝ T⁻¹·⁵</span><b>{numeric(m.mu,4)} cm²/(V·s)</b></div>
      <div><span>Cₒₓ = εₒₓ/tₒₓ</span><b>{numeric(m.cox*1e6,4)} µF/cm²</b></div>
      <div><span>β</span><b>{smallSI(m.beta,'A/V²')}</b></div>
      <div><span>gds = ∂ID/∂VDS</span><b>{smallSI(m.gds,'S')}</b></div>
    </div>
    <Hint>{t('采用源体短接、固定阈值的理想模型。温度只调整迁移率，300 K 下电子与空穴分别取 450 和 180 cm²/(V·s)。三种结构共用相同的等效 W/L，不预测先进节点性能。','Ideal model with body tied to source and fixed threshold. Temperature scales mobility only. Electron and hole mobilities at 300 K are 450 and 180 cm²/(V·s). All geometries use the same effective W/L. This cannot predict advanced-node performance.')}</Hint>
  </Panel>;
}

export default function Ch02(){
  const {t,preset,cinematic}=useLab();
  const [p,setP,reset,shot,autoplay]=useOperatingPoint(2,{...deviceDefault,...presetParams[preset]});
  const [selected,setSelected]=useState('');
  const [reference,setReference]=useState(null);
  const m=useMemo(()=>mosfet(p),[p]);
  const sign=m.sign;
  const [zh,en,accent]=regions[m.region];
  const cut=p.view==='cut'&&p.kind!=='planar';
  const change=(key,value)=>{
    if(key==='type'){
      setReference(null);
      setSelected('');
    }
    setP(prev=>{
      const next={...prev,[key]:value};
      if(key==='type'&&prev.type!==value)for(const k of ['vgs','vds','vth'])next[k]=-prev[k];
      if(key==='kind'&&value==='planar'&&prev.view==='cut')next.view='front';
      if(key==='exploded'&&value>0&&prev.view==='cut')next.view='iso';
      return next;
    });
  };
  const onSelect=id=>{if(autoplay)setP(p);setSelected(was=>was===id?'':id)};
  const toggle=key=>()=>change(key,!p[key]);
  useExport(()=>exportDevice(m,p,reference));
  const defaultsReset=()=>{reset();setSelected('');setReference(null)};
  const title=t('工作点','Operating point');
  const controls=<>
    <Panel title={title} extra={<span className="phy-regime" style={{color:accent}}>{t(zh,en)}</span>}>
      <Stats>
        <Stat label={t('漏电流 ID','Drain current ID')} value={smallSI(m.id,'A')} color="var(--cyan)"/>
        <Stat label={t('跨导 gm','Transconductance gm')} value={smallSI(m.gm,'S')}/>
        <Stat label={t('直流功耗 P','DC power P')} value={smallSI(m.power,'W')} color="var(--copper)"/>
        <Stat label={t('过驱动 u','Overdrive u')} value={m.vov.toFixed(2)} unit="V"/>
      </Stats>
      <div className="phy-subtle">{m.region==='cutoff'
        ?t('u ≤ 0，理想模型忽略亚阈值电流。','u ≤ 0. Subthreshold leakage is omitted.')
        :m.region==='linear'?t('0 ≤ |VDS| < u，两端均有反型电荷。','0 ≤ |VDS| < u. Both ends are inverted.')
        :t('|VDS| ≥ u，漏端夹断，电流趋于恒定。','|VDS| ≥ u. Pinch-off limits the ideal current.')}</div>
    </Panel>
    <Panel title={t('器件偏置','Bias & dimensions')} extra={
      <button className="phy-plain" onClick={defaultsReset}><RotateCcw size={13}/>{t('复位','Reset')}</button>}>
      {[['vgs',t('栅源电压 VGS','Gate–source VGS')],['vds',t('漏源电压 VDS','Drain–source VDS')],['vth',t('阈值 VTH','Threshold VTH')]].map(([k,label])=>
        <Slider key={k} label={label} min={sign>0?(k==='vth'?.1:0):(k==='vth'?-1:-2)} max={sign>0?(k==='vth'?1:2):(k==='vth'?-.1:0)}
          value={p[k]} step={.01} unit="V" format={v=>v.toFixed(2)} onChange={v=>change(k,v)}/>)}
      <Slider label={t('等效宽长比 W/L','Effective W/L')} min={.5} max={64} step={.5} value={p.ratio} onChange={v=>change('ratio',v)}/>
      <Slider label={t('温度 T','Temperature T')} min={250} max={400} step={1} unit="K" value={p.temp} onChange={v=>change('temp',v)}/>
      <Btn active={!!reference} onClick={()=>{setReference(reference?null:{...m,kind:p.kind});if(!p.plots)change('plots',true)}}>
        {reference?<PinOff size={14}/>:<Pin size={14}/>}{reference?t('清除参考曲线','Clear reference'):t('记录参考曲线','Pin reference curves')}
      </Btn>
      {reference?<div className="phy-subtle">ΔID = {smallSI(m.id-reference.id,'A')} · {reference.temp} K · W/L {reference.ratio}</div>:null}
    </Panel>
    <Panel title={t('器件拆解','Inspect structure')}>
      <Slider label={t('分离层次','Explode')} min={0} max={1} step={.01} value={cut?0:p.exploded} format={v=>Math.round(100*v)+'%'} onChange={v=>change('exploded',v)}/>
      <Toggle label={t('显示器件标记','Device labels')} value={p.labels} onChange={toggle('labels')}/>
      <Toggle label={t('载流子与约定电流','Carriers and current')} value={p.flow} onChange={toggle('flow')} disabled={cut||p.exploded>=.08}/>
      <div className="phy-parts">{Object.entries(deviceParts).map(([id,name])=>
        <Btn key={id} active={selected===id} onClick={()=>onSelect(id)} disabled={cut&&(id==='source'||id==='drain')}>{t(...name)}</Btn>)}</div>
      <Hint>{t('点模型或名称检查材料。底部箭头仅指示常规电流方向，电流实际通过沟道。拆解时隐藏输运。','Pick a part or its name. The base arrows indicate current direction. Conduction occurs in the channel. Flow is hidden while layers are separated.')}</Hint>
    </Panel>
    <Equations m={m}/>
  </>;
  const tools=<>
    <Tabs value={p.type} onChange={v=>change('type',v)} options={[['n','NMOS'],['p','PMOS']]}/>
    <Tabs value={p.kind} onChange={v=>change('kind',v)} options={[['planar',t('平面 MOS','Planar')],['fin','FinFET'],['gaa','GAAFET']]}/>
    <span className="phy-space"/>
    <Btn active={p.ghost&&!cut} disabled={cut} onClick={toggle('ghost')} title={t('透视栅极','See through gate')}><Eye size={15}/>{t('透视栅','X-ray')}</Btn>
    <Btn active={p.exploded>0&&!cut} onClick={()=>change('exploded',cut||p.exploded===0?1:0)}><Layers3 size={15}/>{t('展开','Explode')}</Btn>
    <Btn active={p.plots} onClick={toggle('plots')} title={t('显示或隐藏曲线','Show or hide curves')}><ChartLine size={15}/>{t('曲线','Plots')}</Btn>
  </>;
  const hasFlow=m.on&&m.id!==0&&p.flow&&!cut&&p.exploded<.08;
  const state={p,m,selected,onSelect,cinematic:cinematic&&autoplay};
  return <Lab className="phy-lab" tools={tools} rail={controls} bottom={p.plots?<MosPlots m={m} reference={reference} change={change}/>:null}>
    <Viewport build={buildMos} state={state} sceneKey={p.kind+p.type}/>
    <div className="phy-overlay phy-top-left">
      <small>{t('工程近似 · 结构示意','ENGINEERING MODEL · SCHEMATIC')}</small>
      <div className="phy-value">{smallSI(m.id,'A')}<span style={{color:accent}}>{t(zh,en)}</span></div>
      {shot&&<span className="phy-shot">{shot}</span>}
    </div>
    <div className="phy-top-right">
      <Tabs value={p.view} onChange={v=>{change('view',v);setSelected('')}} options={[
        ['iso',t('透视','3D')],['front',t('正视','Front')],...(p.kind==='planar'?[]:[['cut',<span className="phy-tag"><ScanLine size={13}/>{t('端面','End cut')}</span>]])]}/>
    </div>
    {selected?<PartInfo id={selected} m={m} kind={p.kind} close={()=>setSelected('')}/>:null}
    <div className="phy-overlay phy-bottom-left">
      {cut?<span>{t('端面剖视 · 隐藏源漏，沿沟道观察栅极包覆','End cut · Source and drain hidden to reveal gate coverage')}</span>
        :hasFlow?<><span className={'phy-symbol '+(sign>0?'electron':'hole')}>{sign>0?t('电子 e⁻  S → D','Electrons  S → D'):t('空穴 h⁺  S → D','Holes  S → D')}</span>
          <span className="phy-symbol current">{t('约定电流','Current')} {sign>0?'D → S':'S → D'}</span></>
        :<span>{p.exploded>=.08?t('拆解示意 · 已隐藏输运','Exploded view · Motion hidden'):!p.flow?t('载流子标记已隐藏','Carrier markers hidden'):m.on?t('沟道已形成 · 零漏源偏压','Inverted channel · Zero drain bias'):t('理想截止 · 无强反型沟道','Ideal cutoff · No strong inversion')}</span>}
    </div>
  </Lab>;
}

