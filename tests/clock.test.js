import test from 'node:test';
import assert from 'node:assert/strict';
import {tourClock} from '../src/app/tour-clock.js';
test('Cinema clock preserves elapsed time when React defers and replays state updates',()=>{
 const tick=tourClock(140),updates=[340,540,740,940,1140,2140,2400].map(t=>tick(t));
 for(let pass=0;pass<2;pass++){
  const end=updates.reduce((v,advance)=>advance(v),0);
  assert.ok(Math.abs(end-2.26)<1e-9);
 }
});
test('A blocked tab never skips a scene, and a new clock excludes paused time',()=>{
 const tick=tourClock(0);const stop=tick(70000)(4);
 assert.equal(stop,5.25);assert.equal(tick(70200)(stop),5.45);
 const resumed=tourClock(200000);assert.equal(resumed(200100)(0),.1)
});

