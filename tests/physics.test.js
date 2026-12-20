import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SI, SI_BOND_NM, silicon, carriers, junction, pnBounds, atPosition, profile, mosfet, sweepMos, diamond} from '../src/physics/models.js';

const near=(a,b,rtol=1e-10,atol=1e-15)=>assert.ok(
  Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=rtol*Math.abs(b)+atol,
  a+' vs '+b+' rtol='+rtol+' atol='+atol);

test('Si diamond lattice has 8 effective atoms per cell and tetrahedral interior geometry',()=>{
  const unit=diamond(1,1,1);
  assert.equal(unit.atoms.length,18);
  assert.equal(unit.edges.length,16);
  assert.equal(unit.atoms.reduce((n,a)=>n+2**(-a.coord.filter(x=>Math.abs(x)===.5).length),0),8);
  const {atoms,edges}=diamond();
  assert.equal(new Set(atoms.map(a=>a.coord.join())).size,atoms.length);
  assert.equal(new Set(edges.map(e=>[...e].sort().join())).size,edges.length);
  near(SI_BOND_NM,.23517,2e-4);
  for(const {coord,neighbors,id} of atoms){
    assert.ok(neighbors.length<=4);
    if(Math.abs(coord[0])>=1.5||Math.abs(coord[1])>=1||Math.abs(coord[2])>=1) continue;
    assert.equal(neighbors.length,4);
    const vectors=neighbors.map(j=>{
      assert.ok(atoms[j].neighbors.includes(id));
      const d=atoms[j].coord.map((x,k)=>x-coord[k]);
      near(Math.hypot(...d)*SI.a,SI_BOND_NM);
      return d;
    });
    for(const a of vectors) for(const b of vectors) if(a!==b){
      near(a.reduce((sum,x,k)=>sum+x*b[k],0)/Math.hypot(...a)/Math.hypot(...b),-1/3);
    }
  }
});

test('Intrinsic Si energy, density and thermal voltage at 300 K',()=>{
  const si=silicon(300);
  near(si.vt,.025852,1e-5);
  near(si.eg,1.12452,1e-5);
  near(si.ni,1e10);
  assert.ok(silicon(250).eg>si.eg&&silicon(400).eg<si.eg);
  assert.ok(silicon(250).ni<si.ni&&silicon(400).ni>si.ni);
});

test('Equilibrium neutrality and mass action across temperatures, doping and compensation',()=>{
  for(const temp of [250,300,350,400]) for(const na of [0,1e15,1e17]) for(const nd of [0,1e15,1e17]){
    const {p,n,ni}=carriers({na,nd,temp});
    near(n*p,ni**2);
    near(n-p,nd-na);
    assert.equal(p>n,na>nd);
  }
});

test('Symmetric PN at 300 K benchmark using independently rounded SI values',()=>{
  const j=junction();
  near(j.vbi,.71432,1e-5);
  near(j.width*1e-2,429.82e-9,1e-5);
  near(j.emax*1e2,3.3238e6,1e-5);
  near(j.cj*1e4,2.4102e-4,2e-5);
  near(j.xp,j.xn);
  assert.equal(j.currentDensity,0);
  near(atPosition(j,0).phi,j.vbi/2);
});

test('Abrupt PN low-injection domain, field continuity, extrema, charge balance and dimensions',()=>{
  for(const temp of [250,300,400]) for(const na of [1e15,1e16,1e17]) for(const nd of [1e15,1e16,1e17]){
    const params={temp,na,nd};
    const {maxBias,minBias}=pnBounds(params);
    assert.ok(maxBias>0&&maxBias<=.55);
    const biases=[minBias,-.3,0,maxBias];
    let prev;
    for(const bias of biases){
      const j=junction({...params,bias});
      near(j.xp+j.xn,j.width);
      near(j.xp*na,j.xn*nd);
      near(j.cj*j.width,SI.epsSi);
      near(.5*j.width*j.emax,j.barrier);
      near(atPosition(j,0).field,-j.emax);
      near(atPosition(j,-j.xp*1e-12).field,-j.emax);
      near(atPosition(j,-j.xp).field,0);
      near(atPosition(j,j.xn).field,0);
      near(atPosition(j,-j.span).phi,0);
      near(atPosition(j,j.span).phi,j.barrier);
      assert.ok(j.xp<j.span&&j.xn<j.span);
      assert.ok(j.ni**2*Math.exp(j.bias/j.vt)/Math.min(na,nd)**2<=.05);
      if(prev) {
        assert.ok(j.width<prev.width);
        assert.ok(j.cj>prev.cj);
        assert.ok(j.currentDensity>=prev.currentDensity);
      }
      if(bias===minBias) near(j.currentDensity,-j.js);
      if(bias===maxBias) assert.ok(j.currentDensity>0);
      const points=profile(j);
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k];
        assert.ok(a.x<b.x&&a.phi<=b.phi+1e-13);
        assert.ok(a.field<=0&&a.field>=-j.emax-1e-6);
        near(a.ec-a.ev,j.eg);
        near(b.phi-a.phi,-.5*(b.field+a.field)*(b.x-a.x));
        near((b.field-a.field)*SI.epsSi,atPosition(j,.5*(a.x+b.x)).charge*(b.x-a.x));
      }
      prev=j;
    }
  }
});

test('Finite-difference depletion capacitance agrees with charge variation',()=>{
  const p={na:1e15,nd:7e16,temp:320};
  const h=1e-5;
  const charge=bias=>SI.q*p.nd*junction({...p,bias}).xn;
  near((charge(-h)-charge(h))/(2*h),junction(p).cj,1e-7);
});

test('Unsupported values raise RangeError instead of silently returning a different point',()=>{
  for(const params of [{temp:249},{bias:1},{na:0},{nd:1e18},{na:1e15,nd:1e15,temp:400,bias:.5}]){
    assert.throws(()=>junction(params),RangeError);
  }
  for(const params of [{vds:-.3},{ratio:0},{vgs:NaN},{vth:0},{temp:401},{type:'p',vgs:-1,vth:-.3,vds:.3}]){
    assert.throws(()=>mosfet(params),RangeError);
  }
  assert.throws(()=>mosfet({type:'foo'}),TypeError);
  assert.throws(()=>atPosition(junction(),NaN));
  assert.throws(()=>diamond(0,1,1));
});

test('Long-channel NMOS known current, zero bias and power',()=>{
  const a=mosfet();
  near(a.id,349.63e-6,1e-5);
  near(a.gm,932.35e-6,1e-5);
  near(a.power,349.63e-6,1e-5);
  assert.equal(a.region,'saturation');
  near(mosfet({ratio:16}).id,2*a.id);
  assert.ok(mosfet({temp:400}).id<a.id);
  const b=mosfet({vds:0});
  assert.equal(b.region,'linear');
  assert.equal(b.id,0);
  assert.equal(b.gm,0);
  assert.ok(b.gds>0&&b.on);
});

test('PMOS signed terminal conventions, smooth transitions and explicit equality rules',()=>{
  for(const type of ['n','p']){
    const s=type==='n'?1:-1;
    const base={type,vgs:s*.8,vth:s*.45,vds:s*.35};
    const a=mosfet(base);
    assert.equal(a.region,'saturation');
    assert.equal(Math.sign(a.id),s);
    assert.ok(a.gm>0&&a.power>0);
    const b=mosfet({...base,vds:s*(.35-1e-8)});
    assert.equal(b.region,'linear');
    near(b.id,a.id);
    near(b.gm,a.gm,1e-6);
    near(mosfet({...base,vds:s*1.5}).id,a.id);
    const cutoff=mosfet({...base,vgs:base.vth});
    assert.equal(cutoff.region,'cutoff');
    assert.equal(cutoff.id,0);
    assert.equal(cutoff.gm,0);
    assert.equal(cutoff.power,0);
  }
});

test('Analytic gm and gds agree with signed central differences over both polarities and regimes',()=>{
  const h=1e-6;
  for(const type of ['n','p']) for(const temp of [250,300,400]) for(const ratio of [.5,8,64]) {
    const s=type==='n'?1:-1;
    for(const vgs of [.23,.67,1.34,1.99]) for(const vds of [.1,.3,1.13,1.98]) {
      const m=mosfet({type,temp,ratio,vgs:s*vgs,vds:s*vds,vth:s*.4});
      const derivative=axis=>(mosfet({...m,[axis]:m[axis]+h}).id-mosfet({...m,[axis]:m[axis]-h}).id)/(2*h);
      near(derivative('vgs'),m.gm,1e-7,1e-12);
      near(derivative('vds'),m.gds,1e-7,1e-12);
      assert.ok(m.power>=0&&m.gm>=0&&m.gds>=0);
    }
  }
});

test('MOS sweeps contain exact operating point and remain monotonic',()=>{
  for(const type of ['n','p']) for(const axis of ['vgs','vds']){
    const s=type==='n'?1:-1;
    const m=mosfet({type,vgs:s*1.173,vds:s*.503,vth:s*.423});
    const series=sweepMos(m,axis);
    assert.ok(series.some(d=>d[axis]===m[axis]&&d.id===m.id));
    for(let i=1;i<series.length;i++){
      assert.ok(series[i][axis]>series[i-1][axis]);
      assert.ok(series[i].id>=series[i-1].id-1e-15);
    }
  }
});

