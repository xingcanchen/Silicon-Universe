// Input programs only. The workbench never reads expected results from goals.
export const programs = [
  {
    id:'cpu-load', title:['加载后立即使用','Load-use hazard'],
    goal:['解释为何 LW 后的 ADD 需要停一拍，而下一条 SUB 可以旁路。','Explain the one-cycle interlock before ADD and the bypass into SUB.'],
    steps:[
      ['复位后走到第 4 拍。检查 ID 和 EX 是否都涉及 x2。','Reset and advance to cycle 4. Find x2 in ID and EX.'],
      ['再走两拍。在 EX 检查来自 WB 的数据。','Take two more steps. Inspect the WB bypass into EX.'],
      ['运行至结束。内存地址 4 应写入 18。切换单周期比较拍数。','Finish. Address 4 should hold 18. Compare cycles in single-cycle mode.']
    ],
    source:`.data 0
.word 9, 0
.text
ADDI x1, x0, 0
LW   x2, 0(x1)
ADD  x3, x2, x2
SUB  x4, x3, x2
SW   x3, 4(x1)
XOR  x5, x3, x4`
  },
  {
    id:'cpu-flush', title:['预测失败与冲刷','Branch flush'],
    goal:['跟踪两条错误路径指令被取消，验证存储器没有被污染。','Watch two wrong-path instructions get squashed before either can change state.'],
    steps:[
      ['走到第 5 拍，观察 EX 的 BEQ 和被冲刷的 ID、IF。','At cycle 5 inspect BEQ in EX and the canceled IF and ID slots.'],
      ['执行完毕后检查 x3、x4 和地址 0，应为 0、12 和 99。','Finish and inspect x3, x4 and address 0. Expect 0, 12 and 99.'],
      ['把第二个 7 改成 6 并重新汇编，比较执行路径。','Change the second 7 to 6 and reassemble. Compare the path.']
    ],
    source:`.data 0
.word 99
.text
ADDI x1, x0, 7
ADDI x2, x0, 7
BEQ  x1, x2, target
SW   x0, 0(x0)
ADDI x3, x0, -1
target:
ADDI x4, x1, 5`
  },
  {
    id:'cpu-fib', title:['斐波那契数列','Fibonacci'],
    goal:['观察循环携带的依赖关系，生成 F₁ 到 F₁₀。','Track loop-carried dependencies while generating F₁ through F₁₀.'],
    steps:[
      ['观察 x1、x2 怎样把值传递到下一轮。','Watch x1 and x2 pass values to the next iteration.'],
      ['执行至结束，查看内存的前 10 个字，从 1、1、2 到 55。','Finish and view the first 10 words of RAM, from 1, 1, 2 to 55.']
    ],
    source:`LI x1, 0
LI x2, 1
LI x4, 10
LI x5, 0
loop:
SW   x2, 0(x5)
ADD  x3, x1, x2
MV   x1, x2
MV   x2, x3
ADDI x5, x5, 4
ADDI x4, x4, -1
BNE  x4, x0, loop`
  },
  {
    id:'cpu-sum', title:['数组求和','Array sum'],
    goal:['通过调整调度消除每轮一次的加载停顿。','Remove a load-use stall per iteration by rescheduling instructions.'],
    steps:[
      ['完成一次运行，记录停顿次数与 x10 的结果 31。','Finish once and note the stalls and x10 = 31.'],
      ['将指针递增移到 LW 和 ADD 之间，重新汇编后比较。','Move the pointer increment between LW and ADD. Reassemble and compare.']
    ],
    source:`.data 0
.word 3, 1, 4, 1, 5, 9, 2, 6
.text
LI x1, 0
LI x2, 32
LI x10, 0
loop:
LW   x3, 0(x1)
ADD  x10, x10, x3
ADDI x1, x1, 4
BLT  x1, x2, loop
SW   x10, 32(x0)`
  },
  {
    id:'cpu-sort', title:['冒泡排序','Bubble sort'],
    goal:['用有符号比较和条件存储对六个字进行原地排序。','Sort six words in place with signed comparisons and conditional stores.'],
    steps:[
      ['打开数据内存，按有符号十进制查看原数组。','View data memory in signed decimal.'],
      ['运行后检查 −3、0、2、5、7、9。用 BGEU 替换 BGE 后再试。','Expect −3, 0, 2, 5, 7, 9. Try BGEU instead of BGE.']
    ],
    source:`.data 0
.word 7, 2, 9, -3, 5, 0
.text
LI x1, 20
outer:
LI x2, 0
inner:
LW   x3, 0(x2)
LW   x4, 4(x2)
BGE  x4, x3, skip
SW   x4, 0(x2)
SW   x3, 4(x2)
skip:
ADDI x2, x2, 4
BLT  x2, x1, inner
ADDI x1, x1, -4
BNE  x1, x0, outer`
  },
  {
    id:'cpu-branch', title:['有符号与无符号分支','Signed and unsigned branches'],
    goal:['理解同一位模式在 BLT 和 BLTU 中的不同含义。','Interpret one bit pattern under BLT and BLTU.'],
    steps:[
      ['切换数值制式，比较 x1 的 −1 与 0xFFFFFFFF。','Switch formats and compare −1 with 0xFFFFFFFF in x1.'],
      ['观察两次分支的选择。结束后 x3 应为 2。','Inspect both decisions. The final value in x3 should be 2.']
    ],
    source:`LI x1, -1
LI x2, 1
LI x3, 0
BLT x1, x2, signed
ADDI x3, x3, 1
signed:
BLTU x1, x2, end
ADDI x3, x3, 2
end:
SW x3, 0(x0)`
  },
  {
    id:'cpu-matrix', title:['2 × 2 矩阵乘法','2 × 2 matrix product'],
    goal:['用地址步长和重复加法计算两个矩阵的乘积。','Compute a matrix product with strided addressing and repeated addition.'],
    steps:[
      ['在地址 0 和 16 查看 A、B。此例要求 B 的各元素为非负整数。','Inspect A at 0 and B at 16. This example requires nonnegative integers in B.'],
      ['执行至结束，查看地址 64 起的四个字，结果应为 19、22、43、50。','Finish and inspect the four words at 64. Expect 19, 22, 43, 50.']
    ],
    source:`.data 0
.word 1, 2, 3, 4
.word 5, 6, 7, 8
.text
LI s0, 0
LI s1, 64
row:
LI s2, 16
col:
MV t0, s0
MV t1, s2
LI t2, 2
LI a0, 0
dot:
LW a1, 0(t0)
LW a2, 0(t1)
BEQZ a2, next
mul:
ADD a0, a0, a1
ADDI a2, a2, -1
BNEZ a2, mul
next:
ADDI t0, t0, 4
ADDI t1, t1, 8
ADDI t2, t2, -1
BNEZ t2, dot
SW a0, 0(s1)
ADDI s1, s1, 4
ADDI s2, s2, 4
SLTI t3, s2, 24
BNEZ t3, col
ADDI s0, s0, 8
SLTI t3, s0, 16
BNEZ t3, row`
  },
  {
    id:'cpu-call', title:['调用与返回','Call and return'],
    goal:['检查链接寄存器与 JALR 目标地址的低位处理。','Inspect the link register and how JALR treats the low target bit.'],
    steps:[
      ['跟踪 JAL 写入 ra 的返回地址 8。','Track JAL writing return address 8 into ra.'],
      ['返回前将 ra 加一。验证 JALR 仍跳到地址 8，且 a0 为 42。','ra is incremented before return. Confirm JALR still jumps to 8 and a0 holds 42.']
    ],
    source:`LI a0, 21
JAL ra, twice
SW a0, 0(x0)
J done
twice:
ADD a0, a0, a0
ADDI ra, ra, 1
JALR zero, 0(ra)
done:`
  }
];

