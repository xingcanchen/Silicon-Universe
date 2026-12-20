import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LabContext,Btn} from '../shared/ui.jsx';
import {restore,save,clearParams,readSettings} from '../shared/store.js';
import {chapters} from './catalog.js';
import {Header,Footer,Rail,Guide,Cinema,Performance} from './Shell.jsx';
import Home from './Home.jsx';
import {Modal} from './Modals.jsx';
import {exportFile} from './export.js';
import {tourClock} from './tour-clock.js';

const qs=new URL(location.href).searchParams;
const initialSettings=()=>{
 const s=readSettings();
 if(['zh','en'].includes(qs.get('lang')))s.lang=qs.get('lang');
 if(['eco','high','ultra'].includes(qs.get('quality')))s.quality=qs.get('quality');
 return s
};
const modeName=s=>['guide','free','lab','cinema'].includes(s)?s:'free';
const valid=n=>Number.isInteger(n)&&n>=1&&n<=9;
const unique=a=>Array.from(new Set(a));
const durations=[0,30,30,24,25,26,26,30,34,50];
export function mount(modules){
 const all=Object.entries(modules).flatMap(([ch,m])=>m.experiments.map(e=>({...e,ch:+ch})));
 function App(){
  const [settings,S]=useState(initialSettings),{lang,quality}=settings;
  const [ch,H]=useState(()=>valid(+qs.get('ch'))?+qs.get('ch'):0);
  const [mode,M]=useState(()=>modeName(qs.get('mode'))),[preset,P]=useState(()=>qs.get('preset')||'');
  const [paused,setPaused]=useState(false),[page,show]=useState(''),[step,setStep]=useState(0),[generation,remount]=useState(0);
  const [toast,T]=useState(''),timer=useRef(null),launchExample=useRef(false);
  const [full,F]=useState(!!document.fullscreenElement),[elapsed,E]=useState(0);
  const [progress,G]=useState(()=>{
    const p=restore('progress',{visited:[],completed:[],finished:[]});
    return {visited:unique(p.visited.filter(valid)),completed:unique(p.completed.filter(valid)),finished:unique(p.finished.filter(id=>all.some(e=>e.id===id)))}
  });
  const {visited,completed,finished}=progress,exportRef=useRef(null),sceneInfo=useRef(null);
  const t=useCallback((zh,en)=>lang==='en'?en:zh,[lang]);
  const notify=useCallback(v=>{T(v);clearTimeout(timer.current);timer.current=setTimeout(()=>T(''),3000)},[]);
  const prefs=useCallback(p=>S(old=>({...old,...p})),[]);
  const cinematic=mode==='cinema'&&ch>0;
  const duration=durations[ch];
  const active=!page;
  const exercise=all.find(e=>e.ch===ch&&e.id===preset)||all.find(e=>e.ch===ch);
  const setMode=next=>{
   if(['guide','lab'].includes(next)&&!preset&&exercise)P(exercise.id);
   M(next);setStep(0);setPaused(false);E(0);show('')
  };
  const openChapter=useCallback((n,p='',m='free',example=false)=>{
   launchExample.current=example;
   if(n&&!modules[n]){notify('Development build · '+n);return}
   if(n&&m==='guide'&&!p)p=all.find(e=>e.ch===n)?.id||'';
   H(n);P(p);setStep(0);M(modeName(m));show('');E(0);setPaused(false);T('');
   remount(old=>old+1)
  },[]);
  const toggleDone=n=>G(p=>({...p,completed:p.completed.includes(n)?p.completed.filter(x=>x!==n):[...p.completed,n]}));
  const finish=id=>G(p=>({...p,finished:unique([...p.finished,id])}));
  const resetLab=()=>{
   const cleared=clearParams(ch);launchExample.current=false;
   remount(x=>x+1);setPaused(false);show('');setStep(0);
   notify(cleared?t('本章参数已恢复','Chapter defaults restored'):t('本机没有允许清除存档。','Local storage did not allow a reset.'))
  };
  const fullscreen=async()=>{
   try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({navigationUI:'hide'})
   }catch{notify(t('当前窗口无法进入全屏','Full screen is unavailable in this window'))}
  };
  const wasFull=useRef(false),returnTo=useRef(null);
  const startCinema=(n=1)=>{
   returnTo.current={ch,preset,mode,step};
   wasFull.current=!!document.fullscreenElement;
   if(!wasFull.current)fullscreen();
   openChapter(n,'','cinema')
  };
  const restoreWorkspace=()=>{
   const back=returnTo.current;
   returnTo.current=null;
   if(back?.ch===ch){openChapter(ch,back.preset,back.mode);setStep(back.step)}
   else openChapter(ch,'','free')
  };
  const exitCinema=()=>{
   if(!wasFull.current&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
   restoreWorkspace()
  };
  useEffect(()=>{const on=()=>{F(!!document.fullscreenElement);if(!document.fullscreenElement&&cinematic)restoreWorkspace()};
   document.addEventListener('fullscreenchange',on);return()=>document.removeEventListener('fullscreenchange',on)
  },[cinematic,ch]);
  useEffect(()=>{
    if(!cinematic||paused||!active)return;
    const at=tourClock(performance.now());
    const id=setInterval(()=>E(at(performance.now())),200);
    return()=>clearInterval(id)
  },[cinematic,paused,active,ch,generation]);
  useEffect(()=>{if(cinematic&&elapsed>=duration){
    if(ch===9){setPaused(true);E(duration-.05);notify(t('旅程结束。按 Esc 返回实验室。','Tour complete. Press Esc to return to the lab.'))}
    else openChapter(ch+1,'','cinema')
  }},[elapsed,duration,cinematic,ch]);
  useLayoutEffect(()=>{document.documentElement.lang=lang==='zh'?'zh-CN':'en';document.title='Silicon Universe · '+(ch?t(...chapters[ch-1].name):t('硅基宇宙','Interactive Silicon Lab'))},[lang,ch]);
  useEffect(()=>{save('prefs',settings)},[settings]);useEffect(()=>{save('progress',progress)},[progress]);
  useEffect(()=>{
    if(ch&&!cinematic){prefs({last:ch,lastPreset:preset});G(p=>p.visited.includes(ch)?p:{...p,visited:[...p.visited,ch]})}
  },[ch,preset,cinematic]);
  const exportNow=async(which='png')=>{
   show('');T('');
   try{
    const data=which==='png'?null:exportRef.current?.();
    const success=await exportFile(which,data,ch);
    if(success!==null)notify(success?t('文件已导出','File exported'):t('当前没有可导出的数据','No samples available'))
   }catch(e){console.error(e);notify(t('导出失败，请检查目标文件夹','Export failed. Check the destination folder.'))}
  };
  useEffect(()=>{
   const press=e=>{
    const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
    if(e.defaultPrevented||e.isComposing)return;
    if(k==='escape'){if(page)show('');else if(cinematic)exitCinema();else if(mode!=='free')setMode('free');return}
    if(ctrl&&k==='k'){e.preventDefault();show('search');return}
    if(page||e.target?.matches('input,select,textarea,[contenteditable=true]'))return;
    if(ctrl){if(k==='s'||k==='e'){e.preventDefault();exportNow(k==='s'?'png':'data')}return}
    if(e.altKey)return;
    if(/^\d$/.test(k)){if(cinematic)exitCinema();openChapter(+k);return}
    if(k===' '&&!e.repeat){e.preventDefault();setPaused(v=>!v)}
    if(k==='f')fullscreen();
    if(k==='c')cinematic?exitCinema():startCinema(ch||1);
    if(k==='g'&&ch&&!cinematic)setMode(mode==='guide'?'free':'guide');
    if(k==='?'||k==='f1'){e.preventDefault();show('help')}
   };
   document.addEventListener('keydown',press);return()=>document.removeEventListener('keydown',press)
  });
  const api={ch,launchExample:launchExample.current,openChapter,lang,t,mode,setMode,quality,preset,settings,prefs,active,cinematic,startCinema,exitCinema,duration,elapsed,paused,setPaused,show,step,setStep,exportRef,exportNow,sceneInfo,all,exercise,notify,fullscreen,full,visited,completed,finished,toggleDone,finish,resetLab};
  if(qs.has('inspect'))window.__su={...api,seek:E,scene:()=>sceneInfo.current,snapshot:()=>exportRef.current?.(),labs:all.map(e=>[e.ch,e.id])};
  const Chapter=modules[ch]?.default;
  return <LabContext.Provider value={api}><div className={'su-app'+(settings.motion?' motion':'')+(cinematic?' cinematic':'')+(paused?' clock-stopped':'')}>
   {!cinematic&&<Header/>}
   {ch===0?<Home/>:<>
    {cinematic?<Cinema/>:(mode==='guide'||mode==='lab')&&<Guide/>}
    <div className="su-workarea">
     {!cinematic&&<Rail/>}
     <main className="su-chapter" data-current={ch}>
      <Safe key={[ch,preset,generation,cinematic].join('/')} api={api}><Chapter/></Safe>
     </main>
    </div>
    {!cinematic&&<Footer/>}
   </>}
   {page&&<Modal key={page} name={page}/>}
   {toast&&<div className="su-toast" role="status">{toast}</div>}
   {settings.showFPS&&<Performance/>}
  </div></LabContext.Provider>
 }
 createRoot(document.getElementById('app')).render(<App/>)
}
class Safe extends React.Component{
 state={error:null};
 static getDerivedStateFromError(error){return {error}}
 render(){
  if(!this.state.error)return this.props.children;
  const {t,resetLab,openChapter}=this.props.api;
  return <div className="su-failure stack"><h2>{t('实验无法载入','Lab could not load')}</h2><code>{String(this.state.error)}</code><div className="row"><Btn onClick={resetLab}>{t('重置本章参数并重试','Reset chapter and retry')}</Btn><Btn onClick={()=>openChapter(0)}>{t('返回首页','Home')}</Btn></div></div>
 }
}

