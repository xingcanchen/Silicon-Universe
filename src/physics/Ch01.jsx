import React,{useMemo,useState} from 'react';
import {ChartLine,Focus,RotateCcw,ScanSearch,X,Orbit} from 'lucide-react';
import {useLab,Lab,Panel,Tabs,Slider,Toggle,Btn,Stat,Stats,Hint,useExport} from '../shared/ui.jsx';
import {crystalDefault} from './operatingPoints.js';
import {useOperatingPoint} from './useOperatingPoint.jsx';
import {Viewport} from '../gfx/Viewport.jsx';
import {junction,carriers,profile,pnBounds,atPosition,SI,SI_BOND_NM} from './models.js';
import {buildLattice,lattice,latticeCenter,siteSpecies} from './lattice.js';
import {buildSection} from './section.js';
import {JunctionPlots,BulkPlots,sci,smallSI,spatial,numeric} from './instruments.jsx';
import './physics.css';

export const experiments=[
  {id:'si-bonds',title:['四面体键','Four bonds'],
    goal:['找到体内硅原子的四个最近邻，并分辨表面裁切。','Find four nearest neighbors in the bulk and distinguish the cropped boundary.'],
    steps:[
      ['点击中心原子，再选「仅看近邻」。数出高亮的共价键。','Choose Central atom, then Isolate bonds. Count the highlighted covalent bonds.'],
      ['沿不同方向旋转晶格，观察正四面体配位。','Rotate the crystal and inspect its tetrahedral coordination.'],
      ['返回晶格，再点边界原子。比较可见近邻与体内配位数。','Return to the full lattice and select a boundary site. Compare its visible neighbors with the bulk coordination.'],
    ]},
  {id:'si-doping',title:['受主与施主','Dopants'],
    goal:['验证载流子浓度的乘积，并确认多数载流子的类别。','Verify the carrier product and identify the majority carrier.'],
    steps:[
      ['保持 300 K，把施主浓度设为 10¹⁶ cm⁻³。','Hold 300 K and set donors to 10¹⁶ cm⁻³.'],
      ['检查 n 约为 10¹⁶、p 约为 10⁴ cm⁻³。相乘得 nᵢ²。','Check n ≈ 10¹⁶ and p ≈ 10⁴ cm⁻³. Their product is nᵢ².'],
      ['切到 P 型，在相同掺杂浓度下核对 n、p 的互换。','Select P type with the same doping and check how n and p exchange.'],
    ]},
  {id:'pn-bias',title:['结势垒','Junction bias'],
    goal:['用反偏与正偏解释耗尽区和结电容的相反变化。','Relate depletion width and junction capacitance under opposite biases.'],
    steps:[
      ['零偏时记录耗尽宽度 W、势垒和结电容密度。','At equilibrium record W, barrier voltage and junction capacitance per area.'],
      ['选择反偏，检查 W 增大、结电容密度减小。','Choose reverse bias. Verify wider depletion and lower junction capacitance.'],
      ['改为正偏，确认势垒降低，电流密度变为正值。','Choose forward bias. Check the lower barrier and positive current density.'],
    ]},
  {id:'pn-shape',title:['非对称结','Unequal sides'],
    goal:['以 10∶1 的掺杂比检验耗尽区中的电荷平衡。','Check charge balance with a 10:1 doping ratio.'],
    steps:[
      ['令 NA = 10¹⁷、ND = 10¹⁶ cm⁻³，保持零偏。','Use NA = 10¹⁷ and ND = 10¹⁶ cm⁻³ at zero bias.'],
      ['验证 xn ≈ 10 xp。哪一侧掺杂更低？','Verify xn ≈ 10 xp. Identify the more lightly doped side.'],
      ['将左图切到电场，查看 x = 0 的负峰与左右两段的不同斜率。','Select Field. Find the negative peak at x = 0 and compare the slopes.'],
    ]},
  {id:'si-heat',title:['热生载流子','Heating silicon'],
    goal:['量化升温对本征浓度及带隙的影响。','Quantify how heating changes intrinsic concentration and bandgap.'],
    steps:[
      ['选本征硅，记录 300 K 的 nᵢ 和 Eg。','Choose intrinsic silicon and record nᵢ and Eg at 300 K.'],
      ['在下图把温度拖至 400 K，观察 nᵢ 所跨越的数量级。','Drag the graph to 400 K. Estimate the orders of magnitude gained in nᵢ.'],
      ['切到 PN 结，保持偏置和掺杂不变，比较 300 K 与 400 K 的内建电势。','Switch to the junction. Compare Vbi at 300 K and 400 K with fixed doping and bias.'],
    ]},
];
const presets={
  'si-bonds':{sample:'si',cell:true,flow:false},
  'si-doping':{sample:'n'},
  'pn-bias':{view:'section'},
  'pn-shape':{view:'section',logNa:17,metric:'field'},
  'si-heat':{sample:'si'},
};
function basePoint(p) {
  return {na:10**p.logNa,nd:10**p.logNd,temp:p.temp};
}
function point(p){
  return junction({...basePoint(p),bias:p.bias});
}
function uniform(p) {
  return carriers({na:p.sample==='p'?10**p.logNa:0,nd:p.sample==='n'?10**p.logNd:0,temp:p.temp});
}
function snapshot(p,j,bulk,probeX){
  if(p.sample!=='pn'){
    const rows=[['series','material','T_K','NA_cm-3','ND_cm-3','n_cm-3','p_cm-3','ni_cm-3','Eg_eV','Vt_V']];
    const row=(name,c)=>[name,p.sample,c.temp,Math.max(0,-c.net),Math.max(0,c.net),c.n,c.p,c.ni,c.eg,c.vt];
    rows.push(row('operating_point',bulk));
    for(let temp=250;temp<=400;temp+=1)rows.push(row('sweep',uniform({...p,temp})));
    return {data:rows};
  }
  const rows=[['series','T_K','NA_cm-3','ND_cm-3','VA_V','Vbi_V','barrier_V','W_nm','xp_nm','xn_nm',
    'peak_absE_V_cm','Cj_F_cm-2','J_A_cm-2','ni_cm-3','Eg_eV','x_nm','phi_V','E_V_cm','rho_C_cm-3','Ec_eV','Ev_eV']];
  function row(name,a) {
    rows.push([name,j.temp,j.na,j.nd,j.bias,j.vbi,j.barrier,j.width*1e7,j.xp*1e7,j.xn*1e7,j.emax,
      j.cj,j.currentDensity,j.ni,j.eg,a.x*1e7,a.phi,a.field,a.charge,a.ec,a.ev]);
  }
  row('probe',atPosition(j,j.span*(probeX??0)));
  for(const d of profile(j))row('profile',d);
  return {data:rows};
}
function SiteInfo({id,p,close,focus,isolate,isolated}){
  const {t}=useLab();
  const atom=lattice.atoms[id];
  if(!atom)return null;
  const specie=siteSpecies(p)[id];
  const [title,caption]=specie==='B'
    ?[t('硼 B · 受主','Boron · Acceptor'),t('三价硼替代硅后可接受价带电子，留下一个可移动空穴。','Substitutional boron can accept a valence electron and leave a mobile hole.')]
    :specie==='P'?[t('磷 P · 施主','Phosphorus · Donor'),t('五价磷的额外电子可以进入导带，留下带正电的固定施主离子。','The additional electron of phosphorus can reach the conduction band, leaving a fixed positive donor.')]
    :[t('硅 Si · 金刚石结构','Silicon · Diamond cubic'),t('硅在晶体内部有四个最近邻。成对亮点标示共享价电子。','Bulk silicon has four nearest neighbors. Paired marks represent shared valence electrons.')];
  const count=atom.neighbors.length;
  return <div className="phy-part-info">
    <div className="between"><strong>{title}</strong><button onClick={close} aria-label={t('关闭说明','Dismiss')}><X size={14}/></button></div>
    <p>{caption}</p>
    <p>{t('可见近邻 ','Visible neighbors ')}{count} / 4{count<4?t(' · 在裁切边界',' · cropped boundary'):null}</p>
    <div className="row">
      <button onClick={isolate}><Orbit size={14}/>{isolated?t('返回晶格','Full lattice'):t('仅看近邻','Isolate bonds')}</button>
      <button onClick={focus}><Focus size={14}/>{t('聚焦所选原子','Focus selected atom')}</button>
    </div>
  </div>;
}

function Equations({j,bulk,pn}) {
  const {t}=useLab();
  return <Panel title={t('模型与单位','Model and units')}>
    <div className="phy-math">
      <span>Vₜ = k T/q</span>
      <span>n p = nᵢ² · n − p = ND − NA</span>
      {pn&&<>
        <span>Vbi = Vₜ ln(NA ND / nᵢ²)</span>
        <span>Δφ = Vbi − VA</span>
        <span>W² = 2 εSi Δφ (1/NA + 1/ND) / q</span>
        <span>NA xp = ND xn · Cj′ = εSi/W</span>
        <span>J = Js [exp(VA/Vₜ) − 1]</span>
      </>}
    </div>
    <div className="phy-list">
      <div><span>{t('热电压 Vₜ','Thermal voltage Vₜ')}</span><b>{(j.vt*1e3).toFixed(2)} mV</b></div>
      <div><span>{t('本征浓度 nᵢ','Intrinsic nᵢ')}</span><b>{sci(j.ni)} cm⁻³</b></div>
      <div><span>{t('禁带宽度 Eg','Bandgap Eg')}</span><b>{j.eg.toFixed(4)} eV</b></div>
      {pn?<><div><span>{t('P 区少数电子 n₀','P-side minority n₀')}</span><b>{sci(j.pBulk.n)} cm⁻³</b></div>
        <div><span>{t('N 区少数空穴 p₀','N-side minority p₀')}</span><b>{sci(j.nBulk.p)} cm⁻³</b></div>
        <div><span>{t('反向饱和密度 Js','Saturation density Js')}</span><b>{smallSI(j.js,'A/cm²')}</b></div></>
        :<div><span>n p</span><b>{sci(bulk.n*bulk.p)} cm⁻⁶</b></div>}
    </div>
    <Hint>{t('k 为玻尔兹曼常数，q 为元电荷，εSi = 11.7 ε₀。n、p 为平衡电子和空穴浓度，NA、ND 为受主和施主浓度。假设非简并且杂质完全电离。','k is Boltzmann’s constant, q the elementary charge and εSi = 11.7 ε₀. n and p are equilibrium electron and hole densities. NA and ND are acceptor and donor densities. Dopants are fully ionized and statistics nondegenerate.')}</Hint>
    {pn&&<Hint>{t('采用一维突变结耗尽近似和小注入、长基区理想扩散电流。VA 为 P 端相对 N 端电压，能带以 P 侧中隙为零。未求解击穿或非平衡输运。','Abrupt 1D depletion with low injection and ideal long-base diffusion current. VA is the P-terminal voltage relative to N. Band energies reference the P-side midgap. No breakdown or self-consistent transport is solved.')}</Hint>}
  </Panel>;
}
export default function Ch01(){
  const {t,preset,cinematic,notify}=useLab();
  const [p,setP,reset,shot,autoplay]=useOperatingPoint(1,{...crystalDefault,...presets[preset]});
  const [selected,setSelected]=useState(null),[focusSerial,focus]=useState(0);
  const [probeX,onProbe]=useState(null);
  const [isolated,isolate]=useState(false);
  const section=p.view==='section',pn=p.sample==='pn';
  const j=useMemo(()=>point(p),[p.logNa,p.logNd,p.temp,p.bias]);
  const bulk=useMemo(()=>uniform(p),[p.sample,p.logNa,p.logNd,p.temp]);
  const change=(key,value)=>{
    const next={...p,[key]:value};
    if(key==='view'&&value==='section')next.sample='pn';
    if(key==='sample'||key==='view')clearSelection();
    if(key==='view'||key==='sample')onProbe(null);
    if(key==='temp'||key==='logNa'||key==='logNd'){
      const {maxBias}=pnBounds(basePoint(next));
      if(next.bias>maxBias){
        next.bias=maxBias;
        if(pn)notify(t('为满足小注入条件，正向偏置已限定为 ','Low-injection limit. Forward bias reduced to ')+maxBias.toFixed(2)+' V');
      }
    }
    setP(next);
  };
  const toggle=key=>()=>change(key,!p[key]);
  const clearSelection=()=>{setSelected(null);isolate(false);focus(k=>k+1)};
  const clear=()=>{reset();clearSelection();onProbe(null)};
  const onAtom=id=>{
    if(autoplay)setP(p);
    if(selected===id){clearSelection();return}
    setSelected(id);
    if(isolated)focus(k=>k+1);
  };
  const switchIsolation=()=>{
    if(isolated){clearSelection();return}
    setP(q=>({...q,bonds:true,labels:true}));
    isolate(true);focus(k=>k+1);
  };
  const sideA=p.sample==='p'||pn,sideD=p.sample==='n'||pn;
  const [regime,color]=j.bias>0?[t('正向偏置','Forward bias'),'var(--copper)']:
    j.bias<0?[t('反向偏置','Reverse bias'),'var(--blue)']:[t('热平衡','Equilibrium'),'var(--cyan)'];
  const quick=[[-1,t('反偏','Reverse')],[0,t('零偏','Zero')],[Math.min(.4,j.maxBias),t('正偏','Forward')]];
  useExport(()=>snapshot(p,j,bulk,probeX));
  const tools=<>
    <Tabs value={p.view} onChange={v=>change('view',v)}
      options={[['lattice',t('微观晶格','Lattice')],['section',t('PN 结剖面','PN section')]]}/>
    {!section?<Tabs className="phy-sample-tabs" value={p.sample} onChange={v=>change('sample',v)}
      options={[['si',t('本征 Si','Intrinsic Si')],['p',t('P 型','P type')],['n',t('N 型','N type')],['pn','PN']]}/>:null}
    <span className="phy-space"/>
    {!section?<Btn onClick={()=>{setSelected(latticeCenter);if(isolated)focus(k=>k+1)}} active={selected===latticeCenter}><ScanSearch size={15}/>{t('中心原子','Central atom')}</Btn>
      :<Btn active={probeX!=null} onClick={()=>onProbe(probeX==null?0:null)}><ScanSearch size={15}/>{probeX==null?t('探测结面','Probe x = 0'):t('关闭探针','Clear probe')}</Btn>}
    <Btn active={p.plots} onClick={toggle('plots')}><ChartLine size={15}/>{t('曲线','Plots')}</Btn>
  </>;
  const controls=<>
    <Panel title={pn?t('突变 PN 结','Abrupt PN junction'):t('平衡载流子','Equilibrium carriers')}
      extra={<button className="phy-plain" onClick={clear}><RotateCcw size={13}/>{t('复位','Reset')}</button>}>
      {pn?<Stats>
        <Stat label={t('内建电势 Vbi','Built-in Vbi')} value={j.vbi.toFixed(3)} unit="V"/>
        <Stat label={t('势垒 Δφ','Barrier Δφ')} value={j.barrier.toFixed(3)} unit="V" color="var(--cyan)"/>
        <Stat label={t('耗尽宽度 W','Depletion W')} value={spatial(j.width)} color="var(--blue)"/>
        <Stat label={t('峰值 |E|','Peak |E|')} value={numeric(j.emax/1000,3)} unit="kV/cm"/>
      </Stats>:<Stats>
        <Stat label={t('电子 n / cm⁻³','Electrons n / cm⁻³')} value={sci(bulk.n)} color="var(--cyan)"/>
        <Stat label={t('空穴 p / cm⁻³','Holes p / cm⁻³')} value={sci(bulk.p)} color="var(--copper)"/>
      </Stats>}
      {pn?<div className="phy-list">
        <div><span>{t('P 侧 xp','P side xp')}</span><b>{spatial(j.xp)}</b></div>
        <div><span>{t('N 侧 xn','N side xn')}</span><b>{spatial(j.xn)}</b></div>
        <div><span>{t('结电容密度 Cj′','Junction Cj′')}</span><b>{smallSI(j.cj,'F/cm²')}</b></div>
        <div><span>{t('理想电流密度 J','Ideal current density J')}</span><b>{smallSI(j.currentDensity,'A/cm²')}</b></div>
      </div>:<div className="phy-subtle">{p.sample==='si'?t('本征硅中，每一个热激发电子对应一个新空穴。','Each thermal excitation creates an electron–hole pair.'):
        p.sample==='p'?t('硼 B 引入受主，空穴占多数。','Boron is an acceptor. Holes dominate.'):t('磷 P 引入施主，电子占多数。','Phosphorus is a donor. Electrons dominate.')}</div>}
    </Panel>
    <Panel title={pn?t('掺杂与偏置','Doping and bias'):t('材料与温度','Material and temperature')}
      extra={pn?<span className="phy-regime" style={{color}}>{regime}</span>:null}>
      {sideA&&<Slider label={t('受主 NA · 硼','Acceptors NA · B')} min={15} max={17} step={.05} value={p.logNa}
        format={v=>sci(10**v,2)} unit="cm⁻³" onChange={v=>change('logNa',v)}/>}
      {sideD&&<Slider label={t('施主 ND · 磷','Donors ND · P')} min={15} max={17} step={.05} value={p.logNd}
        format={v=>sci(10**v,2)} unit="cm⁻³" onChange={v=>change('logNd',v)}/>}
      <Slider label={t('温度 T','Temperature T')} min={250} max={400} step={1} value={p.temp} unit="K" onChange={v=>change('temp',v)}/>
      {pn&&<>
        <Slider label={t('外加偏压 VA','Applied bias VA')} min={j.minBias} max={j.maxBias} step={.01} value={p.bias}
          format={v=>v.toFixed(2)} unit="V" onChange={v=>change('bias',v)}/>
        <div className="phy-sweep">{quick.map(([v,name])=>
          <Btn key={v} active={v===p.bias} onClick={()=>change('bias',v)}>{name}</Btn>)}</div>
        <div className="phy-fine">{t('正偏上限随小注入条件调整，当前为 ','Forward limit for low injection is ')}{j.maxBias.toFixed(2)} V</div>
      </>}
    </Panel>
    <Panel title={section?t('剖面标记','Section markers'):t('晶格显示','Crystal view')}>
      <Toggle label={t('载流子运动','Carrier motion')} value={p.flow} onChange={toggle('flow')}/>
      {section?<><Toggle label={t('离子与电场方向','Ions and field direction')} value={p.fixed} onChange={toggle('fixed')}/>
        <Toggle label={t('尺寸与区域标注','Dimension labels')} value={p.labels} onChange={toggle('labels')}/>
        <Hint>{t('横向尺寸随计算结果变化。固定的负受主和正施主产生由 N 指向 P 的电场。点击剖面或拖动下方曲线探测任意位置。','Horizontal dimensions follow the model. Fixed charged dopants produce a field from N to P. Click the section or drag either graph to inspect a location.')}</Hint></>:
        <><Toggle label={t('共价键','Covalent bonds')} value={p.bonds} onChange={toggle('bonds')}/>
          <Toggle label={t('常规晶胞边框','Conventional cell')} value={p.cell} onChange={toggle('cell')}/>
          <Toggle label={t('选中原子标注','Selected site label')} value={p.labels} onChange={toggle('labels')}/>
          <div className="phy-list">
            <div><span>{t('晶格常数 a','Lattice constant a')}</span><b>{SI.a} nm</b></div>
            <div><span>{t('最近邻 a√3/4','Nearest a√3/4')}</span><b>{SI_BOND_NM.toFixed(4)} nm</b></div>
            <div><span>{t('体内键角','Bulk bond angle')}</span><b>{(Math.acos(-1/3)*180/Math.PI).toFixed(2)}°</b></div>
          </div>
          <Hint>{t('点击原子查看配位。为了看清掺杂，图中杂质和载流子比例经过放大，单个晶格裁片并不覆盖完整耗尽区。','Pick a site to inspect its neighbors. Dopants and carriers are greatly exaggerated. This atomic crop cannot span a full depletion region.')}</Hint></>}
      <div className="phy-subtle">{t('运动符号说明热运动及净输运方向，数量与速度不对应实际尺度。','Motion symbols illustrate thermal motion and net transport direction. Counts and speeds are not to scale.')}</div>
    </Panel>
    <Equations j={j} bulk={bulk} pn={pn}/>
  </>;
  const state={p,j,selected,focusSerial,onAtom,probeX,onProbe,cinematic:cinematic&&autoplay,isolated};
  const plots=pn?<JunctionPlots j={j} probeX={probeX} onProbe={onProbe} metric={p.metric} onMetric={v=>change('metric',v)}/>:<BulkPlots bulk={bulk} change={change}/>;
  return <Lab tools={tools} className="phy-lab" rail={controls} bottom={p.plots?plots:null}>
    <Viewport build={section?buildSection:buildLattice} state={state}/>
    <div className="phy-overlay phy-top-left">
      <small>{section?t('一维耗尽近似 · 示意截面','1D DEPLETION · SCHEMATIC'):t('晶格几何 · 掺杂与载流子示意','CRYSTAL GEOMETRY · SYMBOLIC DOPANTS')}</small>
      <div className="phy-value">{section?spatial(j.width):'Si · '+SI.a+' nm'}<span style={{color:pn?color:'var(--cyan)'}}>{pn?regime:t('本征浓度 ','nᵢ ')+sci(bulk.ni)+' cm⁻³'}</span></div>
      {shot&&<span className="phy-shot">{shot}</span>}
    </div>
    {!section&&selected!=null?<SiteInfo id={selected} p={p} close={clearSelection} isolated={isolated}
      isolate={switchIsolation} focus={()=>focus(k=>k+1)}/>:null}
    <div className="phy-overlay phy-bottom-left">
      {!section&&<span className="phy-symbol si">{t('硅 Si','Silicon Si')}</span>}
      {!section&&sideA&&<span className="phy-symbol boron">{t('硼 B','Boron B')}</span>}
      {!section&&sideD&&<span className="phy-symbol phosphorus">{t('磷 P','Phosphorus P')}</span>}
      {p.flow&&!isolated&&<><span className="phy-symbol electron">{t('电子 e⁻','Electrons')}</span><span className="phy-symbol hole">{t('空穴 h⁺','Holes')}</span></>}
      {section&&p.fixed&&<span>← {t('电场 E','Field E')}</span>}
      {section&&probeX!=null&&<span className="mono">x = {spatial(probeX*j.span)}</span>}
    </div>
  </Lab>;
}

