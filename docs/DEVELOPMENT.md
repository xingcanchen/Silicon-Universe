# 开发与复现

## 软件

从项目根目录打开 PowerShell。目标平台 Windows 11 x64。实测采用 Node 26.13、npm、Chrome 和 Electron 45。应用为 JS / JSX ES modules，依赖版本见 package-lock.json。纯源码首次构建需要访问 npm 仓库和 Electron 运行库，或提前填充相应缓存。双击 Install.cmd，随后运行 Rebuild.cmd。安装脚本在当前项目使用 npm ci，按锁文件重建 node_modules。请勿在另有手改依赖的目录直接运行。

    .\Install.cmd
    .\Rebuild.cmd
    .\Start.cmd

Start.cmd 优先选择已打包程序。开发时执行 npm.cmd run build 后用 npm.cmd start 测试新构建。npm.cmd run dev 可监听修改，浏览器重新载入 build/app/index.html 查看。npm.cmd run package 负责生成 release/Silicon-Universe-win-x64，Windows 资源由 rcedit 写入。工具不需要管理员权限。桌面端只依赖发行目录内的运行库。

## 验证

以下命令都从根目录运行。先正常构建，再做界面测试。打包与性能测试不要和视频渲染并发。

    npm.cmd run build
    npm.cmd test
    node tools/smoke.mjs
    node tools/workflows.mjs
    node tools/scale-test.mjs
    node tools/tour-test.mjs
    node tools/gallery.mjs
    node tools/guide.mjs
    node tools/guide-test.mjs
    npm.cmd run package
    node tools/desktop-test.mjs
    node tools/native-perf.mjs
    node tools/perf.mjs

- 浏览器工具默认使用 Windows 标准 Chrome 路径。其他安装位置可设置 SU_CHROME。测试入口 build/app/index.html?inspect=1&ch=7&preset=city-route&lang=en 打开只为本地自动化准备的 window.__su，能读取实验快照、选择章节及控制镜头时间。正常启动不创建此接口。
- desktop-test 验证真实打包 EXE 的窗口、截图桥、文件内容、全屏和章节跳转。测试只在隔离用户目录内改写保存目的地。native-perf 全屏运行，需 PowerShell 7、可读的 GPU 性能计数器和硬件加速。perf 使用独立 Chrome 和 nvidia-smi。SU_SECONDS 控制单场采样时间，SU_TEST_SUFFIX 用于把不同轮次保存为新文件。
- tour-test 从首页按 C，按正常时间等待九章依次播放，期间测试暂停、检查 12 个层级、结果、存档与退出。保留前台运行条件。切换显示器、系统睡眠或高负载会影响墙钟测试。
- 章节独立调试可使用 node tools/lab.mjs 2，再打开 build/harness/2/index.html。完整壳的深链方式为 build/app/index.html?ch=5&preset=cpu-load&mode=lab&lang=en。
- 组件增加实验时在对应章节导出新 id、双语标题、目标和步骤，使用 useParams 存储独立预设，向 useExport 提供数据表和可选波形。更新数量断言和模型测试。用 tools/guide.mjs 从实际启动的应用生成 docs/LABS.md 和 Guide.html，再重新打包。便携版 Guide.html 会转换为包内网页路径。

## 影片工程

源码、媒体和 Film-Assets 三个压缩包共享 Silicon-Universe 根目录。若要重现本次剪辑，先解到同一父目录并保留相对路径。Film-Assets 提供 26 个视频素材和两条原始混音。Source 提供 24 段旁白、两段原创音色样本、脚本与时间表。直接运行软件不需要任何影片素材。

从 film 目录执行 npm.cmd ci --no-audit --no-fund。影片工具另需 FFmpeg、ffprobe、Python 3.11 以上和 numpy、scipy、soundfile、opencv-python。仅重拍需要 GPU NVENC 与 Blender 5.3 Cycles OptiX。渲染需适合自身使用场景的 Remotion 授权。项目未打包模型权重或外部工具安装程序。

1. **重拍应用**　在项目根目录运行 node film/prepare.mjs，从第七章导出几何，重算缓存比较。node film/capture.mjs 在隔离的浏览器中捕获交互场景。已有片段会跳过。仅重拍一段可执行 node film/capture.mjs --replace alu。
2. **重拍微距**　准备好 build/layout.json。Blender 跳过已有帧。改动相机后请使用干净的临时工作副本。按下列命令生成 540 帧和 9 秒镜头。

        blender -b --factory-startup --python-exit-code 1 -P film/chip.py -- all
        ffmpeg -framerate 60 -start_number 1 -i build/dolly/chip_%04d.png -c:v libx264 -crf 13 -pix_fmt yuv420p -g 60 film/public/clips/silicon.mp4

3. **旁白与混音**　交付的音频可直接使用。若重建，运行 python film/score.py，会由 WAV 和脚本重新生成字幕、时标、配乐、混音及对应哈希记录。若仅检验交付物，请跳过该步。voice.py 仅用于设计新音色或重录，需本地 Qwen3-TTS 1.7B VoiceDesign / Base 权重并设置 SU_VOICE_MODELS。transcribe.py 需本机 faster-whisper 与 SU_WHISPER，仅作听校辅助。
4. **预览与渲染**　film/Studio.cmd 在本机回环地址启动 Remotion Studio。从 film 目录运行 npm.cmd run proof、npm.cmd run demo 或 npm.cmd run trailer。渲染完成后回根目录，按下列命令为短片配上交付音轨，再检查两部成片。母带脚本每次从原始 WAV 取音，验证视频包哈希并保留之前版本到 build。

        python tools/master-trailer.py
        python tools/check-films.py
        python tools/master-qc.py

5. **成片验证**　check-films 完整解码并验证帧数、时间、台词与声音源哈希、混音相关性和每镜接触表。master-qc 扫描亮度、画面变化、响度、峰值和 SRT 时间。若从完整原始素材批量生产，tools/finish.ps1 可串行执行浏览器性能、短片、展示片、基础解码和网页生成。最终仍要检查输出、质量记录和各个日志。

## 网页和归档

先有媒体目录下的宣传片和截图，再运行 node tools/site.mjs。脚本输出 site/index.html 与 site/portfolio.html，在桌面和手机宽度测试两个页面，并从真实 WebGL 画布生成移动端静态封面。计算器与桌面版共用 journey 模型。解压 Website 包即可单独浏览。页面不需要后端，项目没有对外部署。

    python tools/contact.py media/Silicon-Universe-Gallery.jpg 520 3 "media/screenshots/*.png"
    node tools/site.mjs
    python tools/bundle.py --extract "新验收目录"

bundle.py 使用 Python 3.11 以上。可用 desktop、web、source、media、masters 指定子集。全量执行后在 release 写入 SHA256SUMS.txt。校验路径以 release 为基准。--extract 写入 build 下新的专用目录，已有目录将拒绝覆盖。每个 ZIP 均测试 CRC，指定解压后还会逐文件比较 SHA-256。把解压的 EXE、Guide.html 和网站根目录依次作为 desktop-test、guide-test 和 site.mjs 的首个位置参数进行独立复验。

