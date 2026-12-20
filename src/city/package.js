import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {plate,instances,pbr,brushed,paint,etch,group,range,lit} from '../gfx/parts.js';
import {PITCH,W,H,seeded,coord} from './layout.js';
// A stepped ceramic BGA substrate, solder balls, passives, escape traces and IO frame.
export function carrier(parent,hero=false){
 const base=group(parent),mount=group(parent),metal=brushed();
 const nickel=pbr(0xadbccc,.92,.36,{roughnessMap:metal}),graphite=pbr(0x25354b,.73,.33,{roughnessMap:metal});
 const copper=pbr(0xd89258,.89,.28,{roughnessMap:metal}),gold=pbr(0xebb879,.87,.27),
 alumina=pbr(0x192b40,.43,.47),dark=pbr(0x0d1824,.62,.27);
 const substrate=plate(base,graphite,[14,.53,12],[0,-1.11,0],.118);
 plate(base,dark,[13.94,.086,11.94],[0,-.843,0],.036);
 plate(base,copper,[13.92,.042,11.92],[0,-.937,0],.018).scale.set(1.013,1,1.014);
 plate(base,nickel,[13.86,.076,11.86],[0,-1.381,0],.035);
 plate(base,alumina,[13.75,.153,11.75],[0,-1.487,0],.046);
 const balls=[],lands=[];
 for(let i=0;i<36;i++)for(let j=0;j<31;j++){
  if(Math.abs(i-17.5)<9&&Math.abs(j-15)<7)continue;
  const x=(i-17.5)*.368,z=(j-15)*.368;
  balls.push([x,-1.693,z,.278,.31,.278]);lands.push([x,-1.564,z,.322,.028,.322])
 }
 instances(base,nickel,balls,new T.SphereGeometry(.5,10,7));instances(base,gold,lands,new T.CylinderGeometry(.5,.5,1,12));
 const rand=seeded(512),corners=[],caps=[],tips=[],edge=[],strips=[];
 for(let side=0;side<4;side++){
  const odd=side%2===1,sgn=side<2?1:-1;
  const emit=(target,k,y,r,width,height,depth,c)=>target.push(odd?[sgn*r,y,k,depth,height,width,c]:[k,y,sgn*r,width,height,depth,c]);
  const count=odd?64:76;
  for(let i=0;i<count;i++){
   const v=(i-(count-1)/2)*.164,r=odd?6.8:5.8;
   emit(edge,v,-.777,r,.091,.034,.18);
   emit(strips,v,-.793,r-.38,.013,.012,.67,i%4?0x997454:0xd6a674);
   emit(strips,v,-.79,r-.98,.019,.012,.44,0x384e67)
  }
  for(let j=0;j<(odd?12:15);j++)for(let k=0;k<3;k++){
   if(rand()<.18)continue;
   const a=(j-(odd?5.5:7))*.739+(k-1)*.163,r=(odd?6.135:5.22);
   emit(caps,a,-.718,r,.126,.156,.315,rand()<.64?0x58697b:0x332f30);
   for(let i of [-1,1])emit(tips,a,-.716,r+i*.158,.134,.16,.077);
  }
  for(let k=0;k<2;k++)emit(strips,0,-.794,(odd?6.44:5.53)+k*.043,odd?10.98:12.78,.01,.017,0xac7b48);
 }
 for(let sx of [-1,1])for(let sz of [-1,1])corners.push([sx*6.58,-.753,sz*5.57,.279,.09,.279]);
 instances(base,nickel,corners,new T.CylinderGeometry(.5,.5,1,24));
 instances(base,pbr(0xffffff,.36,.3),caps,new RoundedBoxGeometry(1,1,1,1,.069),true);
 instances(base,nickel,tips,new RoundedBoxGeometry(1,1,1,1,.068));
 instances(base,gold,edge);
 instances(base,pbr(0xffffff,.82,.3),strips);
 plate(mount,nickel,[11.49,.225,9.765],[0,-.67,0],.069);
 plate(mount,copper,[11.34,.08,9.616],[0,-.523,0],.036);
 plate(mount,dark,[11.24,.325,9.519],[0,-.322,0],.045);
 plate(mount,graphite,[11.02,.15,9.299],[0,-.084,0],.052);
 plate(mount,pbr(0x2b4962,.69,.25),[10.35,.066,8.67],[0,-.03,0],.02);
 const pads=[],pairs=[],connect=[];
 for(let i=0;i<4;i++){
  const odd=i%2,sgn=i<2?1:-1,n=odd?62:74;
  for(let j=0;j<n;j++){
   const x=(j-(n-1)/2)*.135,r=(odd?5.323:4.473)*sgn;
   pads.push(odd?[r,.032,x,.19,.065,.098]:[x,.032,r,.098,.065,.19]);
   pairs.push(odd?[r+sgn*.198,-.116,x,.122,.054,.081]:[x,-.116,r+sgn*.198,.081,.054,.122]);
   connect.push(odd?[r-sgn*.158,.021,x,.253,.023,.014]:[x,.021,r-sgn*.158,.014,.023,.253])
  }
 }
 const io=instances(mount,gold,pads,undefined,true);
 instances(mount,copper,pairs);instances(mount,nickel,connect);
 const bumps=[];
 for(let i=0;i<20;i++)for(let j=0;j<17;j++)bumps.push([(i-9.5)*.54,-.814,(j-8)*.54,.171,.12,.171]);
 instances(mount,copper,bumps,new T.SphereGeometry(.5,8,6));
 return {base,mount,substrate,io,explode(amount){base.position.y=-amount*1.45}}
}
function blockPattern(kind){
 const r=seeded(1309);
 return paint(512,512,(c,w,h)=>{
  c.fillStyle=kind==='sram'?'#1b3b58':'#1e2d45';c.fillRect(0,0,w,h);
  const n=kind==='sram'?4:3;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const l=500/n,x=6+i*l,y=6+j*l;
   c.fillStyle='#08172a';c.fillRect(x,y,l-6,l-6);
   for(let k=0;k<l-10;k+=4){
    c.fillStyle=r()>.12?(kind==='sram'?'#507ba4':'#8f6646'):'#e6b487';
    c.fillRect(x+2,y+2+k,l-10,1.45)
   }
   c.fillStyle=kind==='sram'?'#87b4d6':'#937551';
   for(let k=0;k<l-8;k+=16)c.fillRect(x+2+k,y+2,1,l-9);
  }
  c.strokeStyle='#bedafa';c.lineWidth=2;c.strokeRect(2,2,508,508)
 })
}
export function silicon(parent,d,hero=false){
 const core=group(parent),rnd=seeded(176),banks=[],rows=[],rails=[],fingers=[],pins=[],micro=[],nests=[],ink=brushed();
 const metal=pbr(0xffffff,.77,.34,{roughnessMap:ink});
 const smat=pbr(0xf9fcff,.6,.38,{map:blockPattern('sram')}),mmat=pbr(0xfbf4f3,.55,.44,{map:blockPattern('macro')});
 const blkcolors=[0x2c5376,0x17395c,0x365771,0x375b7d,0x365b85,0x234061];
 for(const b of d.blocks){
  const [x,z]=coord(b.cx,b.cz),w=b.w*PITCH,h=b.d*PITCH;
  const bank=b.type==='sram',std=b.type==='std';
  if(!std){
   const y=bank?.172:.165;
   const body=plate(core,pbr(bank?0x365477:0x7d5943,.68,.29),[w,y,h],[x,y*.5,z],.02);
   const cover=etch(core,w-.086,h-.086,x,y+.002,z,bank?smat:mmat);
   for(let s of [-1,1]){
    rails.push([x+s*(w*.5-.02),y+.002,z,.032,.014,h,0xc69259]);
    rails.push([x,y+.002,z+s*(h*.5-.025),w,.014,.032,0xe9bb80])
   }
   banks.push({body,cover,b});
  }else{
   nests.push([x,.024,z,w,.048,h,blkcolors[b.id%6]]);
   for(let i=0;i<=b.d;i++){
    const z0=z-h/2+i*PITCH;
    rails.push([x,.126,z0,w,.023,.012,i%2?0xaf7044:0x95adc2]);
   }
   for(let i=0;i<b.w;i+=5)rails.push([x-w/2+i*PITCH+.019,.135,z,.013,.009,h,0x6b9cc1])
  }
 }
 for(const c of d.cells){
  const [x,z]=coord(c.x,c.z);
  const w=c.w*PITCH-.012,h=PITCH-.019,top=.099+rnd()*.018;
  rows.push([x,(top+.046)/2,z,w,top-.046,h,blkcolors[Math.floor(rnd()*6)]]);
  const tint=rnd()<.36?0xe4ac77:0x89aff0;
  fingers.push([x,.122,z,.013,.012,.067,tint]);
  for(const s of [-1,1])pins.push([x+s*w*.295,.121,z,.023*c.w,.013,.052,s>0?0xa16547:0x256ab4]);
  if(!hero)for(let i=0;i<c.w;i++){
   micro.push([x-w*.5+(i+.5)*w/c.w,.136,z,.008,.007,.035,0xa5e1ee])
  }
 }
 instances(core,pbr(0xffffff,.68,.35),nests);
 const cells=instances(core,pbr(0xffffff,.58,.29),rows,undefined,true);
 const fin=instances(core,metal,fingers);
 const tops=instances(core,metal,pins);
 const links=instances(core,metal,rails);
 const l2=micro.length?instances(core,pbr(0xffffff,.72,.26),micro):null;
 const paths=[];
 // Reference marks and the keep-out boundary run along the four sides of the die.
 for(let s of [-1,1]){
  paths.push([s*5.066,.066,0,.021,.024,8.52,0xacc3e1],[0,.066,s*4.249,10.148,.024,.021,0xd5b489]);
  for(let i=0;i<3;i++){
    paths.push([s*(4.98-i*.025),.064,0,.013,.022,8.335,0x8299be],[0,.064,s*(4.16-i*.025),9.9,.023,.013,0x8babc5]);
  }
 }
 instances(core,metal,paths);
 return {core,cells,banks,fin,tops,links,l2}
}
export function glowSheet(parent,w,d,x,y,z,tint,strength=1){
 const tex=paint(256,256,c=>{
  const g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'#ffffff');g.addColorStop(.45,'#ffffff69');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,256,256)
 });
 return etch(parent,w,d,x,y,z,new T.MeshBasicMaterial({map:tex,color:tint,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:strength}))
}

