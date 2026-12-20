import test from 'node:test'
import assert from 'node:assert/strict'
import {GATES, SIGNALS, solveGate, truthTable, inverterDC, transferCurve} from '../src/logic/cmos.js'
import {physicalCell} from '../src/logic/layout.js'
import {addBits, lookaheadBits, adderTiming, fullAdder, WIDTHS, OPS, alu, signed, unsigned, formatWord,
  parseWord, comparator, mux, decoder, priorityEncoder, evaluate, initialState, halfCycle, barrel} from '../src/logic/digital.js'

const tables = {
  INV:'10', NAND:'1110', NOR:'1000', AND:'0001', OR:'0111',
  XOR:'0110', XNOR:'1001', MUX:'00011011', TG:'Z0Z1'
}
const counts = {INV:2, NAND:4, NOR:4, AND:6, OR:6, XOR:12, XNOR:12, MUX:6, TG:4}
for (const name of GATES) test('CMOS ' + name + ' exhaustive truth table, channel paths, complementary drive',()=>{
  const rows = truthTable(name)
  assert.equal(rows.length,2**SIGNALS[name].length)
  assert.equal(rows.map(r=>r.output).join(''),tables[name])
  for (const row of rows) {
    assert.equal(row.devices.length,counts[name])
    assert.equal(new Set(row.devices.map(d=>d.id)).size,row.devices.length)
    for (const dev of row.devices) {
      assert.ok([0,1].includes(row.nodes[dev.gate]))
      assert.equal(dev.on,row.nodes[dev.gate]===(dev.type==='p'?0:1))
      if (dev.on) assert.equal(row.nodes[dev.drain],row.nodes[dev.source])
      if (dev.active) assert.ok(dev.on)
    }
    for (const stage of row.stages) {
      assert.notEqual(row.nodes[stage.out],'X')
      for (const path of stage.routes) {
        let n=stage.out
        for (const d of path.via) {
          assert.ok(d.active)
          assert.ok(d.drain===n || d.source===n)
          n=d.drain===n?d.source:d.drain
        }
        assert.equal(n,path.source)
        assert.equal(row.nodes[n],row.nodes[stage.out])
      }
    }
    assert.equal(row.nodes.Y,row.output)
    if (name==='TG' || name==='MUX') {
      assert.equal(row.pass,name==='TG'?(row.inputs.S?'A':null):row.inputs.S?'B':'A')
      assert.equal(row.up||row.down,false)
    } else {
      assert.equal(row.up,!row.down)
      assert.equal(+row.up,row.output)
    }
    assert.equal(row.delay===null,row.output==='Z')
  }
})

test('CMOS delay, power, and high impedance boundaries',()=>{
  const inv=solveGate('INV',{A:1})
  assert.ok(Math.abs(inv.delay-Math.LN2*2.8*12.9)<1e-12)
  assert.ok(Math.abs(inv.power-1.2)<1e-12)
  assert.equal(solveGate('INV',{A:0},{frequency:0}).power,0)
  assert.ok(solveGate('INV',{A:1},{load:15}).delay>inv.delay)
  assert.equal(solveGate('NAND',{A:1,B:1}).resistance,2*inv.resistance)
  assert.equal(solveGate('NOR',{A:1,B:1}).resistance,.5*inv.resistance)
  assert.equal(solveGate('TG',{A:1,S:0}).resistance,null)
  assert.equal(solveGate('TG',{A:1,S:0}).power,0)
  assert.throws(()=>solveGate('INV',{A:'Z'}))
  assert.throws(()=>solveGate('XYZ'))
  assert.throws(()=>solveGate('INV',{},{vdd:0}))
  assert.throws(()=>solveGate('INV',{},{load:NaN}))
})

test('Every diffusion and gate terminal reaches its assigned orthogonal bus, no coincident M1 or M2 tracks',()=>{
  for(const gate of GATES){
    const s=solveGate(gate)
    const c=physicalCell(s)
    assert.equal(c.contacts.length,3*s.devices.length)
    const x=c.contacts.map(p=>p.x).sort((a,b)=>a-b)
    const z=c.tracks.map(t=>t.z).sort((a,b)=>a-b)
    for(let i=1;i<x.length;i++)assert.ok(x[i]-x[i-1]>.32)
    for(let i=1;i<z.length;i++)assert.ok(z[i]-z[i-1]>.42)
    for(const dev of s.devices)for(const key of ['gate','source','drain']){
      const pin=c.contacts.find(p=>p.id===dev.id&&p.pin===key)
      assert.equal(pin.net,dev[key])
      const track=c.tracks.find(t=>t.net===pin.net)
      assert.equal(pin.toZ,track.z)
      assert.ok(track.x0<=pin.x&&track.x1>=pin.x)
    }
  }
})

test('DC transfer satisfies mirrored symmetry, monotonicity, slope and DC levels',()=>{
  for (const vdd of [.6,.8,1,1.8,2]) for (const ratio of [.2,.5,1,2,5]) {
    const r=transferCurve(vdd,ratio,128)
    assert.deepEqual(r.data[0],[0,vdd])
    assert.deepEqual(r.data.at(-1),[vdd,0])
    for (let i=1;i<r.data.length;i++) {
      const [vin,vout]=r.data[i]
      assert.ok(vout<=r.data[i-1][1])
      assert.ok(Math.abs(vout+inverterDC(vdd-vin,vdd,1/ratio)-vdd)<1e-9)
    }
    assert.ok(r.vol<r.vil&&r.vil<r.vm&&r.vm<r.vih&&r.vih<r.voh)
    if (ratio===1) {
      assert.ok(Math.abs(r.vm-vdd/2)<1e-8)
      assert.ok(Math.abs(r.nmh-r.nml)<1e-7)
    }
    for (const x of [r.vil,r.vih]) {
      const d=1e-5
      const gain=(inverterDC(x+d,vdd,ratio)-inverterDC(x-d,vdd,ratio))/(2*d)
      assert.ok(Math.abs(gain+1)<1e-4)
    }
  }
  assert.throws(()=>transferCurve(.45))
  assert.throws(()=>inverterDC(2,1))
})

test('Half/full adder all combinations, and 7+5 cross-level realization',()=>{
  for(let i=0;i<8;i++) {
    const a=i&1,b=(i>>1)&1,cin=i>>2
    const f=fullAdder(a,b,cin)
    assert.equal(f.sum+2*f.cout,a+b+cin)
    assert.equal(evaluate({block:'HA',a,b,cin}).value,a+b)
    assert.equal(evaluate({block:'FA',a,b,cin}).value,a+b+cin)
  }
  const out=addBits(7,5)
  assert.equal(out.sum,12)
  for (const r of out.bits) {
    for (const [gate,A,B,key] of [['XOR',r.a,r.b,'p'],['AND',r.a,r.b,'g'],['XOR',r.p,r.cin,'sum'],['AND',r.p,r.cin,'h'],['OR',r.g,r.h,'cout']]) {
      assert.equal(solveGate(gate,{A,B}).output,r[key])
    }
  }
})

test('8-bit addition all 131072 cases vs direct carry, two’s-complement and prefix model',()=>{
  for(let a=0;a<256;a++) for(let b=0;b<256;b++) for(let cin=0;cin<=1;cin++) {
    const r=addBits(a,b,8,cin), c=lookaheadBits(a,b,8,cin)
    const exact=a+b+cin
    const s=(a<128?a:a-256)+(b<128?b:b-256)+cin
    assert.equal(r.sum,exact%256)
    assert.equal(r.carry,+(exact>=256))
    assert.equal(r.overflow,+(s< -128||s>127))
    assert.equal(c.sum,r.sum)
    assert.equal(c.carry,r.carry)
    assert.equal(c.overflow,r.overflow)
    for (let i=0;i<8;i++) {
      assert.equal(c.bits[i].cout,r.bits[i].cout)
      assert.equal(c.bits[i].cin,r.bits[i].cin)
    }
  }
})

test('8/16/32-bit ALU all opcodes vs BigInt, both adder topologies',()=>{
  let seed=10017
  const rnd=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0
  for(const w of WIDTHS) {
    const U=v=>BigInt.asUintN(w,BigInt(v)), S=v=>BigInt.asIntN(w,BigInt(v))
    const edge=[0,1,2,2**(w-1)-1,2**(w-1),2**w-2,2**w-1]
    for(let i=0;i<800;i++) {
      const a=U(i<49?edge[Math.floor(i/7)]:rnd())
      const b=U(i<49?edge[i%7]:rnd())
      const sh=b%BigInt(w)
      const ref={ADD:a+b,SUB:a-b,AND:a&b,OR:a|b,XOR:a^b,XNOR:~(a^b),NOT:~a,
        SLL:a<<sh,SRL:a>>sh,SRA:S(a)>>sh,SLT:+(S(a)<S(b)),SLTU:+(a<b)}
      for(const op of OPS) for(const arch of ['RCA','CLA']){
        const r=alu(Number(a),Number(b),w,op,arch)
        assert.equal(r.value,Number(U(ref[op])))
        assert.equal(r.flags.Z,+(r.value===0))
        assert.equal(r.flags.N,+(S(r.value)<0n))
        if (op==='ADD'||op==='SUB') {
          const exact=op==='ADD'?S(a)+S(b):S(a)-S(b)
          assert.equal(r.flags.V,+(S(exact)!==exact))
          assert.equal(r.flags.C,op==='ADD'?+(ref.ADD!==U(ref.ADD)):+(a>=b))
        }
      }
      for (const isSigned of [false,true]) {
        const x=isSigned?S(a):a,y=isSigned?S(b):b
        assert.equal(comparator(Number(a),Number(b),w,isSigned).value,x===y?2:x>y?4:1)
      }
      assert.equal(mux(Number(a),Number(b),i%2,w), Number(i%2?b:a))
    }
  }
})

test('Prefix rows compose generate/propagate and structural path delays',()=>{
  for (const w of [1,2,3,8,16,31,32]){
    const r=lookaheadBits(0xFEFF0F0F,0x00FF0F0F,w,1)
    for(const [level,row] of r.rows.entries()) for (const n of row) {
      assert.equal(n.lo,Math.max(0,n.i+1-2**level))
      let g=0,p=1
      for(let j=n.lo;j<=n.i;j++) {
        const term=r.bits[j]
        g=term.g|(term.p&g)
        p&=term.p
      }
      assert.equal(n.g,g)
      assert.equal(n.p,p)
    }
    for (const topology of ['RCA','CLA']){
      const t=adderTiming(w,topology)
      assert.equal(t.path.at(-1).delay,t.delay)
      assert.equal(Math.max(...t.arrivals),t.delay)
      assert.ok(t.path.every((v,i)=>!i||v.delay>t.path[i-1].delay))
    }
    if(w>=8) assert.ok(adderTiming(w,'RCA').delay>adderTiming(w,'CLA').delay)
  }
})

test('Priority encoder and enabled decoder, including collisions and empty input',()=>{
  for(let i=0;i<8;i++) {
    assert.equal(decoder(i,0),0)
    assert.equal(decoder(i,1),2**i)
    assert.equal(priorityEncoder(decoder(i)).value,i)
  }
  for(let i=0;i<256;i++){
    const e=priorityEncoder(i)
    assert.equal(e.valid,+(i!==0))
    assert.equal(e.value,i?Math.floor(Math.log2(i)):0)
  }
})

test('Edge-sensitive storage holds between rising edges, counter wraps both ways',()=>{
  let s=initialState()
  const p={block:'DFF',a:1}
  assert.equal(evaluate(p,s).value,0)
  s=halfCycle(p,s)
  assert.deepEqual(s,{q:1,clock:1,cycle:1,match:0})
  p.a=0
  s=halfCycle(p,s)
  assert.equal(s.q,1)
  assert.equal(halfCycle(p,s).q,0)
  for(const width of WIDTHS) {
    let s=initialState()
    const p={block:'REG',width,a:2**width-1,enable:0}
    const tick=()=>{s=halfCycle(p,halfCycle(p,s))}
    tick()
    assert.equal(s.q,0)
    p.enable=1
    tick()
    assert.equal(s.q,p.a)
    p.a=0
    p.enable=0
    tick()
    assert.equal(s.q,2**width-1)
    p.block='CNT'
    tick()
    assert.equal(s.q,2**width-1)
    p.enable=1
    tick()
    assert.equal(s.q,0)
    p.dir=1
    tick()
    assert.equal(s.q,2**width-1)
    assert.equal(s.cycle,6)
  }
})

test('FSM registered hit for every 10-symbol stream incl overlapping 1011011',()=>{
  for(let n=0;n<1024;n++) {
    let s=initialState(), history=''
    for(const symbol of n.toString(2).padStart(10,'0')) {
      const p={block:'FSM',a:+symbol}
      history+=symbol
      s=halfCycle(p,s)
      assert.equal(s.match,+history.endsWith('1011'))
      const lo=halfCycle(p,s)
      assert.equal(lo.q,s.q)
      assert.equal(lo.match,s.match)
      s=lo
    }
  }
})

test('Width and parser boundaries, signed 32-bit and invalid values',()=>{
  assert.equal(parseWord('-0x80',8),128)
  assert.equal(parseWord('0b1011',8),11)
  assert.equal(parseWord('4294967295',32),0xffffffff)
  assert.equal(signed(unsigned(-127,8),8),-127)
  assert.equal(signed(0x80000000,32),-2147483648)
  assert.equal(formatWord(-1,32),'0xFFFFFFFF')
  for(const s of ['','0x','0b21','256','-129','1e3','3.2'])assert.throws(()=>parseWord(s,8))
  assert.throws(()=>barrel(1,1,10,'SLL'))
  assert.throws(()=>addBits(7,5,0))
  assert.throws(()=>addBits(NaN,5))
  assert.throws(()=>fullAdder(1,2,1))
})

