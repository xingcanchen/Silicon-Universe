import {Atom,CircuitBoard,GitMerge,Combine,Cpu,MemoryStick,Layers3,Disc3,Route,Activity,Sigma,Workflow,Box} from 'lucide-react';
export const chapters=[
 {n:1,icon:Atom,name:['半导体微观世界','The Semiconductor World'],short:['半导体','Silicon'],blurb:['搭建硅晶格，改变温度与掺杂，观察 PN 结的内建电场。','Explore a silicon lattice. Change doping and temperature to reshape a PN junction.'],keywords:'pn depletion lattice holes carriers bond potential bandgap 共价键 电子 空穴 正向偏置 反向偏置 电势 耗尽区 能带 温度',type:0},
 {n:2,icon:CircuitBoard,name:['晶体管','The Transistor'],short:['晶体管','Transistors'],blurb:['从平面栅到环绕栅，测量沟道电流和跨导。','Inspect the gate, from planar to gate-all-around. Probe current and transconductance.'],keywords:'mosfet finfet gaa planar nmos pmos vgs vds vth channel gate gm oxide saturation 电流 栅极 源极 漏极 阈值 线性区 饱和区 功耗',type:1},
 {n:3,icon:GitMerge,name:['CMOS 逻辑','CMOS Logic'],short:['CMOS 逻辑','CMOS'],blurb:['切换输入，沿上拉和下拉网络找到决定输出的晶体管。','Toggle inputs and trace conducting paths through the pull-up and pull-down networks.'],keywords:'NAND NOR AND OR XOR XNOR MUX INV TG inverter VTC noise margin 传输门 反相器 噪声容限 真值表 波形 延迟 版图',type:2},
 {n:4,icon:Combine,name:['构建数字系统','Building Intelligence'],short:['数字系统','Digital logic'],blurb:['拆开算术逻辑单元，跟随进位，再用时钟锁存数据。','Open up an ALU, follow a carry and capture state at a clock edge.'],keywords:'alu fsm adder register counter decoder encoder comparator multiplexer flip flop half full lookahead 半加器 全加器 超前进位 触发器 编码器 译码器 计数器 比较器 寄存器 状态机',type:2},
 {n:5,icon:Cpu,name:['处理器内部','Inside the CPU'],short:['处理器','Processor'],blurb:['编写 RV32I 汇编，逐拍查看转发、暂停与分支清空。','Edit RV32I programs. Step through forwarding, stalls and branch flushes.'],keywords:'risc-v cpu risc v rv32i assembly pipeline forwarding stall hazard fibonacci cpi ipc load store 流水线 冒险 冒泡排序 汇编 寄存器 转发',type:2},
 {n:6,icon:MemoryStick,name:['存储系统','Memory Universe'],short:['存储系统','Memory'],blurb:['读写一个存储位，计算地址映射与多级缓存的访问代价。','Store a bit, decode addresses and measure the cost of a multilevel cache.'],keywords:'sram dram 6t cache l1 l2 lru fifo random hit miss amat tag index offset register file latency 缓存 局部性 内存 冲突 主存 地址',type:2},
 {n:7,icon:Layers3,name:['芯片物理设计','Silicon City'],short:['物理设计','Chip layout'],blurb:['逐层分开金属互连，追踪一条信号线，进入反相器内部。','Separate metal layers, trace a routed signal and dive into a standard cell.'],keywords:'layout floorplan die routing grid clock power via congestion tracks cell macro sram package 走线 版图 热力图 时钟树 电源网 拥塞 封装 标准单元 剖面',type:3},
 {n:8,icon:Disc3,name:['芯片制造','Manufacturing'],short:['芯片制造','Fabrication'],blurb:['从裸硅片到封装，逐步检查材料如何被添加、变形与去除。','Follow a bare wafer through patterning, doping, interconnect and packaging.'],keywords:'fabrication oxidation etch wafer lithography cmp packaging deposition process implant 制程 氧化 晶圆 光刻 显影 刻蚀 注入 互连 抛光 切割 测试',type:3},
 {n:9,icon:Route,name:['完整计算旅程','The Complete Journey'],short:['计算旅程','The journey'],blurb:['输入两个数，沿同一次加法从指令下探到器件，再返回写回级。','Follow the same addition from instruction bits to transistor switches and back.'],keywords:'7 + 5 12 add journey coding rv32i flagship 指令编码 加法器 晶体管 按位 写回 演示',type:2}
];
export const types=[
 {label:['物理计算','Physical calculation'],icon:Sigma,color:'#92c7ff',detail:['物理关系式给出指定假设下的计算值。晶格和粒子动画用于解释这些数值。','Equations are evaluated under stated assumptions. The lattice and moving particles illustrate the results.']},
 {label:['工程近似','Engineering model'],icon:Activity,color:'#eab079',detail:['利用简化模型观察参数趋势。不可用于器件签核或制造预测。','A reduced-order model for trends. Excludes device sign-off and process prediction.']},
 {label:['数字仿真','Digital simulation'],icon:Workflow,color:'#65d9cb',detail:['逻辑值与状态按输入计算。传播时间、功耗和几何结构需按各实验标注解读。','Logic and state respond to inputs. Timing, energy and geometry have separate assumptions.']},
 {label:['教学示意','Illustration'],icon:Box,color:'#b1b9fa',detail:['三维结构与动作展示工程概念。几何比例和时间均有放大，数据来自本地教学模型。','Geometry and motion illustrate the process with exaggerated lengths and timing. Data comes from local teaching models.']}
];
export const num=n=>String(n).padStart(2,'0');
export const tools=[
 ['free','自由探索','Explore'],['guide','引导学习','Guided'],['lab','实验模式','Experiments'],['cinema','电影演示','Cinema']
];
