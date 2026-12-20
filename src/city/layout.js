// Grid coordinates are abstract routing pitches, not foundry dimensions.
export const W=96,H=80,PITCH=.105;
export const coord=(x,z)=>[(x-W/2)*PITCH,(z-H/2)*PITCH];
export function seeded(seed){
 let s=seed>>>0;
 return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
}
const tiles=[
 ['SRAM 0','sram',2,2,20,19],['Vector A','std',22,2,40,19],['PLL','macro',42,2,54,13],['Vector B','std',56,2,74,19],['SRAM 1','sram',76,2,94,19],
 ['Decode','std',2,21,23,37],['ALU 0','std',25,21,40,37],['Control','std',42,15,54,29],['ALU 1','std',56,21,71,37],['Load · Store','std',73,21,94,37],
 ['I/O bridge','macro',42,31,54,49],
 ['Issue','std',2,43,23,59],['ALU 2','std',25,43,40,59],['Sequencer','std',42,51,54,65],['ALU 3','std',56,43,71,59],['Writeback','std',73,43,94,59],
 ['SRAM 2','sram',2,61,20,78],['Vector C','std',22,61,40,78],['PHY','macro',42,67,54,78],['Vector D','std',56,61,74,78],['SRAM 3','sram',76,61,94,78]
].map(([name,type,x,z,ex,ez],id)=>({name,type,x,z,ex,ez,id,cx:(ex+x)/2,cz:(ez+z)/2,w:ex-x,d:ez-z}));
export function placement(seed=1109){
 const rand=seeded(seed),cells=[],groups=tiles.map(t=>({...t,cells:[]}));
 for(const t of groups.filter(t=>t.type==='std')){
  for(let z=t.z;z<t.ez;z++){
   let x=t.x;
   while(x<t.ex){
    const w=Math.min(t.ex-x,[1,1,2,2,2,3][Math.floor(rand()*6)]);
    const cell={id:cells.length,w,x:x+w/2,z:z+.5,block:t.id,name:'INV_X'+[0,1,2,4][w],flip:z%2===1};
    cells.push(cell);t.cells.push(cell.id);x+=w;
   }
  }
 }
 return {blocks:groups,cells};
}
export function route(cells,blocks,count=680,seed=720){
 const rng=seeded(seed),nets=[],sourceOrder=cells.map(c=>c.id);
 // Partial Fisher–Yates for distinct launching pins.
 for(let i=0;i<Math.min(cells.length,count);i++){
  const j=i+Math.floor(rng()*(sourceOrder.length-i));
  [sourceOrder[i],sourceOrder[j]]=[sourceOrder[j],sourceOrder[i]];
  const a=cells[sourceOrder[i]];
  const targets=blocks[a.block].cells;
  const local=rng()<.63;
  let b;
  do {b=cells[local?targets[Math.floor(rng()*targets.length)]:Math.floor(rng()*cells.length)]}
  while(a.id===b.id||a.x===b.x||a.z===b.z);
  // Separate tracks per row, single preferred direction per layer. A global
  // signal rises through M1..3 and returns from M4 at its sink.
  const dx=(i%3-1)*.21,dz=((i*7)%5-2)*.15;
  const ax=a.x+a.w*.23,az=a.z+dz,bx=b.x-b.w*.23+dx,bz=b.z;
  const m=local?1:3,dist=Math.abs(ax-bx)+Math.abs(az-bz);
  const segs=[{m,x:ax,z:az,ex:bx,ez:az},{m:m+1,x:bx,z:az,ex:bx,ez:bz}];
  const vias=[{x:ax,z:az,from:0,to:m},{x:bx,z:az,from:m,to:m+1},{x:bx,z:bz,from:m+1,to:0}];
  nets.push({id:i,source:a.id,sink:b.id,segs,vias,dist,local,name:'N'+String(i).padStart(4,'0')});
 }
 return nets;
}
export function congestion(nets,capacity=38,layer=0){
 const cols=12,rows=10,pitch=8;
 const bins=Array.from({length:cols*rows},(_,id)=>({id,x:(id%cols+.5)*pitch,z:(Math.floor(id/cols)+.5)*pitch,demand:[0,0,0,0]}));
 for(const n of nets)for(const s of n.segs){
  const x0=Math.min(s.x,s.ex),x1=Math.max(s.x,s.ex),z0=Math.min(s.z,s.ez),z1=Math.max(s.z,s.ez);
  for(let iz=Math.floor(z0/pitch);iz<=Math.floor(z1/pitch);iz++)for(let ix=Math.floor(x0/pitch);ix<=Math.floor(x1/pitch);ix++){
   const dx=Math.min(x1,(ix+1)*pitch)-Math.max(x0,ix*pitch),dz=Math.min(z1,(iz+1)*pitch)-Math.max(z0,iz*pitch);
   bins[iz*cols+ix].demand[s.m-1]+=(dx+dz)/pitch;
  }
 }
 for(const b of bins){
  const use=layer?b.demand[layer-1]:Math.max(...b.demand);
  b.ratio=use/capacity;
 }
 return {bins,cols,rows,capacity,peak:Math.max(...bins.map(b=>b.ratio)),overflow:bins.filter(b=>b.ratio>1).length};
}
export function clockTree(depth=3){
 const segments=[],leaves=[];
 function branch(x,z,dx,dz,k,distance){
  if(!k){leaves.push({x,z,distance});return}
  for(const s of [-1,1]){
   const ex=x+dx*s;
   segments.push({x,z,ex,ez:z,k});
   for(const t of [-1,1]){
    const ez=z+dz*t;segments.push({x:ex,z,ex,ez,k});
    branch(ex,ez,dx/2,dz/2,k-1,distance+dx+dz);
   }
  }
 }
 branch(W/2,H/2,W/4,H/4,depth,0);
 return {segments,leaves}
}
export function grid(){
 const v=[],h=[],vias=[];
 for(let x=3;x<W;x+=6)v.push({x,z:1,ex:x,ez:H-1,rail:v.length%2});
 for(let z=4;z<H;z+=6)h.push({x:1,z,ex:W-1,ez:z,rail:h.length%2});
 for(const a of v)for(const b of h)if(a.rail===b.rail)vias.push({x:a.x,z:b.z,rail:a.rail});
 return {v,h,vias}
}
export function design(count=680){
 const p=placement();
 return {...p,nets:route(p.cells,p.blocks,count),clock:clockTree(),power:grid()}
}

