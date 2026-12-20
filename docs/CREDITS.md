# 设计、素材和依赖 · Credits

## 项目原创内容

硅基宇宙的标志、图标、章节图解、交互界面、程序化几何、教学电路、计算和测试代码位于 assets、src 和 tests。界面与影片使用同一套字体层级、黑色背景和铜色高亮。没有将参考片、发布会画面或厂商 Logo 嵌入交付物。

21 张软件截图由 tools/gallery.mjs 生成。影片有 25 段从本地交互场景逐帧捕获的素材，另有 1 段使用同一布局数据在 Blender Cycles 中单独渲染的微距镜头。片头、章间转场、缓存对比和字幕使用 Remotion 合成。实机素材经离线时间控制采样，视频帧率与交互性能分别测量。

中文旁白使用本机 Qwen3-TTS 1.7B VoiceDesign 设计的合成音色，由 Base 延续同一音色。音色设计输入为文本和随机种子。没有用真人声纹或外部录音。原始旁白文件、时间表和脚本随源码保存，模型权重不在包内。配乐和转场音由 film/score.py 合成。短片交付时对音乐轨提高 5 dB，保留源 WAV。演示片配中文旁白、画内中文和可选的中英文 SRT。短片为音乐版。

## 软件组件

- Windows 便携目录中的 LICENSE 属于 Electron，LICENSES.chromium.html 是 Chromium 依赖声明。THIRD_PARTY_NOTICES.txt 收录 React、React DOM、Scheduler、Three.js、Lucide、html-to-image 和本地字体包所附许可。
- 字体包括 Inter、Noto Sans SC、Space Grotesk 和 IBM Plex Mono。网页包只使用本地 Inter、IBM Plex Mono 与系统字体回退。
- Node、esbuild、rcedit 和 Playwright 负责构建、图标或自动化。源码和影片工程分别锁定 npm 依赖。Python、Blender、FFmpeg 和用于渲染的 Remotion 工程不属于桌面运行时。重新制作影片时请按实际个人或组织用途核对各工具的使用条款。
- 模型适用范围和参考资料见 PHYSICS.md 与 MODELS.md。示意几何不包含商用工艺设计套件。演示数据由随附程序计算。

## 使用范围

本项目公开展示，暂未授予开源许可。第三方组件保留各自许可与署名。计划公开源码、视频或商业使用时，请由权利人决定授权范围，并核对所使用的工具、字体、语音模型与组件条款。

## English

The icon, chapter illustrations, procedural scenes, score, demonstration programs and lab interface were created for this project. The films use captures of the working application, a Cycles macro shot derived from the same layout, motion graphics and an original synthetic narration voice. No reference footage or voice-model weights are included. Dependency notices accompany the desktop and website packages. No open-source license has been assigned to this project.

