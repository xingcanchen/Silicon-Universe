// Ideal storage contracts. Voltages are normalized classroom variables.
// Neither model extracts current or timing from physical process parameters.
const bit = v => Number(!!v);
export function sram6T({q=0,wordline=false,operation='hold',input=0}) {
  if (!['hold','read','write'].includes(operation)) throw new RangeError('Invalid SRAM mode');
  const wl=!!wordline && operation!=='hold';
  const next=wl && operation==='write' ? bit(input) : bit(q);
  const bl=operation==='write' ? bit(input) : wl ? next : 1;
  const blb=operation==='write' ? 1-bit(input) : wl ? 1-next : 1;
  return {q:next,qb:1-next,bl,blb,wl,
    read:wl && operation==='read' ? next : null,
    on:{P1:!!next,N1:!next,P2:!next,N2:!!next,A1:wl,A2:wl}};
}

export const dramDefaults = {voltage:1,elapsed:0,sensed:null,shared:null,action:'write1'};
export function dramStep(state,action,{dt=10,tau=90,ratio=10,threshold=0.008}={}) {
  if (!(dt>=0 && tau>0 && ratio>0 && threshold>=0) || ![dt,tau,ratio,threshold,state.voltage].every(Number.isFinite))
    throw new RangeError('Invalid DRAM parameters');
  switch(action) {
    case 'write0': case 'write1': return {...dramDefaults,action,voltage:action==='write1'?1:0};
    case 'wait': return {...state,action,elapsed:state.elapsed+dt,voltage:state.voltage*Math.exp(-dt/tau),sensed:null,shared:null};
    case 'read': case 'refresh': {
      const shared=(state.voltage+ratio*0.5)/(1+ratio);
      const sensed=Math.abs(shared-0.5)<=threshold ? null : bit(shared>0.5);
      return {action,shared,sensed,voltage:sensed??shared,elapsed:0};
    }
    default: throw new RangeError('Invalid DRAM action');
  }
}
export function clockRF(words,rd,value,enabled=true) {
  if (words.length!==32 || !Number.isInteger(rd) || rd<0 || rd>=32 || !Number.isInteger(value))
    throw new RangeError('Invalid register write');
  const next=Uint32Array.from(words);
  if (enabled && rd) next[rd]=value;
  next[0]=0;
  return next;
}

