import {journey,hex32,number32} from '../src/journey/trace.js';
import {markup} from './template.js';
import {mount} from './scene.jsx';
const career=document.body.hasAttribute('data-case'),el=id=>document.getElementById(id);
let en=career,stage='EX',signed=false,stop=()=>{};
const t=(a,b)=>en?b:a;
const read=n=>signed?n|0:n>>>0;
function render(){
 const prev=[el('a')?.value??'7',el('b')?.value??'5'];
 stop();
 document.documentElement.lang=en?'en':'zh-CN';
 el('app').innerHTML=markup(career,en);
 [el('a').value,el('b').value]=prev;
 el('lang').onclick=()=>{en=!en;render()};
 for(const k of ['a','b'])el(k).oninput=calc;
 for(const b of document.querySelectorAll('[data-stage]'))b.onclick=()=>{stage=b.dataset.stage;calc()};
 el('sign').onclick=()=>{signed=!signed;calc()};
 calc();
 stop=mount(el('scene'),en)
}
function calc(){
 const a=number32(el('a').value),b=number32(el('b').value);
 const invalid=a==null||b==null;
 for(const [k,v] of [['a',a],['b',b]])el(k).setAttribute('aria-invalid',String(v==null));
 for(const b of document.querySelectorAll('[data-stage]')){
  b.setAttribute('aria-pressed',String(b.dataset.stage===stage));b.disabled=invalid
 }
 el('sign').textContent=signed?t('切换为无符号','View unsigned'):t('切换为有符号','View signed');
 el('sign').setAttribute('aria-pressed',String(signed));
 if(invalid){
  el('sum').textContent='…';el('code').textContent='−2147483648 … 4294967295';
  el('value').textContent='';el('check').textContent=t('请输入 32 位整数。','Enter two 32-bit integers.');return
 }
 const s=journey(a,b),r=s.cpu,frame=s.stages[stage],v=frame[stage],n=read(r.result);
 el('sum').textContent=String(n);
 const digits=Math.max(String(n).length,el('a').value.length,el('b').value.length);
 el('sum').parentElement.style.setProperty('--size',Math.min(9,38/digits)+'cqw');
 el('sum').parentElement.classList.toggle('wide',digits>5);
 el('code').textContent=r.program.map(p=>hex32(p.word)+'    '+p.text).join('\n');
 const info={
  IF:t('取指','Fetch')+' · PC '+hex32(v.pc)+'\n'+hex32(r.add.word),
  ID:t('译码与寄存器读取','Decode and read')+'\nx1 = '+read(v.a)+'   /   x2 = '+read(v.b),
  EX:t('旁路到执行级','Forward into execute')+'\n'+frame.forwards.map(x=>x.from+' → '+x.port.toUpperCase()+'   '+read(x.value)).join('     '),
  MEM:t('ADD 原样传递结果，不读写内存。','ADD passes through without a memory access.')+'\n'+hex32(v.value),
  WB:t('写回','Write-back')+'\nx3 ← '+read(frame.registers[3])
 };
 el('value').textContent=t('周期 ','Cycle ')+frame.cycle+'   /   '+info[stage];
 el('check').textContent='x3 = '+hex32(r.result)+'   ·   '+(signed?t('有符号','Signed'):t('无符号','Unsigned'))+'   ·   '+(s.verified?t('校验一致','Verified'):'×')
}
render();
