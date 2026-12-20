import {CacheHierarchy} from './cache.js';

// The address trace and initial bytes are immutable inputs. Manual operations
// are logged, but do not consume entries from the selected preset.
export class MemoryRun {
  constructor(config,trace) {
    this.config=config;
    this.trace=trace;
    this.cache=new CacheHierarchy(config,trace.bytes);
    this.index=0;
    this.history=[];
    this.mixed=false;
    this.error=null;
  }
  get done() {return this.index>=this.trace.requests.length;}
  get verified() {return this.done && !!this.trace.expected && !this.mixed && !this.error;}
  next(manual=null) {
    if (this.history.length>=12000) return null;
    if (manual) this.mixed=true;
    if (!manual && this.done) return null;
    const request=manual || this.trace.requests[this.index];
    const event=this.cache.access(request);
    if (!manual) ++this.index;
    if (!this.mixed && request.expected!=null && request.expected!==event.value) this.error='READ @ '+request.address;
    if (!this.mixed && this.done && this.trace.expected) {
      const diff=this.trace.expected.findIndex((b,i)=>b!==this.cache.peek(i,1));
      if(diff!==-1)this.error='RAM @ '+diff;
    }
    const entry={...event,pc:request.pc,cycle:request.cycle,manual:!!manual,stats:this.cache.stats};
    this.history.push(entry);
    return entry;
  }
  finish() {
    while (!this.done && this.next()) {}
  }
  export() {
    return {
      data:[['request','pc','cpu_cycle','operation','address','width','value','tag','index','offset','way','L1_hit',
        'L1_evicted','L1_dirty_victim','cycles','path','L1_hit_rate','AMAT','RAM_reads','RAM_writes','manual'],
        ...this.history.map(e=>[e.number,e.pc??'',e.cycle??'',e.write?'W':'R',e.address,e.width,e.value,e.tag,e.index,e.offset,e.way,Number(e.hit),
          e.evicted?.base??'',Number(!!e.evicted?.dirty),e.cycles,
          e.hops.map(x=>x.node+' '+x.op+' @'+x.base+(x.hit==null?'':x.hit?' hit':' miss')).join(' > '),
          e.stats.hitRate,e.stats.amat,e.stats.ramReads,e.stats.ramWrites,Number(e.manual)])],
      waves:[['request','address','write','value','L1_hit','L2_probe','L2_hit','RAM_read','RAM_write','evict','writeback','cycles'],
        ...this.history.map(e=>[e.number,e.address,Number(e.write),e.value,Number(e.hit),Number(e.hops.some(h=>h.node==='L2')),
          Number(e.hops.some(h=>h.node==='L2'&&h.hit)),Number(e.hops.some(h=>h.node==='RAM'&&h.op==='read')),
          Number(e.hops.some(h=>h.node==='RAM'&&h.op!=='read')),Number(!!e.evicted),Number(e.hops.some(h=>h.op==='writeback')),e.cycles])]
    };
  }
}

