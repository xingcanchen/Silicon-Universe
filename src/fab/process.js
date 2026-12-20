import {seeded} from '../city/layout.js';
export const sequence=[
 ['晶圆制造','Wafer preparation','单晶硅','Single-crystal Si','硅锭切片后研磨、抛光。圆片上的每颗裸片都从这块平整表面开始。','Slice a single-crystal ingot, then lap and polish the wafer. The flat surface is the starting point for each die.'],
 ['氧化','Oxidation','二氧化硅','SiO₂','在硅表面生长氧化层。这里把它用作掺杂窗口的掩蔽层。','Grow silicon dioxide at the surface. This oxide acts as a mask for the implant windows.'],
 ['光刻曝光','Exposure','正性光刻胶','Positive resist','涂胶后通过掩模曝光。亮区发生化学变化，显影时更易溶解。','Coat the wafer with resist. Light passing through the mask makes exposed regions easier to dissolve.'],
 ['显影','Development','图形化光刻胶','Patterned resist','显影液去除曝光的正胶，打开两个窗口。此时下面的氧化层仍在。','Developer removes exposed positive resist, opening two windows. The oxide below is still intact.'],
 ['刻蚀','Etching','开窗氧化层','Etched oxide','以余下的光刻胶作保护，刻掉窗口中的氧化物，露出硅表面。','The remaining resist protects the oxide while etching opens selected areas down to silicon.'],
 ['离子注入','Implantation','掺杂硅','Doped silicon','开窗区接受掺杂离子。去胶、退火并激活掺杂的过程在这里合并表示。','Ions enter the open regions. Resist stripping, annealing and dopant activation are condensed into this step.'],
 ['薄膜沉积','Film deposition','层间介质','Interlayer dielectric','覆盖绝缘介质。下一步会重复光刻和刻蚀，形成连线沟槽及接触孔。','Deposit an insulating film. A new patterning cycle defines interconnect trenches and contacts next.'],
 ['金属互连','Metallization','铜与接触结构','Cu and contacts','再次开孔，形成接触结构并填充铜沟槽。为填满凹槽，表面留有多余的铜。','Open contacts and trenches, form contact plugs, then fill with copper. A continuous copper overburden remains.'],
 ['化学机械平坦化','CMP','铜和介质','Cu and dielectric','抛光去除多余金属，使相邻导线分离并恢复平整表面。','Polishing removes excess metal, isolates adjacent lines and restores a planar surface.'],
 ['晶圆测试','Wafer probe','探针与焊盘','Probes and pads','探针接触测试焊盘，逐颗记录结果。图中的良率来自可复现的随机缺陷模型。','Probe pads on each die and record the outcome. This map uses a seeded random defect model.'],
 ['切割','Dicing','独立裸片','Singulated dies','沿切割道分离裸片，选出通过测试的芯片。边缘不完整的裸片未计入。','Separate dies along the streets and pick those that passed. Incomplete edge dies are excluded.'],
 ['封装','Packaging','封装基板与散热盖','Substrate and lid','将合格裸片连接到基板，提供外部电气连接、机械保护与散热路径。','Attach a passing die to its substrate. The package provides I/O, mechanical protection and a path for heat.']
];
const sat=t=>t<1e-12?0:t>1-1e-12?1:t;
export function layersAt(stage,fraction=1){
 const u=sat(fraction),t=stage+u;
 const advance=k=>sat(t-k);
 return {
 oxide:advance(1),windowOxide:advance(1)*(1-advance(4)),
 resist:sat((t-2)*3)*(1-sat((t-5.73)/.27)),exposed:sat((t-2.32)/.55)*(1-advance(3)),openResist:sat((t-2)*3)*(1-advance(3)),
 implant:sat((t-5)/.76),film:advance(6),cut:sat((t-7)*3),contact:sat((t-7.32)*4.7),
 copper:sat((t-7.54)*4.4),excess:sat((t-7.77)/.23)*(1-advance(8))
 }
}
export function waferMap(diameter=300,pitch=16,density=.1,seed=890){
 if(![200,300].includes(diameter)||!(pitch>=8&&pitch<=36)||!Number.isFinite(density)||density<0||density>1)throw RangeError('Wafer input');
 const rng=seeded(seed),radius=diameter/2-3,limit=Math.floor(radius/pitch),sites=[];
 const area=(pitch/10)**2,expectation=Math.exp(-density*area);
 for(let j=-limit;j<=limit;j++)for(let i=-limit;i<=limit;i++){
  const edge2=((Math.abs(i)+.5)**2+(Math.abs(j)+.5)**2)*pitch**2;
  if(edge2>radius*radius)continue;
  sites.push({id:sites.length,i,j,x:i*pitch,z:j*pitch,pass:rng()<expectation})
 }
 const good=sites.filter(c=>c.pass).length;
 return {diameter,pitch,density,area,expectation,sites,good,ratio:good/sites.length}
}

