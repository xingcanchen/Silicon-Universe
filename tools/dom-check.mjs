import fs from 'node:fs';
import {launch,url} from './host.mjs';
const b=await launch(),out='build/'+(process.argv[2]||'explore');
const errors=[],records=[];
try{
 fs.mkdirSync(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1600,height:900}});
 p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(url('build/app/index.html',{inspect:1,ch:8}));await p.waitForFunction(()=>window.__su);
 async function shot(name,wait=680){
  await p.waitForTimeout(wait);await p.evaluate(()=>document.fonts.ready);
  const info=await p.evaluate(()=>({
    scene:window.__su.scene(),ch:window.__su.ch,
    failure:document.querySelector('.su-failure,.su-glerror')?.innerText||null,
    over:[...document.querySelectorAll('.su-header,.su-footer,.su-rail,.su-tools,button,.su-stat')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+8).map(x=>x.className+' '+x.innerText.slice(0,28))
  }));
  records.push({name,...info});await p.screenshot({path:out+'/'+name+'.png'});
 }
 for(const i of [0,2,3,4,5,6,7,8,9,10,11]){
  if(i!==0){await p.locator('.fab-controls select').selectOption(String(i));await p.locator('.fab .su-rail input[type=range]').first().fill(i===8?'0.48':'1')}
  await shot('fab-'+String(i).padStart(2,'0'),800);
 }
 for(const id of ['city-route','city-heat','city-cell','city-grid','city-cut']){
  await p.evaluate(id=>window.__su.openChapter(7,id),id);
  await shot(id,1300);
  if(id==='city-cell'){for(const i of [3,4,0]){await p.locator('[data-scale="'+i+'"]').click();await shot('scale-'+i,2300)}}
 }
 for(const n of [1,2,3,4,5,6]){
  await p.evaluate(n=>window.__su.openChapter(n),n);await shot('chapter-'+n,1300);
 }
}finally{
 await b.close();fs.writeFileSync(out+'/report.json',JSON.stringify({records,errors},null,2));console.log('runs',records.length,'errors',errors.slice(0,2),records.filter(r=>r.failure||r.over.length));
}

