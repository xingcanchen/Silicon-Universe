import fs from 'node:fs';
import {launch} from './host.mjs';
const logo=fs.readFileSync('assets/logo.svg','utf8').replace(/<svg[^>]+>/,'').replace('</svg>','');
const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none"><defs><linearGradient id="case" x2=".85" y2="1"><stop stop-color="#3f4147"/><stop offset=".42" stop-color="#1a1b21"/><stop offset="1" stop-color="#030306"/></linearGradient></defs><rect x="2" y="2" width="124" height="124" rx="29" fill="url(#case)" stroke="#575860" stroke-width="1.5"/><g transform="translate(16,16)">'+logo+'</g></svg>';
fs.writeFileSync('assets/icon.svg',icon);
const b=await launch();
try{
 const p=await b.newPage();let pngs=[];
 for(const n of [16,24,32,48,64,96,128,256,512,1024]){
  await p.setViewportSize({width:n,height:n});await p.setContent('<style>body{margin:0}svg{width:100%;display:block}</style>'+icon);
  const png=await p.screenshot({omitBackground:true});
  if(n<=256)pngs.push({n,png});
  if(n===1024)fs.writeFileSync('assets/icon.png',png);
 }
 const h=Buffer.alloc(6+16*pngs.length);
 h.writeUInt16LE(1,2);h.writeUInt16LE(pngs.length,4);let pos=h.length;
 pngs.forEach(({n,png},i)=>{const j=6+i*16;h[j]=h[j+1]=n%256;h.writeUInt16LE(1,j+4);h.writeUInt16LE(32,j+6);h.writeUInt32LE(png.length,j+8);h.writeUInt32LE(pos,j+12);pos+=png.length});
 fs.writeFileSync('assets/SiliconUniverse.ico',Buffer.concat([h,...pngs.map(x=>x.png)]));
}finally{await b.close()}

