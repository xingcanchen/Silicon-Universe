// Deterministic two-level byte-addressed cache. Counters charge serialized
// modeled cycles, not wall time. Lines contain bytes, not just valid tags.
export const cacheDefaults = Object.freeze({
  size:256, block:16, ways:2, replacement:'LRU', write:'WB',
  memoryLatency:90, l2Latency:8, l2Multiplier:4, seed:0x9e3779b9
});
const pow2 = n => Number.isSafeInteger(n) && n > 0 && (n & (n-1)) === 0;
function valid(test,message) {
  if (!test) throw new RangeError(message);
}
function checkAddress(address,width = 1) {
  valid(Number.isInteger(address) && address >= 0 && address < 2**32,'Address must be uint32');
  valid([1,2,4].includes(width) && address % width === 0,'Width must be 1, 2 or 4 and naturally aligned');
}
export function geometry(size,block,ways) {
  valid(pow2(size) && size >= 4 && size <= 2**20,'Size must be 4 B to 1 MiB, power of two');
  valid(pow2(block) && block >= 4 && block <= Math.min(size,256),'Invalid line size');
  const lines = size / block;
  if (ways === 'full') ways = lines;
  valid(pow2(ways) && ways <= lines,'Invalid associativity');
  const sets = lines / ways, offsetBits = Math.log2(block), indexBits = Math.log2(sets);
  return {size,block,ways,sets,lines,offsetBits,indexBits,tagBits:32-indexBits-offsetBits};
}
export function splitAddress(address, shape) {
  checkAddress(address);
  const number = Math.floor(address / shape.block);
  return {tag:Math.floor(number / shape.sets), index:number % shape.sets,
    offset:address % shape.block, base:number*shape.block};
}
function readBytes(bytes,offset,width) {
  let result = 0;
  if (bytes) for (let k = 0; k < width; k++) result += bytes[offset + k] * (2 ** (k*8));
  return result;
}
function writeBytes(bytes,offset,width,value) {
  for (let k=0; k<width; k++) bytes[offset+k] = value >>> (8*k);
}
function createLevel(name,shape,latency) {
  return {name,...shape,latency,
    rows:Array.from({length:shape.sets},()=>Array(shape.ways).fill(null)),
    hits:0,misses:0,replacements:0,writebacks:0};
}
export function normalizedConfig(options = {}) {
  const c={...cacheDefaults,...options};
  geometry(c.size,c.block,c.ways);
  valid(['LRU','FIFO','Random'].includes(c.replacement),'Invalid replacement policy');
  valid(['WB','WT','WT-NWA'].includes(c.write),'Invalid write policy');
  for (const key of ['memoryLatency','l2Latency']) valid(Number.isInteger(c[key]) && c[key]>0 && c[key]<=1000000,'Invalid latency');
  valid([2,4,8].includes(c.l2Multiplier) && c.size*c.l2Multiplier<=2**20,'Invalid L2 size');
  valid(Number.isInteger(c.seed) && c.seed>=0 && c.seed<2**32,'Seed must be uint32');
  return c;
}

export class CacheHierarchy {
  constructor(options = {}, bytes) {
    const c = this.config = normalizedConfig(options);
    this.seed = c.seed;
    this.l1 = createLevel('L1',geometry(c.size,c.block,c.ways),1);
    const l2Size = c.size*c.l2Multiplier;
    this.l2 = createLevel('L2',geometry(l2Size,c.block,Math.min(4,l2Size/c.block)),c.l2Latency);
    this.ram = new Map();
    if (bytes) {
      if (!(bytes instanceof Uint8Array)) throw new TypeError('Expected RAM bytes');
      for (let base=0;base<bytes.length;base+=c.block) {
        const row=bytes.subarray(base,base+c.block);
        if (row.some(n=>n!==0)) this.ramLine(base).set(row);
      }
    }
    this.ramReads = this.ramWrites = this.clock = this.cycles = this.accesses = 0;
    this.last = null;
  }
  ramLine(base) {
    if (!this.ram.has(base)) this.ram.set(base,new Uint8Array(this.config.block));
    return this.ram.get(base);
  }
  get stats() {
    const {accesses,cycles,l1,l2,ramReads,ramWrites} = this;
    return {accesses,cycles,hits:l1.hits,misses:l1.misses,
      hitRate:accesses ? l1.hits/accesses : 0,
      missRate:accesses ? l1.misses/accesses : 0,
      amat:accesses ? cycles/accesses : 0,
      l2Hits:l2.hits,l2Misses:l2.misses,
      l2HitRate:l2.hits+l2.misses ? l2.hits/(l2.hits+l2.misses) : 0,
      replacements:l1.replacements,writebacks:l1.writebacks,
      l2Replacements:l2.replacements,l2Writebacks:l2.writebacks,
      ramReads,ramWrites};
  }
  victim(row) {
    const empty = row.indexOf(null);
    if (empty!==-1) return empty;
    switch (this.config.replacement) {
      case 'Random':
        this.seed = (Math.imul(1664525,this.seed) + 1013904223) >>> 0;
        return Math.floor(this.seed / 4294967296 * row.length);
      default: {
        const field=this.config.replacement==='LRU' ? 'used' : 'born';
        let pick=0;
        for (let i=1;i<row.length;i++) if(row[i][field]<row[pick][field]) pick=i;
        return pick;
      }
    }
  }
  ramOp(hops,op,base,width) {
    hops.push({node:'RAM',op,base,width,cycles:this.config.memoryLatency});
    if (op==='read') ++this.ramReads;
    else ++this.ramWrites;
    return this.ramLine(base);
  }
  // A dirty eviction carries the complete block. No read-for-ownership is
  // required for that block on an L2 writeback miss.
  probe(level,address,hops,op,incoming=null) {
    const parts = splitAddress(address,level);
    const row = level.rows[parts.index];
    const tick = ++this.clock;
    let way = row.findIndex(line=>line?.tag === parts.tag);
    const event = {node:level.name,op,...parts,way,hit:way!==-1,cycles:level.latency};
    hops.push(event);
    if (way!==-1) {
      ++level.hits;
      row[way].used = tick;
      if (incoming) { row[way].bytes.set(incoming); row[way].dirty=true; }
      return row[way];
    }
    ++level.misses;
    if ((op==='write' || op==='through') && this.config.write==='WT-NWA') {
      event.bypass=true;
      return null;
    }
    way = event.way = this.victim(row);
    const out = row[way];
    if (out) {
      ++level.replacements;
      event.evicted={base:out.base,tag:out.tag,dirty:out.dirty};
      if (out.dirty) {
        ++level.writebacks;
        if (level===this.l1) this.probe(this.l2,out.base,hops,'writeback',out.bytes);
        else this.ramOp(hops,'writeback',out.base,level.block).set(out.bytes);
      }
    }
    const bytes=incoming || (level===this.l1 ? this.probe(this.l2,parts.base,hops,'read').bytes :
      this.ramOp(hops,'read',parts.base,level.block));
    return row[way] = {
      tag:parts.tag,base:parts.base,born:tick,used:tick,dirty:!!incoming,bytes:bytes.slice()
    };
  }
  // Reads and writes are synchronous. WT+WA performs fill then propagation.
  access({address,write=false,value=0,width=4}) {
    checkAddress(address,width);
    valid(typeof write==='boolean','Write flag must be boolean');
    if (write) valid(Number.isInteger(value) && value>=-2147483648 && value<2**32,'Write value must fit 32 bits');
    const parts=splitAddress(address,this.l1), hops=[];
    const line=this.probe(this.l1,address,hops,write?'write':'read');
    const {offset,base}=parts;
    if (write) {
      value = (value >>> 0) % (2 ** (width*8));
      if (line) {
        writeBytes(line.bytes,offset,width,value);
        line.dirty=this.config.write==='WB';
      }
      if (this.config.write!=='WB') {
        const second=this.probe(this.l2,address,hops,'through');
        if (second) writeBytes(second.bytes,offset,width,value);
        writeBytes(this.ramOp(hops,'through',base,width),offset,width,value);
      }
    } else value=readBytes(line.bytes,offset,width);
    const cycles=hops.reduce((sum,event)=>sum+event.cycles,0);
    this.cycles+=cycles;
    return this.last={number:++this.accesses,address,write,width,value,...parts,
      hit:hops[0].hit,way:hops[0].way,evicted:hops[0].evicted,hops,cycles};
  }
  // Non-mutating debug port. Missing levels return null, absent RAM bytes zero.
  peek(address,width=4,level='latest') {
    checkAddress(address,width);
    valid(['latest','L1','L2','RAM'].includes(level),'Invalid level');
    for (const l of [this.l1,this.l2]) {
      if (level!=='latest' && level!==l.name) continue;
      const {index,tag,offset}=splitAddress(address,l);
      const line=l.rows[index].find(x=>x?.tag===tag);
      if (line) return readBytes(line.bytes,offset,width);
      if (level===l.name) return null;
    }
    const {base,offset}=splitAddress(address,this.l1);
    return readBytes(this.ram.get(base),offset,width);
  }
}

