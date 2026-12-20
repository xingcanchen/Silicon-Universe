// 32-bit little-endian RV32I. The assembler produces words, not host callbacks.
// Only these words drive decode and execution. Numeric B/J offsets are in bytes.
export const DATA_BYTES = 4096;
export const MAX_INSNS = 4096;
export const hex = (n, width = 8) => (n >>> 0).toString(16).toUpperCase().padStart(width, '0');
export const abi = 'zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6'.split(' ');

const specs = new Map();
const byOpcode = new Map();
function group(format, opcode, names, funct7 = null) {
  for (const [i, op] of names.split(' ').entries()) {
    if (op === '-') continue;
    const spec = { op, format, opcode, funct3: names.includes(' ') ? i : null, funct7 };
    if (!byOpcode.has(opcode)) byOpcode.set(opcode, []);
    byOpcode.get(opcode).push(spec);
    specs.set(op, spec);
  }
}
group('R', 0x33, 'ADD SLL SLT SLTU XOR SRL OR AND', 0);
group('R', 0x33, 'SUB - - - - SRA', 32);
group('I', 0x13, 'ADDI - SLTI SLTIU XORI - ORI ANDI');
group('I', 0x13, '- SLLI - - - SRLI', 0);
group('I', 0x13, '- - - - - SRAI', 32);
group('I', 0x03, 'LB LH LW - LBU LHU');
group('S', 0x23, 'SB SH SW');
group('B', 0x63, 'BEQ BNE - - BLT BGE BLTU BGEU');
group('U', 0x37, 'LUI');
group('U', 0x17, 'AUIPC');
group('J', 0x6f, 'JAL');
group('I', 0x67, 'JALR -');
const fixed = new Map([['FENCE', 0x0ff0000f], ['ECALL', 0x73], ['EBREAK', 0x100073]]);
export const instructions = [...specs.keys(), ...fixed.keys()];

export class AsmError extends Error {
  constructor(zh, en, line = 0) {
    super(line ? 'L' + line + ' · ' + en : en);
    this.zh = zh;
    this.en = en;
    this.line = line;
    this.name = 'AsmError';
  }
}
function fail(zh, en) { throw new AsmError(zh, en); }

export function decode(word, pc = 0) {
  word >>>= 0;
  const opcode = word & 127;
  const f3 = (word >>> 12) & 7;
  const f7 = word >>> 25;
  let spec = byOpcode.get(opcode)?.find(s =>
    (s.funct3 == null || s.funct3 === f3) && (s.funct7 == null || s.funct7 === f7));
  if (!spec) {
    const special = [...fixed].find(([, w]) => w === word);
    if (special) spec = { format:'I', op:special[0] };
    else fail('不支持的机器码 0x' + hex(word), 'Unsupported machine word 0x' + hex(word));
  }
  const { op, format } = spec;
  const special = fixed.has(op);
  const load = opcode === 3;
  const store = format === 'S';
  const branch = format === 'B';
  const jump = op === 'JAL' || op === 'JALR';
  // null distinguishes a missing operand from x0.
  const rd = store || branch || special ? null : (word >>> 7) & 31;
  const rs1 = format === 'J' || format === 'U' || special ? null : (word >>> 15) & 31;
  const rs2 = format === 'R' || store || branch ? (word >>> 20) & 31 : null;
  let imm = 0;
  switch (format) {
    case 'I': imm = special ? 0 : spec.funct7 == null ? word >> 20 : (word >>> 20) & 31; break;
    case 'S': imm = ((word >> 25) << 5) | ((word >>> 7) & 31); break;
    case 'B': imm = ((word >> 31) << 12) | ((word << 4) & 0x800) | ((word >>> 20) & 0x7e0) | ((word >>> 7) & 30); break;
    case 'J': imm = ((word >> 31) << 20) | (word & 0xff000) | ((word >>> 9) & 0x800) | ((word >>> 20) & 0x7fe); break;
    case 'U': imm = word & 0xfffff000; break;
  }
  const width = load || store ? (1 << (f3 & 3)) : 0;
  const d = { word, pc:pc >>> 0, op, format, rd, rs1, rs2, imm, width, load, store, branch, jump,
    control: { RegWrite:rd != null, MemRead:load, MemWrite:store, Branch:branch,
      Jump:jump, ALUSrc:(format === 'I' && !special) || store || format === 'U',
      ResultSrc:load ? 'MEM' : jump ? 'PC + 4' : rd == null ? '—' : 'ALU' } };
  return {...d, text:disassemble(d)};
}

export function disassemble({op, rd, rs1, rs2, format, imm, load, store}) {
  if (fixed.has(op)) return op;
  const x = n => 'x' + n;
  const dst = x(rd);
  if (load || store || op === 'JALR') return op + ' ' + (store ? x(rs2) : dst) + ', ' + imm + '(' + x(rs1) + ')';
  if (format === 'U') return op + ' ' + dst + ', 0x' + hex(imm >>> 12, 5);
  if (format === 'B') return op + ' ' + [x(rs1),x(rs2),imm].join(', ');
  if (format === 'J') return op + ' ' + dst + ', ' + imm;
  return op + ' ' + [dst,x(rs1),rs2 == null ? imm : x(rs2)].join(', ');
}

function bounded(n, low, high) {
  if (!Number.isSafeInteger(n) || n < low || n > high)
    fail('数值超出范围 ' + low + '…' + high + ' (' + n + ')', 'Outside ' + low + '…' + high + ' (' + n + ')');
  return n;
}
function num(token) {
  if (!/^[+-]?(?:0x[0-9a-f]+|0b[01]+|[0-9]+)$/i.test(token))
    fail('需要整数，收到 ' + token, 'Expected integer, got ' + token);
  const sign = token[0] === '-' ? -1 : 1;
  return bounded(sign * Number(token.replace(/^[+-]/,'')), -2147483648, 4294967295);
}
function reg(token) {
  const id = token.toLowerCase();
  if (/^x(?:[0-9]|[12][0-9]|3[01])$/.test(id)) return Number(id.slice(1));
  if (id === 'fp') return 8;
  if (abi.includes(id)) return abi.indexOf(id);
  fail('无效寄存器 ' + token, 'Invalid register ' + token);
}
function arity(op, args, n) {
  if (args.length !== n) fail(op + ' 需要 ' + n + ' 个操作数', op + ' expects ' + n + ' operands');
}
function relative(v, n) {
  bounded(v, -(1 << (n-1)), (1 << (n-1))-2);
  if (v % 2) fail('跳转偏移必须是偶数', 'Transfer offset must be even');
  return v;
}

function encode(op, args, pc, labels) {
  if (fixed.has(op)) { arity(op, args, 0); return fixed.get(op); }
  const s = specs.get(op);
  if (!s) fail('不支持指令 ' + op, 'Unsupported instruction ' + op);
  const { opcode, format, funct3, funct7 } = s;
  let word = opcode | (funct3 << 12) | (funct7 << 25);
  const offset = (token, bits) => relative(labels.has(token) ? labels.get(token) - pc : num(token), bits);
  if (format === 'R') {
    arity(op, args, 3);
    word |= (reg(args[0]) << 7) | (reg(args[1]) << 15) | (reg(args[2]) << 20);
  } else if (format === 'U') {
    arity(op, args, 2);
    word |= (reg(args[0]) << 7) | (bounded(num(args[1]), -524288, 1048575) << 12);
  } else if (format === 'J') {
    arity(op, args, 2);
    const imm = offset(args[1],21);
    word |= (reg(args[0]) << 7) | ((imm & 0x100000) << 11) | ((imm & 0x7fe) << 20) | ((imm & 0x800) << 9) | (imm & 0xff000);
  } else if (format === 'B') {
    arity(op, args, 3);
    const imm = offset(args[2],13);
    word |= (reg(args[0]) << 15) | (reg(args[1]) << 20) | ((imm & 0x1000) << 19) | ((imm & 0x7e0) << 20) | ((imm & 30) << 7) | ((imm & 0x800) >>> 4);
  } else {
    if (opcode === 3 || format === 'S' || op === 'JALR') {
      if (args.length === 2) {
        const m = /^([^()]*)\(([^()]+)\)$/.exec(args[1]);
        if (!m) fail('请使用 offset(xN)', 'Use offset(xN)');
        args = [args[0],m[2],m[1] || '0'];
      }
    }
    arity(op, args, 3);
    let imm = num(args[2]);
    if (funct7 != null) bounded(imm,0,31);
    else bounded(imm,-2048,2047);
    word |= reg(args[1]) << 15;
    if (format === 'S') word |= (reg(args[0]) << 20) | ((imm & 31) << 7) | ((imm & 0xfe0) << 20);
    else word |= (reg(args[0]) << 7) | (imm << 20);
  }
  return word >>> 0;
}

export function liLines(rd, value) {
  const n = bounded(value, -2147483648, 4294967295) | 0;
  const lo = (n << 20) >> 20;
  if (n === lo) return ['ADDI ' + rd + ', x0, ' + n];
  const lines = ['LUI ' + rd + ', 0x' + hex((n - lo) >>> 12, 5)];
  if (lo) lines.push('ADDI ' + rd + ', ' + rd + ', ' + lo);
  return lines;
}

function expand(op, args) {
  switch (op) {
    case 'LI':
      arity(op,args,2);
      return liLines(args[0],num(args[1])).map(s => s.split(/[,\s]+/));
    case 'NOP': arity(op,args,0); return [['ADDI','x0','x0','0']];
    case 'MV': arity(op,args,2); return [['ADDI',...args,'0']];
    case 'NOT': arity(op,args,2); return [['XORI',...args,'-1']];
    case 'NEG': arity(op,args,2); return [['SUB',args[0],'x0',args[1]]];
    case 'J': arity(op,args,1); return [['JAL','x0',args[0]]];
    case 'JR': arity(op,args,1); return [['JALR','x0',args[0],'0']];
    case 'RET': arity(op,args,0); return [['JALR','x0','x1','0']];
    case 'JAL': if (args.length === 1) return [['JAL','x1',...args]]; break;
    case 'BEQZ': case 'BNEZ': arity(op,args,2); return [[op.slice(0,3),args[0],'x0',args[1]]];
  }
  return [[op,...args]];
}

function atLine(line, run) {
  try { return run(); }
  catch (e) {
    if (e instanceof AsmError) throw new AsmError(e.zh,e.en,line);
    throw e;
  }
}

export function assemble(source) {
  if (typeof source !== 'string' || source.length > 65536) fail('源码上限 65,536 个字符', 'Source limit is 65,536 characters');
  const pending = [], labels = new Map();
  const memory = new Uint8Array(DATA_BYTES);
  let data = false, cursor = 0;
  source.split(/\r?\n/).forEach((row, i) => atLine(i+1, () => {
    let body = row.replace(/(?:#|;|\/\/).*$/, '').trim();
    if (!body) return;
    const label = /^([A-Za-z_.$][\w.$]*):/.exec(body);
    if (label) {
      if (data) fail('数据段请使用数字地址', 'Use numeric addresses in .data');
      if (labels.has(label[1])) fail('重复标签 ' + label[1], 'Duplicate label ' + label[1]);
      labels.set(label[1],pending.length * 4);
      body = body.slice(label[0].length).trim();
      if (!body) return;
    }
    if (/^,|,$|,\s*,|^\S+?,/.test(body)) fail('操作数之间的逗号有误', 'Invalid comma between operands');
    const [keyword, ...args] = body.replace(/\s*\(\s*/g,'(').replace(/\s*\)/g,')').split(/[\s,]+/);
    const op = keyword.toUpperCase();
    if (op === '.TEXT') { arity(op,args,0); data = false; return; }
    if (op === '.DATA') {
      data = true;
      if (args.length) {
        arity(op,args,1);
        cursor = bounded(num(args[0]),0,DATA_BYTES-1);
      }
      return;
    }
    if (data) {
      const width = new Map([['.BYTE',1],['.HALF',2],['.WORD',4]]).get(op);
      if (!width || args.length === 0) fail('请使用 .byte / .half / .word 或 .text', 'Use .byte / .half / .word or .text');
      if (cursor % width || cursor + width * args.length > DATA_BYTES)
        fail('数据地址未对齐或越界', 'Unaligned or out-of-bounds data');
      for (const arg of args) {
        const n = bounded(num(arg), -(2 ** (width * 8 - 1)), 2 ** (width * 8) - 1);
        for (let k = 0; k < width; k++) memory[cursor++] = (n >>> (k * 8)) & 255;
      }
      return;
    }
    for (const [operation, ...operands] of expand(op,args)) {
      if (pending.length >= MAX_INSNS) fail('程序上限 4096 条指令', 'Program exceeds 4096 instructions');
      pending.push({op:operation,args:operands,pc:pending.length*4,line:i+1,source:body});
    }
  }));
  if (!pending.length) fail('没有可执行指令', 'No executable instructions');
  const program = pending.map(({op,args,pc,line,source}) => atLine(line,() => ({
    ...decode(encode(op,args,pc,labels),pc), source, line
  })));
  return {program,memory,labels};
}

