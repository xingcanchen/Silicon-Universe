import {useLab} from '../shared/ui.jsx'
import {C,Paper,Text,Wire,Tag,Junction,GateSymbol,press,signal} from './Diagrams.jsx'
import {alu,formatWord,getBit,FSM_NAMES,FSM_NEXT,SHIFTS} from './digital.js'
import {topologyOf} from './bench.js'

function Readout({x,y,w=172,h=88,label,value,sub,col=C.n,onClick,selected=false,size=20}) {
  return <g transform={`translate(${x},${y})`} {...press(onClick,label)}>
    <rect className="lg-hit" x={-w/2} y={-h/2} width={w} height={h} rx={10} fill="#101d2a" stroke={selected?col:'#395067'} strokeWidth={selected?2:1.4}/>
    <rect x={-w/2+1} y={-h/2+1} width={w-2} height={h-2} rx={10} fill={col} opacity={selected?.102:.026}/>
    <Text x={0} y={-h*.235} mono={false} size={14} color={col}>{label}</Text>
    <Text x={0} y={sub?1:h*.122} size={size} weight={600}>{value}</Text>
    {sub&&<Text x={0} y={h*.253} size={13} color={C.dim}>{sub}</Text>}
  </g>
}

const hex=(n,w)=>formatWord(n,w,16)
const array=n=>Array.from({length:n},(_,i)=>i)

export function Datapath({p,r,onSelect}) {
  const {t}=useLab()
  const {a,b,width:w,op}=p
  const banks=[
    [t('算术单元','Arithmetic'),['ADD','SUB'],p.topology],
    [t('逐位逻辑','Boolean'),['AND','OR','XOR','XNOR','NOT'],'AND · XOR'],
    [t('桶形移位','Barrel shift'),SHIFTS,'SLL · SRA'],
    [t('大小比较','Compare'),['SLT','SLTU'],'SLT · SLTU']
  ]
  const picked=banks.findIndex(v=>v[1].includes(op))
  const branchColor=i=>picked===i?C.high:C.off
  return <Paper w={1000} h={500} label={t('算术逻辑单元','ALU datapath')}>
    {banks.map(([label,ops,sub],i)=>{
      const y=73+i*118
      const active=i===picked
      const f=active?op:ops[0]
      const u=alu(a,b,w,f,p.topology)
      const y2=161+i*60
      const cx=i===0||i===3?619:650
      const col=branchColor(i)
      return <g key={i}>
        <Wire d={`M229 ${y-14}H343 M270 ${y+14}H343`} color={col} width={active?3.2:1.8} under/>
        <Wire d={`M571 ${y}H${cx}V${y2}H703`} color={col} width={active?3.2:1.8}/>
        <g transform={`translate(343 ${y-47})`} {...press(()=>onSelect(f),label+' '+f)}>
          <rect className="lg-hit" width={228} height={94} rx={11} stroke={active?C.high:'#35485c'} strokeWidth={active?2:1.2}
            fill={active?'#113235':'#101b29'}/>
          <Text x={18} y={22} color={active?C.high:C.dim} anchor="start" size={15} weight={550} mono={false}>{label}</Text>
          <Text x={210} y={22} color={active?C.hi:C.dim} anchor="end" size={13}>{f}</Text>
          <Text x={18} y={51} anchor="start" size={21} color={active?C.fg:'#8fa6bb'}>{hex(u.value,w)}</Text>
          <Text x={18} y={76} anchor="start" size={12} color={active?C.high:C.dim} mono={false}>{active?t('展开内部结构','Inspect logic'):sub}</Text>
          <path d="M201 67l7 7-7 7" fill="none" stroke={active?C.high:C.dim} strokeWidth="1.8" strokeLinejoin="round"/>
        </g>
      </g>
    })}
    <Wire d="M179 158H229 M229 59V413" width={3} color={C.n}/>
    <Wire d="M179 338H270 M270 87V441" width={3} color={C.p}/>
    {banks.map((_,i)=><g key={i}>
      <Junction x={229} y={59+i*118} color={C.n}/>
      <Junction x={270} y={87+i*118} color={C.p}/>
      <path d={`M323 ${53+i*118}l6 6-6 6 M323 ${81+i*118}l6 6-6 6`}
        stroke={branchColor(i)} fill="none" strokeWidth="2"/>
    </g>)}
    <Readout x={97} y={158} w={164} h={108} label={t('操作数 A','Operand A')} value={hex(a,w)} sub={String(a)} col={C.n}/>
    <Readout x={97} y={338} w={164} h={108} label={t('操作数 B','Operand B')} value={hex(b,w)} sub={String(b)} col={C.p}/>
    <path d="M703 110L782 160V342L703 392Z" fill="#122a37" stroke="#6489a7" strokeWidth={2} strokeLinejoin="round"/>
    {array(4).map(i=><circle key={i} cx={715} cy={161+i*60} r={4.5} fill={branchColor(i)}/>)}
    <Text x={748} y={250} size={16}>MUX</Text>
    <Wire d="M744 366V412" color={C.p} width={2}/>
    <Tag x={744} y={431} label={op} tint={C.p} w={82} h={38}/>
    <Wire d="M782 251H823" color={C.high} width={3.7}/>
    <Readout x={905} y={251} w={164} h={128} label={t('结果 Y','Result Y')} value={hex(r.value,w)}
      sub={String(r.value)} col={C.high} selected/>
    <Text x={905} y={348} size={15} color={C.dim}>N {r.flags.N} · Z {r.flags.Z}</Text>
  </Paper>
}

function BitTag({x,y,k,v,selected,active,onClick}) {
  const col=selected?C.fg:active?C.high:v?C.high:'#90a7c1'
  return <g transform={`translate(${x},${y})`} {...press(onClick,k+' = '+v)}>
    <rect className="lg-hit" width={52} height={37} x={-26} y={-18.5} rx={7} fill={v?'#153d40':'#111e2e'}
      stroke={selected?C.fg:active?C.high:v?'#387e79':'#32475e'} strokeWidth={selected?2:1.4}/>
    <Text x={0} y={0} color={col} size={19}>{v}</Text>
  </g>
}

export function BitPlane({p,r,timing,edit,take}) {
  const {t}=useLab()
  const offset=Math.floor(p.probe/8)*8
  const rows=array(8).map(i=>offset+7-i)
  const sub=p.block==='ALU'&&p.op!=='ADD'
  const cla=topologyOf(p)==='CLA'
  const x=i=>150+(offset+7-i)*108
  const hit=(i,k)=>p.critical&&timing.path.some(n=>n.i===i&&n.key===k)
  const field=(y,label)=> <Text x={81} y={y} anchor="end" size={17} color={C.dim}>{label}</Text>
  return <Paper w={1000} h={448} label={t('逐位进位与求和','Bitwise add and carry')}>
    {field(32,'i')}{field(87,'A')}{field(143,sub?'¬B':'B')}{field(226,'P · G')}
    {field(372,'Σ')}{field(421,t('级数','Depth'))}
    {rows.map(i=>{
      const b=r.adder.bits[i]
      const selected=p.probe===i
      const col=selected?C.n:C.dim
      return <g key={i} transform={`translate(${x(i)} 0)`}>
        {selected&&<rect x={-50} y={4} width={100} height={440} rx={12} fill="#558bd81c" stroke="#658fbf" strokeWidth="1.3"/>}
        <Text x={0} y={32} color={col} size={16}>[{i}]</Text>
        <Wire d="M-12 105V190 M12 161V190" color="#3b536c" width={2}/>
        <BitTag x={0} y={87} k={'A'+i} v={b.a} onClick={()=>edit('a',i)}/>
        <BitTag x={0} y={143} k={'B'+i} v={b.b} onClick={()=>edit('b',i)}/>
        <g {...press(()=>take(i),'FA '+i)}>
          <rect className="lg-hit" x={-44} y={190} width={88} height={126} rx={9}
            stroke={hit(i,'cout')?C.path:selected?C.n:'#415a73'} strokeWidth={hit(i,'cout')?2.2:1.3}
            fill={selected?'#1b3449':'#102030'}/>
          <Text x={-14} y={224} size={19} color={hit(i,'p')?C.path:signal(b.p)}>{b.p}</Text>
          <Text x={14} y={224} size={19} color={hit(i,'g')?C.path:signal(b.g)}>{b.g}</Text>
          <Text x={0} y={253} size={13} color={col}>{cla?'CLA':'FA'}{i}</Text>
          <Text x={-24} y={287} size={14} color={signal(b.cout)}>{b.cout}</Text>
          <Text x={24} y={287} size={14} color={signal(b.cin)}>{b.cin}</Text>
          <Text x={0} y={287} size={13} color={C.dim}>{cla?'·':'←'}</Text>
        </g>
        <Wire d="M0 316V352" v={b.sum} critical={hit(i,'sum')}/>
        <BitTag x={0} y={372} k={'Sum'+i} v={b.sum} onClick={()=>take(i)} selected={selected}/>
        <Text x={0} y={421} size={15} color={hit(i,'sum')?C.path:C.dim}>{timing.arrivals[i]}</Text>
        {!cla&&<>
          <Wire d={i===offset+7?'M-44 287H-60':'M-44 287H-64'} critical={hit(i,'cout')} v={b.cout}/>
          <path d="M-52 282L-59 287L-52 292" fill="none" stroke={hit(i,'cout')?C.path:signal(b.cout)} strokeWidth={2}/>
        </>}
      </g>
    })}
    {!cla&&<><Text x={80} y={287} anchor="end" size={16} color={C.n}>C{offset+8}</Text>
      <Wire d="M950 287H967" v={r.adder.bits[offset].cin}/><Text x={984} y={287} size={14} color={C.n}>C{offset}</Text></>}
  </Paper>
}

export function Prefix({p,r,timing,take}){
  const {t}=useLab()
  const rows=r.adder.rows
  const w=p.width
  const pitch=896/w
  const size=Math.min(pitch*.84,49)
  const x=i=>77+pitch*(w-i-.5)
  const spacing=332/(rows.length-1)
  const y=level=>73+spacing*level
  const hot=(i,l)=>p.critical&&timing.path.some(n=>n.i===i&&n.level===l)
  return <Paper w={1000} h={500} label={t('并行前缀网络','Parallel prefix network')}>
    {rows.map((row,l)=><g key={l}>
      <Text x={53} y={y(l)} anchor="end" color={C.dim} size={15}>{l?'×'+2**l:'GP'}</Text>
      {l>0&&row.map((n,i)=>{
        const j=i-2**(l-1)
        const a=hot(i,l)
        return <g key={i}>
          <Wire d={`M${x(i)} ${y(l-1)}V${y(l)}`} color={C.off} width={1.45} critical={a&&hot(i,l-1)}/>
          {j>=0&&<Wire d={`M${x(j)} ${y(l-1)+12}L${x(i)} ${y(l)-12}`}
            color="#466482" width={1.45} critical={a&&hot(j,l-1)}/>}
        </g>
      })}
    </g>)}
    {rows.map((row,l)=>row.map((n,i)=>{
      const col=hot(i,l)?C.p:i===p.probe?C.fg:n.g?C.high:n.p?C.n:C.dim
      return <g key={l+'-'+i} transform={`translate(${x(i)} ${y(l)})`} {...press(()=>take(i),`G:P [${i}:${n.lo}]`)}>
        <title>{`[${i}:${n.lo}] G=${n.g} P=${n.p}`}</title>
        <rect className="lg-hit" x={-size/2} y={-13} width={size} height={26} rx={5}
          fill={n.g?'#154044':n.p?'#16314a':'#101d2a'} stroke={col} strokeWidth={i===p.probe?2:1}/>
        <Text x={0} y={0} color={col} size={Math.min(15,size*.47)}>{n.g}{n.p}</Text>
        {l===0&&<Text x={0} y={-40} color={i===p.probe?C.fg:C.dim} size={14}>{i}</Text>}
        {l===rows.length-1&&<>
          <Wire d="M0 14V35" v={r.adder.bits[i].cout} width={2}/>
          <Text x={0} y={55} color={signal(r.adder.bits[i].cout)} size={15}>{r.adder.bits[i].cout}</Text>
        </>}
      </g>
    }))}
    <Text x={53} y={460} anchor="end" color={C.dim} size={15}>Cout</Text>
  </Paper>
}

export function LogicPlane({p,r,edit,take}){
  const {t}=useLab()
  const mux=p.block==='MUX',inv=!mux&&p.op==='NOT'
  const name=mux?'MUX':inv?'INV':p.op
  const off=Math.floor(p.probe/8)*8
  return <Paper w={1000} h={390} label={t('并行逻辑位片','Parallel logic slices')}>
    {array(8).map(j=>{
      const i=off+7-j
      const a=getBit(p.a,i), b=getBit(p.b,i), q=getBit(r.value,i)
      return <g key={i} transform={`translate(${92+j*116} 0)`}>
        {p.probe===i&&<rect x={-54} y="5" width="108" height="378" rx="12" stroke="#537ba2" fill="#1b344977"/>}
        <Text x={0} y={30} size={15} color={C.dim}>[{i}]</Text>
        <Wire d={inv?'M0 98V141':'M-25 98V119H-16V141'} v={a} width={2.2}/>
        {!inv&&<Wire d="M25 98V119H16V141" v={b} width={2.2}/>}
        {[['a',a],...(!inv?[['b',b]]:[])].map(([k,v],ix)=><g key={k} transform={`translate(${inv?0:ix?24:-24} 77)`} {...press(()=>edit(k,i),k+i)}>
          <rect className="lg-hit" x={-21} y={-19} width={42} height={38} rx={6} stroke={signal(v)} fill="#0e1b2a"/>
          <Text x={0} y={0} size={15} color={signal(v)}>{k.toUpperCase()}{v}</Text>
        </g>)}
        <g transform="translate(0 192) rotate(90) scale(.8)">
          <GateSymbol name={name} value={q} x={0} y={0} selected={i===p.probe} onClick={()=>take(i)}/>
        </g>
        <Wire d="M0 243V302" v={q}/>
        {mux&&<Text x={-19} y={265} size={12} color={C.dim}>S{p.sel}</Text>}
        <BitTag x={0} y={321} k={'Y'+i} v={q} onClick={()=>take(i)}/>
        <Text x={0} y={363} size={13} color={C.dim}>Y{i}</Text>
      </g>
    })}
  </Paper>
}

export function Shifter({p,r,take,edit}) {
  const {t}=useLab()
  const w=p.width,stages=r.shift.stages
  const dx=790/w,dy=324/stages.length
  const x=i=>167+(w-i-.5)*dx
  const y=l=>83+l*dy
  const path=[p.probe]
  for(let j=stages.length-1;j>=0;j--){
    const {take:shift,dist}=stages[j]
    const prev=path[0]
    const src=prev==null?null:prev+(shift?(p.op==='SLL'?-dist:dist):0)
    path.unshift(src==null||src<0||src>=w?p.op==='SRA'?w-1:null:src)
  }
  const rows=[p.a,...stages.map(s=>s.after)]
  return <Paper w={1000} h={466} label={t('桶形移位器','Barrel shifter')}>
    {array(w).map(i=><Text key={i} x={x(i)} y={31} color={C.dim} size={13}>{i}</Text>)}
    {stages.map(({take:shift,dist},j)=><g key={j}>
      {array(w).map(i=>{
        let src=i+(shift?(p.op==='SLL'?-dist:dist):0)
        const out=src<0||src>=w
        if(out&&p.op==='SRA')src=w-1
        const hot=path[j+1]===i
        return <Wire key={i} d={src<0||src>=w?`M${x(i)} ${y(j+1)-28}V${y(j+1)}`:
            `M${x(src)} ${y(j)+13}L${x(i)} ${y(j+1)-13}`}
          color={hot?C.p:shift?'#4b6684':'#33475a'} width={hot?3:1.3}
          dash={out?'4 4':undefined} critical={hot}/>
      })}
      <Tag x={99} y={y(j+1)} label={`2^${j}`} value={+shift} onClick={()=>edit('b',j)} w={100} h={36}/>
    </g>)}
    <Text x={99} y={y(0)} size={17} color={C.n}>{t('输入 A','Input A')}</Text>
    {rows.map((word,l)=>array(w).map(i=><g key={l+'-'+i}
      transform={`translate(${x(i)} ${y(l)})`} {...press(()=>l===0?edit('a',i):take(i,l-1),`s${l}[${i}]`)}>
      <rect className="lg-hit" x={-Math.min(23,dx*.43)} y={-16} width={Math.min(46,dx*.86)} height={32}
        rx={5} fill={path[l]===i?'#523826':getBit(word,i)?'#17403f':'#182536'}
        stroke={path[l]===i?C.p:getBit(word,i)?'#305d61':'#34485f'}/>
      <Text x={0} y={0} size={15} color={path[l]===i?C.p:signal(getBit(word,i))}>{getBit(word,i)}</Text>
    </g>))}
    <Text x={562} y={451} size={14} color={C.dim} mono={false}>
      {t('点击左侧选择位，点击任一中间结果查看对应的多路选择器。','Toggle a select bit on the left or inspect an intermediate mux by choosing a result bit.')}
    </Text>
  </Paper>
}

export function Converter({p,r,edit,change}){
  const {t}=useLab()
  const enc=p.block==='ENC'
  const side=enc?-1:1
  return <Paper w={960} h={494} label={t('编解码通路','Codec')}>
    <rect x="358" y="46" width="244" height="400" rx="16" fill="#112132" stroke="#4a657e" strokeWidth="1.6"/>
    <Text x={480} y={190} mono={false} size={20} color={C.fg}>{enc?t('优先编码器','Priority encoder'):t('译码器','Decoder')}</Text>
    <Text x={480} y={233} size={33} color={C.n}>{enc?'8 → 3':'3 → 8'}</Text>
    <Text x={480} y={280} size={15} color={C.dim}>{enc?'D7 > … > D0':'Y = EN · (1 ≪ A)'}</Text>
    {array(8).map(j=>{
      const i=7-j
      const v=getBit(enc?p.a:r.value,i)
      const active=enc?r.valid&&r.value===i:v
      const y=67+j*51
      return <g key={i}>
        <Wire d={`M${480+side*122} ${y}h${side*157}`} v={v} critical={!!active} width={active?3:2}/>
        <Tag x={480+side*337} y={y} label={(enc?'D':'Y')+i} value={v} tint={active?C.p:undefined} w={116}
          onClick={enc?()=>edit('a',i):()=>change({a:i,enable:1})}/>
      </g>
    })}
    {array(3).map(j=>{
      const i=2-j
      const v=getBit(enc?r.value:p.a,i)
      const y=140+j*71
      return <g key={i}>
        <Wire d={`M${480-side*122} ${y}h${-side*157}`} v={v}/>
        <Tag x={480-side*337} y={y} label={(enc?'Y':'A')+i} value={v} w={116} onClick={enc?null:()=>edit('a',i)}/>
      </g>
    })}
    <Wire d={`M${480-side*122} 353h${-side*157}`} v={enc?r.valid:p.enable}/>
    <Tag x={480-side*337} y={353} w={116} label={enc?'VALID':'EN'} value={enc?r.valid:p.enable}
      onClick={enc?null:()=>change({enable:1-p.enable})}/>
    <Text x={480} y={353} size={17} color={C.p}>{enc?r.valid?'D'+r.value:'∅':'Y'+p.a}</Text>
  </Paper>
}

export function Compare({p,r,edit}){
  const {t}=useLab()
  const w=p.width,dx=832/w,x=i=>100+(w-i-.5)*dx
  const different=Math.max(-1,31-Math.clz32(p.a^p.b))
  return <Paper w={1000} h={420} label={t('逐位比较','Comparator')}>
    {different>=0&&<rect x={x(different)-Math.min(35,dx*.45)} y={45} width={Math.min(70,dx*.9)} height={188}
      fill="#e8ac751d" stroke={C.p} strokeWidth={1.4} rx={6}/>}
    {array(w).map(i=><g key={i}>
      <Text x={x(i)} y={69} size={14} color={i===different?C.p:C.dim}>{i}</Text>
      {['a','b'].map((k,j)=>{
        const v=getBit(p[k],i)
        return <g key={k} transform={`translate(${x(i)} ${125+j*65})`} {...press(()=>edit(k,i),k+i)}>
          <rect className="lg-hit" x={-Math.min(24,dx*.42)} y={-19} width={Math.min(48,dx*.84)} height={38} rx={5}
            fill={v?'#163b3e':'#182536'} stroke={v?'#367a7c':'#364b61'}/>
          <Text x={0} y={0} color={signal(v)} size={19}>{v}</Text>
        </g>
      })}
    </g>)}
    {['A','B'].map((k,j)=><Text key={k} x={54} y={125+j*65} size={19} color={C.n}>{k}</Text>)}
    <Text x={500} y={278} size={17} mono={false} color={C.dim}>{different<0?t('全部相等','All bits match'):
      (different===w-1&&p.signed)?t('符号位不同，负数更小。','Signs differ. The negative number is smaller.'):
        t('由最高的不同位决定大小','The most significant differing bit decides the order')+' · i = '+different}</Text>
    {['lt','eq','gt'].map((k,j)=><Tag key={k} x={276+224*j} y={352} w={185} h={54} size={21}
      label={['A < B','A = B','A > B'][j]} value={r[k]}/>)}
  </Paper>
}

export function Storage({p,r,s,change}) {
  const {t}=useLab()
  const dff=p.block==='DFF',counter=p.block==='CNT'
  const fmt=v=>dff?String(v):hex(v,p.width)
  const write=dff||!!p.enable
  const input=counter?((s.q+(p.dir?-1:1))>>>0)%2**p.width:p.a
  return <Paper w={1000} h={360} label={t('触发与保持','Edge-triggered storage')}>
    <Readout x={115} y={151} h={112} w={184} label={counter?p.dir?'Q − 1':'Q + 1':t('输入 D','Data D')}
      value={fmt(input)} col={C.n} onClick={dff?()=>change({a:1-p.a}):null}/>
    {dff?<Wire d="M207 151H502" v={p.a} width={3.3}/>:<>
      <Wire d="M207 151H254V117H288" color={write?C.high:C.off}/>
      <Wire d="M785 151V33H245V184H288" color={!write?C.high:C.off} width={2.6} under/>
      <path d="M288 80L366 111V192L288 223Z" fill="#142838" stroke="#7597b0" strokeWidth={1.8}/>
      <Text x={302} y={117} color={write?C.high:C.dim} size={15}>1</Text>
      <Text x={302} y={184} color={write?C.dim:C.high} size={15}>0</Text>
      <Text x={327} y={151} color={C.fg} size={15}>MUX</Text>
      <Wire d="M366 151H502" color={C.high}/>
      <Wire d="M327 208V269" v={p.enable}/>
      <Tag x={327} y={290} label="EN" value={p.enable} onClick={()=>change({enable:1-p.enable})}/>
      <Text x={510} y={15} color={C.dim} mono={false} size={14}>{t('保持反馈','Hold feedback')}</Text>
    </>}
    <Text x={430} y={127} size={16} color={C.high}>{fmt(r.next.q)}</Text>
    <rect x="502" y="83" width="216" height="173" rx="14" fill="#132539" stroke={C.n} strokeWidth={1.8}/>
    <Text x={524} y={151} size={18} color={C.n}>D</Text>
    <Text x={695} y={151} size={18} color={C.n}>Q</Text>
    <Text x={610} y={126} size={19}>{dff?'DFF':'REG × '+p.width}</Text>
    <Text x={610} y={185} size={21} color={C.high}>{fmt(s.q)}</Text>
    <path d="M502 208L520 221L502 234" fill="none" stroke={C.n} strokeWidth={2}/>
    <Wire d="M718 151H806" color={C.high} width={3.3}/>
    {!dff&&<Junction x={785} y={151} color={C.high}/>}
    <Readout x={896} y={151} w={180} h={112} label={t('锁存值 Q','Stored Q')} value={fmt(s.q)} col={C.high} selected/>
    <Wire d="M502 221H450V302H554" v={s.clock}/>
    <Tag x={610} y={302} w={112} label="CLK" value={s.clock}/>
    <Text x={695} y={302} size={15} color={C.dim} anchor="start" mono={false}>{t('上升沿采样','Capture on ↑')}</Text>
    {counter&&<Tag x={115} y={290} w={150} h={42} label={p.dir?t('递减','Down'):t('递增','Up')} value={p.dir}
      onClick={()=>change({dir:1-p.dir})}/>}
  </Paper>
}

export function Detector({p,r,s,records}){
  const {t}=useLab()
  const nodes=[126,371,616,861]
  const edges=[
    [0,0,'M94 142C24 39 228 39 158 142',126,49],
    [0,1,'M179 182H314',247,158],
    [1,0,'M424 182H559',492,158],
    [1,1,'M339 142C269 39 473 39 403 142',371,49],
    [2,0,'M594 229C542 331 196 331 147 231',371,322],
    [2,1,'M669 182H804',737,158],
    [3,0,'M838 229C799 304 697 304 641 230',738,301],
    [3,1,'M839 133C760 14 474 14 399 134',617,27]
  ]
  return <Paper w={1000} h={420} label={t('序列检测器','Sequence detector')}>
    {edges.map(([q,a,path,lx,ly])=>{
      const to=FSM_NEXT[q][a]
      const active=s.q===q&&p.a===a
      const col=active?C.p:'#58708c'
      const mark=q===3&&a===1
      const idx=String(q)+a
      return <g key={idx}>
        <defs><marker id={'lg-fsm'+idx} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0 0L6 3L0 6Z" fill={col}/></marker></defs>
        <path d={path} fill="none" stroke={col} strokeWidth={active?3.6:2} markerEnd={`url(#lg-fsm${idx})`}>
          <title>{'S'+q+' → S'+to}</title>
        </path>
        <Text x={lx} y={ly} size={17} color={active?C.p:mark?C.high:C.dim}>{a}/{mark?1:0}</Text>
      </g>
    })}
    {nodes.map((x,i)=><g key={i}>
      <circle cx={x} cy={182} r="51" stroke={i===s.q?C.high:i===r.next.q?C.p:'#526e88'} strokeWidth={i===s.q?3:1.7}
        fill={i===s.q?'#154343':'#142538'}/>
      <Text x={x} y={165} size={14} color={i===s.q?C.high:C.dim}>S{i}</Text>
      <Text x={x} y={195} size={21}>{FSM_NAMES[i]}</Text>
    </g>)}
    <Text x={53} y={382} anchor="start" color={C.dim} mono={false} size={16}>{t('已采样','Sampled')}</Text>
    {records.filter(s=>s.CLK&&s.edge).slice(-20).map((v,i)=><g key={v.n}>
      <rect x={154+i*37} y={363} width={32} height={38} rx={5} fill={v.MATCH?'#145c57':'#172536'}/>
      <Text x={170+i*37} y={382} size={17} color={v.MATCH?C.high:C.fg}>{v.A}</Text>
    </g>)}
  </Paper>
}

