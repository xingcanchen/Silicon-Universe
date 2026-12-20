/**
 * Pure, static teaching models. Junctions use cm and SI electrical units.
 * Device parameters, reference data and limits are in docs/PHYSICS.md.
 * This module never silently extrapolates an unsupported operating point.
 */
export const SI = Object.freeze({
  q: 1.602176634e-19, k: 1.380649e-23,
  eps0: 8.8541878128e-14, // F/cm
  epsSi: 11.7 * 8.8541878128e-14,
  a: 0.5431,           // nm, conventional cubic cell
  ni300: 1e10,         // cm^-3
  tau: 1e-6,           // s, illustrative minority-carrier lifetime
  tox: 1e-6,           // cm, 10 nm effective oxide thickness
  muN: 450, muP: 180,  // cm²/(V·s), illustrative surface mobilities
});
export const PN_DEFAULT = Object.freeze({na: 1e16, nd: 1e16, temp: 300, bias: 0});
export const MOS_DEFAULT = Object.freeze({type:'n', vgs:1.2, vds:1, vth:.45, ratio:8, temp:300});
export const SI_BOND_NM = SI.a * Math.sqrt(3) / 4;

function range(name, v, min, max) {
  if (!Number.isFinite(v) || v < min || v > max) {
    throw new RangeError(name + ' outside [' + min + ', ' + max + ']: ' + v);
  }
}
function bandGap(temp) { return 1.17 - 4.73e-4 * temp**2 / (temp + 636) }

export function silicon(temp=300) {
  range('temp [K]', temp, 250, 400);
  const vt = SI.k * temp / SI.q;
  const eg = bandGap(temp);
  const ni = SI.ni300 * (temp / 300)**1.5 *
    Math.exp(.5 * (bandGap(300)*SI.q/(300*SI.k) - eg/vt));
  return {temp, vt, eg, ni};
}

/** Nondegenerate equilibrium with full ionization and arbitrary net doping. */
export function carriers({na=0, nd=0, temp=300}={}) {
  range('na [cm^-3]', na, 0, 1e17);
  range('nd [cm^-3]', nd, 0, 1e17);
  const si = silicon(temp);
  const net = nd - na;
  // Solving both roots independently causes catastrophic cancellation at high |net|.
  const majority = .5 * (Math.abs(net) + Math.hypot(net,2*si.ni));
  const minority = si.ni**2 / majority;
  return {...si, net, n:net>=0?majority:minority, p:net<0?majority:minority};
}

/** Upper bias is quantized DOWN for a 10 mV input step, at most 5% minority injection. */
export function pnBounds({na=1e16, nd=1e16, temp=300}={}) {
  range('na [cm^-3]', na, 1e15, 1e17);
  range('nd [cm^-3]', nd, 1e15, 1e17);
  const si = silicon(temp);
  const {vt, ni} = si;
  const vbi = vt * Math.log(na * nd / ni**2);
  const injectionLimit = vt * Math.log(.05 * (Math.min(na,nd)/ni)**2);
  const maxBias = Math.floor(100 * Math.min(.55, vbi - 3*vt, injectionLimit)) / 100;
  return {...si, na, nd, vbi, maxBias, minBias:-2};
}

export function junction(params={}) {
  const bounds = pnBounds(params);
  const {na,nd,temp,vt,ni,vbi,maxBias,minBias} = bounds;
  const bias = params.bias ?? 0;
  range('bias [V]', bias, minBias, maxBias);
  const barrier = vbi - bias;
  const widthFactor = 2*SI.epsSi/SI.q * (1/na + 1/nd);
  const width = Math.sqrt(widthFactor * barrier);
  const xp = width * nd / (na+nd);
  const xn = width * na / (na+nd);
  const emax = 2*barrier/width;                     // magnitude V/cm
  const cj = SI.epsSi/width;                         // junction capacitance F/cm²
  const dn = vt * 1350 * (temp/300)**-1.5;
  const dp = vt * 480 * (temp/300)**-1.5;
  const js = SI.q * ni**2 * (Math.sqrt(dn/SI.tau)/na + Math.sqrt(dp/SI.tau)/nd);
  const currentDensity = js * Math.expm1(bias/vt); // A/cm²
  // Fixed x range for a bias sweep. Include some neutral material on both sides.
  const span = Math.sqrt(widthFactor * (vbi-minBias)) *
    Math.max(na,nd) / (na+nd) * 1.22;
  return {...bounds,bias,barrier,width,xp,xn,emax,cj,js,currentDensity,span,
    pBulk:carriers({na,temp}), nBulk:carriers({nd,temp})};
}

/** p is left, n right. phi(-xp)=0, phi(xn)=Vbi-Va. Ec, Ev use p-side midgap as zero. */
export function atPosition(j,x) {
  if (!Number.isFinite(x)) throw new TypeError('x must be finite [cm]');
  let phi=0, field=0, charge=0;
  if (x>=j.xn) phi=j.barrier;
  else if (x>-j.xp) {
    const left=x<0;
    const u=left ? x+j.xp : j.xn-x;
    const c=SI.q*(left ? j.na : j.nd);
    field=-c*u/SI.epsSi;
    phi=left ? -field*u/2 : j.barrier+field*u/2;
    // rho has a step discontinuity at zero. Report right-hand value there.
    charge=left ? -c : c;
  }
  return {x,phi,field,charge,ec:j.eg/2-phi,ev:-j.eg/2-phi};
}

export function profile(j,steps=48) {
  if(!Number.isInteger(steps) || steps<1 || steps>4096) throw new RangeError('steps');
  const points=[];
  for (const [a,b,n] of [[-j.span,-j.xp,8],[-j.xp,0,steps],[0,j.xn,steps],[j.xn,j.span,8]]) {
    for(let i=0;i<n;i++) points.push(atPosition(j,a+(b-a)*i/n));
  }
  points.push(atPosition(j,j.span));
  return points;
}

/**
 * Signed terminal conventions for NMOS and PMOS. Positive gm is dId/dVgs
 * in both polarities. Signed Vth is an input at the specified temperature.
 */
export function mosfet(opts={}) {
  const {type,vgs,vds,vth,ratio,temp}={...MOS_DEFAULT,...opts};
  if(type!=='n' && type!=='p') throw new TypeError('type must be n or p');
  const sign=type==='n' ? 1 : -1;
  range('s·Vgs',sign*vgs,0,2);
  range('s·Vds',sign*vds,0,2);
  range('s·Vth',sign*vth,.1,1);
  range('W/L',ratio,.5,64);
  range('temp [K]',temp,250,400);
  const mu = (type==='n' ? SI.muN : SI.muP) * (temp/300)**-1.5;
  const cox=3.9*SI.eps0/SI.tox;
  const beta=mu*cox*ratio;
  const vov=sign*(vgs-vth);
  const vd=sign*vds;
  // Decimal slider values (e.g. 0.80−0.45) can differ from 0.35 by one ULP.
  const equal=Math.abs(vd-vov)<=4*Number.EPSILON*Math.max(vd,vov);
  const region=vov<=0?'cutoff':vd<vov&&!equal?'linear':'saturation';
  const d=region==='cutoff'?0:region==='linear'?vd:vov;
  const id= d>0 ? sign*beta*(vov*d-.5*d*d) : 0;
  const gm= d>0 ? beta*d : 0;
  const power=Math.abs(id*vds);
  return {type,vgs,vds,vth,ratio,temp,sign,mu,cox,beta,vov,vd,region,id,gm,power,
    gds:region==='linear'?beta*(vov-vd):0, on:vov>0};
}

/** Signed sweeps include the exact operating point and both breakpoints. */
export function sweepMos(m,axis,steps=100) {
  if(axis!=='vgs' && axis!=='vds') throw new TypeError('axis must be vgs or vds');
  if(!Number.isInteger(steps) || steps<1 || steps>4096) throw new RangeError('steps');
  const s=mosfet(m);
  const xs=new Set([s[axis]]);
  for(let i=0;i<=steps;i++) xs.add(s.sign*2*i/steps);
  for(const x of axis==='vgs' ? [s.vth,s.vds+s.vth] : [s.sign*s.vov]) {
    if(x*s.sign>=0 && x*s.sign<=2) xs.add(x);
  }
  return [...xs].sort((a,b)=>a-b).map(x=>mosfet({...s,[axis]:x}));
}

/** Ideal diamond cubic, in fractional coordinates of a conventional cell.
 * Boundary sites are included only once, with no periodic wrap. */
export function diamond(nx=3,ny=2,nz=2) {
  for(const n of [nx,ny,nz]) if(!Number.isInteger(n)||n<1||n>16) throw new RangeError('cell count');
  const atoms=[],edges=[],index=new Map();
  // fcc lattice points + (1/4,1/4,1/4); all site keys on an integer quarter-grid.
  for(let i=0;i<=nx*4;i+=2) for(let j=0;j<=ny*4;j+=2) for(let k=0;k<=nz*4;k+=2) {
    if((i+j+k)%4!==0) continue;
    for(const shift of [0,1]) {
      const a=i+shift,b=j+shift,c=k+shift;
      if(a>nx*4||b>ny*4||c>nz*4) continue;
      const id=atoms.length;
      index.set([a,b,c].join(),id);
      atoms.push({id,coord:[a/4-nx/2,b/4-ny/2,c/4-nz/2],neighbors:[],basis:shift});
    }
  }
  for(const atom of atoms) {
    if(atom.basis) continue;
    const [a,b,c]=atom.coord.map((v,i)=>v*4+2*[nx,ny,nz][i]);
    for(const [u,v,w] of [[1,1,1],[-1,-1,1],[1,-1,-1],[-1,1,-1]]) {
      const id=index.get([a+u,b+v,c+w].join());
      if(id===undefined) continue;
      atom.neighbors.push(id);
      atoms[id].neighbors.push(atom.id);
      edges.push([atom.id,id]);
    }
  }
  return {atoms,edges};
}

