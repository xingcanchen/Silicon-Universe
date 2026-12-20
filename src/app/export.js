import {csv,vcd} from '../shared/store.js';
import {toPng} from 'html-to-image';
export function download(filename,file){
 const link=document.createElement('a');
 const data=typeof file==='string'?file:URL.createObjectURL(file);
 link.href=data;link.download=filename;document.body.appendChild(link);link.click();link.remove();
 if(typeof file!=='string')setTimeout(()=>URL.revokeObjectURL(data),60000)
}
export async function exportFile(which,snapshot,ch){
 const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,22);
 const name='Silicon-Universe-'+(ch?'Ch0'+ch:'Home')+'-'+which+'-'+stamp;
 if(which==='png'){
  await document.fonts.ready;
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  if(window.silicon?.capture)return await window.silicon.capture(name+'.png');
  const uri=await toPng(document.getElementById('app'),{backgroundColor:'#090e16',pixelRatio:1,skipFonts:true,filter:node=>!node.classList?.contains('su-toast')});
  download(name+'.png',uri);return true;
 }
 const data=which==='data'?snapshot?.data:snapshot?.waves;
 if(!data?.length)return false;
 const isVCD=which==='vcd';
 const file=new Blob([isVCD?vcd(data):csv(data)],{type:isVCD?'text/plain':'text/csv;charset=utf-8'});
 download(name+(isVCD?'.vcd':'.csv'),file);return true
}

