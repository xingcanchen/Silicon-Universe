// Storage is intentionally local-only. Do not allow invalid values to poison a lab.
export const prefix='su.1.';
export function compatible(x,d) {
  if (x === undefined) return d;
  if (d === null) return x;
  if (Array.isArray(d)) return Array.isArray(x)?x:d;
  if (typeof d === 'object') {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return d;
    const o={...d};
    for(const k of Object.keys(d)) o[k]=compatible(x[k],d[k]);
    return o;
  }
  if(typeof d==='number' && !Number.isFinite(x)) return d;
  return typeof x===typeof d ? x : d;
}
export function restore(key,def,storage){
  try{
    const str=(storage??globalThis.localStorage).getItem(prefix+key);
    return str==null?def:compatible(JSON.parse(str),def);
  }catch{return def}
}
export function save(key,val,storage){
  try{ (storage??globalThis.localStorage).setItem(prefix+key, JSON.stringify(val));return true } catch{return false}
}
export function clearParams(ch,storage) {
  try {
    const st=storage??globalThis.localStorage, target=prefix+'params.'+ch+'.';
    for(let i=st.length-1;i>=0;i--) {const k=st.key(i);if(k?.startsWith(target)) st.removeItem(k)}
    return true
  }catch{return false}
}
export function csv(rows){
  return '\ufeff'+rows.map(row=>row.map(cell=>{
    let s=String(cell??'');
    if(typeof cell==='string'&&/^[\s]*[=+@-]/.test(s)&&!Number.isFinite(Number(s)))s="'"+s;
    return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  }).join(',')).join('\r\n')+'\r\n';
}
// Export time-ordered bit vectors with one nanosecond per logical sample (not a measured delay).
export function vcd(rows){
  if(!rows||rows.length<2) throw new Error('No waveform');
  const cols=rows[0].slice(1).map((heading,i)=>{
    const name=String(heading).replace(/[^A-Za-z0-9_$]/g,'_');
    const values=rows.slice(1).map(row=>row[i+1]);
    const width=values.reduce((w,x)=>Math.max(w,Number.isFinite(Number(x))?Math.max(1,(Number(x)>>>0).toString(2).length):1),1);
    return {name:'s'+i+'_'+name,id:'v'+i,width,values};
  });
  const out=['$version Silicon Universe $end','$comment One logical sample per tick. First column is the CSV sample label. $end','$timescale 1ns $end','$scope module lab $end',...cols.map(c=>'$var wire '+c.width+' '+c.id+' '+c.name+' $end'),'$upscope $end','$enddefinitions $end'];
  for(let i=0;i<rows.length-1;i++){
    out.push('#'+i);
    for(const c of cols){
      const x=c.values[i];
      if(i>0 && x===c.values[i-1]) continue;
      const bits=x==null||x===''?'x':/^[zZ]$/.test(x)?'z':!Number.isFinite(Number(x))?'x':(Number(x)>>>0).toString(2);
      out.push(c.width===1?bits+c.id:'b'+bits+' '+c.id);
    }
  }
  return out.join('\n')+'\n';
}
export const preferences={
  lang:'zh',quality:'high',bloom:true,focus:true,shadows:true,motion:true,showFPS:false,guide:false,
  last:0,lastPreset:'',volume:0.3
};
export function readSettings(storage) {
  const p=restore('prefs',preferences,storage);
  if(!['zh','en'].includes(p.lang))p.lang='zh';
  if(!['eco','high','ultra'].includes(p.quality))p.quality='high';
  if(!Number.isInteger(p.last)||p.last<0||p.last>9)p.last=0;
  return {...p};
}

