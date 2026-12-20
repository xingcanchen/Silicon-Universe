import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mosfet,junction} from '../src/physics/models.js';
import {lattice,siteSpecies,latticeCenter} from '../src/physics/lattice.js';
import {inversionAt,createMos} from '../src/physics/mosGeometry.js';
import {tourPoint,validSnapshot,deviceDefault,crystalDefault} from '../src/physics/operatingPoints.js';

test('Persisted operating points reject invalid cross-field combinations and damaged values',()=>{
  assert.equal(validSnapshot(1,crystalDefault),true);
  assert.equal(validSnapshot(2,deviceDefault),true);
  for(const p of [{view:'section',sample:'si'},{bias:.55,temp:400,logNa:15},{temp:0},{metric:'rho'}, {logNd:999},{cell:1}]){
    assert.equal(validSnapshot(1,{...crystalDefault,...p}),false);
  }
  for(const p of [{type:'p'},{view:'cut'},{kind:'bjt'},{temp:NaN},{ratio:-4},{exploded:1.1}]){
    assert.equal(validSnapshot(2,{...deviceDefault,...p}),false);
  }
});

test('The cinema supplies valid, changing inputs and reaches all views and MOS regions',()=>{
  const views=new Set(),regions=new Set(),gates=new Set(),biases=new Set();
  for(let frame=0;frame<=1800;frame++){
    const fraction=frame/1800;
    const {p}=tourPoint(1,fraction);
    assert.ok(validSnapshot(1,p));
    const j=junction({na:10**p.logNa,nd:10**p.logNd,temp:p.temp,bias:p.bias});
    views.add(p.view);
    if(p.view==='section')biases.add(Math.sign(j.currentDensity));
    const m=tourPoint(2,fraction).p;
    assert.ok(validSnapshot(2,m));
    const result=mosfet(m);
    gates.add(m.kind);
    regions.add(result.region);
    assert.ok(Number.isFinite(result.id)&&Number.isFinite(result.gm));
  }
  assert.deepEqual([...views],['lattice','section']);
  assert.deepEqual([...gates],['planar','fin','gaa']);
  assert.deepEqual([...regions].sort(),['cutoff','linear','saturation']);
  assert.deepEqual([...biases].sort(),[-1,0,1]);
  assert.equal(crystalDefault.temp,300);assert.equal(deviceDefault.vgs,1.2);
});

test('Visual substitution is deterministic, monotone and limited to fourfold-coordinated sites',()=>{
  assert.equal(lattice.atoms[latticeCenter].neighbors.length,4);
  for(const sample of ['si','p','n','pn']){
    let b=0,d=0;
    for(const log of [15,15.5,16,16.5,17]){
      const p={...crystalDefault,logNa:log,logNd:log,sample};
      const species=siteSpecies(p);
      assert.deepEqual(species,siteSpecies(p));
      assert.equal(species.length,lattice.atoms.length);
      for(const [i,s] of species.entries()){
        if(s==='Si')continue;
        assert.equal(lattice.atoms[i].neighbors.length,4);
        if(sample==='pn')assert.equal(s,lattice.atoms[i].coord[0]<0?'B':'P');
      }
      const nextB=species.filter(v=>v==='B').length;
      const nextD=species.filter(v=>v==='P').length;
      assert.equal(nextB>0,['p','pn'].includes(sample));
      assert.equal(nextD>0,['n','pn'].includes(sample));
      assert.ok(nextB>=b&&nextD>=d);
      b=nextB;d=nextD;
    }
  }
});

test('The plotted inversion layer follows the gradual-channel charge law at both endpoints and in between',()=>{
  for(const vov of [-.25,0,.002,.3,.75,1.9]){
    for(const vd of [0,.1,.30,.5,.75,2]){
      let prev=Math.max(vov,0);
      for(let k=0;k<=120;k++){
        const f=k/120;
        const q=inversionAt(f,vov,vd);
        assert.ok(q>=0&&q<=prev+1e-14);
        if(k===0)assert.ok(Math.abs(q-Math.max(0,vov))<=1e-14);
        if(k===120)assert.ok(Math.abs(q-Math.max(0,vov-vd))<=1e-14);
        if(vov>0){
          const d=Math.min(vd,vov);
          assert.ok(Math.abs(.5*(vov*vov-q*q)-f*(vov*d-.5*d*d))<1e-13);
        }
        prev=q;
      }
    }
  }
});

test('All 12 polarity, architecture and detail variants expose finite anchor coordinates and reversible geometry',()=>{
  const camera=new THREE.PerspectiveCamera();camera.position.set(5,3,14);
  const components=['source','drain','gate','channel','oxide','body','depletion'];
  for(const type of ['n','p'])for(const kind of ['planar','fin','gaa'])for(const compact of [true,false]){
    const s=type==='n'?1:-1;
    const device=createMos({type,kind,compact});
    const m=mosfet({type,vgs:s*1.3,vth:s*.4,vds:s*.9});
    device.update({...m,camera},1);
    const normal=new THREE.Box3().setFromObject(device.root);
    assert.ok(normal.min.x>=-4.1&&normal.max.x<=4.1);
    assert.ok(normal.min.y>=-2&&normal.max.y<=2.1);
    for(const name of components){
      assert.ok(device.anchors[name].every(Number.isFinite));
      assert.ok(device.part[name].children.length>0);
    }
    assert.ok(device.anchors.source[0]<device.anchors.gate[0]);
    assert.ok(device.anchors.gate[0]<device.anchors.drain[0]);
    const start=device.anchors.source[0];
    device.update({...m,camera,exploded:1,ghost:true},2);
    assert.ok(device.anchors.source[0]<start);
    assert.ok(device.part.gate.children.every(o=>o.material.transparent));
    device.update({...m,camera,exploded:0,ghost:false},3);
    assert.equal(device.anchors.source[0],start);
    assert.ok(device.part.gate.children.every(o=>!o.material.transparent));
    for(const vds of [0,.02,.88,1.2]){
      device.update({...mosfet({...m,vds:s*vds}),camera},4);
      if(compact)continue;
      const belt=device.root.getObjectByName('conventional-current');
      assert.equal(belt.visible,vds>0);
      if(vds>0)assert.ok(Math.sign(Math.cos(belt.rotation.y))===-s);
      const carriers=device.root.getObjectByName((type==='n'?'electron':'hole')+'-markers');
      assert.equal(carriers.visible,vds>0);
    }
    device.update({on:false,camera},5);
    if(!compact)assert.equal(device.root.getObjectByName('conventional-current').visible,false);
    device.root.traverse(o=>{
      if(!o.geometry)return;
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
    });
  }
});

