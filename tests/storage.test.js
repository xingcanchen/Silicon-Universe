import {test} from 'node:test';
import assert from 'node:assert/strict';
import {restore,save,clearParams,csv,vcd,readSettings} from '../src/shared/store.js';
const mock=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),get length(){return m.size},key:i=>Array.from(m.keys())[i],removeItem:k=>m.delete(k)}};
test('Settings and lab values round trip. Reset only affects the chosen chapter',()=>{
 const s=mock();
 assert.equal(save('prefs',{lang:'en',quality:'ultra',last:8},s),true);
 assert.equal(readSettings(s).lang,'en');assert.equal(readSettings(s).quality,'ultra');
 save('params.1.pn',{v:0.24,d:[1,0]},s); save('params.1.n',{v:8},s);save('params.2.n',{v:-1},s);
 assert.deepEqual(restore('params.1.pn',{v:0,d:[]},s),{v:0.24,d:[1,0]});
 clearParams(1,s);assert.deepEqual(restore('params.1.n',{v:0},s),{v:0});assert.deepEqual(restore('params.2.n',{v:0},s),{v:-1});
 assert.equal(s.length,2);assert.equal(readSettings(s).last,8);
});
test('Corrupt, stale and inaccessible snapshots degrade safely',()=>{
 const s=mock();s.setItem('su.1.prefs','{');
 assert.equal(readSettings(s).lang,'zh');
 save('prefs',{lang:null,last:42,quality:'bad',focus:'n'},s);
 assert.equal(readSettings(s).quality,'high');assert.equal(readSettings(s).last,0);assert.equal(readSettings(s).focus,true);
 assert.equal(clearParams(1,{get length(){throw Error('Storage disabled')}}),false);
 assert.equal(save('x',3,{}),false);assert.equal(restore('x',5,{}),5);
});
test('CSV preserves UTF-8, numeric signs, line breaks and quotes, neutralizes spreadsheet formulas',()=>{
 assert.equal(csv([['名','A,B','"x"'],[-2,'=9','a\nb']]),'\ufeff名,"A,B","""x"""\r\n-2,\'=9,"a\nb"\r\n');
});
test('VCD trace distinguishes high impedance, unknowns, vectors and transitions',()=>{
 const x=vcd([['tick','q','wide'],[10,0,15],[11,'Z',12],[12,null,12]]);
 assert.ok(x.includes('wire 4 v1'));assert.ok(x.includes('b1111 v1'));assert.ok(x.includes('#1\nzv0\nb1100 v1\n#2\nxv0'));
});

