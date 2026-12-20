import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble, AsmError, decode, instructions, hex} from '../src/cpu/isa.js';
import {Machine} from '../src/cpu/core.js';

const words = text => assemble(text).program.map(d => d.word);

test('RV32I assembler exactly reproduces an independently compiled LLVM 22.1 .text section', () => {
  // llvmlite.binding Target.from_triple('riscv32-unknown-elf') with -c.
  // Two independent IR routines, using register aliases as reported by LLVM.
  const code = `add a3,a0,a1
    sub a4,a0,a1
    sll a3,a3,a4
    lw a4,0(a2)
    srl a3,a3,a0
    sra a3,a3,a1
    and a3,a3,a0
    xor a3,a3,a1
    or a3,a3,a0
    slt a1,a3,a1
    sltu a0,a3,a0
    lui a3,74565
    addi a3,a3,1656
    add a0,a1,a0
    add a3,a4,a3
    add a0,a0,a3
    sw a0,0(a2)
    ret
    li a3,0
    li a2,0
.LBB1_1:
    lw a4,0(a0)
    addi a3,a3,1
    add a2,a2,a4
    addi a0,a0,4
    bltu a3,a1,.LBB1_1
    mv a0,a2
    ret`;
  const object = '00b506b3 40b50733 00e696b3 00062703 00a6d6b3 40b6d6b3 00a6f6b3 00b6c6b3 00a6e6b3 00b6a5b3 00a6b533 123456b7 67868693 00a58533 00d706b3 00d50533 00a62023 00008067 00000693 00000613 00052703 00168693 00e60633 00450513 feb6e8e3 00060513 00008067'.split(' ').map(x => parseInt(x,16));
  assert.deepEqual(words(code),object);
  // Run the second object function as machine words, with a return to one-past-end.
  const memory = new Uint8Array(4096);
  memory.set([2,0,0,0,4,0,0,0,9,0,0,0,13]);
  const cpu = new Machine({program:object.slice(18).map(word=>({word})),memory});
  cpu.registers[1] = 36;
  cpu.registers[11] = 4;
  cpu.run(200);
  assert.equal(cpu.done,true);
  assert.equal(cpu.trap,null);
  assert.equal(cpu.registers[10],28);
  assert.equal(cpu.memory[0],2);
});

test('Known RV32I instruction encodings, sign-extended fields and immediate split boundaries', () => {
  const vectors = {
    'NOP':0x00000013, 'RET':0x00008067, 'FENCE':0x0ff0000f, 'ECALL':0x00000073, 'EBREAK':0x00100073,
    'ADDI x1,x0,7':0x00700093, 'ADDI x2,x0,5':0x00500113, 'ADD x3,x1,x2':0x002081b3,
    'LUI x1,0x80000':0x800000b7, 'AUIPC x1,0':0x97, 'SLTIU x5,x6,-1':0xfff33293,
    'SW x1,-4(sp)':0xfe112e23, 'LW x1,-4(sp)':0xffc12083,
    'JAL x1,8':0x008000ef, 'J -4':0xffdff06f, 'BEQ x0,x0,8':0x00000463,
    'SRAI x4,x3,31':0x41f1d213
  };
  for (const [code,word] of Object.entries(vectors)) {
    assert.equal(words(code)[0],word,code);
    assert.equal(words(decode(word).text)[0],word,code);
  }
  for (const [name,n] of [['BEQ x1,x2,',13],['JAL x3,',21]]) {
    const lim = 2**(n-1);
    for (const v of [-lim,-lim+2,-2048,-2,0,2,2048,lim-2])
      assert.equal(decode(words(name+v)[0]).imm,v);
  }
});

test('Exactly 40 RV32I mnemonics encoded and disassembled, including canonical FENCE and trap instructions', () => {
  const code = [
    ...'ADD SUB SLL SLT SLTU XOR SRL SRA OR AND'.split(' ').map(op=>op+' x31,x7,x3'),
    ...'ADDI SLTI SLTIU XORI ORI ANDI'.split(' ').map(op=>op+' x31,x7,-2048'),
    ...'SLLI SRLI SRAI'.split(' ').map(op=>op+' x31,x7,31'),
    ...'LB LH LW LBU LHU SB SH SW JALR'.split(' ').map(op=>op+' x31,-8(x7)'),
    ...'BEQ BNE BLT BGE BLTU BGEU'.split(' ').map(op=>op+' x31,x7,-2048'),
    'JAL x31, 64','LUI x31, -1','AUIPC x31, 0xabcde','FENCE','ECALL','EBREAK'
  ];
  assert.equal(instructions.length,40);
  const d = assemble(code.join('\n')).program;
  assert.deepEqual(d.map(x=>x.op).sort(),[...instructions].sort());
  assert.deepEqual(words(d.map(x=>x.text).join('\n')),d.map(x=>x.word));
});

test('Labels resolve after LI expansion, aliases and comments are handled, .data is little-endian', () => {
  const img = assemble(`.data 4
    .word 0x12345678,-1
    .half -1,0x8001
    .byte 2,0b110
    .text
    begin: J end   # forward
    LI fp,0x12345ABC
    NEG t6,x31   // registers
    end: BNEZ x8,begin ; backwards
    RET`);
  assert.equal(img.program[0].imm,16);
  assert.equal(img.program[1].rd,8);
  assert.equal(img.program[4].imm,-16);
  assert.equal(img.program[4].rs2,0);
  assert.deepEqual([...img.memory.slice(4,18)],[120,86,52,18,255,255,255,255,255,255,1,128,2,6]);
  assert.equal(hex(-1),'FFFFFFFF');
});

test('Reject unsupported opcodes, out-of-range immediates, malformed text and labels, with line numbers', () => {
  for (const code of ['MUL x1,x2,x3','LUI x1,1048576','J -1048578','BEQ x1,x2,5','JAL x1,not_found',
    'ADD x1,x2','ADD x1,x2,x32','ADDI x0,x0,0x800','ADDI x1,,x2,3','ADDI x1,x2,3.5',
    'LI x1,4294967296','LI x1,NaN','SRAI x1,x2,32','LW x2,5x1','NOP,','RET x2',
    '.data 4096','.data 3\n.half 1','.data 4095\n.word 3','.data\n.byte -129',
    'fail: NOP\nfail: ADD x1,x2,x3','NOP\n.text\nMUL x1,x1,x1']) {
    assert.throws(()=>assemble(code),e=>e instanceof AsmError && e.line>0,code);
  }
  assert.throws(()=>assemble(''),AsmError);
  for (const w of [0,0xffffffff,0x02000033,0x02001013,0x1067,0x2073]) assert.throws(()=>decode(w),AsmError);
});

