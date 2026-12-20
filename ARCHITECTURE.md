# 架构 / Architecture

## 执行边界

Electron 45 把本地构建载入沙箱窗口，禁止页面直接使用 Node，启用 contextIsolation。desktop/preload.cjs 暴露受限的窗口桥接。desktop/main.cjs 管理窗口、全屏与截屏对话框。普通浏览器通过文件 URL 也可启动，截图改用 html-to-image。CSV、VCD 使用 Blob 下载。没有服务器端数据库和在线账号依赖。

tools/build.mjs 用 esbuild 将 React 入口、Three.js、字体、图标和样式编入 build/app。src/app/App.jsx 提供章号、语言、引导步骤、全局暂停、电影时钟和页面切换。章节工作区使用 src/shared/ui.jsx 的 LabContext。Modal 置顶时底层教学计时停止。参数按章号和预设分键写入 localStorage 的 su.1 前缀。导出回调用引用指向最近一次有效模型快照。电影模式只读取独立的演示参数，离开时不把演示中的数值写回普通预设。src/app/tour-clock.js 在每个计时事件发生时固定增量，避免 React 推迟处理状态时丢失时长。切换实验、暂停和弹出模式对话框时会重建计时起点。

## 图形

src/gfx/Viewport.jsx 复用 WebGL 2 渲染资源。场景工厂初始化模型、镜头和交互，在每次绘制前读取新状态，离开章节释放几何、材质和监听器。采用透视相机、轨道控制、环境反射、阴影、ACES 色调映射和可选光学后处理。节能限制像素比为 0.78，高画质上限 1.35，超高使用设备像素比的 1.15 倍且上限为 2。硅城以实例化、合并几何和距离分级控制提交成本。src/city/scale.js 统一五级视距和刻度指示，根据视口、展开量与单元中心修正轨道目标。暂停时稳定画面可以跳过重绘，主动旋转、缩放和参数变化仍会触发绘制。逻辑图、曲线和时空图采用 SVG/DOM，以保留文字清晰度和命中区域。

## 数据流

- physics/models.js 返回有单位的体载流子、PN 结和 MOS 结果。几何层消费结果，教学轨迹不参与电流统计。
- logic/cmos.js 求每级开关与路径，digital.js、bench.js 负责组合与时序更新，多个视图共享当前输入。
- cpu/isa.js 汇编并解码机器字。core.js 推进流水线或单周期，session.js 管理观察位置。reference.js 独立执行核对。memory/cache.js 维护两级字节行，patterns.js 与 session.js 提供可重放的请求序列。
- city/layout.js 生成放置、信号网、网格与时钟树。fab/process.js 生成材料状态与裸片测试图。它们用于教学，不从前章程序自动综合版图。
- journey/trace.js 汇合流水线、按位加法与 CMOS 网络。每个演示层级只改变观察位置。作品页复用同一个纯计算入口。
- 脱离应用运行的 film/capture.mjs 驱动隔离浏览器的检查模式，为每帧指定时刻。Remotion 负责排版、节奏和混音合成。软件自身不播放这些影片来模拟交互。
