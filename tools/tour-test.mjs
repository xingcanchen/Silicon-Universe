// Real-time run. No media files, timer acceleration, or direct navigation.
import {launch,url} from './host.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='evidence/tour',report={started:new Date(),chapters:[],errors:[],frames:[]};
fs.mkdirSync(dir,{recursive:true});
const browser=await launch(),page=await browser.newPage({viewport:{width:1600,height:900}});
const save=()=>fs.writeFileSync(dir+'/tour.json',JSON.stringify(report,null,2));
try{
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
 page.on('request',q=>{if(/^https?:/.test(q.url()))report.errors.push(q.url())});
 await page.addInitScript(()=>{
  localStorage.setItem('su.1.params.9.',JSON.stringify({a:31,b:-1,signed:true}));
  localStorage.setItem('su.1.params.5.',JSON.stringify({custom:'addi x2,x0,42'}));
 });
 await page.goto(url(undefined,{inspect:1,lang:'zh'}));await page.waitForSelector('.home .sugl');
 const original=await page.evaluate(()=>({...localStorage}));
 const t=Date.now();
 await page.keyboard.press('c');await page.waitForSelector('.su-cinema');
 await page.waitForFunction(()=>!!document.fullscreenElement);
 await page.evaluate(()=>{
  window.tourWatch={chapters:[],frames:[],faults:[]};
  setInterval(()=>{
   const a=window.tourWatch,n=window.__su.ch;
   if(a.chapters.at(-1)!==n)a.chapters.push(n);
   const f=document.querySelector('[data-journey-frame]')?.dataset.journeyFrame;
   if(n===9&&f!==undefined&&a.frames.at(-1)!==+f)a.frames.push(+f);
   if(document.querySelector('.su-failure, .su-glerror'))a.faults.push([n,Date.now()]);
  },120)
 });
 for(let n=1;n<=9;n++){
  await page.waitForFunction(n=>window.__su.ch===n&&window.__su.elapsed>1,n,{timeout:65000});
  if(n===1){
   await page.keyboard.press('Space');await page.waitForFunction(()=>window.__su.paused);
   const frozen=await page.evaluate(()=>window.__su.elapsed);
   await page.waitForTimeout(1150);assert.equal(await page.evaluate(()=>window.__su.elapsed),frozen);
   await page.keyboard.press('Space');report.pauseVerified=true
  }
  await page.waitForFunction(()=>window.__su.elapsed>=window.__su.duration*.54||window.__su.paused,null,{timeout:85000});
  const s=await page.evaluate(()=>{const {duration,elapsed,cinematic,ch}=window.__su;return {ch,duration,elapsed,cinematic,full:!!document.fullscreenElement,title:document.title}});
  assert.ok(s.cinematic&&s.full&&s.ch===n);s.time=(Date.now()-t)/1000;s.visible=await page.evaluate(()=>document.visibilityState);report.chapters.push(s);
  await page.screenshot({path:dir+'/chapter-'+n+'.jpg',type:'jpeg',quality:88});
  console.log(s.title,s.elapsed);save()
 }
 await page.waitForFunction(()=>window.__su.ch===9&&window.__su.paused,null,{timeout:80000});
 const info=await page.evaluate(()=>({watch:window.tourWatch,output:document.querySelector('[data-journey-frame="11"]')?.innerText,stored:{...localStorage}}));
 report.frames=info.watch.frames;report.wallSeconds=(Date.now()-t)/1000;report.result=info.output;
 await page.screenshot({path:dir+'/end.jpg',type:'jpeg',quality:91});
 assert.deepEqual(info.watch.chapters,[1,2,3,4,5,6,7,8,9]);assert.deepEqual(info.watch.faults,[]);
 assert.deepEqual(report.frames,Array.from({length:12},(_,i)=>i));assert.match(info.output,/12/);
 assert.deepEqual(info.stored,original);report.storageUnchanged=true;
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.fullscreenElement&&!window.__su.cinematic);
 report.exitChapter=await page.evaluate(()=>window.__su.ch);
 assert.equal(report.exitChapter,9);
 const expected=report.chapters.reduce((s,x)=>s+x.duration,0);
 report.nominalSeconds=expected;
 assert.ok(Math.abs(report.wallSeconds-expected)<15,'Elapsed drift '+report.wallSeconds+' vs '+expected);
 assert.deepEqual(report.errors,[]);report.passed=true;console.log('PASS nine chapters and 12 layers',report.wallSeconds);
}finally{save();await browser.close()}

