import {useEffect,useRef,useState} from 'react'
import {Activity,ChevronRight,ChevronLeft,FlipHorizontal2,Network as NetworkIcon,Pause,Play,StepForward} from 'lucide-react'
import {useLab,Lab,Panel,Tabs,Select,Toggle,Btn,Stat,Stats,Transport,Hint,useTicker,useExport,useParams} from '../shared/ui.jsx'
import {C,AdderDiagram,SwitchDiagram} from './Diagrams.jsx'
import {CellView} from './CellView.jsx'
import {Scope,LogicPin} from './Scope.jsx'
import {Datapath,BitPlane,Prefix,LogicPlane,Shifter,Converter,Compare,Storage,Detector} from './Network.jsx'
import {BLOCKS,SEQUENTIAL,OPS,WIDTHS,alu,adderTiming,evaluate,unsigned,signed,parseWord,formatWord,widths,getBit} from './digital.js'
import {DIGITAL_BASE,SIM_PRESETS,startParams,effective,initialRun,stepRun,bitWidth,append,signalKeys,topologyOf,inspectBit,exportRun} from './bench.js'
import './logic.css'
import './digital.css'

export const experiments=[
  {id:'dig-add',title:['跟随 7 + 5','Trace 7 + 5'],
    goal:['从 ALU 下探到独立的晶体管开关，验证同一个求和位。','Follow a sum bit from the ALU down to its transistor network.'],
    steps:[['展开 ADD 的位片，观察低四位结果 1100。','Open the ADD slices. The four low sum bits read 1100.'],
      ['进入 FA[1]。P 与 Cin 都为 1，再展开求和 XOR，核对输出为 0。','Inspect FA[1]. P and Cin are both 1. Open the sum XOR and verify a zero output.']]},
  {id:'dig-overflow',title:['有符号溢出','Signed overflow'],
    goal:['区分无符号进位 C 与补码溢出 V。','Distinguish unsigned carry C from signed overflow V.'],
    steps:[['比较 8 位 127 + 1 的无符号与补码显示。核对 C=0、V=1。','Compare unsigned and signed results for 8-bit 127 + 1. Check C=0, V=1.'],
      ['把 A 改为 255，核对 C=1、V=0。','Set A to 255 and verify C=1, V=0.']]},
  {id:'dig-carry',title:['进位的距离','Carry distance'],
    goal:['比较 16 位行波进位和并行前缀进位的逻辑深度。','Compare structural depth in ripple and parallel-prefix 16-bit adders.'],
    steps:[['查看 0xFFFF + 1 的逐级进位，核对结果 0 与最终进位 1。','Inspect 0xFFFF + 1. Verify a zero word and final carry 1.'],
      ['切换到 CLA，打开前缀网络。结果不变，关键路径缩短。','Switch to CLA and open the prefix network. Check the same result on a shorter critical path.']]},
  {id:'dig-shift',title:['符号扩展','Sign extension'],
    goal:['对比算术右移与逻辑右移的高位填充。','Compare leading bits in arithmetic and logical right shifts.'],
    steps:[['展开 0x93 算术右移两位的桶形移位器。结果应为 0xE4。','Inspect the shifter for 0x93 SRA 2. Check for 0xE4.'],
      ['切换到 SRL，观察补零使结果变为 0x24。','Choose SRL. Zero fill changes the result to 0x24.']]},
  {id:'dig-register',title:['边沿写入','Clocked writes'],
    goal:['观察上升沿对寄存器写使能和输入的采样。','Watch a rising edge sample register data and enable.'],
    steps:[['单击半周期，上升沿把 0xA5 写入 Q。','Advance half a cycle to write 0xA5 on the first rising edge.'],
      ['关掉 EN 并修改 D。再单步一个周期，Q 应保持 0xA5。','Turn EN off and change D. Step a full cycle. Q should hold 0xA5.']]},
  {id:'dig-fsm',title:['识别重叠序列','Overlapping sequences'],
    goal:['用有限状态机检测可重叠的 1011。','Detect overlapping 1011 patterns with a finite state machine.'],
    steps:[['保持自动序列 1011011，单步 7 个周期。','Keep the automatic stream 1011011 and step through seven cycles.'],
      ['在波形中核对第 4、7 个上升沿均产生 MATCH。','Check the waveform. MATCH asserts at rising edges four and seven.']]},
  {id:'dig-codec',title:['优先级与有效位','Priority and validity'],
    goal:['理解多路同时有效时优先编码器的选择规则。','Understand a priority encoder with several asserted inputs.'],
    steps:[['观察 0x2A 的最高有效位 D5，核对 Y = 5。','Find the highest asserted bit D5 in 0x2A and verify Y = 5.'],
      ['把输入清零，核对 VALID=0。仅置 D0 再看 VALID。','Set the input to zero and check VALID=0. Assert only D0 and recheck VALID.']]}
]

const BLOCK_LABELS={
  ALU:['算术逻辑单元','Arithmetic logic unit'],HA:['半加器','Half adder'],FA:['全加器','Full adder'],
  RCA:['行波进位加法器','Ripple carry adder'],CLA:['超前进位加法器','Carry lookahead adder'],
  DEC:['3–8 译码器','3-to-8 decoder'],ENC:['8–3 优先编码器','Priority encoder'],
  MUX:['多路选择器','Multiplexer'],CMP:['比较器','Comparator'],DFF:['D 触发器','D flip-flop'],
  REG:['寄存器','Register'],CNT:['计数器','Counter'],FSM:['序列检测器','Sequence detector']
}

const OPS_TITLE={ADD:['加法','Add'],SUB:['减法','Subtract'],AND:['与','AND'],OR:['或','OR'],XOR:['异或','XOR'],
  XNOR:['同或','XNOR'],NOT:['取反','Invert A'],SLL:['逻辑左移','Shift left'],SRL:['逻辑右移','Logical right'],
  SRA:['算术右移','Arithmetic right'],SLT:['有符号小于','Signed less than'],SLTU:['无符号小于','Unsigned less than']}
const GATE_DESC={p:'P = A ⊕ B',g:'G = A · B',h:'H = P · Cin',sum:'Σ = P ⊕ Cin',cout:'Co = G + H'}
const base16=(v,w)=>formatWord(v,w,16)
const range=n=>Array.from({length:n},(_,j)=>j)
const scalar=b=>['HA','FA','DFF','FSM'].includes(b)
const hasWidth=b=>!scalar(b)&&!['DEC','ENC'].includes(b)
const dataPins=p=>signalKeys(p).filter(k=>!['CLK','Y','Z','N','C','V','sum','MATCH','VALID','LT','EQ','GT'].includes(k))

function WordInput({name,width,value,hex,commit}) {
  const {t}=useLab()
  const [draft,setDraft]=useState(null)
  const [error,setError]=useState(false)
  const text=hex?base16(value,width):String(value)
  const apply=()=>{
    if(draft==null)return
    try{
      const v=parseWord(draft,width)
      setError(false);setDraft(null);commit(v)
    }catch{setError(true)}
  }
  return <div className="dg-input-wrap">
    <div className="dg-input">
      <label>{name}
        <input aria-label={name} className="mono" value={draft??text} aria-invalid={error} spellCheck={false} autoComplete="off"
          onFocus={e=>e.target.select()} onChange={e=>{setDraft(e.target.value);setError(false)}} onBlur={apply}
          onKeyDown={e=>{
            if(e.key==='Enter')e.currentTarget.blur()
            if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setDraft(null);setError(false)}
          }}/>
      </label>
      {[[-1,'−'],[1,'+']].map(([delta,glyph])=><Btn key={glyph} aria-label={name+' '+glyph+' 1'}
        onClick={()=>{setDraft(null);setError(false);commit(unsigned(value+delta,width))}}>{glyph}</Btn>)}
    </div>
    {error&&<div className="dg-error">{t('输入十进制、0x 或 0b，范围','Use decimal, 0x or 0b in range')} {-(2**(width-1))}…{2**width-1}</div>}
  </div>
}

function VectorBox({p,r,change,seq}) {
  const {t}=useLab()
  const [wa,wb]=widths(p.block,p.width)
  const vectors=hasWidth(p.block)||['DEC','ENC'].includes(p.block)
  const pins=dataPins(p)
  return <Panel title={t('输入与控制','Inputs')} extra={vectors&&p.block!=='CNT'?
    <Tabs options={[[false,'DEC'],[true,'HEX']]} value={p.hex} onChange={hex=>change({hex})}/>:null}>
    {wa>1&&<WordInput key={'a'+wa+p.block} name={p.block==='REG'?'D':'A'} width={wa} value={p.a} hex={p.hex} commit={a=>change({a})}/>}
    {wb>1&&pins.includes('B')&&<WordInput key={'b'+wb+p.block} name="B" width={wb} value={p.b} hex={p.hex} commit={b=>change({b})}/>}
    {(wa===1||pins.some(k=>['Cin','EN','S','DIR'].includes(k)))&&<div className="lg-pins">
      {wa===1&&<LogicPin label={seq?'D':'A'} value={p.a} onClick={()=>change({a:1-p.a,...(seq?{feed:false}:{})})}/>}
      {wb===1&&!seq&&<LogicPin label="B" value={p.b} onClick={()=>change({b:1-p.b})}/>}
      {Object.entries({Cin:'cin',S:'sel',EN:'enable',DIR:'dir'}).filter(([k])=>pins.includes(k)).map(([k,v])=>
        <LogicPin label={k} key={k} value={p[v]} onClick={()=>change({[v]:1-p[v]})}/>)}
    </div>}
    {p.block==='CMP'&&<Toggle label={t('补码比较','Signed comparison')} value={p.signed} onChange={signed=>change({signed})}/>}
    {p.block==='FSM'&&<Pattern p={p} change={change}/>}
    {p.block!=='CNT'&&<Toggle label={p.block==='FSM'?t('循环输入序列','Repeat sequence'):t('自动切换输入','Auto stimulus')}
      value={p.feed} onChange={feed=>change({feed})}/>}
    {p.block==='CNT'&&<Hint>{t('DIR 为 1 时递减，EN 为 0 时保持。','DIR=1 counts down. EN=0 holds the value.')}</Hint>}
    {r.shift&&<div className="between"><span className="muted">{t('实际移位量','Shift amount')}</span><span className="mono">B mod {p.width} = {r.shift.amount}</span></div>}
  </Panel>
}

function Pattern({p,change}) {
  const {t}=useLab()
  const [draft,setDraft]=useState(null)
  const value=draft??p.pattern
  return <label className="dg-pattern">{t('串行输入','Serial input')}
    <input className="mono" value={value} onChange={e=>setDraft(e.target.value.replace(/[^01]/g,'').slice(0,64))}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
      onBlur={()=>{if(draft!=null&&draft&&draft!==p.pattern)change({pattern:draft,feed:true});setDraft(null)}}/>
  </label>
}

function BenchOutput({p,r,s,seq}) {
  const {t}=useLab()
  const [, ,w]=widths(p.block,p.width)
  const output=seq?'Q':p.block==='HA'||p.block==='FA'?'CoΣ':'Y'
  const signedValue=signed(r.value,w)
  return <Panel title={t('观测值','Readout')} extra={seq?<span className="chip mono">CLK {s.clock} · #{s.cycle}</span>:null}>
    <div className="dg-result">
      <div><small>{output} · {w} bit</small><strong data-digital-result={r.value}>{r.value}</strong></div>
      <div><span>{base16(r.value,w)}</span>{w>=8&&<small>{t('补码','signed')} {signedValue}</small>}</div>
    </div>
    {w>=3&&<div className="dg-binary mono">{r.value.toString(2).padStart(w,'0').replace(/(.{4})(?=.)/g,'$1 ')}</div>}
    {r.flags&&<div className="lg-pins">{Object.entries(r.flags).filter(([,v])=>v!=null).map(([k,v])=>
      <LogicPin key={k} label={k} value={v}/>)}</div>}
    {r.valid!=null&&<LogicPin label="VALID" value={r.valid}/>}
    {p.block==='CMP'&&<div className="lg-pins">{['lt','eq','gt'].map(k=><LogicPin key={k} label={k.toUpperCase()} value={r[k]}/>)}</div>}
    {p.block==='FSM'&&<div className="lg-pins"><LogicPin label="MATCH" value={s.match}/><LogicPin label="MATCH⁺" value={r.next.match}/></div>}
    {seq&&<div className="between"><span className="muted">{t('下一上升沿','Next rising edge')}</span><span className="mono">Q⁺ = {r.next.q}</span></div>}
    {r.flags?.V===1&&<div className="dg-warn">{p.op==='SLT'||p.op==='SLTU'?t('中间减法溢出','Intermediate subtraction overflow'):t('发生补码溢出','Signed overflow')}</div>}
  </Panel>
}

function TimingPanel({p,r,timing,critical,change,prefix,setPrefix,topo}) {
  const {t}=useLab()
  const w=bitWidth(p)
  const mode=topologyOf(p)
  const alt=adderTiming(w,mode==='RCA'?'CLA':'RCA')
  return <Panel title={t('进位网络','Carry network')} extra={
    <Tabs value={mode} onChange={topo} options={['RCA','CLA'].map(v=>[v,v])}/>}>
    {r.adder.rows&&<Toggle label={t('显示前缀网络','Prefix graph')} value={prefix} onChange={setPrefix}/>}
    <Toggle label={t('标出关键路径','Highlight critical path')} value={p.critical} onChange={critical=>change({critical})}/>
    <div className="dg-delay">
      {['RCA','CLA'].map(m=>{
        const value=m===mode?timing:alt
        return <div key={m} className="dg-delay-row"><span className="mono">{m}</span>
          <i><b style={{width:100*value.delay/Math.max(alt.delay,timing.delay)+'%',background:m===mode?C.p:C.dim}}/></i>
          <span className="mono">{value.delay}</span>
        </div>
      })}
    </div>
    <Hint>{t('假定 AND、OR 为 1 个延迟单位，XOR 为 2 个。橙色表示结构最长路径，和当前值无关。','AND and OR cost one delay unit, XOR costs two. Orange marks the longest structural path, independent of input values.')}</Hint>
    {r.adder.rows&&<div className="lg-form mono">G = Gₕ + Pₕ · Gₗ<br/>P = Pₕ · Pₗ</div>}
  </Panel>
}

function Explain({p,r,seq}) {
  const {t}=useLab()
  const notes={
    FA:['P = A ⊕ B，G = A · B，H = P · Cin。求和位为 P ⊕ Cin，进位为 G + H。','P = A ⊕ B, G = A · B, H = P · Cin. Sum is P ⊕ Cin and carry is G + H.'],
    HA:['半加器没有输入进位。输出由进位和求和两位组成。','A half adder has no carry input. The output packs carry and sum.'],
    DEC:['EN 有效时，只有输入编码指定的输出为 1。','With EN high, only the output indexed by the input code is asserted.'],
    ENC:['最高有效输入获胜。VALID 区分全零输入和仅 D0 有效。','The highest asserted bit wins. VALID distinguishes no input from D0 alone.'],
    CMP:['Y 按 GT、EQ、LT 排列。比较结果恰有一位为高。','Y packs GT, EQ and LT. Exactly one flag is high.'],
    MUX:['S 为 0 时选择 A，为 1 时选择 B。每个输出位由独立的传输门对驱动。','S selects A at 0 or B at 1. Each output bit uses its own pair of transmission gates.'],
    DFF:['D 仅在 CLK 上升沿进入 Q。改变输入后，观察下一次上升沿之前的保持。','D is captured only at a rising edge. Change it and watch Q hold until the next rising edge.'],
    REG:['写使能 EN 为 1 时在上升沿采样 D，否则反馈当前值。','With EN high, the rising edge samples D. Otherwise the current value feeds back.'],
    CNT:['计数器按字长取模。上溢或下溢时回绕。','The counter wraps modulo the word size on overflow or underflow.'],
    FSM:['每个状态记录已匹配的前缀。边上标注输入和命中值。MATCH 在上升沿寄存，命中后保留末尾 1。','A state tracks a matched prefix. Edges show input/hit. MATCH is registered at the rising edge. The final 1 starts a possible overlap.']
  }
  const note=notes[p.block]||(r.adder?
    p.block==='ALU'&&p.op!=='ADD'?['减法以 A + ¬B + 1 实现。C=1 表示无借位。SLT 使用差的符号位异或 V，SLTU 使用 ¬C。','Subtraction uses A + ¬B + 1. C=1 means no borrow. SLT uses sign of the difference XOR V. SLTU uses ¬C.']:
      ['Z 和 N 表示零和负号。C 为无符号进位，V 为补码溢出。','Z and N flag zero and sign. C is the unsigned carry and V flags signed overflow.']:
    r.shift?['每一级多路选择器决定是否移动 2ⁱ 位。SRA 复用符号位，SRL 补零。','Each mux stage shifts by 2ⁱ or passes through. SRA replicates the sign bit. SRL fills with zeros.']:
      ['每一位并行计算，位与位之间没有进位。','Logic bits evaluate in parallel without a carry chain.'])
  return <Panel title={t('读图提示','Reading the diagram')}><Hint>{t(...note)}</Hint>
    {p.feed&&p.block!=='CNT'&&<Hint>{t('自动输入在下降沿更新。单步前进一个完整周期。','Stimulus changes on falling edges. Step advances a full period.')}</Hint>}
  </Panel>
}

function ProbePanel({p,r,probe,gate,setGate,stage,setStage,inspect,change,depth}) {
  const {t}=useLab()
  const bit=r.adder?.bits[probe]
  const w=bitWidth(p)
  return <Panel title={t('信号追踪','Signal trace')} extra={w>1&&
    <Select aria-label={t('目标位','Bit index')} value={probe} onChange={probe=>change({probe})}
      options={range(w).map(i=>[i,'bit '+i])}/>}>
    {bit&&<>
      <div className="dg-signals">
        {(p.block==='HA'?['p','g']:['p','g','sum','h','cout']).map(k=>
          <button key={k} type="button" className={k===gate?'chosen':''} onClick={()=>setGate(k)}>
            <span className="mono">{GATE_DESC[k]}</span><strong style={{color:bit[k]?C.high:C.dim}}>{bit[k]}</strong>
          </button>)}
      </div>
      {r.adder.rows&&<Hint>{t('这里展示等价全加器。实际进位由前缀组并行计算。','This is the equivalent full adder. Actual carries come from parallel prefix groups.')}</Hint>}
    </>}
    {r.shift&&<Select label={t('移位级','Mux stage')} value={stage} options={r.shift.stages.map((s,i)=>[i,'× '+s.dist])} onChange={setStage}/>}
    {inspect&&<div className="lg-pins">
      {Object.entries(inspect.inputs).map(([k,v])=><LogicPin key={k} label={k} value={v}/>)}
      <LogicPin label="Y" value={inspect.output} output/>
    </div>}
  </Panel>
}

function Traces({p,run,r,probe,clear,compact=false}) {
  const {t}=useLab()
  const [bits,setBits]=useState(false)
  const [wa,wb,wy]=widths(p.block,p.width)
  const seq=SEQUENTIAL.includes(p.block)
  const useBits=bits&&!!r.adder&&!compact
  const rows=(useBits?['CLK','p','g','cin','h','sum','cout']:signalKeys(p)).map(key=>{
    const width=useBits?1:key==='A'?wa:key==='B'?wb:key==='Y'?wy:1
    const name=useBits&&key!=='CLK'?key+probe:key==='A'&&seq?'D':key==='Y'&&seq?'Q':key
    return {key,name,color:key==='CLK'?C.p:key==='Y'||key==='MATCH'?C.high:undefined,bus:width>1,digits:Math.ceil(width/4),
      fmt:width>1?v=>v.toString(16).toUpperCase().padStart(Math.ceil(width/4),'0'):undefined}
  })
  const rec=useBits?run.records.map(s=>Object.fromEntries([['n',s.n],...rows.map(({key})=>[key,key==='CLK'?s.CLK:getBit(s[key],probe)])])):run.records
  if(compact)return <div className="dg-mini"><Scope rows={rows} records={rec} compact/></div>
  return <div className="lg-wave-area dg-wave-area">
    <div className="between"><h3>{t('时钟与逻辑采样','Clock and signal trace')}</h3>
      <div className="row">
        {r.adder&&<Tabs value={useBits} onChange={setBits} options={[[false,t('总线','Buses')],[true,'bit '+probe]]}/>}
        <Btn onClick={clear}>{t('清空记录','Clear trace')}</Btn>
      </div>
    </div>
    <Scope rows={rows} records={rec}/>
    <Hint>{t('总线以十六进制显示。输入编辑、上升沿和下降沿分别占一列，横轴是逻辑事件序号。','Buses use hex. Each input edit, rising edge or falling edge adds one logical sample.')}</Hint>
  </div>
}

export default function Ch04(){
  const {t,lang,preset,cinematic}=useLab()
  const [raw,setP]=useParams(startParams({...DIGITAL_BASE,...SIM_PRESETS[preset]}))
  const p=effective(raw)
  const [run,setRun]=useState(()=>initialRun(p))
  const [playing,setPlaying]=useState(cinematic)
  const [level,setLevel]=useState('')
  const [wave,setWave]=useState(false)
  const [gate,gateTo]=useState('p')
  const [prefix,showPrefix]=useState(false)
  const [shiftStage,setShiftStage]=useState(0)
  const [device,pick]=useState('')
  const base=useRef(startParams(p))
  const {s}=run
  const r=evaluate(p,s)
  const seq=SEQUENTIAL.includes(p.block)
  const w=bitWidth(p)
  const probe=Math.min(w-1,p.probe)
  const stage=Math.min(shiftStage,(r.shift?.stages.length??1)-1)
  const inspect=inspectBit(p,r,gate,stage)
  const timing=r.adder?adderTiming(w,topologyOf(p)):null
  const named=t(...BLOCK_LABELS[p.block])
  const prefixView=!!(r.adder?.rows&&prefix)
  const levels=[
    ...(p.block==='ALU'?[['overview','ALU']]:[]),
    ...(inspect&&w>1?[['plane',r.adder?topologyOf(p):r.shift?t('桶形移位器','Shifter'):p.block==='ALU'?p.op:'MUX']]:[]),
    ...(r.adder?[['gates',p.block==='HA'?'HA':w===1?'FA':'FA['+probe+']']]:[]),
    ...(inspect?[['switch',inspect.name+' · CMOS'],['cell',t('三维器件','3D cell')]]:[['single',named]])
  ]
  const depth=levels.some(v=>v[0]===level)?level:levels[0][0]
  const depthIndex=levels.findIndex(v=>v[0]===depth)
  const first=levels[0][0]
  const prev=levels[depthIndex-1]?.[0]
  const next=levels[depthIndex+1]?.[0]
  const pause=()=>setPlaying(false)
  const go=d=>{pause();setWave(false);setLevel(d);pick('')}
  useEffect(()=>{
    setPlaying(cinematic)
    if(cinematic){setLevel('');setWave(false)}
  },[cinematic])

  const resetViews=()=>{
    gateTo('p');setLevel('');setWave(false);pick('');showPrefix(false);setShiftStage(0)
  }
  const load=next=>{
    pause()
    const q=startParams(next)
    setP(q);setRun(initialRun(q));base.current=q
    resetViews()
  }
  const switchBlock=block=>{
    if(['RCA','CLA'].includes(block)&&['RCA','CLA'].includes(p.block)) {
      load({...p,block})
      return
    }
    const q={...p,block,a:7,b:5,cin:0,sel:0,enable:1,dir:0,feed:!SEQUENTIAL.includes(block),probe:0}
    if(block==='REG')q.a=0xa5
    if(block==='ENC')q.a=0x2a
    if(block==='FSM'){q.feed=true;q.a=+p.pattern[0]}
    load(q)
  }
  const tick=(halves=2)=>{
    const q=stepRun(p,run,halves)
    setRun(q.run);setP(q.p)
  }
  const change=diff=>{
    pause()
    let q=effective({...p,...diff})
    if('pattern' in diff){load(q);return}
    if(p.block==='FSM'&&diff.feed)q.a=+q.pattern[s.cycle%q.pattern.length]
    setP(q)
    const inputKeys=['a','b','cin','enable','dir','sel','signed','pattern','feed']
    if(Object.keys(diff).some(k=>inputKeys.includes(k))) {
      base.current=startParams(q)
      setRun(append(run,q))
    }else base.current={...base.current,...diff}
  }
  const edit=(key,i)=>change({[key]:(p[key]^(1<<i))>>>0})
  const take=(i,dist=0)=>{
    change({probe:i})
    setShiftStage(dist)
    gateTo('p')
    go(r.adder?'gates':'switch')
  }
  const setGate=k=>{gateTo(k);go('switch')}
  const oper=op=>{load({...p,op});if(depth==='plane'||depth==='overview')setLevel(depth)}
  const topo=mode=>{
    if(p.block==='ALU')change({topology:mode})
    else switchBlock(mode)
    showPrefix(mode==='CLA');go('plane')
  }
  const showTree=enabled=>{showPrefix(enabled);go('plane')}
  const takeInput=k=>{
    if(k==='cin'&&['RCA','CLA','FA'].includes(p.block)&&probe===0)change({cin:1-p.cin})
    else if(['a','b'].includes(k))edit(k,probe)
  }
  const changeSwitch=!r.adder&&!r.shift?k=>k==='S'?change({sel:1-p.sel}):edit(k.toLowerCase(),probe):
    r.adder&&['p','g'].includes(gate)?k=>edit(k.toLowerCase(),probe):undefined
  const onDevice=id=>{pause();pick(id)}
  const dev=inspect?.devices.find(v=>v.id===device)||inspect?.paths[0]?.via[0]||inspect?.devices[0]
  const clear=()=>setRun({...run,records:[{...run.records.at(-1),n:0,edge:false}]})
  const cinemaJourney=cinematic&&p.block==='ALU'
  useTicker(()=>tick(1),500/p.speed,playing&&!cinemaJourney)
  useTicker(()=>{
    if(depth==='plane'&&r.adder)gateTo('sum')
    if(depth==='cell')gateTo('p')
    setLevel(next??first)
  },4000/p.speed,playing&&cinemaJourney)
  useExport(()=>exportRun(p,run))

  const tools=<>
    <Select aria-label={t('数字模块','Digital block')} className="dg-block" value={p.block} onChange={switchBlock}
      options={BLOCKS.map(k=>[k,k+' · '+t(...BLOCK_LABELS[k])])}/>
    {p.block==='ALU'&&<Select aria-label={t('运算','Operation')} value={p.op} onChange={oper}
      options={OPS.map(k=>[k,k===t(...OPS_TITLE[k])?k:k+' · '+t(...OPS_TITLE[k])])}/>}
    {hasWidth(p.block)&&<Tabs value={p.width} onChange={width=>load({...p,width})} options={WIDTHS.map(v=>[v,v+' bit'])}/>}
    <div className="dg-view-tabs"><Tabs value={wave} onChange={x=>{pause();setWave(x)}} options={[
      [false,t('结构','Diagram')],[true,t('波形','Traces')]]}/></div>
  </>
  const rail=<>
    <VectorBox {...{p,r,change,seq}}/>
    <BenchOutput {...{p,r,s,seq}}/>
    {inspect&&<ProbePanel {...{p,r,probe,gate,setGate,stage,setStage:setShiftStage,inspect,change,depth}}/>}
    {dev&&!wave&&['switch','cell'].includes(depth)&&<Panel title={t('器件状态','Device state')} extra={
      <Select aria-label={t('晶体管','Transistor')} value={dev.id} onChange={onDevice}
        options={inspect.devices.map(d=>[d.id,d.id+' · '+d.type.toUpperCase()+'MOS'])}/>}>
      <div className="mono lg-form">{dev.source} ↔ {dev.drain} · {dev.gate} = {inspect.nodes[dev.gate]} · {dev.on?'ON':'OFF'}</div>
    </Panel>}
    {r.adder&&w>1&&<TimingPanel {...{p,r,timing,change,topo}} prefix={prefixView} setPrefix={showTree}/>}
    <Explain {...{p,r,seq}}/>
  </>

  const common={p,r,s,edit,take,change,timing,records:run.records}
  const arrows=!wave&&levels.length>1
  const visual=()=>{
    if(wave)return <Traces {...{p,run,r,probe,clear}}/>
    if(depth==='overview')return <Datapath {...common} onSelect={op=>{
      if(op!==p.op)oper(op)
      go('plane')
    }}/>
    if(depth==='plane'){
      if(prefixView)return <Prefix {...common}/>
      if(r.adder)return <BitPlane {...common}/>
      if(r.shift)return <Shifter {...common}/>
      return <LogicPlane {...common}/>
    }
    if(depth==='gates'){
      const path=p.critical&&p.block!=='HA'&&topologyOf(p)==='RCA'?timing.path.filter(n=>n.i===probe).map(n=>n.key):[]
      if(probe>0&&path.includes('h'))path.push('cin')
      return <AdderDiagram bit={r.adder.bits[probe]} half={p.block==='HA'} lang={lang}
        onGate={setGate} onInput={takeInput} critical={path} selected={gate}/>
    }
    if(depth==='switch')return <SwitchDiagram result={inspect} lang={lang} onDevice={onDevice} onInput={changeSwitch} selected={dev.id}/>
    if(depth==='cell')return <CellView r={inspect} selected={dev.id} onDevice={onDevice} onInput={changeSwitch} explode={.46}
      cinematic={playing&&cinematic}/>
    if(p.block==='CMP')return <Compare {...common}/>
    if(['DEC','ENC'].includes(p.block))return <Converter {...common}/>
    if(p.block==='FSM')return <Detector {...common}/>
    return <Storage {...common}/>
  }
  const text=wave?'':depth==='overview'?t('点选运算单元，查看内部位片。','Choose a functional unit to inspect its slices.'):
    depth==='plane'?(prefixView?t('节点按 G、P 排列。点击节点进入等价全加器。','Each pair reads G, P. Select a node to inspect the equivalent full adder.'):
      r.adder?t('点 A、B 翻转输入。点位片进入全加器。','Toggle A or B. Select a slice to inspect its full adder.'):
      r.shift?'':t('选择逻辑门查看晶体管网络。','Select a gate to inspect its transistor network.')):
      depth==='gates'?t('点击逻辑门查看对应 CMOS 开关。','Select a gate to inspect its CMOS switches.'):
      ['switch','cell'].includes(depth)?(r.adder?GATE_DESC[gate]+'   ·   ':'')+inspect.name+' → '+inspect.output:
      p.block==='FSM'?t('边标记为输入 / 命中。橙色为下次跳转。','Edges show input / hit. Orange marks the next transition.'):''
  const body=<div className={'lg-work dg-work'+(depth==='cell'&&!wave?' cell':'')}>
    <div className="dg-crumbs">
      {wave?<div className="row"><Activity size={17} color={C.n}/>{named}</div>:
        <div className="dg-bread">
          {levels.map(([key,label],i)=><span key={key}>
            {i>0&&<ChevronRight size={14} color={C.faint}/>}
            <button type="button" aria-current={key===depth?'step':undefined} className={key===depth?'active':''}
              onClick={()=>go(key)} disabled={levels.length===1}>{label}</button></span>)}
        </div>}
      {arrows&&<div className="row">
        {depth==='plane'&&r.adder?.rows&&<Btn active={prefixView} onClick={()=>showTree(!prefixView)}>
          <NetworkIcon size={14}/>{t('前缀网络','Prefix')}</Btn>}
        {depth==='plane'&&!r.shift&&!prefixView&&p.width>8&&<Select aria-label={t('位范围','Bit range')}
          options={range(p.width/8).map(j=>[j,'['+(j*8+7)+':'+j*8+']'])} value={Math.floor(probe/8)}
          onChange={i=>change({probe:i*8+probe%8})}/>}
        {prev&&<Btn onClick={()=>go(prev)} aria-label={t('返回上层','Up a level')}><ChevronLeft size={15}/></Btn>}
        {next&&<Btn active onClick={()=>go(next)}>{t('展开','Inspect')}<ChevronRight size={14}/></Btn>}
      </div>}
      {seq&&!wave&&<div className="row mono muted">CLK {s.clock} · #{s.cycle}</div>}
    </div>
    <div className={'lg-visual'+(wave?' scroll':'')}>{visual()}</div>
    {text&&<div className="dg-caption">{text}</div>}
    {!wave&&seq&&<Traces {...{p,run,r,probe,clear}} compact/>}
    <div className="lg-bottom">
      <Transport playing={playing} onPlay={()=>setPlaying(x=>!x)} onStep={()=>{
        pause()
        if(cinemaJourney)go(next??first)
        else tick(2)
      }} onReset={()=>{pause();const q=startParams(base.current);setP(q);setRun(initialRun(q));if(cinemaJourney)resetViews()}}
        speed={p.speed} onSpeed={speed=>setP({...p,speed})}/>
      <div className="row">
        {!cinemaJourney&&<Btn onClick={()=>{pause();tick(1)}}><FlipHorizontal2 size={15}/>{t('半周期','Half cycle')}</Btn>}
        <span className="mono dg-ticks">{cinemaJourney?(depthIndex+1)+' / '+levels.length:'CLK '+s.clock+' · #'+s.cycle}</span>
      </div>
    </div>
  </div>
  return <Lab tools={tools} rail={rail} className="lg-lab dg-lab">{body}</Lab>
}

