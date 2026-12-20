import test from 'node:test';
import assert from 'node:assert/strict';
import {CacheHierarchy,geometry,splitAddress} from '../src/memory/cache.js';
import {traceFor,measure} from '../src/memory/patterns.js';
import {sram6T,dramStep,dramDefaults,clockRF} from '../src/memory/cells.js';

test('Address decomposition is lossless for direct, set and fully associative caches through 0xffffffff', () => {
  for (const ways of [1,2,4,'full']) for (const block of [4,8,16,32,64]) {
    const g = geometry(512,block,ways);
    assert.equal(g.ways*g.sets*g.block,g.size);
    assert.equal(g.offsetBits+g.indexBits+g.tagBits,32);
    for (const addr of [0,1,15,16,255,256,0x7fffffff,0xc0000023,0xffffffff]) {
      const d=splitAddress(addr,g);
      assert.equal((d.tag*g.sets+d.index)*block+d.offset,addr);
      assert.equal(d.base+d.offset,addr);
      if (ways==='full') assert.equal(d.index,0);
    }
  }
  assert.deepEqual(splitAddress(0x1234,geometry(256,16,2)),{tag:36,index:3,offset:4,base:0x1230});
  const h=new CacheHierarchy();
  h.access({address:0xfffffffc,write:true,value:0x81dcba98});
  assert.equal(h.access({address:0xffffffff,width:1}).value,0x81);
});

test('Serialized latency counts L1, L2 and RAM, including conflict hits in L2', () => {
  const h=new CacheHierarchy({ways:1,memoryLatency:80,l2Latency:7});
  const trace = [0,4,256,0].map(address=>h.access({address}));
  assert.deepEqual(trace.map(e=>e.cycles),[88,1,88,8]);
  assert.deepEqual(trace.map(e=>e.hit),[false,true,false,false]);
  assert.deepEqual(trace.at(-1).hops.map(e=>e.node),['L1','L2']);
  assert.equal(h.stats.hitRate,0.25);
  assert.equal(h.stats.missRate,0.75);
  assert.equal(h.stats.amat,46.25);
  assert.equal(h.stats.l2HitRate,1/3);
  assert.equal(h.stats.replacements,2);
  assert.equal(h.stats.ramReads,2);
});

test('LRU, FIFO and seeded Random choose actual victims in a full set', () => {
  const run=(replacement,seed=42)=>{
    const h=new CacheHierarchy({size:32,block:16,ways:'full',replacement,seed});
    return [0,16,0,32,48,64,16,32,48,0,64,16,128].map(address=>h.access({address}).evicted?.base);
  };
  assert.equal(run('LRU')[3],16);
  assert.equal(run('FIFO')[3],0);
  assert.deepEqual(run('Random'),run('Random'));
  assert.notDeepEqual(run('Random'),run('Random',200));
});

test('Write-back evictions propagate complete dirty blocks through both cache levels', () => {
  const h = new CacheHierarchy({size:16,block:16,ways:1,l2Multiplier:2});
  h.access({address:0,write:true,value:0x99000100});
  h.access({address:1,width:1,write:true,value:0xaa});
  assert.equal(h.peek(0),0x9900aa00);
  assert.equal(h.peek(0,4,'RAM'),0);
  assert.equal(h.peek(0,4,'L2'),0);
  const out=h.access({address:16});
  assert.equal(out.evicted.dirty,true);
  assert.equal(h.peek(0,4,'L1'),null);
  assert.equal(h.peek(0,4,'L2'),0x9900aa00);
  const next=h.access({address:32});
  assert.equal(next.hops.some(e=>e.op==='writeback' && e.node==='RAM'),true);
  assert.equal(h.peek(0,4,'RAM'),0x9900aa00);
  assert.equal(h.access({address:0}).value,0x9900aa00);
  assert.equal(h.stats.writebacks,1);
  assert.equal(h.stats.l2Writebacks,1);
});

test('Write-through with and without allocation handles hits, misses and byte writes', () => {
  for (const write of ['WT','WT-NWA']) {
    const h=new CacheHierarchy({write});
    const w = h.access({address:0,width:2,value:0xff80,write:true});
    assert.equal(h.peek(0,2,'RAM'),0xff80);
    assert.equal(w.cycles,write==='WT'?197:99);
    assert.equal(h.peek(0,2,'L1'),write==='WT'?0xff80:null);
    const r=h.access({address:0});
    assert.equal(r.hit,write==='WT');
    assert.equal(r.value,0xff80);
    h.access({address:1,width:1,write:true,value:0x11});
    for (const l of ['L1','L2','RAM']) assert.equal(h.peek(0,4,l),0x1180);
    assert.equal(h.stats.ramWrites,2);
    assert.equal(h.stats.writebacks+h.stats.l2Writebacks,0);
  }
});

test('Matrix traversal, capacity, locality, direct-map conflict and associativity experiments', () => {
  const row=measure({},traceFor('mem-row')), col=measure({},traceFor('mem-column'));
  assert.deepEqual([row.hitRate,col.hitRate],[.75,0]);
  assert.deepEqual([row.amat,col.amat],[25.5,31.5]);
  assert.equal(measure({size:1024},traceFor('mem-column')).hitRate,.75);
  assert.equal(measure({},traceFor('mem-hot')).misses,1);
  const conflict=traceFor('mem-conflict');
  assert.equal(measure({ways:1},conflict).hits,0);
  assert.equal(measure({ways:2},conflict).hits,14);
  assert.equal(measure({ways:'full'},conflict).hits,14);
  assert.equal(measure({ways:1},traceFor('mem-write')).ramWrites,4);
});

test('Real CPU traffic replay reproduces all loads and sorted bytes across write policies', () => {
  const {bytes,requests,expected}=traceFor('mem-cpu');
  assert.equal(requests.length,50);
  for (const write of ['WB','WT','WT-NWA']) {
    const h=new CacheHierarchy({size:8,block:4,ways:1,write},bytes);
    for (const r of requests) assert.equal(h.access(r).value,r.expected,'PC '+r.pc);
    for (let i=0;i<expected.length;i++) assert.equal(h.peek(i,1),expected[i]);
  }
});

test('Seeded mixed read/write stress against a byte-array oracle for 108 cache configurations', () => {
  let rng=9;
  const rand=m=>{rng=(Math.imul(1103515245,rng)+12345)>>>0;return (rng>>>8)%m;};
  let cases=0;
  for (const ways of [1,2,4,'full']) for (const block of [4,8,16])
    for (const replacement of ['LRU','FIFO','Random']) for (const write of ['WB','WT','WT-NWA']) {
      const bytes=Uint8Array.from({length:512},()=>rand(256));
      const oracle=new DataView(bytes.buffer);
      const h=new CacheHierarchy({size:64,block,ways,replacement,write,l2Multiplier:2},bytes);
      let clocks=0;
      for (let i=0;i<512;i++) {
        const width=1<<rand(3),address=rand(512/width)*width;
        const store=rand(2)===1,value=rand(65536)*65536+rand(65536);
        if (store) oracle['setUint'+(width*8)](address,value,true);
        const result=h.access({address,width,write:store,value});
        clocks+=result.cycles;
        assert.equal(result.value,oracle['getUint'+width*8](address,true));
      }
      const before=h.stats;
      for(let i=0;i<512;i++) assert.equal(h.peek(i,1),bytes[i]);
      assert.deepEqual(h.stats,before); // debug reads are nonperturbing
      assert.equal(before.hits+before.misses,512);
      assert.equal(before.cycles,clocks);
      assert.equal(before.amat,clocks/512);
      cases++;
    }
  assert.equal(cases,108);
});

test('Invalid shapes and unaligned or out-of-bounds requests fail before mutation', () => {
  for (const options of [{size:99},{size:8,block:16},{ways:3},{replacement:'clock'},{write:'bad'},{memoryLatency:-1}])
    assert.throws(()=>new CacheHierarchy(options),RangeError);
  const h = new CacheHierarchy();
  for (const req of [{address:-1},{address:0x100000000},{address:0,width:8},{address:2},{address:3,width:2},{address:4,value:NaN,write:true}])
    assert.throws(()=>h.access(req),RangeError);
  assert.equal(h.stats.accesses,0);
  assert.equal(h.stats.amat,0);
});

test('6T complementary nodes, access transistor gating and ideal read/hold/write behavior', () => {
  for (const q of [0,1]) for (const input of [0,1]) for (const wordline of [false,true]) for (const operation of ['read','hold','write']) {
    const state=sram6T({q,input,wordline,operation});
    const wl=wordline&&operation!=='hold';
    assert.equal(state.q,wl&&operation==='write'?input:q);
    assert.equal(state.qb,1-state.q);
    assert.equal(state.on.A1,wl);
    assert.equal(state.on.A2,wl);
    assert.equal(state.read,wl&&operation==='read'?q:null);
    assert.notEqual(state.on.P1,state.on.N1);
    assert.notEqual(state.on.P2,state.on.N2);
    if (wl) assert.equal(state.bl,1-state.blb);
  }
});

test('1T1C normalized decay, charge sharing, uncertain range, refresh and dual-read register model', () => {
  const loss=dramStep(dramDefaults,'wait',{dt:90,tau:90});
  assert.ok(Math.abs(loss.voltage-1/Math.E)<1e-9);
  const good=dramStep(dramDefaults,'read',{ratio:9});
  assert.equal(good.shared,0.55);
  assert.equal(good.sensed,1);
  assert.equal(dramStep(loss,'refresh').sensed,0);
  assert.equal(dramStep({...loss,voltage:0.5},'read').sensed,null);
  assert.equal(dramStep(dramDefaults,'write0').voltage,0);
  const rf=clockRF(new Uint32Array(32),3,-1);
  assert.equal(rf[3],0xffffffff);
  assert.equal(clockRF(rf,0,7)[0],0);
  assert.equal(clockRF(rf,3,8,false)[3],0xffffffff);
  assert.equal(clockRF(rf,3,12)[3],12);
  assert.equal(rf[3],0xffffffff);
});

