import {junction,mosfet,MOS_DEFAULT} from './models.js';

export const crystalDefault=Object.freeze({
  view:'lattice',sample:'pn',logNa:16,logNd:16,temp:300,bias:0,flow:true,cell:false,
  labels:true,bonds:true,fixed:true,plots:true,metric:'phi',
});
export const deviceDefault=Object.freeze({
  ...MOS_DEFAULT,view:'iso',kind:'planar',labels:true,flow:true,ghost:false,exploded:0,plots:true,
});

/** Reject an inconsistent persisted snapshot as one unit. In particular never
 * mix PMOS signs with NMOS defaults or a high-injection bias with new doping. */
export function validSnapshot(ch,p) {
  if(!p||typeof p!=='object')return false;
  const defaults=ch===1?crystalDefault:deviceDefault;
  for(const [k,v] of Object.entries(defaults))if(typeof p[k]!==typeof v)return false;
  try {
    if(ch===1) {
      if(!['lattice','section'].includes(p.view)||!['si','p','n','pn'].includes(p.sample))return false;
      if(p.view==='section'&&p.sample!=='pn')return false;
      if(!['phi','field','charge'].includes(p.metric))return false;
      junction({temp:p.temp,bias:p.bias,na:10**p.logNa,nd:10**p.logNd});
    }else if(ch===2){
      if(!['iso','front','cut'].includes(p.view)||!['planar','fin','gaa'].includes(p.kind))return false;
      if(p.view==='cut'&&p.kind==='planar')return false;
      if(!Number.isFinite(p.exploded)||p.exploded<0||p.exploded>1)return false;
      mosfet(p);
    }else return false;
    return true;
  }catch{return false}
}

const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);
const ramp=(x,start,end,a,b,resolution=100)=>
  Math.round((a+(b-a)*smooth((x-start)/(end-start)))*resolution)/resolution;

/**
 * The film clock schedules inputs only. The same models and UI render every
 * operating point whether a person or this sequence supplies the slider values.
 */
export function tourPoint(ch,fraction) {
  if(ch!==1&&ch!==2)throw new RangeError('chapter');
  if(!Number.isFinite(fraction))throw new RangeError('fraction');
  const x=Math.min(1,Math.max(0,fraction));
  if(ch===1) {
    const p={...crystalDefault};
    if(x<.15) {
      p.sample='si';
      p.temp=ramp(x,0,.14,300,380,1);
      return {p,title:['热激发产生电子与空穴','Heat creates electrons and holes']};
    }
    if(x<.39) {
      p.logNa=ramp(x,.16,.30,15,16,20);
      p.logNd=ramp(x,.18,.35,15.4,16,20);
      p.temp=ramp(x,.15,.25,380,300,1);
      return {p,title:['硼引入受主，磷引入施主','Boron accepts electrons. Phosphorus donates them.']};
    }
    p.view='section';
    if(x<.53) {
      p.metric='charge';
      return {p,title:['固定电荷在结面两侧分离','Fixed charges flank the junction']};
    }
    if(x<.74) {
      p.metric='field';
      p.bias=ramp(x,.53,.70,0,-1.35);
      return {p,title:['反偏使耗尽区变宽','Reverse bias widens the depletion region']};
    }
    p.bias=ramp(x,.74,.94,-1.35,.43);
    if(p.bias<=0)return {p,title:['减小反偏，势垒逐步降低','Reducing reverse bias lowers the barrier']};
    return {p,title:['降低势垒，观察正向注入','Lowering the barrier enables forward injection']};
  }
  const p={...deviceDefault};
  if(x<.25){
    p.vds=.18;
    p.vgs=ramp(x,.02,.225,.19,1.2);
    return {p,title:['栅压控制反型沟道','Gate bias controls the inversion channel']};
  }
  p.vds=ramp(x,.25,.405,.18,1.18);
  if(x<.44&&p.vds<.75)return {p,title:['增大漏压，漏端反型层变薄','Increasing drain bias thins the inversion layer']};
  if(x<.44)return {p,title:['漏端夹断，理想电流进入饱和','Drain pinch-off sets the saturation current']};
  if(x<.67){
    p.kind='fin';
    p.ghost=x>.515&&x<.59;
    p.view=x>=.59?'cut':'iso';
    return {p,title:['FinFET 从三面包覆沟道','FinFET gates control three sides']};
  }
  p.kind='gaa';
  p.exploded=x<.81?ramp(x,.69,.8,0,1):ramp(x,.84,.94,1,0);
  p.view=x>=.945?'cut':'iso';
  return {p,title:['环绕栅包覆每片独立沟道','A gate surrounds each nanosheet']};
}

