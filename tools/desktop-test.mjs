import {_electron} from 'playwright-core';
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
const target=process.argv[2]||'release/Silicon-Universe-win-x64/Silicon Universe.exe';
const executablePath=path.resolve(target);
const dir=path.resolve('build/qa/desktop-'+Date.now()+'/su-test-profile');
const tmp=path.dirname(dir);
const dest=path.resolve(process.env.SU_DESKTOP_OUT||'evidence/desktop');fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(dest,{recursive:true});
const started=performance.now(),results={executable:target,started:new Date().toISOString(),errors:[]};
const app=await _electron.launch({executablePath,env:{...process.env,SU_WINDOWED:'1',SU_TEST_PROFILE:dir},timeout:30000});
try{
 const win=await app.firstWindow();
 win.on('request',r=>{if(/^https?:/.test(r.url()))results.errors.push('Unexpected network '+r.url())});
 win.on('pageerror',e=>results.errors.push(e.message));
 win.on('console',m=>{if(m.type()==='error')results.errors.push(m.text().slice(0,240))});
 await win.waitForSelector('.home canvas.sugl');
 await win.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
 results.launchToHomeMs=performance.now()-started;
 await win.evaluate(()=>document.fonts.ready);
 results.runtime=await app.evaluate(({app})=>({versions:process.versions,features:app.getGPUFeatureStatus(),packaged:app.isPackaged}));
 results.interface=await win.evaluate(()=>{const c=document.querySelector('canvas.sugl'),gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),bridge:typeof window.silicon?.capture,view:[innerWidth,innerHeight],node:typeof window.require}});
 assert.equal(results.interface.bridge,'function');assert.equal(results.interface.node,'undefined');assert.ok(results.runtime.packaged);
 await win.waitForTimeout(1000);
 await win.screenshot({path:dest+'/home.png'});
 // Intercept only the test process native destination dialog, then exercise capturePage and file I/O.
 await app.evaluate(({dialog,session},tmp)=>{
   dialog.showSaveDialog=async()=>({canceled:false,filePath:tmp+'/capture.png'});
   session.defaultSession.on('will-download',(_,item)=>{
    const m=/-(data|waves|vcd)-.+(\.vcd|\.csv)$/i.exec(item.getFilename());
    if(m)item.setSavePath(tmp+'/'+m[1]+m[2]);else item.cancel()
   });
 },tmp);
 await win.locator('[data-chapter="9"]').click();await win.waitForSelector('.ju-start');
 await win.waitForTimeout(1300);await win.locator('[data-action=export]').click();await win.locator('[data-save=png]').click();
 await win.waitForSelector('.su-toast');
 const png=fs.readFileSync(tmp+'/capture.png');
 assert.ok(png.length>50000);assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
 results.captured=png.length;results.pixels=[png.readUInt32BE(16),png.readUInt32BE(20)];
 fs.copyFileSync(tmp+'/capture.png',dest+'/capture.png');results.downloads={};
 for(const [save,ext,pattern] of [['data','csv',/0x002081B3[\r\n]+Verified,true,Unsigned result,12,/],['waves','csv',/WB_ADD[\s\S]*7,0,0,0,0,1,7,5,12,/],['vcd','vcd',/\$enddefinitions[\s\S]*#6[\s\S]*b1100 v7/]]){
  const filename=save+'.'+ext;
  await win.locator('[data-action=export]').click();
  await win.locator('[data-save='+save+']').click();
  for(let i=0;i<80&&!fs.existsSync(tmp+'/'+filename);i++)await win.waitForTimeout(125);
  const raw=fs.readFileSync(tmp+'/'+filename,'utf8');
  assert.match(raw,pattern);
  fs.copyFileSync(tmp+'/'+filename,dest+'/'+filename);results.downloads[filename]=fs.statSync(tmp+'/'+filename).size;
 }
 await win.locator('[data-journey="next"]').click();
 await win.waitForSelector('.ju-program');await win.locator('[data-chapter="8"]').click();await win.waitForSelector('.fab canvas.sugl');
 await win.locator('[data-fab=next]').click();await win.waitForSelector('.fab .su-rail [role=switch]');
 await win.locator('[data-chapter="5"]').click();await win.waitForSelector('.cpu5-metrics');
 await win.locator('[data-action="fullscreen"]').click();await win.waitForTimeout(350);results.fullScreen=await win.evaluate(()=>!!document.fullscreenElement);
 if(results.fullScreen)await win.locator('[data-action="fullscreen"]').click();
 assert.equal(results.errors.length,0);assert.ok(results.fullScreen);results.ok=true;
}finally{
 await app.close();fs.writeFileSync(dest+'/desktop.json',JSON.stringify(results,null,2));console.log(JSON.stringify({...results,runtime:results.runtime?.versions?.electron}))
}

