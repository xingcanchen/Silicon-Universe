import React from 'react';
import {useLab} from '../shared/ui.jsx';
import {hex} from './isa.js';
import {stageNames} from './core.js';

export const stageColors=['#88bdf8','#a7c7ff','#64ddcc','#e8ac76','#9cc1ed'];
export const stageTitles=[['取指','Fetch'],['译码','Decode'],['执行','Execute'],['访存','Memory'],['写回','Writeback']];
const pathFor = [
  'M18 10h42v54H18z M91 4h63v66H91z M60 37h31M67 37V-3h-28v13',
  'M4 7h43v60H4z M47 22h26M47 38h26M47 54h26M73 1h67v72H73zM140 19h20M140 54h20',
  'M15 2h43l19 23L96 2h43L110 70H48z M32 -7V2M120 -7V2M79 70v9',
  'M10 2h142v68H10z M10 19h142M10 36h142M10 53h142M46 2v68M82 2v68M118 2v68',
  'M9 7h61M9 37h61M9 66h61M70 0l27 14v45L70 73zM97 37h31M128 16h29v43h-29z'
];

function DieSymbol({index,d,active}) {
  const detailColor=active?'currentColor':'#66829e';
  const on=active?0.86:0.45;
  return <g transform="translate(25 85)" strokeLinejoin="round" fill="none" stroke={detailColor} strokeWidth="1.65" opacity={on}>
    <path d={pathFor[index]} fill="currentColor" fillOpacity=".06"/>
    {index===0&&<>
      <text x="39" y="42" fill="currentColor" stroke="none" textAnchor="middle" fontSize="14">PC</text>
      {[0,1,2,3,4,5].map(i=><rect key={i} x="99" y={10+i*9} width="47" height="5" stroke="none" fill="currentColor" opacity={i===(d?.pc>>>2)%6?1:.28}/>)}
    </>}
    {index===1&&<>
      <path d="M16 18l19 8-19 8zM16 41l19 8-19 8z" />
      {[0,1,2,3,4,5,6].map(i=><rect key={i} x="80" y={8+i*9} width="53" height="5" stroke="none" fill="currentColor" opacity={[d?.rs1,d?.rs2].some(n=>n!=null && n%7===i)?1:.28}/>)}
    </>}
    {index===2&&<>
      <text x="78" y="56" fill="currentColor" stroke="none" textAnchor="middle" fontSize="22" letterSpacing="2">ALU</text>
    </>}
    {index===3&&Array.from({length:16},(_,i)=><rect key={i} x={14+i%4*36} y={6+Math.floor(i/4)*17} width="26" height="9" stroke="none" fill="currentColor" opacity={d?.width && i===(d.address>>>2)%16?1:.14}/>)}
    {index===4&&<path d={d?.load?'M9 37h118':d?.jump?'M9 7h64l20 30h34':'M9 66h64l20-29h34'} strokeWidth="3" opacity={d?.rd?1:.25}/>}
  </g>;
}

function Wire({path,color,on=false,label,x,y,direction='down',arrow}) {
  return <g style={{color:on?color:'#46627d'}}>
    <path d={path} stroke="currentColor" opacity={on?.85:.65} strokeWidth={on?2.5:1.45} fill="none" strokeLinejoin="round"/>
    {on&&<path d={path} stroke="#e9fcff" fill="none" strokeWidth="2" className="cpu5-pulse" strokeDasharray="12 90"/>}
    {arrow&&<path transform={'translate('+arrow.join(' ')+')'} d={direction==='up'?'M-4 5L0 -2L4 5z':direction==='right'?'M-6 -4L1 0L-6 4z':'M-4 -5L0 2L4 -5z'} fill="currentColor"/>}
    {label&&<g transform={'translate('+x+' '+y+')'}>
      <rect x={-label.length*4.5-9} width={label.length*9+18} y="-10" height="20" rx="4" fill="#0b1521" stroke={on?color:'#28405a'} strokeWidth=".8"/>
      <text x="0" y="4.8" textAnchor="middle" fontSize="13.5" fill={on?color:'#94a9c1'}>{label}</text>
    </g>}
  </g>;
}

function signal(d,index,t,fmt) {
  if (!d) return '—';
  if (d.fault) return t('异常','Trap');
  switch(index) {
    case 0:return '0x'+hex(d.word);
    case 1:return d.rs1!=null ? ['x'+d.rs1,d.rs2==null ? 'imm '+d.imm:'x'+d.rs2].join('   ·   ') : d.format==='U' ? '0x'+hex(d.imm) : d.op;
    case 2:return d.branch ? (d.taken?t('跳转','Taken'):t('不跳转','Fall through')) :
      d.jump?'PC ← '+hex(d.target,4) : d.width?'@ '+hex(d.address,4) : fmt(d.value);
    case 3:return d.width ? (d.load?'R  ':'W  ')+fmt(d.memValue) : t('直通','Pass through');
    case 4:return d.rd ? 'x'+d.rd+' ← '+fmt(d.value):t('已提交','Retired');
  }
}

export function Datapath({session,stage,onSelect,fmt}) {
  const {t,paused}=useLab();
  const f=session.frame, pipe=session.mode==='pipeline';
  const fromMem=f?.forwards.some(x=>x.from==='MEM');
  const fromWB=f?.forwards.some(x=>x.from==='WB');
  const branch=f?.EX?.taken && !f.EX.fault;
  return <div className={'cpu5-die'+(paused?' is-paused':'')}>
    <svg viewBox="0 0 1210 388" role="group" aria-label={t('数据通路，点击流水级观察信号','Datapath, select a stage for signals')}>
      <defs>
        <linearGradient id="cpu5-board" x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="#18283a"/><stop offset="1" stopColor="#0b141f"/>
        </linearGradient>
        <linearGradient id="cpu5-via" x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#20374d"/><stop offset=".45" stopColor="#486580"/><stop offset="1" stopColor="#182f46"/>
        </linearGradient>
      </defs>
      <Wire path="M603 61V25H130V61" label={branch?'PC ← '+hex(f.EX.target,4):'PC + imm'} x={365} y={25} color="#e7ad76" on={branch} arrow={[130,57]}/>
      {pipe&&<Wire path="M553 61V47H198V61" label={f?.stall?'STALL   x'+f.stall.rs:'HAZARD'} x={440} y={47} color="#f9ae72" on={!!f?.stall} arrow={[198,57]}/>}
      <Wire path="M1080 295V364H366V295" label={f?.write?'RF   x'+f.write.rd+' ← '+fmt(f.write.value):'REGISTER FILE'} x={838} y={364} on={!!f?.write} color="#9ecbff" direction="up" arrow={[366,298]}/>
      {pipe&&<>
        <Wire path="M843 295V316H666V295" label="MEM → EX" x={754} y={316} on={fromMem} color="#5fdfce" direction="up" arrow={[666,298]}/>
        <Wire path="M1028 295V340H606V295" label="WB → EX" x={920} y={340} on={fromWB} color="#5fdfce" direction="up" arrow={[606,298]}/>
      </>}
      {stageNames.map((n,i)=>{
        const d=f?.[n];
        const discarded=d && f?.squashed.includes(d);
        const freeze=f?.stall && i<2;
        const selected=n===stage;
        const color=(discarded||d?.fault)?'#ff92a0':freeze?'#edb27e':stageColors[i];
        const status=discarded?t('冲刷','Flush'):freeze?t('冻结','Hold'):d?'#'+d.uid:'—';
        const active=!!d&&!discarded;
        return <g key={n} transform={'translate('+(25+i*237)+' 61)'} style={{color}}>
          {i!==4&&<>
            {[73,94,115,136,157].map((y,k)=><path key={y} d={'M210 '+y+'h27'} stroke={active && k===2?color:'#415d79'} strokeWidth={active&&k===2?2.2:1}/>)}
            {pipe&&<g>
              <rect x="219" y="34" width="9" height="165" rx="2" fill="url(#cpu5-via)"/>
              <rect x="222" y="40" width="3" height="150" rx="2" fill={f?.latches[i]?color:'#1b3147'}/>
              <text x="0" y="0" transform="translate(227 115) rotate(-90)" fontSize="10" textAnchor="middle" fill="#0a1723">{n} / {stageNames[i+1]}</text>
            </g>}
            <path d="M229 111l7 4-7 4z" fill={active?color:'#49627c'}/>
          </>}
          <g className={'cpu5-die-slot'+(selected?' selected':'')} role="button" tabIndex={0} aria-pressed={selected} aria-label={n+' · '+t(...stageTitles[i])}
             onClick={()=>onSelect(n)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onSelect(n)}}}>
            <rect x="0" y="4" width="210" height="234" rx="12" fill="#050b11"/>
            <rect className="cpu5-die-face" width="210" height="234" rx="12" fill="url(#cpu5-board)" stroke={selected?color:active?'#465e76':'#26394d'} strokeWidth={selected?2:1}/>
            <rect width="210" height="234" opacity={selected?.08:active?.026:0} rx="12" fill="currentColor"/>
            <path d="M15 0h43" stroke={active?color:'#3e5266'} strokeWidth="4" strokeLinecap="round"/>
            <text x="15" y="34" fontSize="24" fill={active?color:'#93a9bc'}>{n}</text>
            <text x={n==='MEM'?72:57} y="33" fontSize="15" fill="#d3e1ef" className="cpu5-sans">{t(...stageTitles[i])}</text>
            <text x="194" y="33" textAnchor="end" fill={discarded||freeze?color:'#9cb2c7'} fontSize="14">{status}</text>
            <path d="M15 48H195" stroke="#33485d"/>
            <text x="15" y="68" fill="#97aac0" fontSize="14">{d?'PC  '+hex(d.pc,4):i===0&&!f?'PC  0000':'—'}</text>
            <DieSymbol index={i} d={d} active={active}/>
            <text x="105" y="188" textAnchor="middle" fontSize="16" fill={active?'#e7f3ff':'#8fa2b6'} textDecoration={discarded?'line-through':undefined}
               textLength={d?.text.length>18?183:undefined} lengthAdjust="spacingAndGlyphs">
              {d?.text || (i===2&&f?.MEM?.load&&session.frames[f.cycle-2]?.stall?t('气泡','Bubble'):t('空槽','Idle'))}
            </text>
            <text x="105" y="215" textAnchor="middle" fontSize="15" fill={active?color:'#879aac'}>{discarded?'×':signal(d,i,t,fmt)}</text>
          </g>
        </g>;
      })}
    </svg>
  </div>;
}

