import fs from 'node:fs';
import {build} from 'esbuild';
import {launch,url} from './host.mjs';
import assert from 'node:assert/strict';
import {markup} from '../site/template.js';
const where=process.argv[2]||'site';
if(where==='site'){
 await build({entryPoints:['site/page.js'],bundle:true,minify:true,outfile:'site/app.js',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
 fs.mkdirSync('site/fonts',{recursive:true});
 fs.copyFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','site/fonts/inter.woff2');
 fs.copyFileSync('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2','site/fonts/plex.woff2');
 fs.copyFileSync('assets/logo.svg','site/logo.svg');
 fs.copyFileSync('THIRD_PARTY_NOTICES.txt','site/THIRD_PARTY_NOTICES.txt');
 if(!fs.existsSync('site/film.mp4')||fs.statSync('site/film.mp4').mtimeMs<fs.statSync('media/Silicon-Universe-60s.mp4').mtimeMs)fs.copyFileSync('media/Silicon-Universe-60s.mp4','site/film.mp4');
 for(const page of ['index','portfolio']){
  const career=page==='portfolio';
  const html='<!doctype html><html lang="'+(career?'en':'zh-CN')+'"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="'+(career?'An interactive hardware case study. Follow a real RV32I addition into its transistor network.':'九个交互式实验室，从半导体物理到流水线，跟随一次真实的 7 + 5 计算。')+'"><title>Silicon Universe · '+(career?'Engineering case study':'硅基宇宙')+'</title><link rel="icon" href="logo.svg"><link rel="stylesheet" href="page.css"><link rel="stylesheet" href="interactive.css"></head><body '+(career?'data-case':'')+'><div id="app">'+markup(career,career)+'</div><script src="app.js"></script></body></html>';
  fs.writeFileSync('site/'+page+'.html',html);
 }
}
const browser=await launch();
const evidence='evidence/ui',out={base:where,started:new Date(),runs:[],errors:[]};fs.mkdirSync(evidence,{recursive:true});
try{
 for(const page of ['index','portfolio']){
  for(const [width,height] of [[1440,900],[393,852]]){
   const mobile=width<740;
   const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
   p.setDefaultTimeout(14000);
   p.on('pageerror',e=>out.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')out.errors.push(m.text().slice(0,180))});
   p.on('request',r=>{if(/^https?:/.test(r.url()))out.errors.push('Network '+r.url())});
   await p.goto(url(where+'/'+page+'.html'));
   await p.evaluate(()=>document.fonts.ready.then(()=>true));
   assert.equal(await p.locator('output').innerText(),'12');
   if(!mobile){
    await p.waitForSelector('.model.live .sugl');
    await p.waitForTimeout(900);
    if(where==='site'&&page==='index'){
      const jpg=await p.evaluate(()=>document.querySelector('.sugl').toDataURL('image/jpeg',.97).split(',')[1]);
      fs.writeFileSync('site/img/orbit.jpg',Buffer.from(jpg,'base64'))
    }
   }
   const base=evidence+'/'+page+width;
   await p.screenshot({path:base+'.png'});
   await p.locator('#trace').scrollIntoViewIfNeeded();
   await p.evaluate(()=>document.getElementById('trace').scrollIntoView({behavior:'instant'}));
   await p.screenshot({path:base+'-trace.jpg',type:'jpeg',quality:87});
   await p.locator('[data-stage=ID]').click();assert.match(await p.locator('#value').innerText(),/x1 = 0.*x2 = 0/);
   await p.locator('[data-stage=EX]').click();assert.match(await p.locator('#value').innerText(),/WB.*7.*MEM.*5/);
   await p.locator('#a').fill('37');await p.locator('#lang').click();assert.equal(await p.locator('output').innerText(),'42');
   await p.locator('#a').fill('2147483647');await p.locator('#b').fill('1');
   await p.locator('#sign').click();assert.equal(await p.locator('output').innerText(),'-2147483648');
   await p.locator('[data-stage=WB]').click();assert.match(await p.locator('#value').innerText(),/-2147483648/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
   await p.locator('#a').fill('-2147483648');await p.locator('#b').fill('4294967295');
   const overflow=await p.evaluate(()=>[...document.querySelectorAll('#a,#b,#sum,.report,pre,.pipe')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.tagName,e.id,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(overflow,[]);
   await p.locator('#a').fill('4294967296');assert.equal(await p.locator('output').innerText(),'…');
   await p.evaluate(async()=>{const video=document.querySelector('video');video.muted=true;await video.play()});
   await p.waitForFunction(()=>document.querySelector('video').currentTime>.15);
   assert.deepEqual(out.errors,[]);
   out.runs.push({page,width,height,model:await p.locator('.model.live').count()?'WebGL':'Fallback',video:await p.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]),pipeline:true,overflow:true});
   await p.close();console.log('PASS',page,width)
  }
 }
}finally{await browser.close();fs.writeFileSync(evidence+'/pages.json',JSON.stringify(out,null,2))}

