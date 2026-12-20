// Independent, instruction-at-a-time interpreter. No imports: no shared
// immediate generator, control table, ALU, data access, or pipeline routines.
// Its only input is the machine-code image and initial bytes.
const bits = (word,lsb,count) => Math.floor(word / 2**lsb) % 2**count;
const signed = (n,width = 32) => n >= 2**(width-1) ? n - 2**width : n;

export class Reference {
  constructor(image) {
    this.words = image.program.map(d => d.word >>> 0);
    this.memory = new Uint8Array(image.memory);
    this.view = new DataView(this.memory.buffer);
    this.registers = new Uint32Array(32);
    this.pc = this.retired = 0;
    this.trap = null;
  }
  get done() { return this.pc === 4 * this.words.length || !!this.trap; }
  step() {
    if (this.done) return null;
    const pc = this.pc;
    const stop = (reason, address) => { this.trap = {reason,pc,address}; return null; };
    if (pc % 4 || pc / 4 >= this.words.length) return stop('instruction-access');
    const w = this.words[pc/4];
    const op = bits(w,0,7), f = bits(w,12,3);
    const a = this.registers[bits(w,15,5)], b = this.registers[bits(w,20,5)];
    const imm = signed(bits(w,20,12),12);
    const upper = bits(w,12,20) * 4096;
    let rd = bits(w,7,5), value = 0, next = pc + 4, store = null;
    switch (op) {
      case 0x37: value = upper; break;
      case 0x17: value = pc + upper; break;
      case 0x6f:
        value = next;
        next = pc + signed(bits(w,31,1)*1048576 + bits(w,12,8)*4096 + bits(w,20,1)*2048 + bits(w,21,10)*2,21);
        break;
      case 0x67:
        value = next;
        next = Math.floor((a+imm) / 2)*2;
        break;
      case 0x63: {
        rd = null;
        const cond = [a===b,a!==b,null,null,signed(a)<signed(b),signed(a)>=signed(b),a<b,a>=b];
        if (cond[f]) next = pc + signed(bits(w,31,1)*4096 + bits(w,7,1)*2048 + bits(w,25,6)*32 + bits(w,8,4)*2,13);
        break;
      }
      case 0x13: case 0x33: {
        const rhs = op === 0x13 ? imm >>> 0 : b;
        const alt = bits(w,30,1);
        const pow = 2**(rhs % 32);
        switch (f) {
          case 0: value = op === 0x33 && alt ? a-rhs : a+rhs; break;
          case 1: value = a * pow; break;
          case 2: value = Number(signed(a) < signed(rhs)); break;
          case 3: value = Number(a < rhs); break;
          case 4: value = a ^ rhs; break;
          case 5: value = Math.floor((alt ? signed(a) : a) / pow); break;
          case 6: value = a | rhs; break;
          case 7: value = a & rhs; break;
        }
        break;
      }
      case 0x03: case 0x23: {
        const width = [1,2,4,0,1,2][f];
        const displacement = op === 3 ? imm : signed(bits(w,25,7)*32 + bits(w,7,5),12);
        const addr = (a + displacement) >>> 0;
        if (addr % width) return stop('data-alignment',addr);
        if (addr+width > this.view.byteLength) return stop('data-access',addr);
        if (op === 3) {
          switch (f) {
            case 0: value = this.view.getInt8(addr); break;
            case 1: value = this.view.getInt16(addr,true); break;
            case 2: value = this.view.getInt32(addr,true); break;
            case 4: value = this.view.getUint8(addr); break;
            case 5: value = this.view.getUint16(addr,true); break;
          }
        } else {
          rd = null;
          this.view['setUint' + width*8](addr,b,true);
          store = {address:addr,width,value:b % (2**(width*8))};
        }
        break;
      }
      case 0x0f: rd = null; break;
      case 0x73: return stop(w === 0x73 ? 'ECALL' : 'EBREAK');
      default: throw new Error('Illegal instruction image');
    }
    next >>>= 0;
    if (next % 4) return stop('instruction-alignment',next);
    if (rd) this.registers[rd] = value;
    this.pc = next;
    ++this.retired;
    return {pc,word:w,rd,value:value >>> 0,nextPc:next,store};
  }
  run(limit = 10000) {
    for (let n=0; n < limit && !this.done; ++n) this.step();
    return this;
  }
}

// Compare at retirement boundaries. A pipeline store becomes visible in MEM
// one cycle before retirement, so compare its payload in WB, then the entire
// memory on drain. An in-flight speculative instruction never steps the oracle.
export class Checker {
  constructor(image) {
    this.ref = new Reference(image);
    this.error = null;
    this.verified = false;
  }
  observe(frame,machine) {
    if (this.error || !frame) return;
    const ref = this.ref;
    const fail = field => {this.error = {cycle:frame.cycle,field};};
    const wb = frame.WB;
    if (wb) {
      const gold = ref.step();
      if (!gold || gold.pc !== wb.pc || gold.word !== wb.word || gold.nextPc !== wb.nextPc)
        return fail('PC');
      if (gold.store && (gold.store.address !== wb.address || gold.store.value !== wb.memValue || gold.store.width !== wb.width))
        return fail('STORE');
      if (ref.registers.some((n,i) => n !== machine.registers[i])) return fail('RF');
    }
    if (!frame.done) return;
    if (frame.trap && !ref.done) ref.step();
    if (!ref.done || ref.trap?.reason !== frame.trap?.reason || ref.trap?.pc !== frame.trap?.pc || ref.trap?.address !== frame.trap?.address)
      return fail('TRAP / END');
    if (ref.retired !== machine.retired) return fail('RETIRE');
    if (ref.memory.some((n,i) => n !== machine.memory[i])) return fail('RAM');
    this.verified = true;
  }
}

