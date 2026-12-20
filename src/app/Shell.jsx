import React,{useEffect,useState,useRef} from 'react';
import {House,Search,Settings2,CircleHelp,BookOpen,ArrowLeft,ArrowRight,ChevronDown,ChevronRight,LayoutGrid,FlaskConical,Maximize,Minimize,Download,CircleCheck,Languages,Pause,Play,RotateCcw,Orbit,Check,PanelTopClose,SlidersHorizontal,GraduationCap,Clapperboard,X,SkipForward,SkipBack} from 'lucide-react';
import {useLab,Btn} from '../shared/ui.jsx';
import {chapters,num,types} from './catalog.js';
import './shell.css';
const NavigationIcon=({Icon,label,action,on,children,tag})=><button type="button" data-action={tag} className={'su-icon '+(on?'on':'')} onClick={action} title={label} aria-label={label}><Icon size={18}/>{children}</button>;
export function Header(){
 const {t,lang,prefs,ch,openChapter,completed,show,mode,setMode,startCinema,fullscreen,full}=useLab();
 const meta=chapters[ch-1];
 return <header className={'su-header '+(ch?'work':'landing')}>
  <button className="su-brand" title={t('首页','Home')} onClick={()=>openChapter(0)} aria-label={t('首页','Home')} data-action="home">
   <img src="logo.svg" alt=""/>{!ch&&<strong>Silicon Universe</strong>}</button>
  {!ch?<nav className="home-nav">
   <button className="current">{t('首页','Home')}</button>
   <button onClick={()=>show('atlas')} data-action="atlas">{t('章节地图','Chapters')}</button>
   <button onClick={()=>show('library')} data-action="labs">{t('实验库','Lab library')}</button>
  </nav>:<>
  <button className="su-section-title" onClick={()=>show('atlas')} data-action="atlas"><span className="mono">{num(ch)}</span><h1>{t(...meta.name)}</h1><ChevronDown size={16}/></button>
  <nav className="su-modes">
   <button className={mode==='free'?'sel':''} title={t('自由探索','Free exploration')} onClick={()=>setMode('free')} data-action="free"><Orbit size={15}/><span>{t('探索','Explore')}</span></button>
   <button className={mode==='guide'?'sel':''} title={t('引导学习','Guided learning')} onClick={()=>setMode('guide')} data-action="guide"><GraduationCap size={16}/><span>{t('引导','Guide')}</span></button>
   <button className={mode==='lab'?'sel':''} title={t('实验库','Lab library')} onClick={()=>show('presets')} data-action="labs"><FlaskConical size={15}/><span>{t('实验','Labs')}</span></button>
   <button title={t('自动电影演示','Cinematic tour')} onClick={()=>startCinema(ch)} data-action="cinema"><Clapperboard size={15}/><span>{t('演示','Cinema')}</span></button>
  </nav>
  </>}
  <div className="su-actions">
   <button data-action="search" className="head-search" title={t('搜索知识点','Search')} onClick={()=>show('search')}><Search size={16}/>{!ch&&<span>{t('搜索知识点','Search')}</span>}<kbd>Ctrl K</kbd></button>
   <button data-action="progress" className="head-progress" title={t('学习进度','Progress')} onClick={()=>show('progress')}>
    <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" stroke="#38516b" strokeWidth="2.4" fill="none"/><circle cx="10" cy="10" r="7.5" stroke={completed.length?'#65ded0':'#59738f'} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={47.124*completed.length/9+' 48'} transform="rotate(-90 10 10)" fill="none"/></svg>
    <span className="mono">{completed.length}/9</span>
   </button>
   <i className="su-separator"/>
   {ch>0&&<NavigationIcon Icon={Download} label={t('导出','Export')} action={()=>show('export')} tag="export"/>}
   <button data-action="lang" className="head-lang" onClick={()=>prefs({lang:lang==='zh'?'en':'zh'})} title={t('切换为英文','Switch to Chinese')}><Languages size={16}/>{t('EN','中文')}</button>
   <NavigationIcon Icon={CircleHelp} label={t('使用帮助','Help')} action={()=>show('help')} tag="help"/>
   <NavigationIcon Icon={Settings2} label={t('设置','Settings')} action={()=>show('settings')} tag="settings"/>
   {ch>0&&<NavigationIcon Icon={full?Minimize:Maximize} label={t('切换全屏','Toggle full screen')} action={fullscreen} tag="fullscreen"/>}
  </div>
 </header>
}
export function Rail(){
 const {t,ch,openChapter,completed,show}=useLab();
 return <nav className="su-sidebar">{chapters.map(({n,icon:Icon,name})=>
  <button className={(ch===n?'sel':'')+(completed.includes(n)?' done':'')} key={n} data-chapter={n} aria-label={t(...name)} aria-current={ch===n?'page':undefined} title={num(n)+' · '+t(...name)} onClick={()=>openChapter(n)}>
   <Icon size={19}/><small className="mono">{num(n)}</small></button>)}</nav>
}
export function Guide(){
 const {t,ch,exercise:e,step,setStep,show,mode,setMode,finished,finish,toggleDone,completed,all}=useLab();
 const steps=e?.steps||[chapters[ch-1].blurb];
 const idx=Math.min(step,steps.length-1);
 const last=idx===steps.length-1;
 return <div className="su-guide">
  <button className="guide-preset" onClick={()=>show('presets')}><FlaskConical size={15}/>{t(...(e?.title||chapters[ch-1].short))}<ChevronDown size={14}/></button>
  <div className="guide-words"><b>{t(...(e?.goal||chapters[ch-1].blurb))}</b><span>{t(...steps[idx])}</span></div>
  <div className="guide-controls">
   <span className="mono">{idx+1}/{steps.length}</span>
   <Btn aria-label={t('上一步','Back')} disabled={!idx} onClick={()=>setStep(idx-1)}><ArrowLeft size={14}/></Btn>
   {!last?<Btn onClick={()=>setStep(idx+1)}>{t('下一步','Next')} <ArrowRight size={14}/></Btn>:<Btn primary onClick={()=>{if(e)finish(e.id);if(!completed.includes(ch)&&all.filter(x=>x.ch===ch).every(x=>x.id===e?.id||finished.includes(x.id)))toggleDone(ch);setMode('free')}}><Check size={14}/>{t('完成实验','Finish lab')}</Btn>}
   <NavigationIcon Icon={X} label={t('收起','Hide guide')} action={()=>setMode('free')}/>
  </div>
 </div>
}
export function Footer(){
 const {t,ch,show,openChapter,paused,setPaused,completed,toggleDone,preset,exercise,mode}=useLab();
 const typ=types[chapters[ch-1].type],Icon=typ.icon,done=completed.includes(ch);
 return <footer className="su-footer">
  <button className="model-type" style={{color:typ.color}} onClick={()=>show('help')} title={t(...typ.detail)}><Icon size={15}/>{t(...typ.label)}</button>
  <i className="su-separator"/>
  <button onClick={()=>show('presets')} data-action="preset"><FlaskConical size={14}/>{preset&&exercise?t(...exercise.title):t('实验预设','Presets')}<ChevronDown size={13}/></button>
  <button title={t('恢复本章默认参数','Restore chapter defaults')} data-action="reset" onClick={()=>show('reset')}><RotateCcw size={14}/>{t('重置','Reset')}</button>
  <button className={paused?'su-paused':''} data-action="pause" onClick={()=>setPaused(!paused)}><span>{paused?<Play size={14}/>:<Pause size={14}/>}</span>{paused?t('继续时钟','Resume clock'):t('暂停时钟','Pause clock')} <kbd>Space</kbd></button>
  <div className="foot-space"/>
  <button className={done?'su-finished':''} data-action="done" onClick={()=>toggleDone(ch)}><CircleCheck size={15}/>{done?t('已完成','Completed'):t('标记完成','Mark done')}</button>
  <i className="su-separator"/>
  <button onClick={()=>openChapter(ch===9?0:ch+1)}>{ch===9?t('返回首页','Home'):t('下一章','Next chapter')} <ArrowRight size={15}/></button>
 </footer>
}
export function Cinema(){
 const {t,ch,openChapter,paused,setPaused,exitCinema,duration,elapsed,show}=useLab();
 return <div className="su-cinema">
  <img src="logo.svg" alt=""/><span className="mono">{num(ch)} / 09</span>
  <b>{t(...chapters[ch-1].name)}</b><span className="mute-cine">{t(...chapters[ch-1].blurb)}</span>
  <div className="foot-space"/>
  <NavigationIcon Icon={SkipBack} label={t('前一章','Previous')} action={()=>openChapter(ch===1?9:ch-1,'','cinema')}/>
  <NavigationIcon Icon={paused?Play:Pause} label={t('暂停或继续','Play or pause')} action={()=>setPaused(!paused)} tag="pause"/>
  <NavigationIcon Icon={SkipForward} label={t('下一章','Next')} action={()=>openChapter(ch===9?1:ch+1,'','cinema')}/>
  <NavigationIcon Icon={X} label={t('退出电影演示','End tour')} action={exitCinema} tag="endCinema"/>
  <div className="su-track"><i style={{width:Math.min(100,100*elapsed/duration)+'%'}}/></div>
 </div>
}
export function Performance(){
 const {sceneInfo,paused,t}=useLab(), [val,set]=useState('…');
 useEffect(()=>{
  let frameId,cycles=0,at=performance.now();
  const update=now=>{
   cycles++;if(now-at>=750){
    const info=sceneInfo.current;
    set((cycles*1000/(now-at)).toFixed(0)+' FPS'+(info?' · '+info.calls+' calls · '+(info.triangles/1e3).toFixed(1)+'k △ · '+info.width+'×'+info.height:''));
    cycles=0;at=now
   }
   frameId=requestAnimationFrame(update)
  };frameId=requestAnimationFrame(update);return()=>cancelAnimationFrame(frameId)
 },[sceneInfo]);return <span className="su-perf mono">{paused?t("已暂停","Paused"):val}</span>
}

