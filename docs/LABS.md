# 49 个实验 · Lab workbook

按 Ctrl+K 搜索任一实验名，选中相应实验。先预测结果，再依次操作。可用 Ctrl+E 保存两份 CSV 比较变化。重置会恢复本章所有预设的参数，实验完成记录保留。

Press Ctrl+K, search for a title, then open the experiment. Predict the outcome before changing one variable at a time. Save CSV snapshots with Ctrl+E. Reset restores every preset in the chapter and keeps completion marks.

第一次使用建议从「追踪 7 + 5」开始。然后尝试逻辑门、按位加法与转发，最后回来检验进位和溢出。

For a first visit, start with “Follow 7 + 5”. Try gates, bitwise addition and forwarding. Return to check carry and overflow.

## 01 · 半导体微观世界 / The Semiconductor World

### 01.01　四面体键 / Four bonds

找到体内硅原子的四个最近邻，并分辨表面裁切。  
Find four nearest neighbors in the bulk and distinguish the cropped boundary.

1. 点击中心原子，再选「仅看近邻」。数出高亮的共价键。  
   Choose Central atom, then Isolate bonds. Count the highlighted covalent bonds.
2. 沿不同方向旋转晶格，观察正四面体配位。  
   Rotate the crystal and inspect its tetrahedral coordination.
3. 返回晶格，再点边界原子。比较可见近邻与体内配位数。  
   Return to the full lattice and select a boundary site. Compare its visible neighbors with the bulk coordination.

### 01.02　受主与施主 / Dopants

验证载流子浓度的乘积，并确认多数载流子的类别。  
Verify the carrier product and identify the majority carrier.

1. 保持 300 K，把施主浓度设为 10¹⁶ cm⁻³。  
   Hold 300 K and set donors to 10¹⁶ cm⁻³.
2. 检查 n 约为 10¹⁶、p 约为 10⁴ cm⁻³。相乘得 nᵢ²。  
   Check n ≈ 10¹⁶ and p ≈ 10⁴ cm⁻³. Their product is nᵢ².
3. 切到 P 型，在相同掺杂浓度下核对 n、p 的互换。  
   Select P type with the same doping and check how n and p exchange.

### 01.03　结势垒 / Junction bias

用反偏与正偏解释耗尽区和结电容的相反变化。  
Relate depletion width and junction capacitance under opposite biases.

1. 零偏时记录耗尽宽度 W、势垒和结电容密度。  
   At equilibrium record W, barrier voltage and junction capacitance per area.
2. 选择反偏，检查 W 增大、结电容密度减小。  
   Choose reverse bias. Verify wider depletion and lower junction capacitance.
3. 改为正偏，确认势垒降低，电流密度变为正值。  
   Choose forward bias. Check the lower barrier and positive current density.

### 01.04　非对称结 / Unequal sides

以 10∶1 的掺杂比检验耗尽区中的电荷平衡。  
Check charge balance with a 10:1 doping ratio.

1. 令 NA = 10¹⁷、ND = 10¹⁶ cm⁻³，保持零偏。  
   Use NA = 10¹⁷ and ND = 10¹⁶ cm⁻³ at zero bias.
2. 验证 xn ≈ 10 xp。哪一侧掺杂更低？  
   Verify xn ≈ 10 xp. Identify the more lightly doped side.
3. 将左图切到电场，查看 x = 0 的负峰与左右两段的不同斜率。  
   Select Field. Find the negative peak at x = 0 and compare the slopes.

### 01.05　热生载流子 / Heating silicon

量化升温对本征浓度及带隙的影响。  
Quantify how heating changes intrinsic concentration and bandgap.

1. 选本征硅，记录 300 K 的 nᵢ 和 Eg。  
   Choose intrinsic silicon and record nᵢ and Eg at 300 K.
2. 在下图把温度拖至 400 K，观察 nᵢ 所跨越的数量级。  
   Drag the graph to 400 K. Estimate the orders of magnitude gained in nᵢ.
3. 切到 PN 结，保持偏置和掺杂不变，比较 300 K 与 400 K 的内建电势。  
   Switch to the junction. Compare Vbi at 300 K and 400 K with fixed doping and bias.

## 02 · 晶体管 / The Transistor

### 02.01　跨过阈值 / At threshold

确定反型沟道开始承载电流的条件。  
Find when the inversion channel begins to carry current.

1. 把 VGS 置为 0.45 V，比较它与阈值及 ID。  
   Set VGS to 0.45 V and compare it with VTH and ID.
2. 在左图向右拖到 1.20 V，观察沟道和跨导。  
   Drag to 1.20 V in the left plot. Inspect the channel and transconductance.
3. 升高 VTH，查看导通起点如何右移。  
   Increase VTH and watch the turn-on point move right.

### 02.02　夹断与饱和 / Pinch-off

将输出曲线的拐点与漏端反型电荷消失联系起来。  
Connect the knee of the output curve with pinch-off at the drain.

1. 保持 VGS = 1.20 V、VTH = 0.45 V，切换正视。  
   Keep VGS at 1.20 V and VTH at 0.45 V. Select the front view.
2. 把 VDS 从 0 缓慢扫到 0.75 V，观察青色沟道的厚度。  
   Sweep VDS slowly from 0 to 0.75 V. Inspect the cyan channel thickness.
3. 继续升到 1.50 V。验证理想饱和区的 ID 保持不变，功耗增加。  
   Continue to 1.50 V. Check that ideal saturation current stays flat while power rises.

### 02.03　镜像偏置 / Mirror bias

区分约定电流、载流子方向和端口符号。  
Distinguish terminal signs, conventional current and carrier motion.

1. 记录 PMOS 的 VGS、ID 与功耗符号。  
   Note the signs of VGS, ID and power for PMOS.
2. 切换 NMOS，检查偏压绝对值、电子方向和电流方向。  
   Switch to NMOS. Check voltage magnitudes and electron and current directions.
3. 比较两种器件的电流绝对值，参照下方的迁移率设定。  
   Compare current magnitudes with the assumed mobilities below.

### 02.04　栅极包覆 / Gate coverage

比较平面栅、三面栅和环绕栅的几何差异。  
Compare planar, tri-gate and gate-all-around geometries.

1. 切换端面，观察包围三片纳米片的介质与金属。  
   Choose End cut to inspect dielectric and metal around three nanosheets.
2. 切换 FinFET，辨认每根鳍的顶面和两个侧面。  
   Choose FinFET. Find the top and two sides of each fin.
3. 回到透视，展开器件。固定等效 W/L 时，几何切换不会改变长沟道模型。  
   Return to perspective and explode the device. At fixed effective W/L, the same long-channel model is used.

### 02.05　固定阈值升温 / Heat at fixed VTH

量化迁移率和 W/L 对同一工作点的影响。  
Quantify the effect of mobility and W/L at fixed bias.

1. 记录 300 K 时的参考曲线。  
   Pin the 300 K curves.
2. 把温度调至 400 K。核对 ID 的比值约为 0.65。  
   Raise temperature to 400 K. Check that the ID ratio is about 0.65.
3. 恢复 300 K，再将 W/L 从 8 调至 16，确认电流翻倍。  
   Restore 300 K, double W/L from 8 to 16 and check that ID doubles.

## 03 · CMOS 逻辑 / CMOS Logic

### 03.01　异或的两条路径 / Inside XOR

验证异或门只在两输入不同时上拉。  
Verify that XOR pulls high only for unequal inputs.

1. 翻转 A、B，查看互补输入与 12 个开关。  
   Toggle A and B and inspect the two complements and 12 switches.
2. 切到真值表，逐行核对输出 0、1、1、0。  
   Check the four truth rows against 0, 1, 1, 0.

### 03.02　反相器的噪声容限 / Noise margins

从电压传输曲线读出输入判据，观察器件强度比对翻转点的影响。  
Read input limits from the VTC and test how the strength ratio shifts the trip point.

1. 令 βp / βn 为 1，核对 VM = VDD / 2。  
   At βp / βn = 1, check that VM equals VDD / 2.
2. 增大 βp / βn，观察 VM 右移，低电平噪声容限增加。  
   Increase βp / βn. Observe VM moving right and the low noise margin growing.

### 03.03　关断与高阻态 / High impedance

区分传输门输出的 0 与高阻态 Z。  
Distinguish a driven zero from a floating output.

1. 让 S 为 0。翻转 A 时，输出保持 Z。  
   Hold S low. Toggle A and verify that Y stays at Z.
2. 让 S 为 1。核对两个互补器件都导通，Y 跟随 A。  
   Set S high. Check both channels conduct and Y follows A.

### 03.04　从版图到器件 / From mask to cell

在同一 NAND 网络上对应扩散区、栅极、接触孔和金属走线。  
Map diffusion, gates, contacts and metals in one NAND network.

1. 切换至器件层并选择 N1，观察其源极与栅极。  
   Isolate devices, select N1 and examine its source and gate.
2. 显示 M2 并拉开层间距，再切换到版图追踪下拉串联路径。  
   Reveal M2 and separate the layers. Trace the series pull-down path in Layout.

### 03.05　电容与切换功耗 / Charging a load

判断负载电容翻倍对动态功耗与 RC 延迟的影响。  
Predict changes in switching power and RC delay when load doubles.

1. 保持电压、频率和活动因子不变，记录 10 fF 时的读数。  
   Keep supply, frequency and activity unchanged. Record values at 10 fF.
2. 将负载调为 20 fF，核对外部功耗翻倍，寄生电容让延迟增幅稍小。  
   Raise load to 20 fF. Power doubles, while parasitic capacitance keeps the delay ratio below two.

## 04 · 构建数字系统 / Building Intelligence

### 04.01　跟随 7 + 5 / Trace 7 + 5

从 ALU 下探到独立的晶体管开关，验证同一个求和位。  
Follow a sum bit from the ALU down to its transistor network.

1. 展开 ADD 的位片，观察低四位结果 1100。  
   Open the ADD slices. The four low sum bits read 1100.
2. 进入 FA[1]。P 与 Cin 都为 1，再展开求和 XOR，核对输出为 0。  
   Inspect FA[1]. P and Cin are both 1. Open the sum XOR and verify a zero output.

### 04.02　有符号溢出 / Signed overflow

区分无符号进位 C 与补码溢出 V。  
Distinguish unsigned carry C from signed overflow V.

1. 比较 8 位 127 + 1 的无符号与补码显示。核对 C=0、V=1。  
   Compare unsigned and signed results for 8-bit 127 + 1. Check C=0, V=1.
2. 把 A 改为 255，核对 C=1、V=0。  
   Set A to 255 and verify C=1, V=0.

### 04.03　进位的距离 / Carry distance

比较 16 位行波进位和并行前缀进位的逻辑深度。  
Compare structural depth in ripple and parallel-prefix 16-bit adders.

1. 查看 0xFFFF + 1 的逐级进位，核对结果 0 与最终进位 1。  
   Inspect 0xFFFF + 1. Verify a zero word and final carry 1.
2. 切换到 CLA，打开前缀网络。结果不变，关键路径缩短。  
   Switch to CLA and open the prefix network. Check the same result on a shorter critical path.

### 04.04　符号扩展 / Sign extension

对比算术右移与逻辑右移的高位填充。  
Compare leading bits in arithmetic and logical right shifts.

1. 展开 0x93 算术右移两位的桶形移位器。结果应为 0xE4。  
   Inspect the shifter for 0x93 SRA 2. Check for 0xE4.
2. 切换到 SRL，观察补零使结果变为 0x24。  
   Choose SRL. Zero fill changes the result to 0x24.

### 04.05　边沿写入 / Clocked writes

观察上升沿对寄存器写使能和输入的采样。  
Watch a rising edge sample register data and enable.

1. 单击半周期，上升沿把 0xA5 写入 Q。  
   Advance half a cycle to write 0xA5 on the first rising edge.
2. 关掉 EN 并修改 D。再单步一个周期，Q 应保持 0xA5。  
   Turn EN off and change D. Step a full cycle. Q should hold 0xA5.

### 04.06　识别重叠序列 / Overlapping sequences

用有限状态机检测可重叠的 1011。  
Detect overlapping 1011 patterns with a finite state machine.

1. 保持自动序列 1011011，单步 7 个周期。  
   Keep the automatic stream 1011011 and step through seven cycles.
2. 在波形中核对第 4、7 个上升沿均产生 MATCH。  
   Check the waveform. MATCH asserts at rising edges four and seven.

### 04.07　优先级与有效位 / Priority and validity

理解多路同时有效时优先编码器的选择规则。  
Understand a priority encoder with several asserted inputs.

1. 观察 0x2A 的最高有效位 D5，核对 Y = 5。  
   Find the highest asserted bit D5 in 0x2A and verify Y = 5.
2. 把输入清零，核对 VALID=0。仅置 D0 再看 VALID。  
   Set the input to zero and check VALID=0. Assert only D0 and recheck VALID.

## 05 · 处理器内部 / Inside the CPU

### 05.01　加载后立即使用 / Load-use hazard

解释为何 LW 后的 ADD 需要停一拍，而下一条 SUB 可以旁路。  
Explain the one-cycle interlock before ADD and the bypass into SUB.

1. 复位后走到第 4 拍。检查 ID 和 EX 是否都涉及 x2。  
   Reset and advance to cycle 4. Find x2 in ID and EX.
2. 再走两拍。在 EX 检查来自 WB 的数据。  
   Take two more steps. Inspect the WB bypass into EX.
3. 运行至结束。内存地址 4 应写入 18。切换单周期比较拍数。  
   Finish. Address 4 should hold 18. Compare cycles in single-cycle mode.

### 05.02　预测失败与冲刷 / Branch flush

跟踪两条错误路径指令被取消，验证存储器没有被污染。  
Watch two wrong-path instructions get squashed before either can change state.

1. 走到第 5 拍，观察 EX 的 BEQ 和被冲刷的 ID、IF。  
   At cycle 5 inspect BEQ in EX and the canceled IF and ID slots.
2. 执行完毕后检查 x3、x4 和地址 0，应为 0、12 和 99。  
   Finish and inspect x3, x4 and address 0. Expect 0, 12 and 99.
3. 把第二个 7 改成 6 并重新汇编，比较执行路径。  
   Change the second 7 to 6 and reassemble. Compare the path.

### 05.03　斐波那契数列 / Fibonacci

观察循环携带的依赖关系，生成 F₁ 到 F₁₀。  
Track loop-carried dependencies while generating F₁ through F₁₀.

1. 观察 x1、x2 怎样把值传递到下一轮。  
   Watch x1 and x2 pass values to the next iteration.
2. 执行至结束，查看内存的前 10 个字，从 1、1、2 到 55。  
   Finish and view the first 10 words of RAM, from 1, 1, 2 to 55.

### 05.04　数组求和 / Array sum

通过调整调度消除每轮一次的加载停顿。  
Remove a load-use stall per iteration by rescheduling instructions.

1. 完成一次运行，记录停顿次数与 x10 的结果 31。  
   Finish once and note the stalls and x10 = 31.
2. 将指针递增移到 LW 和 ADD 之间，重新汇编后比较。  
   Move the pointer increment between LW and ADD. Reassemble and compare.

### 05.05　冒泡排序 / Bubble sort

用有符号比较和条件存储对六个字进行原地排序。  
Sort six words in place with signed comparisons and conditional stores.

1. 打开数据内存，按有符号十进制查看原数组。  
   View data memory in signed decimal.
2. 运行后检查 −3、0、2、5、7、9。用 BGEU 替换 BGE 后再试。  
   Expect −3, 0, 2, 5, 7, 9. Try BGEU instead of BGE.

### 05.06　有符号与无符号分支 / Signed and unsigned branches

理解同一位模式在 BLT 和 BLTU 中的不同含义。  
Interpret one bit pattern under BLT and BLTU.

1. 切换数值制式，比较 x1 的 −1 与 0xFFFFFFFF。  
   Switch formats and compare −1 with 0xFFFFFFFF in x1.
2. 观察两次分支的选择。结束后 x3 应为 2。  
   Inspect both decisions. The final value in x3 should be 2.

### 05.07　2 × 2 矩阵乘法 / 2 × 2 matrix product

用地址步长和重复加法计算两个矩阵的乘积。  
Compute a matrix product with strided addressing and repeated addition.

1. 在地址 0 和 16 查看 A、B。此例要求 B 的各元素为非负整数。  
   Inspect A at 0 and B at 16. This example requires nonnegative integers in B.
2. 执行至结束，查看地址 64 起的四个字，结果应为 19、22、43、50。  
   Finish and inspect the four words at 64. Expect 19, 22, 43, 50.

### 05.08　调用与返回 / Call and return

检查链接寄存器与 JALR 目标地址的低位处理。  
Inspect the link register and how JALR treats the low target bit.

1. 跟踪 JAL 写入 ra 的返回地址 8。  
   Track JAL writing return address 8 into ra.
2. 返回前将 ra 加一。验证 JALR 仍跳到地址 8，且 a0 为 42。  
   ra is incremented before return. Confirm JALR still jumps to 8 and a0 holds 42.

## 06 · 存储系统 / Memory Universe

### 06.01　行优先访问 / Row-major traversal

在 16 B 的缓存行内复用四个相邻字。  
Reuse four adjacent words per 16 B line.

1. 按行访问 16 × 16 矩阵。查看每行的第一次缺失和随后的命中。  
   Step through the 16 × 16 row scan. Follow the miss and hits in each line.
2. 运行到结束。默认设置应有 192 次命中，命中率 75%。  
   Complete the trace. The default yields 192 hits, or 75%.

### 06.02　列优先访问 / Column-major traversal

追踪 64 B 跨步如何破坏小容量 L1 中的空间局部性。  
Trace how a 64 B stride loses locality in a small L1.

1. 记录 256 B、2 路 L1 的列遍历命中率。  
   Record the column scan hit rate with 256 B and two ways.
2. 将 L1 改为 1024 B 并重新运行。比较命中率和 AMAT。  
   Set L1 to 1,024 B and rerun. Compare hit rate and AMAT.

### 06.03　时间局部性 / Temporal locality

四个字重复访问，区分冷缺失与命中。  
Distinguish a cold miss from repeated hits on four words.

1. 用默认参数走五步，并观察 Tag 是否改变。  
   Step five times with defaults and check the tag.
2. 调整内存延迟，比较命中率与 AMAT 的变化。  
   Change memory latency. Compare the hit rate and AMAT.

### 06.04　相联度与冲突 / Conflict and associativity

固定总容量，消除两个地址交替导致的冲突缺失。  
Eliminate conflict misses between alternating addresses without increasing capacity.

1. 在直接映射下交替访问 0 和 256，观察组 0 发生的替换。  
   Alternate 0 and 256 in a direct map. Watch set 0 churn.
2. 改为 2 路，重新运行。16 次访问应只剩 2 次缺失。  
   Switch to two ways and rerun. Expect just 2 misses in 16 accesses.

### 06.05　脏行与写回 / Dirty evictions

跟踪写回数据从 L1 逐层到达主存。  
Trace a dirty line from L1 down to main memory.

1. 首个写入后比较 L1、L2 与主存的值。  
   After the first store compare L1, L2, and RAM.
2. 多走几步，观察淘汰。换成直写，比较主存流量。  
   Step through the evictions. Switch to write-through and compare RAM traffic.

### 06.06　替换策略 / Replacement policy

用同一条轨迹区分最近最少使用与先进先出。  
Separate recency from insertion order on the same trace.

1. 按次序访问 0、128、0、256，查看第四步被替换的块。  
   Access 0, 128, 0, 256. Inspect the fourth access victim.
2. 对照 LRU 和 FIFO。前者淘汰 128，后者淘汰 0。  
   Compare LRU and FIFO. LRU evicts 128 while FIFO evicts 0.

### 06.07　重放处理器访存 / CPU access replay

重放第 5 章冒泡排序的真实数据访问流。  
Replay the actual data accesses of the chapter 5 bubble sort.

1. 检查每个读写请求的指令地址和数据。  
   Inspect the instruction PC and data behind each request.
2. 完整运行，验证读回值和排序后的结果。此处不反馈停顿到 CPU。  
   Finish and check read values and sorted output. This replay does not stall the CPU.

## 07 · 芯片物理设计 / Silicon City

### 07.01　跟踪一根导线 / Trace a net

从驱动端 Y 追踪到接收端 A，辨认拐角过孔。  
Trace output Y to input A through a turn via.

1. 展开金属层，观察水平方向与垂直方向的分工。  
   Separate the horizontal and vertical layers.
2. 分别选择 M3 和 M4，再返回全层，检查 N0005 的两个端点。  
   Isolate M3 and M4. Show all layers to check both ends of N0005.

### 07.02　电源和时钟 / Power and clock

区分供电网格和等长时钟树。  
Distinguish a supply mesh from a balanced clock tree.

1. 检查铜色电源线与蓝色地线的交叉点。异名网络之间没有过孔。  
   Inspect the crossings. Opposite rails have no connecting via.
2. 切换到时钟树，检查 64 个叶节点的几何路径长度。  
   Switch to the clock tree and inspect the path length to all 64 leaves.

### 07.03　拥塞与资源 / Congestion

观察容量对超限区域数的影响。  
Measure how track capacity affects overflow.

1. 点选一个高需求区域，记录最忙金属层的需求。  
   Select a busy bin and note its peak layer demand.
2. 将容量从 20 翻倍至 40，检查峰值利用率减半。  
   Double capacity from 20 to 40. Check that peak utilization halves.

### 07.04　进入标准单元 / Inside an inverter

从芯片定位一个反相器，核对其输出和导通的器件。  
Locate an inverter and match its output to the conducting device.

1. 选择标准单元，再将镜头拉近到晶体管。  
   Select a standard cell, then zoom to the device level.
2. 翻转输入 A。核对 NMOS 和 PMOS 的互补状态。  
   Toggle A and check the complementary NMOS and PMOS states.

### 07.05　互连剖面 / Interconnect section

通过裁切面理解金属堆叠和过孔。  
Use the cut plane to identify tracks and vias.

1. 移动剖面位置，对比不同位置的局部走线。  
   Move the cut plane and compare routes.
2. 降低分层间距，观察过孔如何连接相邻层。  
   Reduce separation to follow the vias between layers.

## 08 · 芯片制造 / Manufacturing

### 08.01　光刻窗口 / Resist windows

区分光刻胶中的图形与氧化层的真实开口。  
Distinguish a resist pattern from an etched opening.

1. 切换到正视剖面，对比曝光和显影。  
   Use the front section. Compare exposure with development.
2. 前进一步到刻蚀，定位首次露出硅的位置。  
   Advance to etch. Identify where silicon first becomes exposed.

### 08.02　隔离两条铜线 / Isolate copper lines

观察 CMP 如何移除跨越介质表面的铜。  
See how CMP removes the film bridging two lines.

1. 查看铜填充结束时的剖面。两根铜线是否相连？  
   Check the section after filling. Are the two lines connected?
2. 前进至 CMP，拖动工序进度比较去除前后。  
   Advance to CMP. Scrub its progress and compare the isolation.

### 08.03　裸片与良率 / Die size and yield

在相同缺陷密度下，比较不同裸片尺寸的有效产出。  
Compare good die counts at equal defect density.

1. 将裸片边长从 16 mm 改为 24 mm。比较完整裸片数和模型良率。  
   Change the die side from 16 mm to 24 mm. Compare counts and expected yield.
2. 把缺陷密度降至 0 并检验所有裸片通过。  
   Set defect density to zero. Check that all sites pass.

### 08.04　从裸片到封装 / Die to package

识别切割道、基板、焊球与散热盖。  
Recognize streets, substrate, solder balls and lid.

1. 单击通过测试的裸片，再前进一步。  
   Select a passing die and advance.
2. 重播封装动作，旋转至下方观察焊球。  
   Replay assembly. Rotate below to inspect the ball grid.

## 09 · 完整计算旅程 / The Complete Journey

### 09.01　追踪 7 + 5 / Follow 7 + 5

从一条 ADD 指令检查到实际决定结果的晶体管。  
Inspect ADD all the way down to its switches.

1. 按播放跟踪指令。在全加器暂停，检查第 2 位及传入的进位。  
   Play to the full adder. Inspect bit 2 and its incoming carry.
2. 继续到写回，核对 x3 = 12。  
   Continue to write-back and check x3 = 12.

### 09.02　进位穿过字节 / Carry through a byte

解释为什么 255 加 1 的低八位全为零。  
Explain why the low byte of 255 plus 1 is zero.

1. 在 ALU 查看位 0 到 7 的 Cout。  
   Inspect Cout for bits 0 through 7 in the ALU.
2. 查看第 8 位和写回值 256。  
   Inspect bit 8 and the write-back value 256.

### 09.03　跨过符号边界 / Cross the sign bit

区分有符号溢出与无符号进位。  
Distinguish signed overflow from unsigned carry.

1. 检查最高位输入与进位，写回后读取有符号值。  
   Inspect the sign bit and incoming carry. Read the signed result.
2. 关闭有符号显示，对比同一组 32 位的两种解释。  
   Turn off signed display and compare the two readings of one word.
