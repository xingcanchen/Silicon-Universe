import {useState,useRef,useLayoutEffect} from 'react'
import {C,Text,Wire} from './Diagrams.jsx'
import {useLab} from '../shared/ui.jsx'

/** Arbitrary-width digital buses, binary values and Z. One column per sample.
 * The cursor reads stored values and never feeds back into the running model. */
export function Scope({rows,records,compact=false}) {
  const {t}=useLab()
  const ref=useRef()
  const [width,setWidth]=useState(830)
  const [cursor,setCursor]=useState(null)
  useLayoutEffect(()=>{
    const ro=new ResizeObserver(([e])=>setWidth(Math.max(280,e.contentRect.width)))
    ro.observe(ref.current)
    return ()=>ro.disconnect()
  },[])
  const h=compact?32:Math.max(46,Math.min(68,346/rows.length))
  const l=compact?96:118, top=compact?25:34, right=12
  const hasBus=rows.some(r=>r.bus)
  const chunk=hasBus?Math.max(68,...rows.filter(r=>r.bus).map(r=>r.digits*8+26||70)):compact?34:49
  const n=Math.max(2,Math.min(compact?24:18,Math.floor((width-l-right)/chunk)))
  const dx=(width-l-right)/n
  const data=records.slice(-n)
  const index=cursor==null?data.length-1:Math.min(cursor,data.length-1)
  const H=top+rows.length*h+5
  const active=data[index]
  return <div ref={ref} className={'lg-scope'+(compact?' lg-tight':'')}>
    <svg width="100%" height={H} viewBox={`0 0 ${width} ${H}`} onPointerLeave={()=>setCursor(null)}
      onPointerMove={e=>setCursor(Math.max(0,Math.floor((e.clientX-e.currentTarget.getBoundingClientRect().left-l)/dx)))}>
      <Text x={4} y={top/2} color={C.dim} size={11} mono={false} anchor="start">{t('采样序号','Sample')}</Text>
      {Array.from({length:n+1},(_,i)=><g key={i}>
        <path d={`M${l+i*dx} ${top}v${h*rows.length}`} stroke="#91aed228"/>
        {i<data.length&&<Text x={l+(i+.5)*dx} y={top/2} color={i===index?C.fg:C.dim} size={11}>{data[i].n}</Text>}
      </g>)}
      {index>=0&&<rect x={l+index*dx} y={0} width={dx} height={H-5} fill="#89b9f4" opacity=".09"/>}
      {rows.map(({key,name,color,bus,fmt},j)=>{
        const y=top+(j+.5)*h
        const high=y-h*.25,low=y+h*.25
        const v=i=>data[i]?.[key]
        const ypos=i=>v(i)===1?high:v(i)===0?low:y
        const format=x=>fmt?fmt(x):String(x)
        const col=color||[C.n,C.p,C.high,'#b4a7de'][j%4]
        const bits=[]
        if(bus){
          for(let i=0;i<data.length;) {
            let end=i+1
            while(end<data.length&&v(i)===v(end)) end++
            const x0=l+i*dx, x1=l+end*dx
            bits.push(<g key={i}>
              <path d={`M${x0} ${y}l5 ${-h*.28}H${x1-5}L${x1} ${y}l-5 ${h*.28}H${x0+5}Z`}
                fill={col} fillOpacity=".07" stroke={col} strokeWidth="1.45" strokeLinejoin="round"/>
              <Text x={(x0+x1)/2} y={y} size={12} color={col}>{format(v(i))}</Text>
            </g>)
            i=end
          }
        } else data.forEach((sample,i)=>{
          const x=l+dx*i, current=ypos(i), z=v(i)==='Z'
          bits.push(<g key={i}>
            <Wire d={`M${x} ${i?ypos(i-1):current}V${current}h${dx}`} color={z?C.p:col} width={1.9} dash={z?'5 4':undefined}/>
            {z&&<Text x={x+dx/2} y={y-8} size={11} color={C.p}>Z</Text>}
          </g>)
        })
        return <g key={key}>
          <path d={`M0 ${y+h/2}H${width-right}`} stroke="#91aed218"/>
          <Text x={4} y={y} anchor="start" color={col} size={12}>{name||key}</Text>
          {active&&<Text x={l-10} y={y} anchor="end" color={C.fg} size={12}>{format(active[key])}</Text>}
          {bits}
        </g>
      })}
    </svg>
  </div>
}

export function LogicPin({label,value,onClick,output=false,title}) {
  const className='lg-pin'+(value===1?' high':value==='Z'?' z':'')+(output?' out':'')
  const contents=<><span>{label}</span><b>{value}</b></>
  return onClick?<button type="button" className={className} aria-label={label+' = '+value} title={title}
    aria-pressed={!!value} onClick={onClick}>{contents}</button>:<div className={className}>{contents}</div>
}

