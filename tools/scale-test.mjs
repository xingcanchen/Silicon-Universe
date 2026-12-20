import {launch,url} from './host.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dest=process.argv[2]||'evidence/scale';fs.mkdirSync(dest,{recursive:true});
const browser=await launch(),issues=[],records=[];
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 page.on('pageerror',e=>issues.push(e.message));
 await page.goto(url(undefined,{inspect:1,ch:7,lang:'en'}));
 await page.locator('.city .sugl').waitFor();
 const level=i=>page.locator('[data-scale="'+i+'"]');
 const shot=async(name,expected,delay=850)=>{
  await page.waitForTimeout(delay);
  const data=await page.evaluate(()=>{
   const c=document.querySelector('canvas.sugl');
   const labels=[...document.querySelectorAll('.su-tag:not([hidden])')].map(e=>e.textContent);
   const actual=Number(document.querySelector('[data-scale].on')?.dataset.scale);
   const tmp=document.createElement('canvas');tmp.width=80;tmp.height=45;const ctx=tmp.getContext('2d');
   ctx.drawImage(c,0,0,tmp.width,tmp.height);
   const a=ctx.getImageData(0,0,tmp.width,tmp.height).data;
   return {actual,labels,pixels:[...a].filter((n,i)=>i%4===3&&n>40).length,cell:window.__su.snapshot().data[1].slice(0,4)}
  });
  records.push({name,expected,...data});console.log(name,data.actual,data.labels.join(' | '),data.pixels);
  if(expected!==null&&data.actual!==expected)issues.push(name+' expected '+expected+' found '+data.actual);
  if(expected>=3&&!data.labels.some(x=>/^[PN]MOS/.test(x)))issues.push(name+' off-centre pointer');
  if(!data.pixels)issues.push(name+' empty canvas');
  await page.screenshot({path:dest+'/'+name+'.jpg',quality:86,type:'jpeg'})
 };
 await shot('package',0);
 for(let i=1;i<=4;i++){await level(i).click();await shot('scale-'+i,i,1870)}
 await page.locator('.city-state button').click();
 assert.equal((await page.locator('.city-state b').innerText()).replaceAll(' ',''),'Y=0');
 await level(0).click();await shot('return',0,2200);
 await page.locator('.su-tools button').first().click();
 await page.waitForTimeout(1100);
 const c=page.locator('.city .sugl');await c.hover();
 for(let j=1;j<=12;j++){
  await page.mouse.wheel(0,-550);
  await page.waitForTimeout(150);
  if([3,5,7,9,11].includes(j))await shot('zoom-'+String(j).padStart(2,'0'),j>=11?4:null,180)
 }
 await shot('close',4,760);
 await level(0).click();await page.waitForTimeout(2350);
 await page.locator('.city [role=switch]').first().click();await page.waitForTimeout(750);
 await page.locator('[data-action=pause]').click();await page.waitForTimeout(1600);
 const hold=()=>page.evaluate(()=>document.querySelector('.sugl').toDataURL('image/png'));
 const a=await hold();await page.waitForTimeout(700);const b=await hold();
 if(a!==b)issues.push('scene changed under global pause');
 console.log('pause stable',a===b);
 await page.locator('[data-action=pause]').click();await page.waitForTimeout(600);assert.notEqual((await hold())===b,true);
}finally{
 await browser.close();fs.writeFileSync(dest+'/report.json',JSON.stringify({records,issues},null,2));
}
assert.deepEqual(issues,[]);

