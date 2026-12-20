import React,{useMemo,useState} from 'react';
import {Btn,Lab,Panel,Tabs,Toggle,Slider,Select,Stats,Stat,Hint,useLab,useParams,useTicker,useExport} from '../shared/ui.jsx';
import {ChevronLeft,ChevronRight,RotateCcw,Pause,Play,Repeat2,ScanLine} from 'lucide-react';
import {Ruler} from '../shared/Ruler.jsx';
import {Viewport} from '../gfx/Viewport.jsx';
import {sequence,layersAt,waferMap} from './process.js';
import {fabrication} from './fabScene.js';
import './fab.css';
export const experiments=[
 {id:'fab-window',title:['光刻窗口','Resist windows'],goal:['区分光刻胶中的图形与氧化层的真实开口。','Distinguish a resist pattern from an etched opening.'],steps:[['切换到正视剖面，对比曝光和显影。','Use the front section. Compare exposure with development.'],['前进一步到刻蚀，定位首次露出硅的位置。','Advance to etch. Identify where silicon first becomes exposed.']]},
 {id:'fab-cmp',title:['隔离两条铜线','Isolate copper lines'],goal:['观察 CMP 如何移除跨越介质表面的铜。','See how CMP removes the film bridging two lines.'],steps:[['查看铜填充结束时的剖面。两根铜线是否相连？','Check the section after filling. Are the two lines connected?'],['前进至 CMP，拖动工序进度比较去除前后。','Advance to CMP. Scrub its progress and compare the isolation.']]},
 {id:'fab-yield',title:['裸片与良率','Die size and yield'],goal:['在相同缺陷密度下，比较不同裸片尺寸的有效产出。','Compare good die counts at equal defect density.'],steps:[['将裸片边长从 16 mm 改为 24 mm。比较完整裸片数和模型良率。','Change the die side from 16 mm to 24 mm. Compare counts and expected yield.'],['把缺陷密度降至 0 并检验所有裸片通过。','Set defect density to zero. Check that all sites pass.']]},
 {id:'fab-package',title:['从裸片到封装','Die to package'],goal:['识别切割道、基板、焊球与散热盖。','Recognize streets, substrate, solder balls and lid.'],steps:[['单击通过测试的裸片，再前进一步。','Select a passing die and advance.'],['重播封装动作，旋转至下方观察焊球。','Replay assembly. Rotate below to inspect the ball grid.']]}
];
const parts={si:['单晶硅衬底','Silicon substrate'],oxide:['二氧化硅掩蔽层','Oxide mask'],implant:['n⁺ 掺杂区','n⁺ implant'],resist:['未曝光正胶','Unexposed resist'],expose:['可溶解的正胶','Exposed positive resist'],film:['层间介质','Interlayer dielectric'],contact:['钨接触塞','Tungsten contact'],copper:['铜互连','Copper interconnect']};
export default function Ch08(){
 const {t,preset,cinematic,elapsed,paused,setPaused}=useLab();
 const [p,set]=useParams({stage:({'fab-window':2,'fab-cmp':7,'fab-yield':9,'fab-package':10})[preset]??0,diameter:300,pitch:16,density:.1,section:preset==='fab-cmp',tags:true});
 const [fraction,progress]=useState(1);
 const [play,start]=useState(false),[token,T]=useState(0),[probe,select]=useState(0),[part,material]=useState(''),[scrub,seek]=useState(null),[override,O]=useState(false);
 const cinema=cinematic&&!override,stage=cinema?Math.min(11,Math.floor(elapsed/2.8)):p.stage,record=sequence[stage];
 const patch=v=>{O(true);set({...p,stage,...v})};
 const map=useMemo(()=>waferMap(p.diameter,p.pitch,p.density),[p.diameter,p.pitch,p.density]);
 const current=map.sites[Math.min(probe,map.sites.length-1)];
 function move(i,keep=false){
  const k=Math.min(11,Math.max(0,i));if(!keep)start(false);
  patch({stage:k});T(x=>x+1);material('');seek(null);progress(0)
 }
 useTicker(()=>stage===11?start(false):move(stage+1,true),3300,play);
 const state={...p,section:cinema?false:p.section,tags:cinema?false:p.tags,cinema,stage,map,token,progress,replay:token>0||cinema,probe:current.id,select,material,scrub};
 const sec=stage>0&&stage<9,sort=stage===9||stage===10;
 const kind=sec?'section':stage===11?'pack':'wafer';
 useExport(()=>({data:[['Phase',stage+1,record[1]],['Wafer mm',p.diameter,'Die mm',p.pitch,'Defects/cm²',p.density],['Expected yield',map.expectation,'Sample yield',map.ratio],['Current operation','Fraction',...Object.keys(layersAt(0))],[stage+1,scrub??fraction,...Object.values(layersAt(stage,scrub??fraction))],['ID','x/mm','z/mm','pass'],...map.sites.map(x=>[x.id,x.x,x.z,+x.pass]),['Step','Description',...Object.keys(layersAt(0))],...sequence.map((x,i)=>[i+1,x[1],...Object.values(layersAt(i))])]}));
 const rail=<>
  <Panel title={t('材料与工艺','Materials and process')} extra={<span className="mono muted">{String(stage+1).padStart(2,'0')} / 12</span>}>
   <div className="fab-swatch"><i className={'mat-'+stage}/>{t(record[2],record[3])}</div>
   <p className="fab-lesson">{t(record[4],record[5])}</p>
   {part&&parts[part]&&<span className="chip">{t('选中','Selected')} · {t(...parts[part])}</span>}
   {sec&&<><Tabs options={[[false,t('透视','Perspective')],[true,t('正视剖面','Cross-section')]]} value={p.section} onChange={section=>patch({section})}/><Toggle label={t('材料标注','Material tags')} value={p.tags} onChange={tags=>patch({tags})}/></>}
   <Btn onClick={()=>move(stage)}><Repeat2 size={15}/>{t('重播这道工序','Replay operation')}</Btn>
   <Slider label={t('工序进度','Scrub operation')} value={scrub??fraction} format={v=>Math.round(v*100)+'%'} onChange={v=>{start(false);seek(v)}}/>
  </Panel>
  {(sort||stage===0)&&<Panel title={t('晶圆几何','Wafer geometry')}>
   <Select label={t('晶圆直径','Diameter')} options={[[200,'200 mm'],[300,'300 mm']]} value={p.diameter} onChange={diameter=>{select(0);patch({diameter})}}/>
   <Slider label={t('方形裸片边长','Die side')} min={10} max={32} step={1} unit="mm" value={p.pitch} onChange={pitch=>{select(0);patch({pitch})}}/>
   {sort&&<Slider label={t('缺陷密度 D₀','Defect density D₀')} min={0} max={.5} step={.01} value={p.density} unit="cm⁻²" onChange={density=>patch({density})}/>}
   <Stats><Stat label={t('完整裸片','Full dies')} value={map.sites.length}/><Stat label={t('单颗面积','Die area')} value={map.area.toFixed(2)} unit="cm²"/>
   {sort&&<Stat label={t('模型期望良率','Expected yield')} value={(map.expectation*100).toFixed(1)} unit="%"/>}
   {sort&&<Stat label={t('模拟通过','Passing dies')} value={map.good} color="var(--cyan)"/>}</Stats>
   {sort?<><div className="between"><span className="mono">D{current.id} · ({current.i}, {current.j})</span><b style={{color:current.pass?'var(--cyan)':'var(--red)'}}>{current.pass?'PASS':'FAIL'}</b></div>
   <Hint>{t('泊松近似 Y = exp(−D₀A)。青色通过、红色失败。固定种子抽样，仅供教学。','Poisson estimate Y = exp(−D₀A). Teal passes, red fails. Seeded teaching sample.')}</Hint></>:<Hint>{t('边缘排除 3 mm。忽略切割道宽度。','Excludes a 3 mm rim. Street widths are neglected.')}</Hint>}
  </Panel>}
  <Panel title={t('教学范围','Scope')}><Hint>{t('工艺压缩为十二个阶段。局部剖面演示开窗、接触和镶嵌铜线，省略重复掩模、完整器件构造和阻挡层。','Twelve condensed stages. The local section shows windows, contacts and inlaid copper. Repeated masks, device formation and barriers are omitted.')}</Hint></Panel>
 </>;
 return <Lab className="fab" rail={!cinema&&rail} bottom={!cinema&&<div className="fab-controls">
   <div className="row"><Btn onClick={()=>move(0)} title={t('复位','Reset')}><RotateCcw size={15}/></Btn><Btn disabled={!stage} onClick={()=>move(stage-1)} title={t('上一步','Previous')}><ChevronLeft size={16}/></Btn>
   <Btn primary data-fab="play" onClick={()=>{if(paused)setPaused(false);if(stage===11)move(0);start(!play)}}>{play&&!paused?<Pause size={15}/>:<Play size={15}/>}</Btn>
   <Btn disabled={stage===11} data-fab="next" onClick={()=>move(stage+1)} title={t('下一步','Next')}><ChevronRight size={16}/></Btn></div>
   <Ruler names={sequence.map(r=>t(r[0],r[1]))} value={stage} onChange={move} id="process"/>
   <Select value={stage} options={sequence.map((s,i)=>[i,String(i+1).padStart(2,'0')+'  '+t(s[0],s[1])])} onChange={move} aria-label={t('选择工艺','Select process')}/>
  </div>}>
   <Viewport build={fabrication} sceneKey={kind} state={state}/>
   <div className="fab-title" key={stage}><small>{t('制造工艺','WAFER PROCESS')}　/　{String(stage+1).padStart(2,'0')}</small><h2 className="metal">{t(record[0],record[1])}</h2></div>
   {cinema&&<div className="fab-caption">{t(record[4],record[5])}</div>}
 </Lab>
}
