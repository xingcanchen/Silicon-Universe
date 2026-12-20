// Measure the visible, packaged Electron application, never a media recording.
import {_electron} from 'playwright-core';
import {spawn} from 'node:child_process';
import {strict as assert} from 'node:assert';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
const target=process.argv[2]||'release/Silicon-Universe-win-x64/Silicon Universe.exe';
const out='evidence/performance',trial=process.env.SU_TEST_SUFFIX||'';
const profile=path.resolve('build/native-'+Date.now()+'/su-test-profile');
fs.mkdirSync(profile,{recursive:true});fs.mkdirSync(out,{recursive:true});
const seconds=+(process.env.SU_SECONDS||16),avg=a=>a.length?a.reduce((x,y)=>x+y)/a.length:null;
const round=n=>n==null?null:+n.toFixed(2),report={target,profile:'fresh',started:new Date(),seconds,cpu:os.cpus()[0].model,logicalCPUs:os.cpus().length,runs:[],errors:[]};
const save=()=>fs.writeFileSync(out+'/native'+trial+'.json',JSON.stringify(report,null,1));
const start=performance.now();
const proc=await _electron.launch({executablePath:path.resolve(target),env:{...process.env,SU_TEST_PROFILE:profile,SU_WINDOWED:'1'},timeout:40000});
let meter;
try{
 const w=await proc.firstWindow();w.setDefaultTimeout(25000);
 w.on('pageerror',e=>report.errors.push(e.message));
 w.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
 await w.waitForSelector('.home canvas.sugl');await w.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
 report.launchToHomeMs=round(performance.now()-start);
 report.windows=await proc.evaluate(({app,screen,BrowserWindow})=>{
  const d=screen.getPrimaryDisplay();const win=BrowserWindow.getAllWindows()[0];
  win.setFullScreen(true);
  return {size:d.size,hz:d.displayFrequency,scale:d.scaleFactor,packaged:app.isPackaged,version:process.versions.electron,chrome:process.versions.chrome,webgl:app.getGPUFeatureStatus().webgl2}
 });
 assert.ok(report.windows.packaged);
 const metrics=()=>proc.evaluate(({app})=>app.getAppMetrics().map(m=>({pid:m.pid,role:m.type,cpu:m.cpu.cumulativeCPUUsage,ws:m.memory.workingSetSize,private:m.memory.privateBytes})));
 const gpu=(await metrics()).find(x=>x.role==='GPU');
 assert.ok(gpu);report.gpuPid=gpu.pid;
 const samples=[];let buf='',warnings='';
 meter=spawn('pwsh.exe',['-NoProfile','-File',path.resolve('tools/gpu-meter.ps1'),'-GpuProcess',String(gpu.pid),'-Seconds',String(180+4*seconds)],{windowsHide:true});
 meter.stderr.on('data',d=>warnings+=d);
 meter.stdout.on('data',b=>{
  const lines=(buf+b.toString()).split(/\r?\n/);buf=lines.pop();
  for(const line of lines)if(line.trim())try{samples.push(JSON.parse(line))}catch{warnings+=line}
 });
 await w.evaluate(()=>localStorage.setItem('su.1.params.7.city-route',JSON.stringify({auto:true,level:1,explode:.72,count:1100})));
 for(const [trace,ch,preset] of [['Interconnect',7,'city-route'],['Lattice',1,'si-bonds'],['Home',0,'']]){
  await proc.evaluate(({app,BrowserWindow},query)=>BrowserWindow.getAllWindows()[0].loadFile(app.getAppPath()+'/build/app/index.html',{query}),{ch:String(ch),preset,quality:'high',inspect:'1',lang:'zh'});
  await w.waitForFunction(()=>window.__su?.scene());
  await w.evaluate(()=>document.fonts.ready.then(()=>true));
  await w.waitForTimeout(4150);
  if(!samples.length&&!warnings)for(let step=0;step<18&&!samples.length&&!warnings;step++)await w.waitForTimeout(500);
  const pre=await metrics(),from=Date.now();
  const r=await w.evaluate(ms=>new Promise((resolve,reject)=>{
   const c=document.querySelector('canvas.sugl'),gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const t=[],v=[],clock=performance.now();
   function frame(now){
    t.push(now);
    if(!v.length||v[v.length-1].status!==document.visibilityState)v.push({at:t.length,status:document.visibilityState});
    if(t.length<2||now-t[0]<ms){requestAnimationFrame(frame);return}
    resolve({times:t,draw:window.__su.scene(),visibility:v,display:[innerWidth,innerHeight,devicePixelRatio],renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'',elapsedMain:performance.now()-clock})
   }
   setTimeout(()=>reject(Error('No active renderer loop')),ms+15000);
   requestAnimationFrame(frame)
  }),1000*seconds);
  const to=Date.now(),post=await metrics();
  const dt=r.times.slice(1).map((x,i)=>x-r.times[i]);
  assert.ok(post.find(x=>x.pid===gpu.pid));
  const slow=dt.slice().sort((a,b)=>b-a).slice(0,Math.ceil(dt.length*.01));
  const cpuTime=post.reduce((s,m)=>s+m.cpu-(pre.find(x=>x.pid===m.pid)?.cpu??m.cpu),0);
  const used=samples.filter(m=>m.epoch>=from+1000&&m.epoch<=to);
  const summary={trace,display:r.display,fps:round(1000/avg(dt)),low:round(1000/avg(slow)),p99ms:round(slow.at(-1)),
   cpu:round(cpuTime*100000/(to-from)/report.logicalCPUs),
   wsMiB:round(post.reduce((s,m)=>s+m.ws,0)/1024),privateMiB:round(post.reduce((s,m)=>s+m.private,0)/1024),
   gpu:round(avg(used.map(x=>x.gpu))),gpu3D:round(avg(used.map(x=>x.gpu3D))),dedicatedMiB:round(avg(used.map(x=>x.dedicatedMiB))),gpuSamples:used.length};
  console.log(JSON.stringify(summary));
  report.runs.push({...summary,from,to,pre,post,draw:r.draw,renderer:r.renderer,visibility:r.visibility,frameIntervals:dt.map(round),used});save();
  await w.screenshot({path:out+'/desktop-'+trace+trial+'.jpg',type:'jpeg',quality:85});
 }
 report.gpuWarning=warnings.slice(-750);if(warnings)console.log('GPU meter:',report.gpuWarning);
 report.finished=new Date();assert.deepEqual(report.errors,[]);
}finally{
 if(meter&&!meter.killed)meter.kill();await proc.close();save()
}
