import {test} from 'node:test';import assert from 'node:assert/strict';
import {waferMap,layersAt,sequence} from '../src/fab/process.js';
test('Twelve-step positive resist, implant and copper CMP stack',()=>{
 assert.equal(sequence.length,12);const x=sequence.map((_,i)=>layersAt(i));
 assert.equal(x[0].oxide,0);assert.equal(x[1].oxide,1);assert.equal(x[2].exposed,1);
 assert.equal(x[3].openResist,0);assert.equal(x[3].resist,1);assert.equal(x[3].windowOxide,1);
 assert.equal(x[4].windowOxide,0);assert.equal(x[5].resist,0);assert.equal(x[5].implant,1);
 assert.equal(x[6].film,1);assert.equal(x[7].contact,1);assert.equal(x[7].excess,1);assert.equal(x[8].excess,0);assert.equal(x[8].copper,1)
});
test('Film and material boundaries are continuous with split-stage playback',()=>{
 for(let i=0;i<11;i++){assert.deepEqual(layersAt(i,1),layersAt(i+1,0));for(let t=0;t<=1;t+=.05)for(const v of Object.values(layersAt(i,t)))assert.ok(v>=0&&v<=1)}
});
test('All four die corners stay in the wafer, seeded yield is reproducible and monotone',()=>{
 for(const d of [200,300])for(const p of [10,16,24,32]){
  const a=waferMap(d,p,0),b=waferMap(d,p,.1),c=waferMap(d,p,.5);
  assert.equal(a.ratio,1);assert.ok(b.ratio>=c.ratio);assert.deepEqual(b,waferMap(d,p,.1));
  for(const s of a.sites)assert.ok(Math.hypot(Math.abs(s.x)+p/2,Math.abs(s.z)+p/2)<=d/2-3);
  assert.ok(Math.abs(c.expectation-Math.exp(-p*p*.005))<1e-10)
 }
 assert.throws(()=>waferMap(300,0,.1));assert.throws(()=>waferMap(200,10,-1));
});
