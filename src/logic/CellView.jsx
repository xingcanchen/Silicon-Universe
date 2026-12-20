import {useId} from 'react'
import {C,Paper,Text,Wire,press} from './Diagrams.jsx'
import {physicalCell,netColor,connected} from './layout.js'
import {useLab} from '../shared/ui.jsx'
import {Viewport} from '../gfx/Viewport.jsx'
import {buildCell} from './CellModel.js'

export function CellView({r,selected,onDevice,onInput,layers=2,labels=true,explode=0,cinematic=false,focus=0}) {
  return <Viewport build={buildCell} sceneKey={r.name} state={{r,selected,onDevice,onInput,layers,labels,explode,cinematic,focus}}/>
}

export function Layout({r,selected,onDevice,onInput,layers,labels}) {
  const {t}=useLab()
  const cell=physicalCell(r)
  const dict=Object.fromEntries(r.devices.map(o=>[o.id,o]))
  const linked=connected(r,selected)
  const f=48,W=(cell.width+3.8)*f,H=(cell.depth+1.05)*f
  const pattern=useId().replaceAll(':','')
  return <Paper w={W} h={H} label={t('网络连线版图','Cell connectivity layout')}>
    <defs>
      <pattern id={pattern} width=".17" height=".17" patternUnits="userSpaceOnUse">
        <path d="M0 0L.17 .17" stroke="#bccada" opacity=".065" strokeWidth=".045"/>
      </pattern>
    </defs>
    <g transform={`translate(${W/2},${H/2}) scale(${f})`}>
      <rect x={-cell.width/2} y={-cell.depth/2} width={cell.width} height={cell.depth}
        stroke="#4a6072" strokeWidth=".034" fill="#101c2a" rx=".095"/>
      {[-1,1].map(side=><g key={side}>
        <rect x={-cell.width/2+.17} y={side*cell.rowZ-1.13} width={cell.width-.34} height={2.26}
          stroke={side===1?'#557ea5':'#ab715f'} strokeWidth=".024" strokeDasharray=".11 .08"
          fill={side===1?'#203e5d':'#583c3c'} fillOpacity=".7" rx=".07"/>
        <rect x={-cell.width/2+.17} y={side*cell.rowZ-1.13} width={cell.width-.34} height={2.26}
          fill={`url(#${pattern})`} rx=".07"/>
        <Text x={cell.width/2+.28} y={side*cell.rowZ} size={.28} color={side===1?C.n:C.p} anchor="start">{side===1?'nMOS':'pMOS'}</Text>
      </g>)}
      {cell.devices.map(({id,x,z,side})=>{
        const d=dict[id]
        const color=side===1?C.n:C.p
        return <g key={id} {...press(()=>onDevice(id),id)}>
          <rect className="lg-hit" x={x-1.26} y={z-.89} width={2.52} height={1.78} rx=".09"
            fill={color} fillOpacity={d.active?.22:.055} stroke={selected===id?C.fg:color} strokeWidth={selected===id?.069:.025}/>
          <rect x={x-1.08} y={z-.56} width={2.16} height={1.12} fill={color} fillOpacity={d.on?.73:.29} rx=".02"/>
          <rect x={x-.192} y={z-.80} width={.384} height={1.60} fill={d.on?'#de9281':'#844d4c'} stroke="#ffc7af" strokeWidth=".015"/>
          {labels&&<Text x={x+.56} y={z+side*.737} size={.268} color={selected===id?C.fg:color}>{id}</Text>}
          {labels&&<Text x={x-.56} y={z+side*.737} size={.268} color={C.fg}>{d.gate}</Text>}
        </g>
      })}
      {layers>=1&&cell.contacts.map(pin=>{
        const col=pin.id===selected?'#ffe1a3':'#c29468'
        return <g key={pin.id+pin.pin} {...press(()=>onDevice(pin.id),pin.id+' '+pin.pin)}>
          <Wire d={`M${pin.x} ${pin.z}V${pin.toZ}`} color={col} width={.132}/>
          <rect x={pin.x-.13} y={pin.z-.13} width={.26} height={.26} fill="#44362c" stroke="#f7d9aa" strokeWidth=".025"/>
          <path d={`M${pin.x-.13} ${pin.z-.13}l.26 .26m0 -.26l-.26 .26`} stroke="#f0d0a6" strokeWidth=".025"/>
        </g>
      })}
      {layers===2&&cell.tracks.map(bus=>{
        const {net,z,x0,x1}=bus
        const input=net in r.inputs
        const col=linked.includes(net)?'#f9dc97':netColor(net,r)
        const hasPin=input||net==='Y'||bus.isRail
        const y=net==='Y'
        const x=y?x1+.91:x0-.91
        return <g key={net} {...press(input?()=>onInput(net):null,net)}>
          <Wire d={`M${x0} ${z}H${x1}`} width={bus.isRail?.264:.144} color={col}/>
          {bus.pins.map((pin,i)=><rect key={i} x={pin.x-.094} y={z-.094} width={.188} height={.188}
            fill="#eee1c5" stroke="#34291f" strokeWidth=".033"/>)}
          {hasPin&&<>
            <Wire d={`M${y?x1:x0} ${z}h${y?.32:-.32}`} color={col} width={.055}/>
            <rect x={x-.61} y={z-.201} width={1.22} height={.402} rx={.05} fill="#142336" stroke={col} strokeWidth={.021}/>
            <Text x={x} y={z} color={col} size={.277}>{net}{bus.isRail?'':' '+r.nodes[net]}</Text>
          </>}
        </g>
      })}
    </g>
  </Paper>
}

export function Curve({curve,vin,vout,onChange}) {
  const {t}=useLab()
  const {vdd,vil,vih,vol,voh,vm}=curve
  const x=v=>102+v/vdd*716
  const y=v=>412-v/vdd*354
  const move=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
    onChange(Math.max(0,Math.min(1,(p.x-102)/716)))
  }
  return <svg className="lg-paper lg-curve" viewBox="0 0 900 500" role="img" aria-label="VTC"
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e)}}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e)}}>
    <Text x={58} y={28} color={C.dim} size={15} anchor="start">Vout / V</Text>
    <Text x={818} y={476} color={C.dim} size={15} anchor="end">Vin / V</Text>
    <rect x={102} y={58} width={x(vil)-102} height={354} fill={C.n} opacity=".048"/>
    <rect x={x(vil)} y={58} width={x(vih)-x(vil)} height={354} fill={C.p} opacity=".094"/>
    <rect x={x(vih)} y={58} width={818-x(vih)} height={354} fill={C.high} opacity=".045"/>
    {[0,.2,.4,.6,.8,1].map(f=><g key={f}>
      <path d={`M${x(f*vdd)} 58V412 M102 ${y(f*vdd)}H818`} stroke="#6c93bb45"/>
      <Text x={x(f*vdd)} y={435} color={C.dim} size={14}>{(f*vdd).toFixed(2)}</Text>
      <Text x={88} y={y(f*vdd)} color={C.dim} size={14} anchor="end">{(f*vdd).toFixed(2)}</Text>
    </g>)}
    <path d="M102 412L818 58" fill="none" stroke="#93b3c658" strokeDasharray="5 6"/>
    <path d={`M${x(vil)} 58 V412 M${x(vih)} 58 V412 M102 ${y(voh)} H818 M102 ${y(vol)} H818`}
      stroke={C.p} fill="none" strokeDasharray="4 6" opacity=".65"/>
    <Text x={x(vil)-5} y={35} color={C.n} size={14} anchor="end">VIL {vil.toFixed(3)}</Text>
    <Text x={x(vih)+5} y={35} color={C.high} size={14} anchor="start">VIH {vih.toFixed(3)}</Text>
    <Text x={832} y={y(voh)} color={C.p} size={14} anchor="start">VOH</Text>
    <Text x={832} y={y(vol)} color={C.p} size={14} anchor="start">VOL</Text>
    <path d={curve.data.map(([a,b],i)=>(i?'L':'M')+x(a)+' '+y(b)).join(' ')}
      stroke={C.n} strokeWidth={3} strokeLinejoin="round" fill="none"/>
    {[[vil,voh],[vih,vol],[vm,vm]].map(([a,b])=><circle key={a} cx={x(a)} cy={y(b)} r={4.7} fill={C.p}/>)}
    <Text x={x(vm)+26} y={y(vm)} color={C.p} size={15} anchor="start">VM {vm.toFixed(3)}</Text>
    <path d={`M102 ${y(vout)}H${x(vin)}V412`} stroke={C.high} strokeWidth={1.8} fill="none"/>
    <circle cx={x(vin)} cy={y(vout)} r={13} fill={C.high} opacity=".18"/>
    <circle cx={x(vin)} cy={y(vout)} r={6} fill={C.high} stroke="#fff" strokeWidth={1.6}/>
    <Text x={x(vil/2)} y={376} size={16} color={C.n} mono={false}>{t('低电平','Logic low')}</Text>
    <Text x={x((vih+vdd)/2)} y={102} size={16} color={C.high} mono={false}>{t('高电平','Logic high')}</Text>
    <Text x={460} y={478} size={14} color={C.dim} mono={false}>{t('拖动曲线读取静态工作点','Drag along the curve to probe a DC point')}</Text>
  </svg>
}

