/** Experiment controls, clock sequencing and scope capture for chapter 04. */
import {getBit,evaluate,initialState,halfCycle,SEQUENTIAL,BLOCKS,WIDTHS,OPS,widths,unsigned,adderTiming} from './digital.js'
import {solveGate} from './cmos.js'

export const DIGITAL_BASE={
  block:'ALU',width:8,a:7,b:5,cin:0,sel:0,enable:1,dir:0,signed:false,op:'ADD',topology:'RCA',
  pattern:'1011011',feed:true,probe:1,speed:1,critical:true,hex:false
}

export const SIM_PRESETS={
  'dig-add':{feed:false},
  'dig-overflow':{a:127,b:1,feed:false,probe:7},
  'dig-carry':{block:'RCA',width:16,a:65535,b:1,feed:false,probe:15},
  'dig-shift':{op:'SRA',a:0x93,b:2,probe:6},
  'dig-register':{block:'REG',a:0xa5,feed:false,hex:true,probe:0},
  'dig-fsm':{block:'FSM',a:1,probe:0},
  'dig-codec':{block:'ENC',a:0x2a,hex:true,probe:0}
}

export function effective(p) {
  const width=WIDTHS.includes(p.width)?p.width:8
  const block=BLOCKS.includes(p.block)?p.block:'ALU'
  const op=OPS.includes(p.op)?p.op:'ADD'
  const [wa,wb]=widths(block,width)
  const pin=(v,n)=>n&&Number.isSafeInteger(v)?unsigned(v,n):0
  const pattern=/^[01]{1,64}$/.test(p.pattern)?p.pattern:'1011011'
  return {...p,width,block,op,pattern,a:pin(p.a,wa),b:pin(p.b,wb),
    cin:pin(p.cin,1),sel:pin(p.sel,1),enable:pin(p.enable,1),dir:pin(p.dir,1),
    speed:[.25,.5,1,2,4].includes(p.speed)?p.speed:1,topology:p.topology==='CLA'?'CLA':'RCA',
    probe:Math.min(pin(p.probe,5),width-1)}
}

export function startParams(base) {
  const p=effective(base)
  if(p.block==='FSM'&&p.feed)p.a=Number(p.pattern[0])
  return p
}
export function bitWidth(p) {
  return p.block==='HA'||p.block==='FA'?1:p.width
}
export function topologyOf(p){
  return p.block==='ALU'?p.topology:p.block==='CLA'?'CLA':'RCA'
}
export function sample(p,s,n) {
  const r=evaluate(p,s)
  const row={n,CLK:s.clock,cycle:s.cycle,A:p.a,B:p.b,Y:r.value,Cin:p.cin,S:p.sel,EN:p.enable,
    DIR:p.dir,MATCH:s.match,VALID:r.valid,LT:r.lt,EQ:r.eq,GT:r.gt,...r.flags}
  if(r.adder){
    const b=r.adder.bits
    for(const k of ['p','g','cin','h','sum','cout']) row[k]=b.reduce((v,t)=>v+t[k]*2**t.i,0)
  }
  return row
}

export function initialRun(p) {
  const s=initialState()
  return {s,records:[sample(p,s,0)]}
}

export function append(run,p,s=run.s) {
  const row=sample(p,s,run.records.at(-1).n+1)
  row.edge=run.s.clock!==s.clock
  return {s,records:[...run.records.slice(-127),row]}
}

// New stimulus is set up on a falling edge. It cannot retroactively change
// the value already captured on the preceding rising edge.
export function advanceInput(p,cycles) {
  if(!p.feed)return p
  const inc=(v,n)=>unsigned(v+1,n)
  switch(p.block){
    case 'HA': case 'FA': {
      const f=p.block==='FA'
      const v=inc(f?p.a*4+p.b*2+p.cin:p.a*2+p.b,f?3:2)
      return {...p,a:v>>(f?2:1),b:getBit(v,f?1:0),cin:f?v&1:0}
    }
    case 'DEC':return {...p,a:inc(p.a,3)}
    case 'ENC':return {...p,a:((p.a<<1)|(p.a>>>7))&255||1}
    case 'CMP':return {...p,a:inc(p.a,p.width)}
    case 'MUX':return {...p,sel:1-p.sel}
    case 'DFF':return {...p,a:1-p.a}
    case 'REG':return {...p,a:inc(p.a,p.width)}
    case 'CNT':return p
    case 'FSM':return {...p,a:+p.pattern[cycles%p.pattern.length]}
    case 'ALU':if(p.op==='NOT')return {...p,a:inc(p.a,p.width)}
  }
  return {...p,b:inc(p.b,p.width)}
}

export function stepRun(params,run,halves=2){
  let p=params
  for(let i=0;i<halves;i++){
    const s=halfCycle(p,run.s)
    if(!s.clock)p=advanceInput(p,s.cycle)
    run=append(run,p,s)
  }
  return {p,run}
}

export function signalKeys(p) {
  const common={
    ALU:['CLK','A',...(p.op==='NOT'?[]:['B']),'Y','N','Z',...(['ADD','SUB','SLT','SLTU'].includes(p.op)?['C','V']:[])],
    HA:['CLK','A','B','sum','C'], FA:['CLK','A','B','Cin','sum','C'],
    RCA:['CLK','A','B','Cin','Y','C','V'], CLA:['CLK','A','B','Cin','Y','C','V'],
    DEC:['CLK','A','EN','Y'],ENC:['CLK','A','VALID','Y'],MUX:['CLK','A','B','S','Y'],
    CMP:['CLK','A','B','LT','EQ','GT'], DFF:['CLK','A','Y'],REG:['CLK','A','EN','Y'],
    CNT:['CLK','EN','DIR','Y'], FSM:['CLK','A','Y','MATCH']
  }
  return common[p.block]
}

export function inspectBit(p,r,key='p',stageIndex=0) {
  const i=Math.min(p.probe,bitWidth(p)-1)
  if(r.adder) {
    const b=r.adder.bits[i]
    const gates={p:['XOR',b.a,b.b],g:['AND',b.a,b.b],sum:['XOR',b.p,b.cin],h:['AND',b.p,b.cin],cout:['OR',b.g,b.h]}
    const [name,A,B]=gates[key]||gates.p
    return solveGate(name,{A,B})
  }
  if(r.shift){
    const s=r.shift.stages[Math.min(stageIndex,r.shift.stages.length-1)]
    return solveGate('MUX',{A:getBit(s.before,i),B:getBit(s.shifted,i),S:+s.take})
  }
  if(p.block==='MUX')return solveGate('MUX',{A:getBit(p.a,i),B:getBit(p.b,i),S:p.sel})
  if(p.block==='ALU')return solveGate(p.op==='NOT'?'INV':p.op,{A:getBit(p.a,i),B:getBit(p.b,i)})
  return null
}

export function exportRun(p,run) {
  const r=evaluate(p,run.s),u=SEQUENTIAL.includes(p.block)
  const keys=signalKeys(p)
  const bits=r.adder?['p','g','cin','h','sum','cout']:[]
  const probe=Math.min(p.probe,bitWidth(p)-1)
  const waves=[['sample',...keys,...bits.map(k=>k+'_'+probe)],...run.records.map(s=>[s.n,...keys.map(k=>s[k]),...bits.map(k=>getBit(s[k],probe))])]
  let data
  if(r.adder){
    const report=adderTiming(bitWidth(p),topologyOf(p))
    const fields=['i','a','b','cin','p','g','h','sum','cout']
    data=[['block','op','network','A','B','Y','carry','overflow',...fields,'critical_delay_units'],
      ...r.adder.bits.map(b=>[p.block,p.block==='ALU'?p.op:'ADD',p.block==='HA'?'HA':topologyOf(p),p.a,p.b,r.value,
        r.adder.carry,bitWidth(p)>1?r.adder.overflow:'',...fields.map(k=>b[k]),p.block==='HA'?2:report.delay])]
  } else if(r.shift){
    const fields=['dist','take','before','shifted','after']
    data=[['op','width','A','B','amount','Y',...fields],...r.shift.stages.map(s=>[p.op,p.width,p.a,p.b,r.shift.amount,r.value,...fields.map(k=>s[k])])]
  } else {
    data=[['block','function','width','sample','cycle',...keys],
      ...run.records.map(s=>[p.block,p.block==='ALU'?p.op:p.block==='CMP'?(p.signed?'signed':'unsigned'):u?'posedge':'comb',p.width,s.n,s.cycle,...keys.map(k=>s[k])])]
  }
  return {data,waves}
}

