import {assemble} from './isa.js';
import {Machine,stageNames} from './core.js';
import {Checker} from './reference.js';

export const MAX_CYCLES=10000;
export class Session {
  constructor(source,mode='pipeline') {
    this.image=assemble(source);
    this.source=source;
    this.mode=mode;
    this.machine=new Machine(this.image,mode);
    this.check=new Checker(this.image);
    this.frames=[];
    this.checkpoints=[this.image.memory];
    this.cursor=0;
  }
  get frame() { return this.frames[this.cursor-1] || null; }
  get finished() { return !!this.frame?.done || this.cursor>=MAX_CYCLES || this.failed; }
  get failed() { return !!this.check.error && this.cursor>=this.check.error.cycle; }
  get verified() { return this.check.verified && !!this.frame?.done; }
  // Playback of previous ticks is a cursor move, so a user can jump backwards
  // even after completion and compare before/after states without rerunning.
  move(target) {
    if (!Number.isFinite(target)) return;
    target=Math.max(0,Math.min(MAX_CYCLES,Math.trunc(target)));
    while (target>this.frames.length && !this.machine.done && !this.check.error) {
      const frame=this.machine.tick();
      this.check.observe(frame,this.machine);
      this.frames.push(frame);
      if (!(frame.cycle%64)) this.checkpoints.push(this.machine.memory.slice());
    }
    this.cursor=Math.min(target,this.frames.length);
  }
  memory() {
    const n=Math.floor(this.cursor/64);
    const bytes=this.checkpoints[n].slice();
    for(let i=n*64;i<this.cursor;i++) {
      const store=this.frames[i].store;
      if (store) for(let j=0;j<store.width;j++) bytes[store.address+j]=store.value>>>(j*8);
    }
    return bytes;
  }
  traffic() {
    return this.frames.slice(0,this.cursor).flatMap(({MEM:d,cycle})=>d?.width && !d.fault ?
      [{address:d.address,width:d.width,write:d.store,value:d.memValue,expected:d.memValue,pc:d.pc,cycle}] : []);
  }
  export() {
    const frames=this.frames.slice(0,this.cursor);
    return {
      data:[['cycle','fetch_pc','next_pc',...stageNames.map(n=>n+'_pc'),...stageNames.map(n=>n+'_asm'),
        'bypass','stall_rs','squashed','retired','reg_write','reg_value','data_addr','bytes','mem_value','trap',...Array.from({length:32},(_,i)=>'x'+i)],
        ...frames.map(f=>[f.cycle,f.pc,f.nextPc,...stageNames.map(n=>f[n]?.pc??''),...stageNames.map(n=>f[n]?.text??''),
          f.forwards.map(x=>x.from+'-EX.'+x.port).join(' '),f.stall?.rs??'',f.squashed.length,f.retired,f.write?.rd??'',f.write?.value??'',
          f.MEM?.address??'',f.MEM?.width||'',f.MEM?.memValue??'',f.trap?.reason||'',...f.registers])],
      waves:[['cycle',...stageNames.map(n=>n+'_valid'),'stall','redirect','MEM_EX','WB_EX','RegWrite','MemRead','MemWrite'],
        ...frames.map(f=>[f.cycle,...stageNames.map(n=>Number(!!f[n] && !f.squashed.includes(f[n]))),Number(!!f.stall),Number(!!f.flush),
          Number(f.forwards.some(x=>x.from==='MEM')),Number(f.forwards.some(x=>x.from==='WB')),Number(!!f.write),
          Number(!!f.MEM?.load && !f.MEM?.fault),Number(!!f.store)])]
    };
  }
}

// Volatile, same-session handoff to the cache workbench. Never serialized.
let recent=null, pending=false;
export function offerTraffic(session) {
  const requests=session.traffic();
  if (!requests.length) return false;
  recent={requests,bytes:session.image.memory.slice(),expected:session.memory()};
  pending=true;
  return true;
}
export function latestTraffic() { return recent; }
export function trafficPending() { return pending; }
export function acceptTraffic() { pending=false; }

