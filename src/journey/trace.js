import {traceAdd} from '../cpu/journey.js';
import {addBits} from '../logic/digital.js';
import {solveGate} from '../logic/cmos.js';
export const hex32=n=>'0x'+(n>>>0).toString(16).padStart(8,'0').toUpperCase();
export const binary=(n,width=32)=>(n>>>0).toString(2).padStart(width,'0').slice(-width);
export const pipeline=['IF','ID','EX','MEM','WB'];
export const levels=[
 ['输入','Input'],['汇编','Assembly'],['指令编码','Encoding'],['取指','Fetch'],['译码','Decode'],['读取与转发','Operands'],['算术逻辑单元','ALU'],['全加器','Full adder'],['逻辑门','Logic gates'],['晶体管','Transistors'],['写回','Write-back'],['结果','Result']
];
export function number32(str){
 if(!/^[-+]?\d+$/.test(String(str).trim()))return null;
 const n=Number(str);return Number.isInteger(n)&&n>=-2147483648&&n<=4294967295?n:null
}
export function fields(word){
 return [['funct7',25,7],['rs2',20,5],['rs1',15,5],['funct3',12,3],['rd',7,5],['opcode',0,7]].map(([name,low,width])=>{
  const value=(word>>>low)&((1<<width)-1);return {name,low,high:low+width-1,width,value,bits:binary(value,width)}
 })
}
export const pins={
 p:['XOR','a','b','P'],g:['AND','a','b','G'],h:['AND','p','cin','H'],sum:['XOR','p','cin','Σ'],cout:['OR','g','h','Cout']
};
export function gateFor(bit,id){
 const [name,first,second,label]=pins[id],inputs={A:bit[first],B:bit[second]};
 const result=solveGate(name,inputs);
 return {id,name,first,second,label,inputs,result,match:result.output===bit[id]}
}
export function journey(a,b){
 if(number32(a)===null||number32(b)===null)throw RangeError('Expected a signed or unsigned 32-bit integer');
 const cpu=traceAdd(Number(a),Number(b)),stages={};
 for(const key of pipeline)stages[key]=cpu.trace.find(f=>f[key]?.pc===cpu.add.pc);
 const {EX,WB}=stages;
 const alu=addBits(EX.EX.a,EX.EX.b,32);
 const networks=alu.bits.map(bit=>Object.keys(pins).map(id=>gateFor(bit,id)));
 const masks=fields(cpu.add.word);
 const verified=cpu.verified&&EX.EX.a===(a>>>0)&&EX.EX.b===(b>>>0)&&
   alu.sum===WB.registers[3]&&WB.registers[3]===cpu.result&&
   masks.map(f=>f.bits).join('')===binary(cpu.add.word)&&networks.every(gs=>gs.every(g=>g.match));
 return {cpu,alu,masks,stages,networks,verified};
}
export function dumpTrace(m){
 const {alu,cpu,networks,stages}=m;
 return {data:[['Assembly','PC','Machine word'],...cpu.program.map(p=>[p.text,p.pc,hex32(p.word)]),
  ['Verified',m.verified,'Unsigned result',cpu.result,'Signed result',cpu.signed,'Carry',alu.carry,'Overflow',alu.overflow],
  ['Bit','A','B','Cin','P','G','H','Sum','Cout'],...alu.bits.map(p=>[p.i,p.a,p.b,p.cin,p.p,p.g,p.h,p.sum,p.cout]),
  ['Bit','gate','device','type','gate node','source','drain','on','in path'],
  ...networks.flatMap((gs,i)=>gs.flatMap(g=>g.result.devices.map(d=>[i,g.id,d.id,d.type,d.gate,d.source,d.drain,+d.on,+d.active])))],
  waves:[['clock','IF_ADD','ID_ADD','EX_ADD','MEM_ADD','WB_ADD','x1','x2','x3','ALU result'],...cpu.trace.map(f=>[f.cycle,...pipeline.map(s=>+(f.cycle===stages[s].cycle)),...f.registers.slice(1,4),f.EX?.value??'X'])]}
}

