# 数字系统与制造模型

器件一章另见 [PHYSICS](PHYSICS.md)。下面的源文件路径以项目根为基准。

## 03 · 从输入求导通路径

src/logic/cmos.js 逐级求 INV、NAND、NOR、AND、OR、XOR、XNOR、MUX 和传输门的开关网络。分支上串联器件要求全部导通。并行通路合并等效电阻。传输门关闭产生 Z。逻辑电平切换即刷新连通性。每级延迟近似为 ln(2)Rₑq C，总到达时间考虑上游到达。功耗项 α Cᴸ VDD² f 只计负载充电。这里 α 为每周期 0→1 次数，f 单位 MHz，Cᴸ 单位 fF，乘 0.001 后为 μW。电压传输曲线和斜率 −1 附近的 VIL、VIH 用于读出噪声容限。与晶体管瞬态 SPICE 存在差异，尤其是浮空节点、毛刺和内部寄生。

## 04 · 数字逻辑

src/logic/digital.js、bench.js 对位宽截断。全加器 p = a XOR b，g = ab，sum = p XOR cin，cout = g OR (p AND cin)。进位链与前缀组合使用相同的逐位定义。无符号进位与补码溢出分开，正数相加变负或负数相加变正才是加法的有符号溢出。关键路径来自选定结构的教学成本，无布线延迟标定。寄存器、D 触发器、计数器和状态机在有效边沿更新。半周期用于分开检查时钟电平。导出 VCD 的采样序号代表逻辑事件，无法据此推断工艺频率。

## 05 · RV32I 整数子集

识别 40 条指令，其中 37 条用于整数、访存或控制流，对照 [RISC-V 非特权整数指令规范](https://docs.riscv.org/reference/isa/unpriv/rv32.html)。

|族|实际解码|
|---|---|
|寄存器|ADD SUB SLL SLT SLTU XOR SRL SRA OR AND|
|立即数|ADDI SLTI SLTIU XORI ORI ANDI SLLI SRLI SRAI|
|载入与存储|LB LH LW LBU LHU SB SH SW|
|分支|BEQ BNE BLT BGE BLTU BGEU|
|跳转与高位|JAL JALR LUI AUIPC|

汇编器在 src/cpu/isa.js 中生成机器字。使用 x0…x31 或内置 ABI 名，标签用作分支目标，数值跳转位移以字节计。指令与数据分开，最多 4096 条 32 位指令，数据空间 4096 B，小端，自然对齐。PC 和数据地址都可从 0 开始。支持 .text、.data、.byte、.half、.word。程序末尾允许自然排空，故障停止并记录原因。另支持固定编码的 FENCE（同步顺序存储下无额外动作），ECALL 和 EBREAK 触发 EX 教学陷阱并停止。没有特权态、CSR、压缩、原子、乘除、浮点、操作系统、外设或 ELF 加载。矩阵例子用基本指令循环。

单周期与流水线均取真实指令字。src/cpu/core.js 维护 IF/ID/EX/MEM/WB，转发优先选择最新有效生产者，x0 忽略写入，紧邻加载依赖插入气泡，错误路径被重定向冲刷。CPI=周期数/退休数，IPC 为倒数，包含填充和排空。src/cpu/reference.js 提供独立执行语义。流水线没有缓存未命中停顿，存储章可独立回放访问序列。单次运行有 10,000 拍界限。

## 06 · 两级存储

src/memory/cache.js 模拟实际行字节与脏块写回。B 为字节块长，S=容量/(B×路数)。地址偏移占 log₂B 位，索引占 log₂S 位，其上为标记。一路即直接映射，一组即全相联。支持 LRU、FIFO、带种子的随机替换，以及写回写分配、直写写分配、直写不写分配。层间替换与回写各自计费。AMAT=累计建模周期/访问次数，含实际触发的下层访问，不含乱序重叠、预取及多核一致性。

默认 L1 256 B，行长 16 B，2 路 LRU，L2 容量倍率 4，L2 与主存延迟分别为 8 和 90 拍。16×16 矩阵每项 4 B，行序冷启动 64 次首次缺失，192 次命中。列序步长 64 B 造成集中冲突，L1 命中为零。6T SRAM 使用逻辑读写，DRAM 电容按 V(t)=V₀ exp(−t/τ) 漏电，读出考虑电荷共享及判决，未模拟晶体管失配。寄存器堆写入取离散时钟事件。

## 07–08 · 几何与工艺

src/city/layout.js 生成 96×80 归一化平面。默认 21 个区块、2183 个标准单元和 680 条信号网。四层信号线、过孔、电源网和时钟树分别构建。拥塞色图显示每格统计需求相对给定容量的比例。层间拉开距离、切片和微观几何使用不同放大率。结构用于观察，缺少工艺规则、寄生提取、STA、DRC/LVS 和时钟偏斜求解。

src/fab/process.js 与 fabScene.js 把十二个工艺阶段映射到可回放的材料几何。氧化、曝光、显影和刻蚀等顺序用于教学，实际层次会反复循环，参见 [ASML 制造流程说明](https://www.asml.com/en/technology/all-about-microchips/how-microchips-are-made)。铜填充后的过量金属由 CMP 去除，参见 [Applied Materials 关于铜互连平坦化的说明](https://ir.appliedmaterials.com/news-releases/news-release-details/applied-materials-solves-critical-copper-challenges-new-mirra)。良率采用独立均匀随机缺陷的泊松零缺陷概率 exp(−D₀ A)，A=(芯片边长毫米值/10)² cm²。程序用固定种子抽样并统计完整裸片。几何动画没有计算光场、刻蚀速率、注入深度或材料应力。

## 09 · 一致性核对

src/cpu/journey.js 将输入生成的汇编送入解释器和流水线。src/journey/trace.js 再比较 32 位加法器与每位五个开关网络。7 与 5 各可用一条 ADDI 表示，第三条 ADD x3,x1,x2 的编码是 0x002081B3。第 3 拍取指，第 4 拍读数均为 0，第 5 拍由 WB 与 MEM 送入 7 和 5，第 6 拍经过 MEM，第 7 拍写 x3=12。位号从 0 起，位 2 的 a=b=cin=1，所以 sum=cout=1。大常数可能需要更多指令，拍数和 PC 随程序变化。五个逻辑门的结构分解与三维器件形状分属不同精度层级。
