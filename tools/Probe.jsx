import {Viewport} from '../src/gfx/Viewport.jsx';
import {Lab,Panel,Slider,useParams,useLab} from '../src/shared/ui.jsx';
import {createMos} from '../src/physics/mosGeometry.js';
function probe({root,label,frame}){const mos=createMos({kind:'gaa',type:'n',compact:true,on:true});root.add(mos.root);label('Drain',mos.anchors.drain);frame([9,7,11]);return {update(p,time){mos.update({on:p.bias>0.45},time)}}}
export default function Probe(){const [p,setP]=useParams({bias:.5});return <Lab rail={<Panel title="Bench"><Slider value={p.bias} min={0} max={1} step={.01} label="Gate" unit="V" onChange={bias=>setP({bias})}/></Panel>}><Viewport build={probe} state={p}/></Lab>}

