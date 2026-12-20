// Isolated development runner. Each generated bundle uses the actual lab UI.
import {build} from 'esbuild';
import fs from 'node:fs';
const n=parseInt(process.argv[2],10)||0;
const mods=['../tools/Probe.jsx','physics','physics','logic','logic','cpu','memory','city','fab','journey'];
const path=n?'./'+mods[n]+'/Ch0'+n+'.jsx':mods[0];
const outdir='build/harness/'+n;
await build({stdin:{contents:`
import React,{useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {LabContext, Btn} from './shared/ui.jsx';
import {preferences} from './shared/store.js';
import * as scene from '${path}';
const q=new URL(location).searchParams, ch=${n};
function Harness(){
 const [lang,L]=useState(q.get('lang')||'zh'),[preset,P]=useState(q.get('preset')||''),[paused,setPaused]=useState(false);
 const [mode,M]=useState(q.get('mode')||'free');
 const quality=q.get('quality')||'high';
 const exportRef=useRef(null),sceneInfo=useRef(null);
 const t=(a,b)=>lang==='en'?b:a;
 const C=scene.default;
 const api={t,lang,ch,quality,mode,preset,cinematic:mode==='cinema',active:true,settings:{...preferences,quality,lang},exportRef,sceneInfo,notify:console.log,openChapter:(ch,preset='')=>location.href='../'+ch+'/index.html?preset='+preset,paused,setPaused};
 window.harness=api;
 return <LabContext.Provider value={api}><div style={{height:64,padding:12}} className="row">
  <strong>Silicon Universe / Lab 0{ch}</strong><Btn onClick={()=>L(t('en','zh'))}>{t('EN','中文')}</Btn>
  <Btn onClick={()=>M(mode==='free'?'cinema':'free')}>{mode}</Btn>
  <Btn onClick={()=>P('')}>Default</Btn>
  {(scene.experiments||[]).map(e=><Btn key={e.id} active={preset===e.id} onClick={()=>P(e.id)}>{t(...e.title)}</Btn>)}
  <Btn onClick={()=>setPaused(!paused)}>{paused?'▶':'Ⅱ'}</Btn></div>
  <div style={{height:'calc(100vh - 116px)',marginLeft:72,display:'flex',border:'1px solid #263443',position:'relative'}}><C key={ch+preset}/></div>
 </LabContext.Provider>
}
createRoot(document.getElementById('app')).render(<Harness/>);`,resolveDir:process.cwd()+'/src',loader:'jsx'},outdir,entryNames:'main',bundle:true,jsx:'automatic',format:'iife',target:'chrome125',loader:{'.woff2':'dataurl','.svg':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}});
fs.copyFileSync('src/index.html',outdir+'/index.html');
fs.copyFileSync('assets/logo.svg',outdir+'/logo.svg');
console.log(outdir+'/index.html');

