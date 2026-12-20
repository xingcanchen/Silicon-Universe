// Build the lab workbook from the same bilingual records exposed by the running app.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {launch,url} from './host.mjs';
import {chapters,num} from '../src/app/catalog.js';
const b=await launch();
try {
 const p=await b.newPage();
 await p.goto(url(undefined,{inspect:1}));
 await p.waitForFunction(()=>window.__su?.all.length>0);
 const labs=await p.evaluate(()=>window.__su.all);
 assert.equal(new Set(labs.map(e=>e.id)).size,49);
 const out=['# 49 个实验 · Lab workbook','',
 '按 Ctrl+K 搜索任一实验名，选中相应实验。先预测结果，再依次操作。可用 Ctrl+E 保存两份 CSV 比较变化。重置会恢复本章所有预设的参数，实验完成记录保留。','',
 'Press Ctrl+K, search for a title, then open the experiment. Predict the outcome before changing one variable at a time. Save CSV snapshots with Ctrl+E. Reset restores every preset in the chapter and keeps completion marks.','',
 '第一次使用建议从「追踪 7 + 5」开始。然后尝试逻辑门、按位加法与转发，最后回来检验进位和溢出。','',
 'For a first visit, start with “Follow 7 + 5”. Try gates, bitwise addition and forwarding. Return to check carry and overflow.',''];
 for (const c of chapters){
  const list=labs.filter(x=>x.ch===c.n);assert.ok(list.length);
  console.log(num(c.n),list.map(e=>e.title[0]).join(' / '));
  out.push('## '+num(c.n)+' · '+c.name.join(' / '),'');
  for (const [index,e] of list.entries()){
   for(const a of [e.title,e.goal,...e.steps])assert.ok(a.length===2&&a.every(s=>typeof s==='string'&&s.trim()));
   out.push('### '+num(c.n)+'.'+num(index+1)+'　'+e.title.join(' / '),'',e.goal[0]+'  ',e.goal[1],'');
   e.steps.forEach(([zh,en],j)=>out.push((j+1)+'. '+zh+'  ','   '+en));
   out.push('');
  }
 }
 fs.writeFileSync('docs/LABS.md',out.join('\n'));
 const data=JSON.stringify({labs,chapters:chapters.map(({n,short,name})=>({n,short,name}))}).replaceAll('<','\\u003c');
 const html=fs.readFileSync('tools/workbook.html','utf8').replace('__DATA__',()=>data);
 fs.writeFileSync('Guide.html',html);
} finally{await b.close()}

