# Silicon Universe · 硅基宇宙
### From a Single Electron to a Computing Universe
从一个电子，到一个计算宇宙

[下载 Windows 版](https://github.com/xingcanchen/Silicon-Universe/releases/download/v1.0.0/Silicon-Universe-win-x64.zip) · [60 秒宣传片](https://github.com/xingcanchen/Silicon-Universe/releases/download/v1.0.0/Silicon-Universe-60s.mp4) · [演示与截图](https://github.com/xingcanchen/Silicon-Universe/releases/download/v1.0.0/Silicon-Universe-Media.zip) · [全部发行文件](https://github.com/xingcanchen/Silicon-Universe/releases/tag/v1.0.0)

[English](README.en.md) · [快速体验](Guide.html) · [49 项实验](docs/LABS.md) · [操作手册](docs/MANUAL.md) · [模型](docs/MODELS.md) · [架构](ARCHITECTURE.md) · [测试](TEST_RESULTS.md) · [性能](PERFORMANCE.md) · [边界](KNOWN_LIMITATIONS.md)

![硅基宇宙首页](docs/overview.jpg)

**一块硅如何算出 7 + 5？** 在第九章输入两个整数，顺着同一条指令进入汇编、编码、流水线、全加器、逻辑门和晶体管。暂停在译码时，两路读数仍为零。前进一步，观察旁路把 7 和 5 送进执行级。第七拍，x3 收到 12。

## 运行

将 Windows x64 发行版完整解压到本地目录，保留整个文件夹，双击 Start.cmd 或 Silicon Universe.exe。运行时无需联网、管理员权限、Node、Python 或 Qt。便携版未签名。请从可信来源取得文件并核对随附的 SHA-256 清单。

也可打开 [Guide.html](Guide.html)，按编号、关键词或章节筛选 49 个实验。点击「打开实验」进入浏览器版。桌面版可用 Ctrl+K 搜索同名实验，学习进度与浏览器分开保存。

开发目录同样可运行 Start.cmd。首次从纯源码构建，先安装 Node.js 和 npm，再依次运行 Install.cmd、Rebuild.cmd。离线浏览器版本直接打开 build/app/index.html。建议使用硬件加速和 1920×1080 以上窗口。画质可在设置调整。

## 九个实验室

|章|可动手验证的现象|
|---|---|
|01 半导体|旋转硅晶格，改变温度、掺杂和结偏压，比较耗尽宽度与能带|
|02 晶体管|扫过阈值，读出 I–V、跨导和功耗，拆开 FinFET 与 GAAFET|
|03 CMOS|在开关网络、门、三维结构、版图、表格与波形间追踪输出|
|04 数字系统|拆解 ALU，比较进位结构，给寄存器和状态机送时钟|
|05 处理器|编辑、汇编并执行 RV32I 程序，在时空图定位停顿与冲刷|
|06 存储|配置缓存，回放访存，比较 16×16 矩阵的行列遍历|
|07 硅城|从封装到标准单元，分离金属层，追踪过孔及拥塞|
|08 制造|回放十二步工艺，观察光刻、显影、刻蚀和铜平坦化|
|09 完整旅程|把输入、执行结果、32 位加法器和开关网络逐层核对|

共有 49 个引导实验，可保存进度和参数，导出 PNG、CSV 与可用波形的 VCD。物理公式的参数范围见 [器件说明](docs/PHYSICS.md)。项目定位为教学和可视化，具体工艺需要另外的校准与验证。

## 配套资料

- Media 包内有 3 分 36 秒的项目演示、两份 SRT、60 秒宣传片、21 张原始截图、图标和标志。
- Website 包可单独打开 index.html 和 portfolio.html。两页均支持语言切换和实时运算。
- Source 包含应用与影片工程、依赖锁、文档及验证记录。Film-Assets 另提供拍摄片段和原始混音，重剪时才需要。

[中英文项目介绍](docs/INTRO.md) · [开发和影片重建](docs/DEVELOPMENT.md) · [原创素材与依赖](docs/CREDITS.md)
