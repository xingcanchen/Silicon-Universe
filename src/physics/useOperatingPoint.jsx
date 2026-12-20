import {useEffect,useState} from 'react';
import {useLab,useParams,useTicker} from '../shared/ui.jsx';
import {tourPoint,validSnapshot} from './operatingPoints.js';

/** Cinema manipulation stays local, preserving the prior experiment and its defaults. */
export function useOperatingPoint(ch,initial) {
  const {t,notify,cinematic,elapsed,duration}=useLab();
  const [saved,persist,reset]=useParams(initial);
  const valid=validSnapshot(ch,saved);
  const [clock,setClock]=useState(0);
  const [frozen,freeze]=useState(null);
  const driven=Number.isFinite(elapsed)&&Number.isFinite(duration)&&duration>0;
  // The shell publishes its seconds every 200 ms. Interpolate between updates
  // while never drifting beyond a single frame of that clock. useTicker is
  // suspended when paused or when another panel covers the lab.
  useTicker(()=>setClock(t=>driven?Math.min(elapsed+.19,Math.max(elapsed,t+.05)):(t+.05)%30),
    50,cinematic&&!frozen);
  useEffect(()=>{
    if(!valid){
      reset();
      notify(t('保存的参数已超出模型范围，已恢复预设值。','Invalid saved parameters. Restored the preset.'));
    }
  },[valid]);
  useEffect(()=>{freeze(null);setClock(0)},[cinematic]);
  if(!cinematic)return [valid?saved:initial,persist,reset,null];
  const progress=driven?Math.max(elapsed,clock)/duration:clock/30;
  const current=tourPoint(ch,progress);
  const p=frozen||current.p;
  const change=value=>freeze(old=>typeof value==='function'?value(old||current.p):value);
  const label=frozen?t('手动检查','Manual inspection'):t(...current.title);
  return [p,change,()=>freeze(null),label,!frozen];
}

