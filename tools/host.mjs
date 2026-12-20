import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
export const url=(page='build/app/index.html',query={})=>pathToFileURL(path.resolve(page)).href+'?'+new URLSearchParams(query);
export const launch=async(options={})=>chromium.launch({executablePath:process.env.SU_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 headless:true,args:['--enable-gpu','--use-angle=d3d11','--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--force-color-profile=srgb'],...options});
export async function inspect({page,uri,out,wait=650}){
 const errors=[];
 page.on('pageerror',e=>{console.error('ERROR',e.message);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.error(m.type(),m.text().slice(0,2400));if(m.type()==='error')errors.push(m.text())}});
 await page.goto(uri);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(wait);
 if(out){fs.mkdirSync(path.dirname(out),{recursive:true});await page.screenshot({path:out})}
 const data=await page.evaluate(()=>{
  const canvas=document.querySelector('canvas.sugl');
  const gl=canvas?.getContext('webgl2');
  const ext=gl?.getExtension('WEBGL_debug_renderer_info');
  return {title:document.title,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,info:window.harness?.sceneInfo.current??window.__su?.scene?.(),size:canvas?[canvas.width,canvas.height]:null}
 });
 return {...data,errors};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [num='app',w=1600,h=900,query='',out='build/'+num+'.png',wait=650]=process.argv.slice(2);
 const browser=await launch();
 try{
 const page=await browser.newPage({viewport:{width:+w,height:+h}});
 const uri=url(isNaN(+num)?'build/'+num+'/index.html':'build/harness/'+num+'/index.html',new URLSearchParams(query));
 const result=await inspect({page,uri,out,wait:+wait});console.log(JSON.stringify(result,null,2));
 if(result.errors.length)process.exitCode=1;
 }finally{await browser.close()}
}
