import React,{useId} from 'react';
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
export default function Illustration({n}){
 const id='si'+useId().replaceAll(':','');
 const blue='#79b8fc',aqua='#90e4ea',brass='#edb382',gray='#426182';
 const glow='url(#'+id+')', edge='url(#'+id+'e)';
 function box(x,y,w,h,d,color=blue,key=''){
  const a=w/2,b=h/2;
  return <g key={key} transform={'translate('+x+' '+y+')'} stroke={color} strokeWidth=".8" strokeLinejoin="round">
   <path d={'M'+-a+' 0 0 '+b+' '+a+' 0v'+d+'L0 '+(b+d)+' '+-a+' '+d+'Z'} fill="#122841"/>
   <path d={'M0 '+b+'v'+d+'L'+a+' '+d+'V0Z'} fill="#0a1625"/>
   <path d={'M'+-a+' 0 0 '+-b+' '+a+' 0 0 '+b+'Z'} fill={glow}/>
  </g>
 }
 let art;
 switch(n){
 case 1: art=<g>{seq(2,l=><g key={l} stroke={l?blue:gray} transform={'translate('+(l?0:11)+' '+(l?4:-9)+')'}>
   <path d="M26 34 49 20 72 34 95 20 115 32 91 45 72 34 49 48Z M49 20 49 48 M91 45 95 20"/>
   {[[26,34],[49,20],[72,34],[95,20],[115,32],[91,45],[49,48]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===2?5.7:3.9} fill={l&&i===2?brass:edge}/>)}
 </g>)}</g>;break;
 case 2:art=<g>{box(71,41,80,32,8)}{box(71,33,80,32,7,gray)}<path fill="#4586c5" stroke={aqua} d="M36 31 51 26 86 42 73 48Z"/><path fill="#407da4" stroke={blue} d="M59 20 70 15 105 31 93 36Z"/><path fill="#78422d" stroke={brass} d="M46 16 60 10 95 26 95 37 80 43 46 27Z"/><path fill="#b6794d" stroke={brass} d="M46 16 80 32 95 26 60 10Z"/><path stroke={brass} d="M80 32v11"/></g>;break;
 case 3:art=<g stroke={blue} strokeWidth="1.4" strokeLinejoin="round"><path d="M35 33H56 M56 19V47L84 33Z M94 33H111 M44 26V16H60 M101 40V50H86"/><path d="M50 13V6H93V13 M50 52V59H93V52" stroke={gray}/><circle cx="89" cy="33" r="4.5" stroke={brass}/><circle cx="35" cy="33" r="3" fill={aqua}/><circle cx="112" cy="33" r="3" fill={brass}/></g>;break;
 case 4:art=<g stroke={blue}><path d="M42 15 70 28 98 15 98 31 70 48 42 31Z" fill={glow}/><path d="M42 15V27L70 43 98 27V15 M70 28V48"/><path d="M49 7 70 18 92 7 M70 48V59 M42 25H23 M98 25H117" stroke={brass}/><g fill={aqua} stroke="none"><circle cx="49" cy="7" r="2.5"/><circle cx="92" cy="7" r="2.5"/><circle cx="70" cy="59" r="2.5"/></g></g>;break;
 case 5:art=<g>{seq(10,i=><path key={i} d={'M'+(32+i*3.8)+' '+(41+i*1.85)+'l-7 3.8 M'+(76+i*3.8)+' '+(58-i*1.85)+'l7 3.8'} stroke={brass}/>)}{box(71,33,90,41,6,gray)}{box(71,27,77,35,5,blue)}{box(71,23,42,20,3,brass)}<path d="M60 23 71 18 82 23 71 28Z" stroke={aqua}/></g>;break;
 case 6:art=<g>{seq(3,i=><g key={i} transform={'translate('+(39+22*i)+' '+(26-6*i)+')'}><path d="M0 4 19 12V36L0 27Z" fill={glow} stroke={blue}/><path d="M0 4 6 1 25 9 19 12 M25 9V33L19 36" stroke={gray}/>{seq(4,k=><path key={k} d={'M4 '+(10+4*k)+'l11 5'} stroke={i===1?brass:blue}/>)}</g>)}</g>;break;
 case 7:art=<g>{seq(3,i=><g key={i} transform={'translate(0 '+(-12*i)+')'}>{box(71,44,77,31,3,i===1?brass:blue)}{seq(5,k=><path key={k} d={'M'+(42+k*7)+' '+(42-k*2.8)+'l29 12'} stroke={i===1?brass:blue} opacity=".65"/>)}</g>)}</g>;break;
 case 8:art=<g transform="translate(71 32) rotate(-18)"><ellipse cy="5" rx="42" ry="23" stroke={gray} fill="#1a324a"/><ellipse rx="42" ry="23" stroke={blue} fill={glow}/>{seq(7,i=><g key={i}><path d={'M'+(-30+i*10)+' '+(-21+Math.abs(i-3)**2*.77)+'v'+(42-Math.abs(i-3)**2*1.54)} stroke={blue}/><path d={'M'+(-40+Math.abs(i-3)**2*1.7)+' '+(-18+i*6)+'h'+(80-Math.abs(i-3)**2*3.4)} stroke={i===1?brass:gray}/></g>)}<rect x="10" y="-6" width="10" height="6" fill={brass}/></g>;break;
 case 9:art=<g><path d="M22 37H38L53 22H87L103 38H122 M21 44H40L56 28H84L101 45H122" stroke={gray}/><circle cx="70" cy="33" r="24" stroke={blue} fill={glow}/><path d="M70 22V44M59 33H81" stroke={brass} strokeWidth="3"/><circle cx="24" cy="37" r="3" fill={aqua}/><circle cx="120" cy="38" r="3" fill={brass}/></g>;break;
 }
 return <svg viewBox="0 0 142 66" className="art" fill="none" aria-hidden="true">
  <defs><linearGradient id={id} x1="0%" y1="0%" x2="80%" y2="100%"><stop stopColor="#32577b"/><stop offset="1" stopColor="#0d1a2b"/></linearGradient><radialGradient id={id+'e'} cx=".31" cy=".25" r=".8"><stop stopColor="#e7f5ff"/><stop offset="1" stopColor="#3871a8"/></radialGradient></defs>{art}
 </svg>
}

