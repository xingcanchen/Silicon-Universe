/** Fixed-width combinational and edge-triggered digital models. */
export const WIDTHS = [8,16,32]
export const BLOCKS = ['ALU','HA','FA','RCA','CLA','DEC','ENC','MUX','CMP','DFF','REG','CNT','FSM']
export const SEQUENTIAL = ['DFF','REG','CNT','FSM']
export const OPS = ['ADD','SUB','AND','OR','XOR','XNOR','NOT','SLL','SRL','SRA','SLT','SLTU']
export const ARITHMETIC = ['ADD','SUB','SLT','SLTU']
export const SHIFTS = ['SLL','SRL','SRA']

function checkWidth(width) {
  if (!Number.isInteger(width) || width<1 || width>32) throw new RangeError('Width must be 1…32')
}

export function unsigned(v, width=32) {
  checkWidth(width)
  if (!Number.isSafeInteger(v)) throw new RangeError('Expected a safe integer')
  return (v >>> 0) % (2**width)
}

export function signed(v, width=32) {
  const u = unsigned(v,width)
  return u >= 2 ** (width-1) ? u - 2 ** width : u
}

export function parseWord(source, width) {
  const s = String(source).trim()
  if (!/^[+-]?(0x[\da-f]+|0b[01]+|\d+)$/i.test(s)) throw new RangeError('Enter decimal, 0b or 0x')
  const v = (s.startsWith('-')?-1:1) * Number(s.replace(/^[+-]/,''))
  if (!Number.isSafeInteger(v) || v<-(2**(width-1)) || v>=2**width) throw new RangeError('Out of range')
  return unsigned(v,width)
}

export function formatWord(v,width,base=16) {
  if (base===10) return String(unsigned(v,width))
  if (base===-10) return String(signed(v,width))
  const digits = base===16 ? Math.ceil(width/4) : width
  return (base===16 ? '0x' : '0b') + unsigned(v,width).toString(base).toUpperCase().padStart(digits,'0')
}

export function getBit(x,i) {
  return (x>>>i) & 1
}

function bit(v) {
  v = Number(v)
  if (v!==0 && v!==1) throw new RangeError('Expected 0 or 1')
  return v
}

export function fullAdder(a,b,cin=0) {
  a=bit(a)
  b=bit(b)
  cin=bit(cin)
  const p=a^b, g=a&b, h=p&cin
  return {a,b,cin,p,g,h,sum:p^cin,cout:g|h}
}

function result(bits) {
  const top = bits.at(-1)
  return {sum:bits.reduce((v,b)=>v+b.sum*2**b.i,0),carry:top.cout,overflow:top.cin^top.cout,bits}
}

export function addBits(a,b,width=32,cin=0) {
  a=unsigned(a,width)
  b=unsigned(b,width)
  cin=bit(cin)
  const bits = []
  for (let i=0;i<width;i++) {
    const row = fullAdder(getBit(a,i),getBit(b,i),cin)
    bits.push({...row,i})
    cin=row.cout
  }
  return result(bits)
}

/** Parallel prefix lookahead. Each row uses only the preceding row. */
export function lookaheadBits(a,b,width=32,cin=0) {
  a=unsigned(a,width)
  b=unsigned(b,width)
  cin=bit(cin)
  const rows = [Array.from({length:width},(_,i)=>{
    const x=getBit(a,i), y=getBit(b,i)
    return {i,lo:i,g:x&y,p:x^y}
  })]
  for (let span=1;span<width;span*=2) {
    const prev=rows.at(-1)
    rows.push(prev.map((hi,i)=>{
      if (i<span) return hi
      const lo=prev[i-span]
      return {i,lo:lo.lo,g:hi.g|(hi.p&lo.g),p:hi.p&lo.p}
    }))
  }
  const carries=rows.at(-1).map(r=>r.g|(r.p&cin))
  const bits=rows[0].map(({p,g},i)=>{
    const ci=i?carries[i-1]:cin
    return {i,a:getBit(a,i),b:getBit(b,i),p,g,cin:ci,h:p&ci,sum:p^ci,cout:carries[i]}
  })
  return {...result(bits),rows}
}

/**
 * Structural critical path of two adder topologies. The trace names actual
 * logic vertices, retaining AND and OR as distinct operations. Unit delays
 * below are illustrative, independent of the CMOS lab's RC load estimate.
 */
export function adderTiming(width,topology='RCA') {
  checkWidth(width)
  if (topology!=='RCA' && topology!=='CLA') throw new RangeError('Unknown topology')
  const vertices = []
  function gate(key,i,level,cost,parents) {
    const parent = parents.reduce((p,v)=>!p||v.delay>p.delay?v:p,null)
    const v = {key,i,level,cost,delay:cost+(parent?.delay||0),parent}
    vertices.push(v)
    return v
  }
  const pairs=Array.from({length:width},(_,i)=>({
    p:gate('p',i,0,2,[]), g:gate('g',i,0,1,[])
  }))
  let prev=pairs
  let level=0
  if (topology==='CLA') for (let span=1;span<width;span*=2) {
    level++
    prev=prev.map((hi,i)=>{
      if (i<span) return hi
      const lo=prev[i-span]
      const t=gate('tg',i,level,1,[hi.p,lo.g])
      return {p:gate('P',i,level,1,[hi.p,lo.p]),g:gate('G',i,level,1,[t,hi.g])}
    })
  }
  let carry=null
  const outputs=[]
  for (let i=0;i<width;i++) {
    const {p,g}=prev[i]
    const h=gate('h',i,level+1,1,topology==='RCA'&&carry?[p,carry]:[p])
    outputs.push(gate('sum',i,level+2,2,carry?[pairs[i].p,carry]:[pairs[i].p]))
    carry=gate('cout',i,level+1,1,[h,g])
  }
  outputs.push(carry)
  const last=outputs.reduce((best,v)=>v.delay>=best.delay?v:best)
  const path=[]
  for (let v=last;v;v=v.parent) path.unshift({key:v.key,i:v.i,level:v.level,delay:v.delay})
  return {delay:last.delay,path,arrivals:outputs.map(v=>v.delay),gates:vertices.length}
}

export function barrel(a,b,width,op) {
  if (!WIDTHS.includes(width) || !SHIFTS.includes(op)) throw new RangeError('Bad shifter')
  let y=unsigned(a,width)
  const amount=unsigned(b,width)%width
  const stages=[]
  for (let dist=1;dist<width;dist*=2) {
    const take=!!(amount&dist)
    const u=op==='SLL' ? y<<dist : op==='SRL' ? y>>>dist : signed(y,width)>>dist
    const shifted=unsigned(u,width)
    const next=take?shifted:y
    stages.push({dist,take,before:y,shifted,after:next})
    y=next
  }
  return {value:y,amount,stages}
}

export function alu(a,b,width=8,op='ADD',topology='RCA') {
  if (!WIDTHS.includes(width) || !OPS.includes(op)) throw new RangeError('Unknown ALU operation or width')
  a=unsigned(a,width)
  b=unsigned(b,width)
  let value, adder, shift
  if (ARITHMETIC.includes(op)) {
    const subtract=op!=='ADD'
    const add = topology==='CLA' ? lookaheadBits : addBits
    adder=add(a,subtract?unsigned(~b,width):b,width,Number(subtract))
    value=op==='SLTU' ? 1-adder.carry : op==='SLT' ? getBit(adder.sum,width-1)^adder.overflow : adder.sum
  } else if (SHIFTS.includes(op)) {
    shift=barrel(a,b,width,op)
    value=shift.value
  } else {
    const logic={AND:a&b,OR:a|b,XOR:a^b,XNOR:~(a^b),NOT:~a}
    value=unsigned(logic[op],width)
  }
  return {value,a,b,op,width,adder,shift,flags:{
    Z:Number(value===0), N:getBit(value,width-1), C:adder?.carry??null, V:adder?.overflow??null
  }}
}

export function priorityEncoder(value) {
  const u=unsigned(value,8)
  return {value:u?31-Math.clz32(u):0,valid:Number(u!==0)}
}

export function decoder(value,en=1) {
  return bit(en) ? 1<<unsigned(value,3) : 0
}

export function comparator(a,b,width=8,asSigned=false) {
  const read=asSigned?signed:unsigned
  const x=read(a,width),y=read(b,width)
  return {lt:Number(x<y),eq:Number(x===y),gt:Number(x>y),value:Number(x<y)+2*Number(x===y)+4*Number(x>y)}
}

export function mux(a,b,sel,width=8) {
  return unsigned(bit(sel)?b:a,width)
}

export function widths(block,w) {
  const one=[1,1,1]
  switch (block) {
    case 'HA': case 'FA': return [1,1,2]
    case 'DEC': return [3,0,8]
    case 'ENC': return [8,0,3]
    case 'CMP': return [w,w,3]
    case 'DFF': return one
    case 'REG': return [w,0,w]
    case 'CNT': return [0,0,w]
    case 'FSM': return [1,0,2]
    default:return [w,w,w]
  }
}

export function initialState() {
  return {q:0,match:0,clock:0,cycle:0}
}

// Mealy detector for 1011. Retains the longest proper prefix after a match
// so overlapping words (1011011) produce two pulses.
export const FSM_NEXT = [[0,1],[2,1],[0,3],[2,1]]
export const FSM_NAMES = ['∅','1','10','101']

export function nextState(p,s) {
  let q=s.q, match=0
  switch (p.block) {
    case 'DFF': q=bit(p.a); break
    case 'REG': q=unsigned(bit(p.enable)?p.a:s.q,p.width); break
    case 'CNT': q=unsigned(s.q+(bit(p.enable)?(p.dir?-1:1):0),p.width); break
    case 'FSM':
      match=Number(s.q===3 && bit(p.a)===1)
      q=FSM_NEXT[s.q][bit(p.a)]
      break
    default: throw new RangeError('Expected a synchronous block')
  }
  return {q,match}
}

/** Asynchronous reset is an explicit command (initialState). All updates
 * here occur on rising edges. The pattern hit is a registered output. */
export function halfCycle(p,s) {
  const clock=1-bit(s.clock)
  const next=clock && SEQUENTIAL.includes(p.block)? nextState(p,s) : {}
  return {...s,...next,clock,cycle:s.cycle+clock}
}

export function evaluate(p,s=initialState()) {
  const {block,width:w,a,b,cin,sel,enable,op,topology}=p
  switch(block) {
    case 'ALU': return alu(a,b,w,op,topology)
    case 'RCA': case 'CLA': {
      const adder=block==='RCA'?addBits(a,b,w,cin):lookaheadBits(a,b,w,cin)
      return {adder,value:adder.sum,flags:{C:adder.carry,V:adder.overflow,Z:+!adder.sum,N:getBit(adder.sum,w-1)}}
    }
    case 'HA': case 'FA': {
      const adder=addBits(a,b,1,block==='HA'?0:cin)
      return {adder,value:adder.sum+2*adder.carry,flags:{C:adder.carry}}
    }
    case 'ENC': return priorityEncoder(a)
    case 'DEC': return {value:decoder(a,enable)}
    case 'MUX': return {value:mux(a,b,sel,w)}
    case 'CMP': return comparator(a,b,w,p.signed)
    case 'DFF': case 'REG': case 'CNT': case 'FSM':
      return {value:s.q,match:s.match,next:nextState(p,s)}
    default: throw new RangeError('Unknown block ' + block)
  }
}

