import {test} from 'node:test';
import assert from 'node:assert/strict';
import {design,W,H,congestion,clockTree} from '../src/city/layout.js';
const d=design(1450);
test('Placed rectangles are disjoint, row-aligned and cover all standard-cell sites',()=>{
 const sites=new Set();
 for(const b of d.blocks){
  for(let i=b.x;i<b.ex;i++)for(let j=b.z;j<b.ez;j++){
   assert.ok(i>=0&&i<W&&j>=0&&j<H);assert.ok(!sites.has(i+W*j));sites.add(i+W*j);
  }
  if(b.type==='std')assert.equal(b.cells.reduce((x,id)=>x+d.cells[id].w,0),b.w*b.d);
 }
});
test('Every routed net starts and ends inside the designated pin cell, with connected vias',()=>{
 const src=new Set();
 for(const n of d.nets){
  assert.ok(!src.has(n.source));src.add(n.source);assert.notEqual(n.source,n.sink);
  const [a,b]=n.segs,[start,turn,end]=n.vias;
  assert.equal(a.ex,b.x);assert.equal(a.ez,b.z);assert.equal(turn.x,b.x);assert.equal(turn.z,a.z);assert.equal(turn.to,b.m);
  assert.ok(a.m%2===1&&b.m===a.m+1&&a.z===a.ez&&b.x===b.ex);
  for(const [c,p] of [[d.cells[n.source],start],[d.cells[n.sink],end]]){
    assert.ok(Math.abs(c.x-p.x)<c.w/2&&Math.abs(c.z-p.z)<.5)
  }
 }
});
test('Integrated congestion demand equals Manhattan route length. Doubling capacity halves utilization',()=>{
 const a=congestion(d.nets,20),b=congestion(d.nets,40);
 assert.ok(Math.abs(a.bins.reduce((s,v)=>s+v.demand.reduce((i,j)=>i+j),0)*8-d.nets.reduce((s,x)=>s+x.dist,0))<1e-7);
 assert.equal(a.peak,2*b.peak);assert.ok(a.overflow>b.overflow);
});
test('Clock leaves have matched geometric lengths. Power vias never short unlike rails',()=>{
 for(let k=1;k<=4;k++){
 const c=clockTree(k);assert.equal(c.leaves.length,Math.pow(4,k));assert.equal(new Set(c.leaves.map(l=>l.distance)).size,1)
 }
 for(const a of d.power.vias){
  assert.equal(d.power.v.find(v=>v.x===a.x).rail,d.power.h.find(h=>h.z===a.z).rail);
 }
});

