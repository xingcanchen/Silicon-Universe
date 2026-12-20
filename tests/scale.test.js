import {test} from 'node:test';
import assert from 'node:assert/strict';
import {design,coord} from '../src/city/layout.js';
import {distances,scaleAt,zoomAspect,nearestCell,approachWeight} from '../src/city/scale.js';
test('All five camera stops agree with the scale indicator across aspect and explosion changes',()=>{
 for(const aspect of [.66,1,1.4,2.4])for(const x of [0,.55,1])distances.forEach((v,i)=>{
  const d=(v+(i<2?3*x:0))/zoomAspect(aspect);
  assert.equal(scaleAt(d,aspect,x),i);
 })
});
test('Free zoom targets a real inverter even over the I/O bridge. Every cell centre is selectable',()=>{
 const {cells}=design();const id=nearestCell(cells,0,0);
 assert.ok(Number.isInteger(id));assert.equal(cells[id].id,id);
 for(const c of cells)assert.equal(nearestCell(cells,...coord(c.x,c.z)),c.id);
 assert.equal(approachWeight(6),0);assert.equal(approachWeight(1.1),1);
 for(let d=.1;d<8;d+=.01)assert.ok(approachWeight(d)>=approachWeight(d+.01))
});
