import React,{useState,useRef,useEffect,useMemo} from 'react';
import {Search,ChevronRight,ArrowRight,ArrowUpRight,Check,CheckCircle2,MoveRight,FileDown,Camera,FileSpreadsheet,Activity,Settings2,X,BookOpen,RotateCcw,Layers3,FlaskConical,Keyboard,Languages,SquareDashedMousePointer,Eye,Monitor,CheckCheck} from 'lucide-react';
import {useLab,Btn,Tabs,Select,Toggle,Panel,Hint} from '../shared/ui.jsx';
import {chapters,num,types} from './catalog.js';
import Illustration from './Illustration.jsx';
import {preferences} from '../shared/store.js';
import './modals.css';

function Atlas(){
 const {t,openChapter,completed,visited,all}=useLab();
 return <div className="su-atlas">{chapters.map(c=>
  <button key={c.n} data-link={c.n} onClick={()=>openChapter(c.n)}>
   <div className="atlas-card-art"><Illustration n={c.n}/></div>
   <div className="atlas-desc">
    <div className="between"><span className="mono">CH {num(c.n)}</span>{completed.includes(c.n)?<Check size={15} color="var(--cyan)"/>:<ArrowUpRight size={15}/>}</div>
    <h3>{t(...c.name)}</h3><p>{t(...c.blurb)}</p>
    <div className="atlas-status">{all.filter(x=>x.ch===c.n).length} {t('项实验','labs')}{visited.includes(c.n)?t(' · 学习过',' · Visited'):''}</div>
   </div>
  </button>)}</div>
}
function Library({initial=0,search=false}){
 const {t,openChapter,all,finished}=useLab();
 const [filter,F]=useState(initial),[q,Q]=useState(''),[cursor,C]=useState(0);
 const list=useRef(null);
 const terms=q.toLowerCase().trim().split(/\s+/);
 const match=(...fields)=>{const txt=fields.flat(3).join(' ').toLowerCase();return terms.every(k=>txt.includes(k))};
 const entries=search?chapters.filter(c=>match(c.name,c.short,c.keywords,c.blurb,num(c.n))).map(c=>({...c,id:'',title:c.name,goal:c.blurb,ch:c.n})):[];
 entries.push(...all.filter(e=>(!filter||e.ch===filter)&&match(e.title,e.goal,e.steps,e.id,chapters[e.ch-1].name)));
 function go(it){if(it)openChapter(it.ch,it.id,it.id?'lab':'free')}
 const key=e=>{
  if(!['ArrowUp','ArrowDown','Enter'].includes(e.key))return;e.preventDefault();
  if(e.key==='Enter'){go(entries[cursor]);return}
  const n=Math.max(0,Math.min(entries.length-1,cursor+(e.key==='ArrowUp'?-1:1)));
  C(n);list.current.children[n]?.scrollIntoView({block:'nearest'})
 };
 return <div className="su-library">
  <label className="su-searchbox"><Search size={18}/><input autoFocus placeholder={t('搜索概念、器件、指令或实验…','Search concepts, devices, instructions or labs…')} value={q} onKeyDown={key} onChange={e=>{Q(e.target.value);C(0);list.current.scrollTop=0}}/><span className="mono muted">{entries.length}</span></label>
  {!search&&<div className="su-pills row">{[0,...chapters.map(c=>c.n)].map(n=><button key={n} className={n===filter?'on':''} onClick={()=>{F(n);C(0);list.current.scrollTop=0}}>{n?num(n)+' '+t(...chapters[n-1].short):t('全部','All')}</button>)}</div>}
  <div className="su-liblist" ref={list}>
   {entries.map((e,i)=>{const Icon=e.id?FlaskConical:chapters[e.ch-1].icon;
    return <button key={e.ch+e.id} data-experiment={e.id||undefined} className={cursor===i?'keysel':''} onMouseMove={()=>C(i)} onClick={()=>go(e)}>
     <span className="su-listicon"><Icon size={17}/></span>
     <div><div className="row"><span className="mono muted">{num(e.ch)}</span><strong>{t(...e.title)}</strong>{finished.includes(e.id)&&<CheckCircle2 size={14} color="var(--cyan)"/>}</div>
     <p>{t(...e.goal)}</p></div><ChevronRight size={16}/></button>})}
   {!entries.length&&<p className="muted">{t('没有匹配结果。试试 PN、ALU、Cache 或流水线。','No matches. Try PN, ALU, cache or pipeline.')}</p>}
  </div>
 </div>
}
function Settings(){
 const {t,settings:s,prefs,lang,resetLab,ch,show,notify}=useLab();
 return <div className="su-settings stack">
  <div className="between"><strong>{t('界面语言','Language')}</strong><Tabs options={[['zh','中文'],['en','English']]} value={lang} onChange={lang=>prefs({lang})}/></div>
  <div className="su-rule"/>
  <div className="between"><strong>{t('三维画质','Graphics quality')}</strong><Tabs value={s.quality} onChange={quality=>prefs({quality})} options={['eco','high','ultra'].map((k,i)=>[k,t(['轻量','高','极致'][i],['Eco','High','Ultra'][i])])}/></div>
  <Hint>{s.quality==='eco'?t('渲染比例 78%，关闭景深、辉光与投影，适合高分辨率屏幕。','78% render scale with shadows, depth of field and glow off for high resolution displays.'):s.quality==='high'?t('原生比例，HDR 与 4× MSAA。高 DPI 时渲染比例上限 135%。','Native scale with HDR and 4× MSAA. High-DPI scale is capped at 135%.'):t('提高渲染比例，4× MSAA 与高精度阴影。4K 下可切换至高或轻量。','Increased render scale, 4× MSAA and fine shadows. Use High or Eco to save GPU time at 4K.')}</Hint>
  {[['shadows','柔和投影','Soft shadows'],['bloom','高光辉光','Highlight bloom'],['focus','景深','Depth of field'],['motion','环境动效与运镜','Ambient motion'],['showFPS','帧率与绘制统计','Frame and draw statistics']].map(([k,a,b],i)=><Toggle key={k} label={t(a,b)} value={i<3?s.quality!=='eco'&&s[k]:s[k]} onChange={v=>prefs({[k]:v})} disabled={i<3&&s.quality==='eco'}/>)}
  <div className="su-rule"/><div className="between">
   <Btn onClick={()=>{const {last,lastPreset,lang,...d}=preferences;prefs(d);notify(t('显示设置已恢复','Display defaults restored'))}}><RotateCcw size={14}/>{t('恢复显示默认值','Reset display')}</Btn>
   {ch>0&&<Btn onClick={()=>show('reset')}>{t('重置本章参数','Reset chapter')}</Btn>}</div>
  <p className="muted small">{t('设置、实验参数和进度保存在本机。所有章节均支持离线使用。','Settings, lab parameters and progress are stored locally. All chapters work offline.')}</p>
 </div>
}
function Help(){
 const {t,ch}=useLab();
 const type=types[chapters[ch-1]?.type];
 return <div className="su-help stack">
  {type&&<div className="su-note"><b style={{color:type.color}}>{t(...type.label)}</b><p>{t(...type.detail)}</p></div>}
  <h3>{t('操作视口','Explore a scene')}</h3>
  <p>{t('左键拖动旋转，右键拖动平移，滚轮缩放。单击可选元件，使用右下角准星恢复视角。二维图表支持指针读数或点击选中。','Drag to orbit, right-drag to pan and scroll to zoom. Click selectable parts, or use the crosshair to recenter. Point at charts to probe or select data.')}</p>
  <h3>{t('学习与记录','Learn and record')}</h3>
  <p>{t('从实验库载入一组预设。按引导操作，核对观察结果后自行标记完成。工具栏可保存画面、导出数据和可用波形。每个实验单独保存参数，恢复预设可用章节重置。','Open a preset in the lab library. Follow the steps, verify the result and mark it complete. Export a screenshot, data or available waveforms from the toolbar. Each preset keeps separate settings until you reset the chapter.')}</p>
  <h3>{t('快捷键','Keyboard')}</h3>
  <div className="su-keys">{[['1 – 9','跳转章节','Jump to chapter'],['0','回到首页','Home'],['Ctrl K','搜索知识点','Knowledge search'],['Space','暂停或继续演示与时钟','Pause or resume simulation time'],['F','全屏','Full screen'],['C','电影演示','Cinematic tour'],['G','引导学习','Guided mode'],['Ctrl S','保存截图','Screenshot'],['Ctrl E','导出实验数据','Export data'],['?','帮助','Help'],['Esc','关闭面板或退出演示','Dismiss or exit tour']].map(([k,a,b])=><div key={k} className="between"><span>{t(a,b)}</span><kbd>{k}</kbd></div>)}</div>
  <p className="small muted">Silicon Universe · 1.0.0 · WebGL 2 · {t('教学模型，详细假设见随附手册。','See the included manuals for model assumptions.')}</p>
 </div>
}
function Progress(){
 const {t,openChapter,visited,completed,all,finished,toggleDone}=useLab();
 return <div className="su-progress stack">
  <div className="between"><span>{t('已完成章节','Chapters completed')} <b>{completed.length} / 9</b></span><span>{t('已完成实验','Labs completed')} <b>{finished.length} / {all.length}</b></span></div>
  <div className="su-track"><i style={{width:100*completed.length/9+'%'}}/></div>
  {chapters.map(c=>{
   const n=c.n,done=completed.includes(n),ls=all.filter(e=>e.ch===n);
   return <div key={n} className="between">
    <button onClick={()=>openChapter(n)} className="su-proglink"><span className="mono">{num(n)}</span> {t(...c.name)}</button>
    <div className="row"><span className="muted small">{ls.filter(e=>finished.includes(e.id)).length}/{ls.length}</span>
    <Btn active={done} onClick={()=>toggleDone(n)}>{done?<Check size={14}/>:null}{done?t('已完成','Done'):visited.includes(n)?t('学习中','Started'):t('未开始','New')}</Btn></div>
   </div>})}
  <Hint>{t('完成标记由你管理，不以停留时长代替掌握程度。','Mark progress yourself when you can explain the observation.')}</Hint>
 </div>
}
function Export(){
 const {t,exportNow,exportRef,ch}=useLab();
 let data=null;
 try{data=exportRef.current?.()}catch(e){console.error(e)}
 const items=[
  ['png',Camera,t('保存当前画面','Save workspace'),t('屏幕分辨率 · PNG','Native resolution · PNG'),true],
  ['data',FileSpreadsheet,t('实验数据','Experiment data'),(data?.data?.length?data.data.length-1:0)+t(' 行 · CSV',' rows · CSV'),!!data?.data?.length],
  ['waves',Activity,t('波形数据','Signal samples'),(data?.waves?.length?data.waves.length-1:0)+t(' 个采样 · CSV',' samples · CSV'),data?.waves?.length>1],
  ['vcd',FileDown,t('数字波形','Digital waveform'),t('每个样本 1 tick · VCD','One tick per sample · VCD'),data?.waves?.length>1]
 ];
 return <div className="su-export stack">{items.map(([key,Icon,title,desc,ok])=>
  <button key={key} disabled={!ok} onClick={()=>exportNow(key)} data-save={key}><Icon size={21}/><span><strong>{title}</strong><small>{desc}</small></span><ArrowRight size={17}/></button>)}
  <Hint>{t('仅在产生对应数据时可导出。VCD 的逻辑刻度不代表实测电路延迟。','Exports become available as data is generated. VCD ticks represent samples, not measured gate delays.')}</Hint></div>
}
export function Modal({name}){
 const {show,t,ch,resetLab}=useLab();
 const meta={
  atlas:['章节地图','Chapters',Layers3],library:['实验库','Experiments',FlaskConical],presets:['本章实验','Chapter labs',FlaskConical],
  help:['使用帮助','Help',BookOpen],search:['知识点搜索','Knowledge search',Search],progress:['学习进度','Progress',CheckCircle2],
  settings:['设置','Settings',Settings2],export:['导出','Export',FileDown],reset:['重置本章参数','Reset chapter',RotateCcw]
 }[name];
 const dialog=useRef(null);
 useEffect(()=>{
  const last=document.activeElement;const e=dialog.current;
  if(!e?.contains(last))e?.focus();
  const trap=ev=>{if(ev.key!=='Tab'||!e)return;
   const focus=Array.from(e.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]'));
   if(ev.shiftKey&&document.activeElement===focus[0]){focus.at(-1)?.focus();ev.preventDefault()}
   if(!ev.shiftKey&&document.activeElement===focus.at(-1)){focus[0]?.focus();ev.preventDefault()}
  };
  document.addEventListener('keydown',trap);return()=>{document.removeEventListener('keydown',trap);last?.focus?.()}
 },[name]);
 if(!meta)return null;
 const [zh,en,Icon]=meta;
 return <div className="su-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)show('')}}>
  <div className={'su-modal modal-'+name} role="dialog" aria-modal="true" tabIndex={-1} aria-label={t(zh,en)} ref={dialog}>
   <div className="between modal-head"><div className="row"><Icon size={21}/><h2>{t(zh,en)}</h2></div>
   <button className="su-icon" onClick={()=>show('')} title={t('关闭','Close')} aria-label={t('关闭','Close')}><X size={18}/></button></div>
   <div className="modal-body">
    {name==='atlas'&&<Atlas/>}
    {['search','library','presets'].includes(name)&&<Library initial={name==='presets'?ch:0} search={name==='search'}/>}
    {name==='settings'&&<Settings/>}{name==='progress'&&<Progress/>}{name==='help'&&<Help/>}{name==='export'&&<Export/>}
    {name==='reset'&&<div className="stack"><p>{t('本章各预设会恢复初始参数。已标记的学习进度将保留。','Restore all presets in this chapter. Your progress will be kept.')}</p><div className="row"><Btn primary onClick={resetLab}>{t('确认重置','Reset now')}</Btn><Btn onClick={()=>show('')}>{t('取消','Cancel')}</Btn></div></div>}
   </div>
  </div>
 </div>
}

