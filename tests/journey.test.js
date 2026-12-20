import {test} from 'node:test';import assert from 'node:assert/strict';
import {journey,binary,dumpTrace,number32} from '../src/journey/trace.js';
test('7 + 5 exact program, encoding, forwarding and retirement',()=>{
 const m=journey(7,5);assert.equal(m.verified,true);
 assert.deepEqual(m.cpu.program.map(x=>x.word),[0x00700093,0x00500113,0x002081b3]);
 assert.deepEqual(Object.values(m.stages).map(x=>x.cycle),[3,4,5,6,7]);
 assert.deepEqual(m.stages.EX.forwards.map(x=>[x.from,x.value]),[['WB',7],['MEM',5]]);
 assert.deepEqual(m.cpu.trace.map(x=>x.registers[3]),[0,0,0,0,0,0,12]);
 assert.deepEqual(m.alu.bits.slice(0,4).map(x=>[x.sum,x.cout]),[[0,1],[0,1],[1,1],[1,0]]);
 assert.equal(dumpTrace(m).waves.at(-1)[8],12);
});
test('Five CMOS networks per bit agree with independent BigInt for signs, wrap and wide immediates',()=>{
 for(const a of [0,-1,0x7fffffff,-2147483648,0xffffffff,4095,32766])for(const b of [5,-2049,1,0,0x80000000]){
  const m=journey(a,b);assert.ok(m.verified);
  const value=Number(BigInt.asUintN(32,BigInt(a)+BigInt(b)));assert.equal(m.cpu.result,value);
  for(let i=0;i<32;i++){const g=m.networks[i].find(x=>x.id==='sum');assert.equal(g.result.output,(value>>>i)&1)}
 }
});
test('UI parsing rejects fractional, empty and out-of-range operands',()=>{
 for(const bad of ['',' ','abc',-2147483649,4294967296,1.2,'0xF','-','1e2'])assert.equal(number32(bad),null);
 assert.equal(number32(' -2147483648 '),-2147483648);assert.equal(binary(-1),'1'.repeat(32))
});
