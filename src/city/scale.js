import {PITCH,W,H} from './layout.js';

export const distances=[30,22.8,2.36,.37,.164];
export const zoomAspect=aspect=>Math.min(1,aspect/1.32);
export function scaleAt(distance,aspect,explode){
 const d=distance*zoomAspect(aspect);
 return d<.235?4:d<1.1?3:d<6?2:d<(distances[0]+distances[1])/2+3*explode?1:0
}
// A package-centred orbit initially points at the I/O bridge below the active region.
// When moving inside the die, choose the closest *placed* inverter to the pan target.
export function nearestCell(cells,x,z){
 const a=x/PITCH+W/2,b=z/PITCH+H/2;
 let best=Infinity,id=null;
 for(const cell of cells){
  const cost=(cell.x-a)**2+(cell.z-b)**2;
  if(cost<best){best=cost;id=cell.id}
 }
 return id
}
export function approachWeight(distance){
 const x=Math.min(1,Math.max(0,(6-distance)/4.74));
 return x*x*(3-2*x)
}

