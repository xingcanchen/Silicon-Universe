import {useId} from 'react'
import {solveGate,EQUATIONS,SIGNALS} from './cmos.js'
import './diagrams.css'

export const C = {
  fg:'#e5f0fd',dim:'#8396ac',faint:'#8195ac',p:'#e9b27c',n:'#7cbefb',
  high:'#68dfcf',low:'#758ca8',hi:'#b9f5ed',path:'#f2bc83',off:'#3b4c60',bg:'#0b131e'
}
export const signal = v => v===1 ? C.high : v===0 ? C.low : C.p
const local = (lang,zh,en) => lang==='zh'?zh:en

export function press(fn,title) {
  return fn?{role:'button',tabIndex:0,'aria-label':title,onClick:fn,
    onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.stopPropagation();e.preventDefault();fn()}},
    className:'lg-target'}:{}
}

export function Paper({children,w=1000,h=520,label}) {
  return <svg className="lg-paper" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label={label}>
    {children}
  </svg>
}

export function Text({x,y,children,size=16,color=C.fg,anchor='middle',weight=500,mono=true,...rest}){
  return <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} fontWeight={weight}
    dominantBaseline="central" style={{fontFamily:mono?'var(--mono,monospace)':'var(--sans,sans-serif)'}} {...rest}>{children}</text>
}

export function Tag({x,y,w=90,h=40,label,value,onClick,tint,sub,size=17,aria}) {
  const col=tint||signal(value)
  return <g transform={`translate(${x},${y})`} {...press(onClick,aria||label+' '+value)}>
    <rect className="lg-hit" x={-w/2} y={-h/2} width={w} height={h} rx={h*.21}
      fill="#0f1b2b" stroke={col} strokeOpacity=".72" strokeWidth="1.5"/>
    <Text x={value==null?0:-w*.184} y={0} color={C.fg} size={size}>{label}</Text>
    {value!=null&&<>
      <rect x={w/2-h*.89} y={-h*.37} width={h*.75} height={h*.74} rx={h*.13} fill={col} opacity=".18"/>
      <Text x={w/2-h*.516} y={0} color={value===0?'#b0c2d8':col} size={size} weight={600}>{value}</Text>
    </>}
    {sub&&<Text x={0} y={h/2+19} size={13} color={C.dim} mono={false}>{sub}</Text>}
  </g>
}

export function Wire({d,v,critical=false,width=2.8,color,under=false,dash}){
  return <>
    {under&&<path d={d} stroke={C.bg} strokeWidth={width+6} fill="none"/>}
    {critical&&<path d={d} stroke={C.path} strokeWidth={width+8} opacity=".19" fill="none" strokeLinejoin="round"/>}
    <path d={d} fill="none" stroke={critical?C.path:color||signal(v)} strokeWidth={width}
      strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}/>
  </>
}

export function Junction({x,y,v,critical,color}) {
  return <circle cx={x} cy={y} r="4.6" fill={critical?C.path:color||signal(v)}/>
}

// Input anchors (-64,±20), output (+64,0). Inverters use a single central input.
export function GateSymbol({name,x,y,scale=1,value,onClick,sub,critical=false,selected=false,aria}) {
  const invert=['INV','NOR','NAND','XNOR'].includes(name)
  const xor=['XOR','XNOR'].includes(name)
  const and=['AND','NAND'].includes(name)
  const tri=name==='INV'
  const mux=name==='MUX'
  const shape = tri?'M-45 -42 L35 0 L-45 42 Z'
    : mux?'M-42 -47 L40 -29 L40 29 L-42 47 Z'
    : and?'M-43 -38 H2 A38 38 0 0 1 2 38 H-43 Z'
    :'M-44 -38 Q-20 0 -44 38 C4 38 25 28 42 0 C25 -28 4 -38 -44 -38 Z'
  const col=critical?C.path:selected?C.n:value===1?C.high:'#8ba6c0'
  const pin=tri?-45:and?-43:mux?-42:-34
  const prefix=useId().replaceAll(':','')
  return <g transform={`translate(${x},${y}) scale(${scale})`} {...press(onClick,aria||name)}>
    <defs>
      <linearGradient id={prefix+'fill'} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor={col} stopOpacity=".17"/><stop offset="1" stopColor={col} stopOpacity=".035"/>
      </linearGradient>
    </defs>
    <rect x={-62} y={-46} width={130} height={92} fill="transparent" rx={12}/>
    {critical&&<path d={shape} fill="none" stroke={col} strokeWidth="12" strokeOpacity=".1"/>}
    {(tri?[0]:[-20,20]).map(i=><Wire key={i} d={`M-64 ${i} H${pin}`} color={col}/>)}
    <Wire d={`M${tri?35:40} 0H64`} color={col}/>
    {mux&&<Wire d="M0 38V64" color={col}/>}
    <path d={shape} fill="#101d2b"/>
    <path className="lg-hit" d={shape} fill={`url(#${prefix}fill)`} stroke={col} strokeWidth="2.3" strokeLinejoin="round"/>
    {xor&&<path d="M-53 -38 Q-29 0 -53 38" fill="none" stroke={col} strokeWidth="2.3"/>}
    {invert&&<circle cx={tri?42:48} cy={0} r={6.8} fill={C.bg} stroke={col} strokeWidth="2.3"/>}
    <Text x={tri?-16:-2} y={0} color={col} size={tri?14:15} weight={650}>{name}</Text>
    {sub&&<Text x={0} y={61} size={15} color={critical?C.path:C.fg}>{sub}</Text>}
  </g>
}

export function GateDiagram({name,inputs,lang='zh',onInput}) {
  const r=solveGate(name,inputs)
  const tri=name==='INV'
  const tg=name==='TG'
  const mux=name==='MUX'
  const taps=SIGNALS[name]
  return <Paper label={name+' '+EQUATIONS[name]} w={940} h={460}>
    <Text x={470} y={61} size={25} color={C.fg}>Y = {EQUATIONS[name]}</Text>
    {taps.map(k=>{
      const select=k==='S'
      const y=select?369:tri||tg?214:k==='A'?146:282
      const x=select?470:133
      const d=select?`M470 344V${tg?278:329}`:`M190 ${y}H277V${tri||tg?214:k==='A'?178:250}H355`
      return <g key={k}>
        <Wire d={d} v={r.inputs[k]} width={3.6}/>
        <Tag x={x} y={y} w={114} h={50} label={k} value={r.inputs[k]} onClick={onInput?()=>onInput(k):null}
          size={21} sub={select?local(lang,tg?'使能':'选择',tg?'Enable':'Select'):''}/>
      </g>
    })}
    <Wire d="M585 214H752" v={r.output} width={3.6} dash={r.output==='Z'?'7 7':undefined}/>
    {tg?<g>
      <path d="M355 214H392 M548 214H585" stroke={C.dim} fill="none" strokeWidth={3}/>
      <path d="M392 151L548 214L392 277Z M548 151L392 214L548 277Z" fill={r.pass?'#1c4a4c':'#192634'}
        stroke={r.pass?C.high:C.dim} strokeLinejoin="round" strokeWidth={3}/>
      <Wire d="M470 182V143H541" v={r.nodes['S̄']}/>
      <circle cx="470" cy="179" r="8" fill={C.bg} stroke={C.dim} strokeWidth="2.5"/>
      <Text x={558} y={143} size={18} color={C.fg} anchor="start">S̄ = {r.nodes['S̄']}</Text>
      <Wire d="M470 245V278" v={r.inputs.S}/>
      <Text x={470} y={214} size={21} color={C.fg}>TG</Text>
    </g>:<GateSymbol name={name} x={470} y={214} scale={1.8} value={r.output}/>}
    {mux&&[0,1].map(i=><Text key={i} x={418} y={178+i*72} size={16} color={r.inputs.S===i?C.high:C.dim}>{i}</Text>)}
    <Tag x={809} y={214} w={114} h={50} label="Y" value={r.output} size={21}/>
    {!mux&&!tg&&<Text x={470} y={376} size={17} color={C.dim} mono={false}>
      {local(lang,'点击左侧输入切换电平','Select an input to toggle its level')}</Text>}
  </Paper>
}

function MOS({d,x,y,r,onInput,onDevice,selected,scale=1,lang}) {
  const p=d.type==='p'
  const tint=p?C.p:C.n
  const col=d.active?tint:d.on?'#adbfd2':C.faint
  const canToggle=onInput&&SIGNALS[r.name].includes(d.gate)
  return <g transform={`translate(${x},${y}) scale(${scale})`}>
    <g {...press(onDevice?()=>onDevice(d.id):null,d.id+' '+d.gate)}>
      <title>{d.id+'  '+d.source+' ↔ '+d.drain+'   '+d.gate+' = '+r.nodes[d.gate]}</title>
      <rect className="lg-hit" x={-32} y={-29} width={78} height={58} rx={9}
        fill={selected?'#304256':d.active?tint:'#0f1b2a'} fillOpacity={selected?1:d.active?.09:.5}
        stroke={selected?C.fg:'transparent'} strokeWidth={1.5}/>
      <path d="M0 -30V-16H-12V16H0V30 M-19 -18V18" stroke={col}
        strokeWidth={d.on?2.7:2.2} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      {p&&<circle cx={-24} cy={0} r={4.7} fill="#0c1420" stroke={col} strokeWidth="2"/>}
      <Text x={10} y={-6} anchor="start" size={15} color={col} weight={600}>{d.id}</Text>
      <Text x={10} y={12} anchor="start" size={11} color={col}>{d.on?'ON':'OFF'}</Text>
    </g>
    <path d={`M${p?-29:-19} 0H-43`} stroke={signal(r.nodes[d.gate])} strokeWidth={2.4}/>
    <Tag x={-70} y={0} w={54} h={29} label={d.gate} value={r.nodes[d.gate]}
      onClick={canToggle?()=>onInput(d.gate):null} size={14} aria={local(lang,'翻转 ','Toggle ')+d.gate}/>
  </g>
}

// Each plate is one complementary subcircuit. Distinct plates share nets by
// name, including the complement generators of XOR, XNOR and transmission gates.
function Rails({stage,r,x,y,w,h,onInput,onDevice,selected,lang}) {
  const half=h/2
  const cy=y+half
  const compact=h<317
  const hasTwo=stage.branches.some(b=>b.chain.length===2)
  const scale=compact?.89:hasTwo?1.04:1.28
  const busL=x+26,busR=x+w-26
  const drawSide=type=>{
    const p=type==='p', dir=p?1:-1
    const branches=stage.branches.filter(b=>b.type===type)
    const col=p?C.p:C.n
    const railY=p?y+32:y+h-32
    const dist=Math.abs(cy-railY)
    const xs=branches.map((_,i)=>x+(branches.length===1?w*.51:w*(.318+i*.385)))
    const powered=branches.some(b=>b.chain[0].active)
    return <g>
      <Wire d={`M${busL} ${railY}H${busR}`} color={powered?col:C.off} width={powered?3:2}/>
      <Text x={busL} y={railY-dir*14} size={compact?12:14} color={col} anchor="start">{p?'VDD':'GND'}</Text>
      {!compact&&<Text x={busR} y={railY-dir*14} size={13} anchor="end" color={powered?col:C.dim} mono={false}>
        {local(lang,p?'上拉网络':'下拉网络',p?'Pull-up':'Pull-down')}</Text>}
      {branches.map((branch,i)=>{
        const bx=xs[i], chain=branch.chain
        const pitch=dist/chain.length
        return <g key={i}>
          {chain.map((d,j)=>{
            const by=railY+dir*pitch*(j+.5)
            const color=d.active?col:d.on?'#8ca0b7':C.off
            return <g key={d.id}>
              <Wire color={color} width={d.active?3.5:2}
                d={`M${bx} ${by-dir*30*scale}V${railY+dir*pitch*j} M${bx} ${by+dir*30*scale}V${railY+dir*pitch*(j+1)}`}/>
              <MOS {...{r,d,lang,onInput,onDevice,scale}} x={bx} y={by} selected={selected===d.id}/>
            </g>
          })}
          <Junction x={bx} y={railY} color={chain[0].active?col:C.off}/>
        </g>
      })}
    </g>
  }
  const busLow=Math.min(...['p','n'].map(k=>stage.branches.filter(b=>b.type===k).length===1?.51:.318))
  const branches=stage.branches.some((b,i,list)=>list.some((v,j)=>i!==j&&v.type===b.type))
  const pin=w<300?60:74
  return <g>
    {drawSide('p')}{drawSide('n')}
    <Wire d={`M${x+busLow*w} ${cy}H${x+w-pin-12}`} v={r.nodes[stage.out]} width={3.1}/>
    {(branches?[.318,.51,.703]:[.51]).filter(pos=>pos!==.51||['p','n'].some(k=>stage.branches.filter(b=>b.type===k).length===1)).map(pos=>
      <Junction key={pos} x={x+pos*w} y={cy} v={r.nodes[stage.out]}/>)}
    <Tag x={x+w-pin/2-12} y={cy} w={pin} h={compact?31:36} label={stage.out} value={r.nodes[stage.out]} size={compact?14:16}/>
  </g>
}

function PassNetwork({stage,r,x,y,w,h,onInput,onDevice,selected,lang}){
  const ports=Array.from(new Set(stage.branches.map(b=>b.start)))
  const center=y+h/2
  const split=x+w*.39, end=x+w*.66
  return <g>
    {ports.map((key,i)=>{
      const cy=ports.length===1?center:center+(i?112:-112)
      const paths=stage.branches.filter(v=>v.start===key)
      return <g key={key}>
        <Wire d={`M${x+97} ${cy}H${split-119}V${cy-66}H${end}`} v={r.inputs[key]}/>
        <Wire d={`M${split} ${cy+66}H${end+52}V${center}H${x+w-96}`}
          v={r.output} dash={r.output==='Z'?'5 5':null}/>
        {paths.map((path,j)=>{
          const d=path.chain[0], bx=j?end:split
          return <g key={j}>
            <Wire d={`M${bx} ${cy-66}V${cy-31} M${bx} ${cy+31}V${cy+66}`}
              color={d.active?d.type==='p'?C.p:C.n:C.off}/>
            <MOS {...{r,d,lang,onInput,onDevice}} x={bx} y={cy} selected={selected===d.id}/>
            <Junction x={bx} y={cy-66} v={r.inputs[key]}/>
            <Junction x={bx} y={cy+66} v={r.output}/>
          </g>
        })}
        <Tag x={x+58} y={cy} w={78} h={38} label={key} value={r.inputs[key]} onClick={onInput?()=>onInput(key):null}/>
      </g>
    })}
    <Tag x={x+w-57} y={center} w={78} h={38} label="Y" value={r.output}/>
  </g>
}

export function SwitchDiagram({name,inputs,result,lang='zh',onInput,onDevice,selected}){
  const r=result||solveGate(name,inputs)
  const aux=r.stages.slice(0,-1)
  const final=r.stages.at(-1)
  const params={r,lang,onInput,onDevice,selected}
  const W=aux.length?984:688
  return <Paper label={local(lang,'晶体管网络 ','Transistor network ')+r.name} w={W} h={508}>
    {aux.length>0&&<>
      <path d="M330 22V486" stroke="#304051" strokeWidth={1.2} strokeDasharray="5 6"/>
      {aux.map((s,i)=><Rails key={s.out} {...params} stage={s} x={2} y={aux.length===1?62:6+i*256}
        w={310} h={aux.length===1?384:240}/>)}
    </>}
    {final.pass?<PassNetwork {...params} stage={final} x={345} y={10} w={630} h={488}/>:
      <Rails {...params} stage={final} x={aux.length?350:30} y={18} w={610} h={472}/>}
  </Paper>
}

export function AdderDiagram({bit,lang='zh',onGate,onInput,half=false,critical=[],selected}){
  const p=bit
  const hit=key=>critical.includes(key)
  const gate=(key,name,x,y,label)=>(
    <GateSymbol name={name} x={x} y={y} value={p[key]} onClick={onGate?()=>onGate(key):null}
      aria={label+' '+name} sub={label+' · '+p[key]} critical={hit(key)} selected={selected===key}/>
  )
  const tag=(key,x,y,label)=>(
    <Tag x={x} y={y} w={90} label={label} value={p[key]} onClick={onInput?()=>onInput(key):null}/>
  )
  return <Paper label={local(lang,half?'半加器':'全加器',half?'Half adder':'Full adder')} w={half?610:1000} h={half?438:490}>
    <Wire d="M112 108H252 M154 108V288H252" v={p.a} critical={hit('a')}/>
    <Wire d="M112 190H200V148H252 M200 190V328H252" v={p.b} critical={hit('b')} under/>
    <Junction x={154} y={108} v={p.a} critical={hit('a')}/>
    <Junction x={200} y={190} v={p.b} critical={hit('b')}/>
    {tag('a',67,108,'A')}{tag('b',67,190,'B')}
    {half?<>
      <Wire d="M380 128H472" v={p.sum} critical={hit('p')}/>
      <Wire d="M380 308H472" v={p.cout} critical={hit('g')}/>
      <Tag x={517} y={128} label="Σ" value={p.sum}/>
      <Tag x={517} y={308} label="C" value={p.cout}/>
    </>:<>
      <Wire d="M380 128H422V90H510 M422 128V231H510" v={p.p} critical={hit('p')}/>
      <Wire d="M380 308H396V391H731" v={p.g} critical={hit('g')}/>
      <Wire d="M112 441H457V130H510 M457 271H510" v={p.cin} critical={hit('cin')} under/>
      <Wire d="M638 251H681V351H731" v={p.h} critical={hit('h')}/>
      <Wire d="M638 110H889" v={p.sum} critical={hit('sum')}/>
      <Wire d="M859 371H889" v={p.cout} critical={hit('cout')}/>
      <Junction x={422} y={128} v={p.p} critical={hit('p')}/>
      <Junction x={457} y={271} v={p.cin} critical={hit('cin')}/>
      {tag('cin',67,441,'Cin')}
      <Tag x={934} y={110} label="Σ" value={p.sum}/>
      <Tag x={934} y={371} w={90} label="Co" value={p.cout}/>
      {gate('sum','XOR',574,110,'Σ')}
      {gate('h','AND',574,251,'H')}
      {gate('cout','OR',795,371,'Co')}
    </>}
    {gate('p','XOR',316,128,half?'Σ':'P')}
    {gate('g','AND',316,308,half?'Co':'G')}
  </Paper>
}


