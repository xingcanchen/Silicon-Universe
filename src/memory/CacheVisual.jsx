import React, {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,Layers, Activity} from 'lucide-react';
import {useLab,Btn,Tabs,Select,Hint} from '../shared/ui.jsx';
import {hex} from '../cpu/isa.js';
import {splitAddress} from './cache.js';
import {measure,traceFor} from './patterns.js';

const palette=['#84bcff','#61d9ce','#e4ae76'];
const pretty=n=>Number(n.toFixed(2)).toLocaleString('en-US',{maximumFractionDigits:2});
const percent=r=>pretty(r*100)+'%';
const addr=n=>'0x'+hex(n,n>=65536?8:4);
const sizeLabel=n=>n<1024?n+' B':(n/1024)+' KiB';
const nodes=['L1','L2','RAM'];

function AddressBar({level,request,preview,setLevel,cache}) {
  const {t}=useLab();
  const {address}=request;
  const levelObj=level==='L2'?cache.l2:cache.l1;
  const {tag,index,offset}=splitAddress(address,levelObj);
  const {tagBits,indexBits,offsetBits}=levelObj;
  const fields=[
    {name:t('标记','Tag'),value:tag,length:tagBits},
    {name:t('索引','Index'),value:index,length:indexBits},
    {name:t('偏移','Offset'),value:offset,length:offsetBits}
  ];
  return <div className="mem6-bus">
    <div className="between"><div className="row">
      <span className="muted">{preview?t('下一地址','Next address'):t('地址拆分','Address fields')}</span>
      <b className="mono">0x{hex(address)}</b>
      <span className="chip mono">{request.write?'W':'R'} · {(request.width??4)*8} b</span>
      {request.pc!=null&&<span className="mono muted">PC {addr(request.pc)}</span>}
    </div><div className="row"><span className="mono muted mem6-bitnums">31 ← 0</span>
      <Tabs value={level} onChange={setLevel} options={[[ 'L1','L1'],['L2','L2']]}/>
    </div></div>
    <div className="mem6-fields">
      {fields.map(({name,value,length},i)=><div key={name} style={{flexGrow:Math.max(3,length),color:palette[i]}}>
        <div className="mem6-nibbles">{length?value.toString(2).padStart(length,'0').split('').map((v,j)=><span key={j}>{v}</span>):<span>—</span>}</div>
        <div className="between"><span>{name} {length?i===0?'0x'+hex(value,1):value:'—'}</span><span className="mono">{length} b</span></div>
      </div>)}
    </div>
  </div>;
}

function tileGrid(cache,name,current) {
  const rows=[];
  if(name==='RAM') {
    const block=cache.config.block;
    const start=Math.floor(current.address/(64*block))*64;
    for(let i=0;i<64;i++){
      const base=(start+i)*block;
      rows.push({valid:cache.ram.has(base),selected:current.address>=base&&current.address<base+block,base});
    }
  }else{
    const tier=name==='L1'?cache.l1:cache.l2;
    const parts=splitAddress(current.address,tier);
    const lines=tier.rows.flat();
    for(let i=0;i<Math.min(64,lines.length);i++){
      const from=Math.floor(i*lines.length/Math.min(lines.length,64));
      const to=Math.floor((i+1)*lines.length/Math.min(lines.length,64));
      const portion=lines.slice(from,to);
      rows.push({valid:portion.some(Boolean),selected:portion.some(d=>d?.base===parts.base),
        dirty:portion.some(d=>d?.dirty),from,to});
    }
  }
  return rows;
}

function Layer({cache,n,x,current,hops,focus,onSelect,t}) {
  const name=nodes[n];
  const level=n===0?cache.l1:n===1?cache.l2:null;
  const data=cache.peek(current.address,current.width??4,name);
  const cells=tileGrid(cache,name,current);
  const rows=2**Math.floor(Math.log2(cells.length)/2), cols=cells.length/rows;
  const color=palette[n],events=hops.filter(s=>s.node===name);
  const active=events.length>0;
  const slots=level?level.rows.flat().filter(Boolean).length:cache.ram.size;
  const details=level?sizeLabel(level.size)+'  ·  '+level.sets+' × '+level.ways:t('稀疏字节存储','Sparse byte store');
  const verdict=active?events.map(h=>h.hit==null?h.op==='read'?'R':'W':h.hit?'HIT':'MISS').join(' / '):'—';
  const renderCell=(i)=>{
    const cell=cells[i];
    const u=i%cols,v=Math.floor(i/cols);
    const width=140/cols,height=140/rows;
    const x0=u*width-v*height, y0=(u*width+v*height)*.46875;
    const w=width-.9, h=height-.9;
    const top='M0 0 l'+w+' '+w*.46875+' -'+h+' '+h*.46875+' -'+w+' -'+w*.46875+' Z';
    const side='M0 0l'+w+' '+w*.46875+' -'+h+' '+h*.46875+' -'+w+' -'+w*.46875+'v6l'+w+' '+w*.46875+' '+h+' -'+h*.46875+'v-6';
    const raise=cell.selected?10:cell.dirty?4:0;
    const tone=cell.dirty?'#f5b377':color;
    const desc=name==='RAM'?addr(cell.base):'#'+cell.from+(cell.to-cell.from>1?' – '+(cell.to-1):'');
    return <g key={i} transform={'translate('+x0+' '+(y0-raise)+')'}>
      <title>{desc+' · '+(cell.dirty?t('脏','Dirty'):cell.valid?t('存在','Present'):t('未填充','Empty'))}</title>
      {raise>0&&<path d={side} fill={tone} opacity=".65"/>}
      <path d={top} fill={cell.selected? '#cbfff7' : cell.valid?tone:'#152636'} fillOpacity={cell.selected?1:cell.dirty?.88:cell.valid?(name==='RAM'?.52:.67):.65}
        stroke={cell.selected?'#efffff':tone} strokeOpacity={cell.selected?1:.44} strokeWidth={cell.selected?1.7:.9}/>
      {cell.selected&&<path d={top} fill="none" stroke={tone} strokeWidth="2" transform="translate(0 -2)" opacity=".68"/>}
    </g>;
  };
  return <g transform={'translate('+x+' 0)'} className="mem6-tier" style={{color}} role="button" tabIndex={0} aria-label={name+' · '+t('查看数据','Inspect data')}
    onClick={()=>onSelect(name)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onSelect(name)}}}>
    <title>{t('展开','Explore')+' '+name}</title>
    <g transform="translate(0 27)">
      <text x="0" y="0" fill={color} textAnchor="middle" fontSize="21">{name==='RAM'?t('主存 RAM','Main memory'):name+' '+t('缓存','cache')}</text>
      <text x="0" y="22" fill="#a3b7cb" textAnchor="middle" fontSize="14">{details}</text>
    </g>
    <g transform="translate(0 69)">
      <ellipse cx="0" cy="111" rx="147" ry="61" fill="#01050a" opacity=".42"/>
      {Array.from({length:n+1},(_,i)=>n-i).map(j=><g key={j} transform={'translate(0 '+(j*11)+')'}>
        <path d="M-154 66L0 139l154-73v11L0 150l-154-73z" fill={'url(#mem6-side-'+n+')'} stroke={color} strokeOpacity=".58" strokeWidth=".8"/>
        <path d="M-154 66L0 -7l154 73L0 139z" fill={'url(#mem6-top-'+n+')'} stroke={color} strokeWidth="1.3" strokeOpacity=".8"/>
        {Array.from({length:18},(_,k)=><g key={k} opacity=".65" stroke={color} strokeWidth="1.2">
          <path d={'M'+(-145+k*8)+' '+(74+k*3.8)+'v4M'+(145-k*8)+' '+(74+k*3.8)+'v4'}/>
        </g>)}
      </g>)}
      {cells.map((_,i)=>renderCell(i))}
      <path className="mem6-ring" d="M-169 66L0 -14l169 80L0 146z" stroke={color} strokeWidth="1.3" opacity={focus?.76:.15} fill="none" strokeDasharray="7 5"/>
    </g>
    <g transform="translate(0 262)">
      <text fill={active?color:'#738ba4'} textAnchor="middle" fontSize="17" y="0">{verdict}</text>
      <text fill="#e3ecf9" textAnchor="middle" fontSize="16" y="23">{data==null?'—':'0x'+hex(data,2*(current.width??4))}</text>
      <text fill="#9bafc4" textAnchor="middle" fontSize="13" y="45">{level?slots+' / '+level.lines+'  '+t('有效行','valid lines'):
        cache.ramReads+' R   ·   '+cache.ramWrites+' W'}</text>
    </g>
  </g>;
}

function Topology({cache,focus,onSelect,request}) {
  const {t,paused}=useLab();
  const hops=cache.last?.hops||[];
  return <div className={'mem6-topology'+(paused?' is-paused':'')}>
    <svg viewBox="0 0 1200 326">
      <defs>{palette.map((c,i)=><g key={c}>
        <linearGradient id={'mem6-side-'+i}><stop stopColor={c} stopOpacity=".48"/><stop offset=".5" stopColor="#0e1c30"/><stop offset="1" stopColor={c} stopOpacity=".3"/></linearGradient>
        <linearGradient id={'mem6-top-'+i} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#152b3f"/><stop offset="1" stopColor="#132133"/></linearGradient>
      </g>)}</defs>
      {[0,1].map(i=>{
        const x=342+i*414;
        const active=hops.some(h=>h.node===nodes[i+1]);
        const duration=hops.filter(h=>h.node===nodes[i+1]).reduce((s,h)=>s+h.cycles,0);
        return <g key={i} transform={'translate('+x+' 135)'} style={{color:active?palette[i+1]:'#486077'}}>
          {[-12,-6,0,6,12].map(y=><path d={'M'+(-Math.abs(y)*2)+' '+y+' H'+(102+Math.abs(y)*2)}
            key={y} stroke="currentColor" strokeWidth={y===0?2:1} opacity={y===0?.8:.38}/>)}
          <path d="M94 -5 L104 0 94 5z" fill="currentColor"/>
          {active&&<path className="mem6-flow" key={cache.accesses} d="M0 0H96" fill="none" stroke="#e6fdff" strokeWidth="2.2" strokeDasharray="18 30"/>}
          <text textAnchor="middle" x="48" y="-26" fontSize="14" fill={active?'currentColor':'#7890a8'}>{active?'+'+duration+' cyc':'—'}</text>
        </g>;
      })}
      {[186,600,1014].map((x,i)=><Layer key={i} cache={cache} n={i} x={x} t={t} current={request} hops={hops} focus={focus===nodes[i]} onSelect={onSelect}/>)}
    </svg>
  </div>;
}

function Metrics({run}) {
  const {t}=useLab();
  const st=run.cache.stats;
  const items=[
    [t('L1 命中率','L1 hit rate'),st.accesses?percent(st.hitRate):'—',palette[1]],
    [t('L1 缺失率','L1 miss rate'),st.accesses?percent(st.missRate):'—',palette[2]],
    ['AMAT',st.accesses?pretty(st.amat):'—',palette[0],'cyc'],
    [t('L2 命中率','L2 hit rate'),st.l2Hits+st.l2Misses?percent(st.l2HitRate):'—'],
    [t('L1 替换','L1 evictions'),st.replacements],
    [t('L1 写回','L1 writebacks'),st.writebacks]
  ];
  return <div className="mem6-metrics">{items.map(([label,value,color,unit])=><div key={label}><span>{label}</span><b style={{color}}>{value}{unit&&<small> {unit}</small>}</b></div>)}
    <div className="mem6-history"><span>{t('最近访问','Recent accesses')} · {st.accesses}</span>
      <div>{Array.from({length:24},(_,i)=>{
        const e=run.history.at(i-24);
        return <i key={i} title={e?'#'+e.number+' · '+addr(e.address)+' · '+e.cycles+' cyc':''} style={{background:e?e.hit?palette[1]:palette[2]:'#2b3b51',height:e?.hit?'58%':'100%'}}/>;
      })}</div>
    </div>
  </div>;
}

function opName(h,t) {
  return h.bypass?t('绕过','Bypass') : h.op==='writeback'?t('写回','Writeback'):
    h.op==='through'?t('直写','Through'):h.op==='write'?t('写','Write'):t('读','Read');
}
function EventStrip({run,request}) {
  const {t}=useLab();
  const e=run.history.at(-1);
  const bytes=run.cache.config.block;
  const base=Math.floor(request.address/bytes)*bytes;
  const selectedWord=Math.floor((request.address-base)/16);
  const [part,setPart]=useState(selectedWord);
  useEffect(()=>{setPart(selectedWord)},[request,selectedWord]);
  const slice=Math.min(part,Math.floor((bytes-1)/16));
  const markers=e?.hops.filter(x=>x.evicted)||[];
  return <div className="mem6-event">
    <div className="between">
      <div className="row"><Activity size={15}/><b>{t('访问路径','Access path')}</b>
        {e&&<><span className="mono muted">#{e.number}</span>
        <b className="mono" style={{color:e.hit?palette[1]:palette[2]}}>{e.cycles} cyc</b></>}
        {run.verified&&<span className="mem6-verified">{t('与 CPU 一致','CPU replay matched')}</span>}
        {run.error&&<span className="mem6-error">{run.error}</span>}
      </div>
      <span className="mono muted">{run.index} / {run.trace.requests.length}</span>
    </div>
    <div className="mem6-route">
      {e?e.hops.map((h,i)=><React.Fragment key={i}>
        {!!i&&<ArrowRight size={13}/>}
        <span title={addr(h.base)+' · '+h.cycles+' cyc'}><b style={{color:palette[nodes.indexOf(h.node)]}}>{h.node}</b>{opName(h,t)}
          {h.hit!=null&&<em style={{color:h.hit?palette[1]:palette[2]}}>{h.hit?'HIT':'MISS'}</em>}
          {h.way>=0&&<span className="muted">{h.index}:{h.way}</span>}
        </span>
      </React.Fragment>):<span className="muted">{t('缓存为空。走一步，观察首个请求。','Cold caches. Step once to see the first request.')}</span>}
    </div>
    <div className="between mem6-bytehead">
      <span className="mono">{t('最新数据','Latest bytes')} · {addr(base+slice*16)}</span>
      <div className="row">
        {markers.map((m,i)=><span className="mono" key={i} style={{color:palette[2]}}>{m.node} {t('淘汰','evicts')} {addr(m.evicted.base)} {m.evicted.dirty?'· D':''}</span>)}
        {bytes>16&&<>
          <Btn disabled={slice===0} aria-label={t('前 16 字节','Previous 16 bytes')} onClick={()=>setPart(slice-1)}><ChevronLeft size={12}/></Btn>
          <Btn disabled={(slice+1)*16>=bytes} aria-label={t('后 16 字节','Next 16 bytes')} onClick={()=>setPart(slice+1)}><ChevronRight size={12}/></Btn>
        </>}
      </div>
    </div>
    <div className="mem6-bytes">{Array.from({length:Math.min(16,bytes)},(_,i)=>{
      const a=base+slice*16+i;
      return <span key={i} className={a>=request.address&&a<request.address+(request.width??4)?'on':''} title={addr(a)}>{hex(run.cache.peek(a,1),2)}</span>;
    })}</div>
  </div>;
}

function Arrays({cache,level,setLevel,request}) {
  const {t}=useLab();
  const view=level==='L2'?cache.l2:cache.l1;
  const shape=splitAddress(request.address,view);
  const [page,setPage]=useState(0);
  const [selected,setSelected]=useState(null);
  const [filter,setFilter]=useState(false);
  const isRam=level==='RAM';
  const ids=isRam?[...cache.ram.keys()].sort((a,b)=>a-b):null;
  const count=isRam?ids.length:filter?view.ways:view.lines;
  const pages=Math.max(1,Math.ceil(count/128));
  const current=Math.min(pages-1,page);
  const rows=Array.from({length:Math.min(count-current*128,128)},(_,i)=>{
    const n=i+128*current;
    if(isRam) return {k:n,data:{base:ids[n],bytes:cache.ram.get(ids[n])}};
    const index=filter?shape.index:Math.floor(n/view.ways);
    const way=n%view.ways;
    return {k:n,index,way,data:view.rows[index][way]};
  });
  useEffect(()=>{setPage(0);setSelected(null)},[filter,level]);
  const selectedLine=rows.find(r=>r.k===selected)||rows.find(r=>r.data?.base===shape.base);
  return <div className="mem6-arrays">
    <div className="between">
      <div className="row">
        <Tabs value={level} onChange={setLevel} options={nodes.map(n=>[n,n])}/>
        {!isRam&&<Btn active={filter} onClick={()=>setFilter(!filter)}>{t('仅当前组','Current set')} · {shape.index}</Btn>}
        <span className="mono muted">{count} × {view.block} B</span>
      </div>
      {pages>1&&<div className="row">
        <Btn disabled={!current} onClick={()=>setPage(current-1)}><ChevronLeft size={15}/></Btn><span>{current+1} / {pages}</span>
        <Btn disabled={current>=pages-1} onClick={()=>setPage(current+1)}><ChevronRight size={15}/></Btn>
      </div>}
    </div>
    <div className="scroll">
      <table><thead><tr>
        {isRam?<th>#</th>:<><th>{t('组','Set')}</th><th>{t('路','Way')}</th><th>V</th><th>D</th><th>Tag</th></>}
        <th>{t('基址','Base')}</th>
        {!isRam&&<><th>{t('装入序号','Inserted')}</th><th>{t('触及序号','Touched')}</th></>}
        <th>{t('前 8 字节','First 8 bytes')}</th>
      </tr></thead><tbody>
        {rows.map(({k,index,way,data})=><tr key={k} onClick={()=>setSelected(k)} className={k===selectedLine?.k?'mem6-active':data?.base===shape.base?'mem6-current':''}>
          {isRam?<td>{k}</td>:<><td>{index}</td><td>{way}</td><td>{Number(!!data)}</td><td style={{color:data?.dirty?palette[2]:''}}>{Number(!!data?.dirty)}</td><td>{data?'0x'+hex(data.tag,1):'—'}</td></>}
          <td>{data?addr(data.base):'—'}</td>
          {!isRam&&<><td>{data?.born??'—'}</td><td>{data?.used??'—'}</td></>}
          <td>{data?[...data.bytes.slice(0,8)].map(v=>hex(v,2)).join(' '):'—'}</td>
        </tr>)}
      </tbody></table>
    </div>
    {selectedLine?.data?<div className="mem6-linebytes mono">{addr(selectedLine.data.base)} · {[...selectedLine.data.bytes].map(v=>hex(v,2)).join(' ')}</div>:
      <Hint>{t('选择有效行查看所有字节。主存只列出初始化或访问过的块。','Select a valid line for all bytes. RAM lists initialized or accessed blocks.')}</Hint>}
  </div>;
}

function LogView({run}) {
  const {t}=useLab();
  const [page,setPage]=useState(0);
  const pages=Math.max(1,Math.ceil(run.history.length/128));
  const current=Math.min(pages-1,page);
  const end=run.history.length-current*128;
  return <div className="mem6-arrays">
    <div className="between">
      <span>{t('最新请求在上，组和路从 0 开始。','Newest first. Set and way numbers start at zero.')}</span>
      {pages>1&&<div className="row">
        <Btn disabled={!current} onClick={()=>setPage(current-1)}><ChevronLeft size={15}/></Btn><span>{current+1} / {pages}</span>
        <Btn disabled={current>=pages-1} onClick={()=>setPage(current+1)}><ChevronRight size={15}/></Btn>
      </div>}
    </div>
    <div className="scroll"><table><thead><tr>
      {['#','PC','R/W',t('地址','Address'),t('值','Value'),'L1',t('组 : 路','Set : Way'),t('替换基址','Evicted'),t('路径','Path'),t('周期','Cycles')].map(name=><th key={name}>{name}</th>)}
    </tr></thead><tbody>
      {run.history.slice(Math.max(0,end-128),end).reverse().map(r=><tr key={r.number}>
        <td>{r.number}</td><td>{r.pc!=null?addr(r.pc):'—'}</td><td>{r.write?'W':'R'}{r.width*8}</td><td>{addr(r.address)}</td>
        <td>0x{hex(r.value,r.width*2)}</td><td style={{color:r.hit?palette[1]:palette[2]}}>{r.hit?'HIT':'MISS'}</td>
        <td>{r.index} : {r.way===-1?'—':r.way}</td><td>{r.evicted?addr(r.evicted.base)+(r.evicted.dirty?' D':''):'—'}</td>
        <td>{r.hops.map(h=>h.node+(h.op==='writeback'?'↥':'')).join('→')}</td><td>{r.cycles}</td>
      </tr>)}
    </tbody></table>{!run.history.length&&<div className="mem6-empty">{t('暂无访存记录。','No accesses yet.')}</div>}</div>
  </div>;
}

function Compare({run}) {
  const {t}=useLab();
  const [axis,setAxis]=useState('ways');
  const {config,trace}=run;
  const data=useMemo(()=>{
    const points=axis==='ways'?[1,2,4,8,'full'].filter(v=>v==='full'||v<=config.size/config.block):
      axis==='replacement'?['LRU','FIFO','Random']:axis==='write'?['WB','WT','WT-NWA']:['mem-row','mem-column'];
    return points.map(v=>({v,...(axis==='matrix'?measure(config,traceFor(v)):measure({...config,[axis]:v},trace))}));
  },[config,trace,axis]);
  const max=Math.max(1,...data.map(s=>s.amat));
  return <div className="mem6-compare scroll">
    <div className="between">
      <strong>{t('完整轨迹对照','Full-trace comparison')}</strong>
      <Select value={axis} onChange={setAxis} options={[[ 'ways',t('相联度','Associativity')],['replacement',t('替换策略','Replacement')],['write',t('写策略','Write policy')],['matrix',t('矩阵遍历','Matrix order')]]}/>
    </div>
    <div className="mem6-chart">
      <div><span>{t('配置','Configuration')}</span><span>{t('L1 命中率','L1 hit rate')}</span><span>AMAT · cyc</span><span>RAM R / W</span></div>
      {data.map(({v,hitRate,amat,ramReads,ramWrites},i)=><div key={i}>
        <b>{v==='full'?t('全相联','Fully assoc.'):typeof v==='number'?v+t(' 路','-way'):v==='mem-row'?t('行优先','Rows'):v==='mem-column'?t('列优先','Columns'):v}</b>
        <span style={{'--fraction':(hitRate*100)+'%','--color':palette[1]}}><i/>{percent(hitRate)}</span>
        <span style={{'--fraction':(amat/max*100)+'%','--color':palette[0]}}><i/>{pretty(amat)}</span>
        <span className="mono">{ramReads} / {ramWrites}</span>
      </div>)}
    </div>
    <Hint>{axis==='matrix'?t('固定当前缓存参数，对同一 16 × 16 矩阵分别按行、按列执行 256 次读取。','Current cache settings. Run 256 reads on the same 16 × 16 matrix in both orders.'):
      t('从冷缓存独立重放所选实验的全部请求，只改变指定参数。手动访问不纳入对照。','Replay the entire selected experiment from cold caches, varying one parameter. Manual requests are excluded.')}</Hint>
  </div>;
}

export function CacheVisual({run}) {
  const {t}=useLab();
  const [tab,setTab]=useState('path'), [level,setLevel]=useState('L1'), [split,setSplit]=useState('L1');
  const request=run.history.at(-1) || run.trace.requests[0];
  return <div className="mem6-content fill">
    <Metrics run={run}/>
    <div className="between mem6-tabs">
      <Tabs value={tab} onChange={setTab} options={[[ 'path',t('访问路径','Hierarchy')],['sets',t('缓存阵列','Arrays')],['log',t('访问日志','Log')],['compare',t('对照实验','Compare')]]}/>
      {tab==='path'&&<span className="row mem6-legend"><Layers size={14}/>{t('点选层级查看数据','Select a layer for data')}<span><i/>{t('当前块','Current')}</span><span><i/>{t('脏行','Dirty')}</span></span>}
    </div>
    {tab!=='compare'&&<AddressBar {...{level:split,setLevel:setSplit,request,preview:!run.cache.last,cache:run.cache}}/>}
    {tab==='path'&&<>
      <Topology cache={run.cache} focus={level} request={request} onSelect={name=>{setLevel(name);setTab('sets')}}/>
      <EventStrip run={run} request={request}/>
    </>}
    {tab==='sets'&&<Arrays {...{level,setLevel,request,cache:run.cache}}/>}
    {tab==='log'&&<LogView run={run}/>}
    {tab==='compare'&&<Compare run={run}/>}
  </div>;
}

