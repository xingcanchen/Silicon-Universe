import {Machine} from '../cpu/core.js';
import {programs} from '../cpu/programs.js';
import {assemble} from '../cpu/isa.js';
import {CacheHierarchy} from './cache.js';

export const scenarios = [
  {id:'mem-row',title:['行优先访问','Row-major traversal'],
    goal:['在 16 B 的缓存行内复用四个相邻字。','Reuse four adjacent words per 16 B line.'],
    steps:[
      ['按行访问 16 × 16 矩阵。查看每行的第一次缺失和随后的命中。','Step through the 16 × 16 row scan. Follow the miss and hits in each line.'],
      ['运行到结束。默认设置应有 192 次命中，命中率 75%。','Complete the trace. The default yields 192 hits, or 75%.']
    ]
  },
  {id:'mem-column',title:['列优先访问','Column-major traversal'],
    goal:['追踪 64 B 跨步如何破坏小容量 L1 中的空间局部性。','Trace how a 64 B stride loses locality in a small L1.'],
    steps:[
      ['记录 256 B、2 路 L1 的列遍历命中率。','Record the column scan hit rate with 256 B and two ways.'],
      ['将 L1 改为 1024 B 并重新运行。比较命中率和 AMAT。','Set L1 to 1,024 B and rerun. Compare hit rate and AMAT.']
    ]
  },
  {id:'mem-hot',title:['时间局部性','Temporal locality'],
    goal:['四个字重复访问，区分冷缺失与命中。','Distinguish a cold miss from repeated hits on four words.'],
    steps:[
      ['用默认参数走五步，并观察 Tag 是否改变。','Step five times with defaults and check the tag.'],
      ['调整内存延迟，比较命中率与 AMAT 的变化。','Change memory latency. Compare the hit rate and AMAT.']
    ]
  },
  {id:'mem-conflict',title:['相联度与冲突','Conflict and associativity'], config:{ways:1},
    goal:['固定总容量，消除两个地址交替导致的冲突缺失。','Eliminate conflict misses between alternating addresses without increasing capacity.'],
    steps:[
      ['在直接映射下交替访问 0 和 256，观察组 0 发生的替换。','Alternate 0 and 256 in a direct map. Watch set 0 churn.'],
      ['改为 2 路，重新运行。16 次访问应只剩 2 次缺失。','Switch to two ways and rerun. Expect just 2 misses in 16 accesses.']
    ]
  },
  {id:'mem-write',title:['脏行与写回','Dirty evictions'],config:{ways:1},
    goal:['跟踪写回数据从 L1 逐层到达主存。','Trace a dirty line from L1 down to main memory.'],
    steps:[
      ['首个写入后比较 L1、L2 与主存的值。','After the first store compare L1, L2, and RAM.'],
      ['多走几步，观察淘汰。换成直写，比较主存流量。','Step through the evictions. Switch to write-through and compare RAM traffic.']
    ]
  },
  {id:'mem-policy',title:['替换策略','Replacement policy'],config:{ways:2},
    goal:['用同一条轨迹区分最近最少使用与先进先出。','Separate recency from insertion order on the same trace.'],
    steps:[
      ['按次序访问 0、128、0、256，查看第四步被替换的块。','Access 0, 128, 0, 256. Inspect the fourth access victim.'],
      ['对照 LRU 和 FIFO。前者淘汰 128，后者淘汰 0。','Compare LRU and FIFO. LRU evicts 128 while FIFO evicts 0.']
    ]
  },
  {id:'mem-cpu',title:['重放处理器访存','CPU access replay'],
    goal:['重放第 5 章冒泡排序的真实数据访问流。','Replay the actual data accesses of the chapter 5 bubble sort.'],
    steps:[
      ['检查每个读写请求的指令地址和数据。','Inspect the instruction PC and data behind each request.'],
      ['完整运行，验证读回值和排序后的结果。此处不反馈停顿到 CPU。','Finish and check read values and sorted output. This replay does not stall the CPU.']
    ]
  }
];

export function traceFor(id) {
  let requests = [];
  const bytes = new Uint8Array(1024);
  const view = new DataView(bytes.buffer);
  for(let i=0;i<256;i++) view.setUint32(i*4,i+1,true);
  const add = (address,value) => requests.push(value===undefined ? {address} : {address,write:true,value});
  switch (id) {
    case 'mem-row': case 'mem-column':
      for (let i=0;i<16;i++) for (let j=0;j<16;j++) add(4*(id==='mem-row'?i*16+j:j*16+i));
      break;
    case 'mem-hot': for (let i=0;i<64;i++) add(i%4*4); break;
    case 'mem-conflict': for (let i=0;i<16;i++) add((i%2)*256); break;
    case 'mem-write':
      for (let i=0;i<6;i++) add(256*i,1001+i);
      add(0); add(256); add(1280);
      break;
    case 'mem-policy':
      for (const address of [0,128,0,256,0,128,256,128,0,256]) add(address);
      break;
    case 'mem-cpu': {
      const image=assemble(programs.find(p=>p.id==='cpu-sort').source);
      const m=new Machine(image);
      while (!m.done && m.cycle<10000) {
        const {MEM:d}=m.tick();
        if (d?.width && !d.fault) requests.push({address:d.address,width:d.width,write:d.store,
          value:d.memValue,expected:d.memValue,pc:d.pc});
      }
      if (!m.done || m.trap) throw new Error('CPU replay did not finish');
      return {requests,bytes:image.memory,expected:m.memory};
    }
    default: throw new RangeError('Unknown memory trace');
  }
  return {requests,bytes};
}

export function measure(config,trace) {
  const h=new CacheHierarchy(config,trace.bytes);
  for(const req of trace.requests) h.access(req);
  return h.stats;
}

