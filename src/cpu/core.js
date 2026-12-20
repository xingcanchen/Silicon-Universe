import {assemble, decode} from './isa.js';

export const stageNames = ['IF','ID','EX','MEM','WB'];
export const latchNames = ['IF/ID','ID/EX','EX/MEM','MEM/WB'];
export const trapReasons = {
  'instruction-access':['指令地址越界','Instruction access fault'],
  'instruction-alignment':['跳转目标未按 4 字节对齐','Unaligned instruction target'],
  'data-access':['数据地址越界','Data access fault'],
  'data-alignment':['数据地址未自然对齐','Unaligned data access'],
  'ECALL':['环境调用','Environment call'],
  'EBREAK':['断点','Breakpoint']
};

function readRegisters(d, registers) {
  if (!d) return null;
  return {...d, a:d.rs1 == null ? 0 : registers[d.rs1], b:d.rs2 == null ? 0 : registers[d.rs2]};
}

function execute(d, mem, wb, forwards) {
  if (!d) return null;
  const op = d.op;
  const operand = (port,rs) => {
    if (!rs) return 0;
    // Prefer the newer EX/MEM producer. A load's value only exists at MEM/WB.
    const producer = mem?.rd === rs && !mem.load ? mem : wb?.rd === rs ? wb : null;
    if (producer) {
      forwards.push({port,rs,from:producer === mem ? 'MEM' : 'WB',value:producer.value,uid:producer.uid});
      return producer.value;
    }
    return d[port];
  };
  const a = operand('a',d.rs1), b = operand('b',d.rs2);
  const {imm,pc} = d;
  const r = d.control.ALUSrc ? imm >>> 0 : b;
  let value = 0, taken = false, target = null, address = null, fault = null;
  switch (op) {
    case 'ADD': case 'ADDI': value = a + r; break;
    case 'SUB': value = a - b; break;
    case 'AND': case 'ANDI': value = a & r; break;
    case 'OR': case 'ORI': value = a | r; break;
    case 'XOR': case 'XORI': value = a ^ r; break;
    case 'SLL': case 'SLLI': value = a << (r & 31); break;
    case 'SRL': case 'SRLI': value = a >>> (r & 31); break;
    case 'SRA': case 'SRAI': value = (a | 0) >> (r & 31); break;
    case 'SLT': case 'SLTI': value = Number((a|0) < (r|0)); break;
    case 'SLTU': case 'SLTIU': value = Number(a < r); break;
    case 'LUI': value = imm; break;
    case 'AUIPC': value = pc + imm; break;
    case 'BEQ': taken = a === b; break;
    case 'BNE': taken = a !== b; break;
    case 'BLT': taken = (a | 0) < (b | 0); break;
    case 'BGE': taken = (a | 0) >= (b | 0); break;
    case 'BLTU': taken = a < b; break;
    case 'BGEU': taken = a >= b; break;
    case 'JAL': case 'JALR': taken = true; value = pc + 4; break;
    case 'LB': case 'LH': case 'LW': case 'LBU': case 'LHU':
    case 'SB': case 'SH': case 'SW':
      address = (a + imm) >>> 0;
      value = address;
      break;
    case 'ECALL': case 'EBREAK': fault = {reason:op,pc,stage:'EX'}; break;
    case 'FENCE': break; // memory is synchronous and strictly in order
    default: throw new Error('Decoder/ALU mismatch: ' + op);
  }
  if (d.branch || d.jump) {
    target = (op === 'JALR' ? (a + imm) & ~1 : pc + imm) >>> 0;
    if (taken && (target & 3)) fault = {reason:'instruction-alignment',pc,address:target,stage:'EX'};
    if (d.branch) value = Number(taken);
  }
  return {...d,a,b,value:value >>> 0,taken,target,address,fault,nextPc:taken ? target : (pc+4) >>> 0};
}

function access(d, memory) {
  if (!d || !d.width) return d;
  const {address,width,pc} = d;
  if (address % width || address + width > memory.length)
    return {...d,fault:{reason:address % width ? 'data-alignment' : 'data-access',pc,address,stage:'MEM'}};
  let raw = 0;
  for (let i = 0; i < width; i++) {
    if (d.store) memory[address+i] = d.b >>> (8*i);
    raw |= memory[address+i] << (8*i);
  }
  const shift = 32 - width*8;
  const result = d.op === 'LB' || d.op === 'LH' ? ((raw << shift) >> shift) : raw;
  return {...d,memValue:raw >>> 0,value:d.load ? result >>> 0 : d.value};
}

// One Machine owns an isolated architectural state. Each tick returns a snapshot
// of stage activity, with register state sampled after the edge. Previously
// returned instructions and frames are never mutated.
export class Machine {
  constructor(image, mode = 'pipeline') {
    if (typeof image === 'string') image = assemble(image);
    if (mode !== 'pipeline' && mode !== 'single') throw new RangeError('Invalid mode');
    this.mode = mode;
    this.program = image.program.map(({word,source,line},i) => ({...decode(word,i*4),source,line}));
    this.registers = new Uint32Array(32);
    this.memory = image.memory.slice();
    this.latches = [null,null,null,null];
    this.held = null;
    this.pc = this.cycle = this.uid = this.retired = 0;
    this.stalls = this.flushes = this.squashed = this.forwards = 0;
    this.done = this.program.length === 0;
    this.trap = null;
    this.last = null;
  }
  fetch() {
    const d = this.program[this.pc >>> 2];
    return d ? {...d,uid:++this.uid} : null;
  }
  retire(wb) {
    if (!wb) return null;
    ++this.retired;
    if (!wb.rd) return null;
    const old = this.registers[wb.rd];
    this.registers[wb.rd] = wb.value;
    return {rd:wb.rd,old,value:wb.value};
  }
  tick() {
    if (this.done) return null;
    const current = this.mode === 'single' ? this.single() : this.pipeline();
    const {MEM} = current;
    this.done = (!!this.trap || this.pc === this.program.length * 4) && !this.latches.some(Boolean);
    this.stalls += Number(!!current.stall);
    this.flushes += Number(!!current.flush);
    this.squashed += current.squashed.length;
    this.forwards += current.forwards.length;
    return this.last = {
      ...current, cycle:++this.cycle, nextPc:this.pc, trap:this.trap, done:this.done,
      registers:Array.from(this.registers), latches:this.latches,
      retired:this.retired, stalls:this.stalls, flushes:this.flushes,
      discarded:this.squashed, forwarded:this.forwards,
      store:MEM?.store && !MEM.fault ? {address:MEM.address,width:MEM.width,value:MEM.memValue} : null
    };
  }
  single() {
    const pc = this.pc, IF = this.fetch();
    const ID = readRegisters(IF,this.registers);
    const EX = execute(ID,null,null,[]);
    const MEM = EX?.fault ? null : access(EX,this.memory);
    const WB = MEM?.fault ? null : MEM;
    this.trap = EX?.fault ?? MEM?.fault ?? (!IF ? {pc,stage:'IF',reason:'instruction-access'} : null);
    if (WB) this.pc = WB.nextPc;
    return {pc,IF,ID,EX,MEM,WB,write:this.retire(WB),stall:null,flush:null,squashed:[],forwards:[]};
  }
  pipeline() {
    const [ifid,idex,exmem,WB] = this.latches;
    const pc = this.pc;
    // Register file uses write-first semantics, so current WB is visible in ID.
    const write = this.retire(WB);
    const MEM = access(exmem,this.memory);
    const forwards = [];
    const EX = MEM?.fault ? idex : execute(idex,exmem,WB,forwards);
    const ID = readRegisters(ifid,this.registers);
    const IF = this.trap ? null : this.held || this.fetch();
    this.held = null;
    let stall = null, flush = null, squashed = [];
    if (MEM?.fault) {
      this.trap = MEM.fault;
      squashed = [EX,ID,IF].filter(Boolean);
      this.latches = [null,null,null,null];
    } else if (EX?.fault) {
      this.trap = EX.fault;
      squashed = [ID,IF].filter(Boolean);
      this.latches = [null,null,null,MEM];
    } else if (EX?.taken) {
      squashed = [ID,IF].filter(Boolean);
      flush = {op:EX.op,pc:EX.pc,target:EX.target,count:squashed.length};
      this.pc = EX.target;
      this.latches = [null,null,EX,MEM];
    } else if (EX?.load && EX.rd && ID && (ID.rs1 === EX.rd || ID.rs2 === EX.rd)) {
      stall = {rs:EX.rd,producer:EX.uid,consumer:ID.uid};
      this.held = IF;
      this.latches = [ifid,null,EX,MEM];
    } else {
      if (IF) this.pc = (pc + 4) >>> 0;
      else if (!this.trap && pc !== this.program.length * 4)
        this.trap = {pc,stage:'IF',reason:'instruction-access'};
      this.latches = [IF,ID,EX,MEM];
    }
    return {pc,IF,ID,EX,MEM,WB,write,stall,flush,squashed,forwards};
  }
  run(limit = 10000) {
    if (!Number.isInteger(limit) || limit < 0 || limit > 1000000) throw new RangeError('Invalid cycle budget');
    for (let n = 0; n < limit && !this.done; ++n) this.tick();
    return this;
  }
}

