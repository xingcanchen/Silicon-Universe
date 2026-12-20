import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble} from '../src/cpu/isa.js';
import {Machine} from '../src/cpu/core.js';
import {Reference, Checker} from '../src/cpu/reference.js';
import {traceAdd} from '../src/cpu/journey.js';
import {programs} from '../src/cpu/programs.js';

function run(source,mode='pipeline',limit=10000) {
  const image = assemble(source);
  const cpu = new Machine(image,mode), check = new Checker(image), frames = [];
  while (!cpu.done && cpu.cycle<limit) {
    const f = cpu.tick();
    check.observe(f,cpu);
    frames.push(f);
    assert.equal(f.registers[0],0);
    assert.equal(check.error,null);
  }
  assert.equal(cpu.done,true);
  assert.equal(check.verified,true);
  assert.equal(cpu.tick(),null);
  return {cpu,frames,r:cpu.registers,m:new DataView(cpu.memory.buffer)};
}

test('Eight teaching programs match reference at each retirement and expected results in both execution modes', () => {
  const expected = {
    'cpu-load':[11,6,1,0,0,[9,18]],
    'cpu-flush':[10,4,0,1,0,[99]],
    'cpu-sum':[62,36,8,7,32,[31]],
    'cpu-fib':[96,74,0,9,0,[1,1,2,3,5,8,13,21,34,55]],
    'cpu-sort':[168,111,15,19,0,[-3,0,2,5,7,9]],
    'cpu-branch':[13,7,0,1,0,[2]],
    'cpu-matrix':[372,258,8,51,64,[19,22,43,50]],
    'cpu-call':[15,7,0,3,0,[42]]
  };
  for (const {id,source} of programs) {
    const [cycles,retired,stalls,flushes,base,words] = expected[id];
    const p = run(source), s = run(source,'single');
    assert.equal(p.cpu.trap,null,id);
    assert.equal(p.cpu.retired,retired,id);
    assert.equal(p.cpu.cycle,cycles,id);
    assert.equal(p.cpu.stalls,stalls,id);
    assert.equal(p.cpu.flushes,flushes,id);
    assert.equal(s.cpu.cycle,retired,id);
    assert.equal(s.cpu.stalls + s.cpu.flushes + s.cpu.forwards,0);
    assert.deepEqual(p.r,s.r,id);
    assert.deepEqual(p.cpu.memory,s.cpu.memory,id);
    words.forEach((v,i)=>assert.equal(p.m.getInt32(base+4*i,true),v,id));
  }
});

test('The complete journey executes actual ADD and both forwarding paths, including wraparound', () => {
  for (const [a,b] of [[7,5],[-2147483648,-1],[2147483647,1],[4294967295,1],[0,0],[-1,-1],[2048,-2049],[0x7ffff801,0x80000800]]) {
    const x = traceAdd(a,b);
    assert.equal(x.verified,true);
    assert.equal(x.result,Number(BigInt.asUintN(32,BigInt(a)+BigInt(b))));
    assert.equal(x.signed,Number(BigInt.asIntN(32,BigInt(a)+BigInt(b))));
    assert.equal(x.add.word,0x002081b3);
    assert.equal(x.cycles,x.program.length+4);
    assert.equal(x.trace.at(-1).registers[3],x.result);
    const ex = x.trace.at(-3).EX;
    assert.equal(ex.a,a>>>0);
    assert.equal(ex.b,b>>>0);
    assert.equal(ex.value,x.result);
  }
  const {trace} = traceAdd(7,5);
  assert.equal(trace.length,7);
  assert.deepEqual(trace[4].forwards.map(f=>[f.port,f.from,f.value]),[['a','WB',7],['b','MEM',5]]);
  assert.equal(trace[5].registers[3],0);
  assert.equal(trace[6].registers[3],12);
  assert.throws(()=>traceAdd(1.5,1));
  assert.throws(()=>traceAdd(4294967296,1));
});

test('Load-use inserts exactly one bubble, freezes the front end and then bypasses load data', () => {
  const {cpu,frames} = run(programs[0].source);
  const [a,b,c] = frames.slice(3,6);
  assert.equal(a.stall.rs,2);
  assert.equal(a.latches[1],null);
  assert.equal(a.ID.uid,b.ID.uid);
  assert.equal(a.IF.uid,b.IF.uid);
  assert.equal(a.nextPc,a.pc);
  assert.equal(b.EX,null);
  assert.equal(c.EX.value,18);
  assert.equal(c.forwards.length,2);
  assert.equal(cpu.forwards,6);
  const independent = run('LW x0,0(x0)\nADDI x1,x0,3\nLW x5,0(x0)\nADDI x2,x0,5');
  assert.equal(independent.cpu.stalls,0);
});

test('Newer producer wins on simultaneous bypass, load-to-store data and address dependencies stall', () => {
  const a = run('LI x1,2\nADDI x1,x1,3\nADD x2,x1,x1\nADDI x3,x1,-1');
  assert.equal(a.r[2],10);
  assert.equal(a.r[3],4);
  const b = run('.data\n.word 8,42\n.text\nLW x1,0(x0)\nLW x2,4(x0)\nSW x2,0(x1)\nLW x3,0(x0)\nSW x1,4(x3)');
  assert.equal(b.cpu.stalls,2);
  assert.equal(b.m.getUint32(8,true),42);
  assert.equal(b.m.getUint32(12,true),8);
});

test('Taken branch cancels both younger slots, including faults and control transfers', () => {
  const {cpu,frames,r,m} = run(programs[1].source);
  assert.equal(cpu.squashed,2);
  assert.equal(frames[4].flush.count,2);
  assert.deepEqual(frames[4].squashed.map(d=>d.op),['SW','ADDI']);
  assert.equal(r[3],0);
  assert.equal(r[4],12);
  assert.equal(m.getInt32(0,true),99);
  const f = run('J end\nECALL\nJ -1024\nend: ADDI x1,x0,1');
  assert.equal(f.cpu.trap,null);
  assert.equal(f.r[1],1);
});

test('Signed and unsigned arithmetic, bitwise and shift edge cases use 32-bit wrap semantics', () => {
  const {r} = run(`LI x1,0x80000000
  LI x2,0xffffffff
  ADD x0,x1,x2
  ADD x3,x1,x1
  SUB x4,x1,x2
  SLL x5,x2,x2
  SRL x6,x1,x2
  SRA x7,x1,x2
  SLT x8,x1,x2
  SLTU x9,x2,x1
  SLTIU x10,x1,-1
  SLTI x11,x2,0
  SRAI x12,x1,31
  SRLI x13,x1,31
  SLLI x14,x2,16
  ORI x15,x0,-1
  ANDI x16,x2,0x7ff
  XORI x17,x1,-1
  AUIPC x18,0xfffff
  FENCE`);
  assert.deepEqual([...r.slice(0,19)],[0,0x80000000,0xffffffff,0,0x80000001,0x80000000,1,0xffffffff,1,0,1,1,0xffffffff,1,0xffff0000,0xffffffff,2047,0x7fffffff,(18*4-4096)>>>0]);
});

test('Subword access mask, little-endian ordering, sign extension and base + negative offset', () => {
  const {r,m}=run(`LI t0,0x8001ff80
    LI t1,8
    SW t0,-4(t1)
    LB x7,-4(t1)
    LBU x8,-4(t1)
    LH x9,-2(t1)
    LHU x10,-2(t1)
    SB t0,-3(t1)
    SH t0,-2(t1)
    LW x11,-4(t1)`);
  assert.deepEqual([...r.slice(7,12)],[0xffffff80,128,0xffff8001,32769,0xff808080]);
  assert.equal(m.getUint32(4,true),0xff808080);
});

test('Precise stop conditions retain older writes, discard younger operations and respect not-taken alignment', () => {
  for (const mode of ['pipeline','single']) for (const [fault,reason] of [
    ['LW x0,2(x0)','data-alignment'],['SH x1,1(x0)','data-alignment'],
    ['LHU x2,-2(x0)','data-access'],['JAL x3,2','instruction-alignment'],
    ['BEQ x0,x0,2','instruction-alignment'],['ECALL','ECALL'],['EBREAK','EBREAK'],['J 512','instruction-access']
  ]) {
    const {cpu,r,m}=run('LI x1,7\nSW x1,0(x0)\nLI x2,3\n'+fault+'\nSW x0,0(x0)\nADDI x4,x0,1',mode);
    assert.equal(cpu.trap.reason,reason,fault);
    assert.equal(cpu.retired,reason==='instruction-access'?4:3,fault);
    assert.equal(m.getUint32(0,true),7);
    assert.equal(r[2],3);
    assert.equal(r[3]+r[4],0);
  }
  assert.equal(run('BNE x0,x0,2\nNOP').cpu.trap,null);
});

test('Seeded 128-program differential sweep, with forwarding, branches, mixed subwords and all ALU families', () => {
  let seed=0x51c02;
  const next=()=>seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const pick=a=>a[(next()>>>8)%a.length];
  const reg=()=> 'x'+((next()>>>8)%11);
  const rOps='ADD SUB SLL SLT SLTU XOR SRL SRA OR AND'.split(' ');
  const iOps='ADDI SLTI SLTIU XORI ORI ANDI'.split(' ');
  const sOps=['SLLI','SRLI','SRAI'];
  const xOps='BEQ BNE BLT BGE BLTU BGEU'.split(' ');
  const dOps='LB LH LW LBU LHU SB SH SW'.split(' ');
  for(let n=0;n<128;n++) {
    const src=Array.from({length:10},(_,i)=>'LI x'+(i+1)+','+next());
    for(let k=0;k<64;k++) {
      const [d,a,b]=[reg(),reg(),reg()];
      switch ((next()>>>12)%8) {
        case 0: case 1: src.push(pick(rOps)+' '+d+','+a+','+b); break;
        case 2: src.push(pick(iOps)+' '+d+','+a+','+((next()>>>20)-2048)); break;
        case 3: src.push(pick(sOps)+' '+d+','+a+','+(next()>>>27)); break;
        case 4: src.push(pick(xOps)+' '+a+','+b+',8'); break;
        case 5: src.push(pick(['LUI','AUIPC'])+' '+d+','+(next()>>>12)); break;
        default: {
          const op=pick(dOps);
          const size={B:1,H:2,W:4}[op[1]];
          src.push(op+' '+d+','+((next()>>>27)*size)+'(x0)');
        }
      }
    }
    const text=src.join('\n')+'\nNOP';
    const p=run(text), gold=new Reference(assemble(text)).run();
    assert.deepEqual(p.cpu.registers,gold.registers);
    assert.deepEqual(p.cpu.memory,gold.memory);
    assert.equal(p.cpu.trap,null);
    assert.equal(p.cpu.retired,gold.retired);
  }
});

test('Cycle budget stops infinite loops; checker detects corrupted model state', () => {
  const img=assemble('LI x1,3\nforever: J forever');
  const cpu=new Machine(img).run(35);
  assert.equal(cpu.cycle,35);
  assert.equal(cpu.done,false);
  assert.equal(cpu.registers[1],3);
  const c=new Machine(img), checker=new Checker(img);
  while(!c.retired) c.tick();
  c.registers[1]=4;
  checker.observe(c.last,c);
  assert.equal(checker.error.field,'RF');
});


