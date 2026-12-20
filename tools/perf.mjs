/** Isolate the build on real Chrome/ANGLE. Run after rendering, on an otherwise idle desktop. */
import {launch,url} from './host.mjs';
import fs from 'node:fs';
import os from 'node:os';
import {spawn,execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const browser=await launch();
const host=await browser.newBrowserCDPSession(),cores=os.cpus().length;
const pidInfo=async()=> (await host.send('SystemInfo.getProcessInfo')).processInfo;
const sys=(await host.send('SystemInfo.getInfo')).gpu;
const avg=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const round=x=>x==null?null:+x.toFixed(2);
const suffix=process.env.SU_TEST_SUFFIX||'',secs=+(process.env.SU_SECONDS||12);
fs.mkdirSync('evidence/performance',{recursive:true});
const env={started:new Date(),cpu:os.cpus()[0].model,cores,ramGiB:round(os.totalmem()/2**30),platform:os.version()+' '+os.release(),gpu:sys.devices[0],angle:sys.auxAttributes.glRenderer,chrome:browser.version(),secs,runs:[]};
const run=async(width,quality,ch,preset,trace)=>{
 const height=width*9/16;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 page.on('pageerror',e=>{throw e});
 await page.addInitScript(({ch,preset})=>{if(ch===7)localStorage.setItem('su.1.params.7.'+preset,JSON.stringify({auto:true,level:1,explode:.72,count:1100}))},{ch,preset});
 await page.goto(url(undefined,{quality,ch,preset,inspect:1}));
 await page.waitForFunction(()=>window.__su?.scene());
 await page.evaluate(()=>document.fonts.ready.then(()=>true));
 await page.waitForTimeout(3100);
 const gpu=spawn('nvidia-smi',['--query-gpu=utilization.gpu,memory.used','--format=csv,noheader,nounits','--loop-ms=400'],{windowsHide:true});
 let csv='';gpu.stdout.on('data',d=>csv+=d);
 const pre=await pidInfo(),t0=performance.now();
 const sample=await page.evaluate(async ms=>{
  const frames=[];
  return await new Promise(resolve=>{
   function raf(t){
    frames.push(t);
    if(t-frames[0]>=ms){resolve({frames,draw:window.__su.scene()});return}
    requestAnimationFrame(raf)
   }requestAnimationFrame(raf)
  })
 },secs*1000);
 const post=await pidInfo(),dt=performance.now()-t0;
 gpu.kill();
 const samples=csv.trim().split(/\r?\n/).map(x=>x.split(',').map(Number)).filter(x=>x.length===2&&x.every(Number.isFinite));
 const diff=post.reduce((sum,now)=>sum+now.cpuTime-(pre.find(p=>p.id===now.id)?.cpuTime??now.cpuTime),0);
 const snapshot=+execFileSync('powershell.exe',['-NoProfile','-Command','(Get-Process -Id '+post.map(p=>p.id).join(',')+' -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum'],{encoding:'utf-8',windowsHide:true});
 const intervals=sample.frames.slice(1).map((f,i)=>f-sample.frames[i]);
 const worst=intervals.slice().sort((a,b)=>b-a).slice(0,Math.ceil(intervals.length*.01));
 const row={width,height,quality,trace,frames:intervals.length,elapsed:round(avg(intervals)*intervals.length/1e3),fps:round(1000/avg(intervals)),low:round(1000/avg(worst)),cpu:round(100000*diff/dt/cores),gpu:round(avg(samples.map(s=>s[0]))),vramMiB:round(avg(samples.map(s=>s[1]))),ramMiB:round(snapshot/2**20),draw:sample.draw};
 console.log(JSON.stringify(row));
 env.runs.push({...row,intervals:intervals.map(round),samples,pre,post});
 fs.writeFileSync('evidence/performance/run'+suffix+'.json',JSON.stringify(env,null,1));await page.close();
};
try{
 for(const width of [1920,2560,3840]){
  for(const args of [[7,'city-route','Interconnect'],[1,'si-bonds','Lattice'],[0,'','Home']]){
   await run(width,'high',...args);
   if(width===3840&&args[0]===7)for(const q of ['eco','ultra'])await run(width,q,...args);
  }
 }
}finally{await browser.close()}

