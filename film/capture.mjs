// Film the running build. Virtual time is installed only in an isolated inspection tab.
import {launch,url} from '../tools/host.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
const args=process.argv.slice(2),test=args.includes('--proof'),targets=args.filter(a=>a[0]!=='-');
const root='film/public/clips',review='build/takes';
for(const d of [root,review])fs.mkdirSync(d,{recursive:true});
const shots={
 home:[0],lattice:[1],junction:[1],mos:[2],gates:[2],
 xor:[3,'cmos-xor','free'],cell:[3,'cmos-xor'],alu:[4,'dig-add','free'],sequential:[4,'dig-register','free'],
 cpu:[5,'cpu-fib','free'],stall:[5,'cpu-load','free'],cache:[6,'mem-row','free'],
 route:[7],fabricate:[8],polish:[8],assembly:[9],binary:[9],forward:[9],bit:[9],switch:[9],result:[9],
 city:[7],pack:[8],heat:[7],endchip:[7]
};
const browser=await launch();
function virtual({name,ch,preset}){
 const params=name==='cell'?{view:'3d',labels:false,explode:.64,speed:.5}:name==='xor'?{A:0,B:0}:{};
 localStorage.setItem('su.1.'+(name==='cell'?'cinema.':'')+'params.'+ch+'.'+preset,JSON.stringify(params));
 let unix=10000,key=0,frames=new Map(),intervals=new Map(),origins=new WeakMap();
 performance.now=()=>unix;
 window.requestAnimationFrame=cb=>{frames.set(++key,cb);return key};
 window.cancelAnimationFrame=id=>frames.delete(id);
 window.setInterval=(cb,ms,...args)=>{intervals.set(++key,{cb:()=>cb(...args),ms,next:unix+ms});return key};
 window.clearInterval=id=>intervals.delete(id);
 const evt=(q,fn)=>{const el=document.querySelector(q);if(!el)throw Error('No '+q);fn(el)};
 const step=()=>evt('button[title="单步"]',el=>el.click());
 const btn=t=>{let b=[...document.querySelectorAll('button')].find(e=>e.innerText.trim()===t);if(!b)throw Error(t+' absent');b.click()};
 const tick=()=>new Promise(done=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();c.port2.close();done()};c.port2.postMessage(1)});
 const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 let prior=-.01,first=true;
 window.take=async({n,total,warm=false,dt=1/60})=>{
  const u=n/(total-1),at=x=>prior<x&&u>=x;
  unix+=dt*1000;
  const su=window.__su;
  if(!su)throw Error('Not mounted');
  if(!warm){
   for(const [id,item] of intervals)if(unix>=item.next-.01){item.next=unix+item.ms;if(item.ms!==200&&!(ch===1||ch===2))item.cb()}
  }
  const stage=(nums,breaks)=>nums[breaks.filter(x=>x<=u).length];
  let t=0;
  switch(name){
   case 'lattice':t=4.12*u;break;
   case 'junction':t=15.95+(u<.51?5.3*smooth(u/.48):6.25+6.35*smooth((u-.51)/.46));break;
   case 'mos':t=.52+6.45*smooth((u-.105)/.76);break;
   case 'gates':t=u<.29?11.3+u*4:u<.58?13.4+4*(u-.29):20.5+4.58*smooth((u-.58)/.39);break;
   case 'xor':if([.24,.42,.61,.79].some(at))step();break;
   case 'alu':if(at(.174)||at(.68))evt('button[aria-current=step]',b=>b.parentElement.nextElementSibling.querySelector("button").click());break;
   case 'sequential':if(at(.715)||at(.918))btn('半周期');break;
   case 'cpu':if([.05,.145,.264,.385,.51,.789,.91].some(at))step();break;
   case 'stall':if([.06,.22,.38,.52,.72,.91].some(at))step();break;
   case 'cache':if(at(.52))su.openChapter(6,'mem-column','free');
    if([.02,.06,.10,.14,.18,.22,.55,.59,.63,.67,.71,.75].some(at))step();
    if(at(.28)||at(.81))btn('执行到底');break;
   case 'route':t=7.20+4.8*u;break;
   case 'fabricate':t=2.8*stage([2,3,4],[.353,.60])+.12;break;
   case 'polish':t=2.8*(u<.485?7:8)+.13;break;
   case 'assembly':t=u<.175?0:4.2;break;
   case 'binary':t=stage([8.1,12.1,16.1],[.56,.78]);break;
   case 'forward':t=20.5;break;
   case 'bit':t=u<.331?24.5:28.5;break;
   case 'switch':t=u<.423?32.5:36.5;break;
   case 'result':t=u<.266?40.2:44.2;break;
   case 'city':t=1.8+4.98*smooth(u);break;
   case 'endchip':t=18.7+9.8*u;break;
   case 'heat':t=16.8;break;
   case 'pack':t=30.92;break;
  }
  if(su.cinematic&&t!==su.elapsed)su.seek(t);
  prior=u;
  await tick();
  if(first||su.cinematic&&t!==su.elapsed)await tick();
  first=false;
  const callbacks=frames;frames=new Map();
  for(const f of callbacks.values())f(unix);
  for(const a of document.getAnimations()){
   if(!origins.has(a)){a.pause();origins.set(a,unix)}
   a.currentTime=unix-origins.get(a);
  }
  if(document.querySelector('.su-failure'))throw Error(document.querySelector('.su-failure').innerText);
 };
}
try{
for(const name of targets.length?targets:Object.keys(shots)){
 const [ch,preset='',mode='cinema']=shots[name],dest=root+'/'+name+'.mp4',temp=root+'/.'+name+'.work.mp4';
 if(!test&&fs.existsSync(dest)&&!args.includes('--replace'))continue;
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 const cdp=await page.context().newCDPSession(page),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('page',e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text()); console.error(m.text().slice(0,160))}});
 await page.addInitScript(virtual,{name,ch,preset});
 await page.goto(url(undefined,{ch,preset,mode,lang:'zh',inspect:1,quality:'high'}));
 await page.waitForFunction(()=>!!window.__su,null,{polling:100,timeout:10000});
 let styles='.su-cinema,.ju-caption,.fab-caption,.phy-shot{display:none!important}';
 if([1,2,3,9].includes(ch)&&mode==='cinema')
  styles+='.su-rail,.su-tools,.ju-meta,.ju-bottom{display:none!important}';
 if(['lattice','gates','cell','assembly','binary','bit','result','switch','forward'].includes(name))
  styles+='.su-bottom,.phy-overlay{display:none!important}';
 await page.addStyleTag({content:styles});
 const sec=fs.existsSync('film/sound/'+name+'.wav')?fs.statSync('film/sound/'+name+'.wav').size/48000:9.55;
 const total=Math.ceil((Math.max(7,Math.min(sec,13))+.72)*60);
 const drive=(n,warm,dt)=>page.evaluate(o=>window.take(o),{n,total,warm,dt});
 for(let i=0;i<20;i++)await drive(0,true,.055);
 await page.evaluate(()=>document.fonts.ready.then(()=>true));
 await page.waitForTimeout(280);
 const start=performance.now();
 const p=!test&&spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','-','-an','-c:v','h264_nvenc','-preset','p5','-rc','constqp','-qp','12','-g','60','-bf','2','-pix_fmt','yuv420p','-movflags','+faststart',temp],{stdio:['pipe','ignore','inherit'],windowsHide:true});
 const done=p&&once(p,'exit');
 console.log('capture',name,total);
 const grab=async()=>Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:97,fromSurface:true,optimizeForSpeed:true})).data,'base64');
 for(let n=0;n<total;n+=test?4:1){
  await drive(n,false,test?4/60:1/60);
  const still=n===0||Math.floor(n*3/total)!==Math.floor((n-(test?4:1))*3/total)||n+(test?4:1)>=total;
  if(test&&!still)continue;
  const buf=await grab();
  if(still)fs.writeFileSync(review+'/'+name+'-'+String(n).padStart(4,'0')+'.jpg',buf);
  if(p&&!p.stdin.write(buf))await once(p.stdin,'drain');
  if(errors.length)throw Error(errors.join(','));
 }
 if(p){p.stdin.end();const [code]=await done;if(code!==0)throw Error('Encoder failed '+code);fs.renameSync(temp,dest)}
 console.log(name,'done',((performance.now()-start)/1e3).toFixed(1),'s');
 await page.close()
}
}finally{await browser.close()}

