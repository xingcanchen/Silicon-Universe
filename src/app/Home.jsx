import React,{useState,useEffect} from 'react';
import {ArrowRight,ArrowUpRight,Play,Check,Mouse,Orbit,Maximize,ChevronRight,Layers3,RotateCcw} from 'lucide-react';
import {Viewport} from '../gfx/Viewport.jsx';
import {hero} from '../city/hero.js';
import {useLab} from '../shared/ui.jsx';
import {chapters,num} from './catalog.js';
import Illustration from './Illustration.jsx';
import './home.css';
export default function Home(){
 const {t,lang,openChapter,show,settings,completed,startCinema}=useLab();
 const [focus,hover]=useState(0);
 return <main className="home">
 <section className="home-hero">
  <div className="blueprint fill" aria-hidden="true"/>
  <Viewport build={hero} state={{}} className="home-model" resetButton={false}/>
  <div className="home-vignette fill"/>
  <div className="home-copy">
   <div className="home-kicker"><span/>{t('交互式半导体实验室','INTERACTIVE SILICON LAB')}</div>
   <h1>{t('硅基宇宙',<>Silicon<br/>Universe</>)}</h1>
   <div className="subtitle">{t('从一个电子，到一个计算宇宙','From a Single Electron to a Computing Universe')}</div>
   <p>{t('拨动晶体管的开关，沿着指令走进处理器。\n从微观晶格出发，亲手完成一次加法。','Switch a transistor. Follow an instruction into a processor. See how silicon adds two numbers.')}</p>
   <div className="home-actions">
    <button className="hero-btn" onClick={()=>openChapter(9,'','guide',true)}><Play size={17} fill="currentColor"/>{t('跟随 7 + 5','Follow 7 + 5')}</button>
    <button className="hero-btn quiet" onClick={()=>settings.last?openChapter(settings.last,settings.lastPreset):openChapter(1)}>{settings.last?t('继续探索','Resume'):t('自由探索','Explore')}<ArrowRight size={17}/></button>
   </div>
  </div>
  <div className="hero-legend"><div className="home-live"><i/> RV32I <span/> {t('实时三维','LIVE 3D')}</div><div className="home-hint"><Orbit size={16}/>{t('拖动旋转','Drag to orbit')}<Mouse size={14}/>{t('滚轮缩放','Scroll to zoom')}</div></div>
  <button className="tour-link" onClick={()=>startCinema(1)}><Play size={13}/> {t('自动电影演示','Start cinematic tour')} <ArrowUpRight size={14}/></button>
 </section>
 <section className="home-atlas">
  <div className="atlas-title between"><div className="row"><Layers3 size={17}/><h2>{t('探索章节','Explore chapters')}</h2><span className="home-faint mono">09</span></div>
   <button className="atlas-link" onClick={()=>show('atlas')}>{t('查看全部','All chapters')} <ArrowRight size={14}/></button>
  </div>
  <div className="home-grid" onMouseLeave={()=>hover(0)}>
   {chapters.map(c=><button key={c.n} style={{'--index':c.n}} className={'home-card '+(focus===c.n?'hot':'')} onMouseEnter={()=>hover(c.n)} onFocus={()=>hover(c.n)} onBlur={()=>hover(0)} onClick={()=>openChapter(c.n)} title={t(...c.blurb)} data-chapter={c.n}>
    <div className="card-no mono">{num(c.n)}</div>{completed.includes(c.n)?<Check className="card-mark done" size={14}/>:<ArrowUpRight size={14} className="card-mark"/>}
    <Illustration n={c.n}/><strong>{t(...c.short)}</strong>
   </button>)}
  </div>
 </section>
 </main>
}

