# Silicon Universe · 1.0 路线与验收

项目由纯计算、交互工作区、跨章演示、性能和交付五条线组成。各阶段可在本地重现。

|里程碑|运行入口|完成依据|
|---|---|---|
|环境和接口|Install.cmd 与 npm.cmd run build|Windows x64、Electron、React、Three.js、WebGL 2，详见 docs/DEVELOPMENT.md|
|物理与器件|章节 01–02，tests/physics*.test.js|硅晶格、PN 结、长沟道模型边界与对称性|
|CMOS 与数字系统|章节 03–04，tests/logic.test.js|九类开关网络、按位运算、时钟和状态机|
|处理器与存储|章节 05–06，tests/cpu*.test.js 和 tests/memory-cache.test.js|双执行模式、独立参考解释器与字节级缓存回放|
|物理设计和工艺|章节 07–08，node tools/scale-test.mjs|跨尺度视图、十二步材料变化和晶圆测试|
|完整计算|首页「跟随 7 + 5」，node tools/tour-test.mjs|12 层共享一次执行，自动切章和暂停|
|统一界面与实机测试|node tools/smoke.mjs、workflows.mjs 与 desktop-test.mjs|双语实验、存档、真下载、全屏和独立窗口|
|图形性能|node tools/native-perf.mjs 和 node tools/perf.mjs|帧间隔、启动耗时、进程与整卡数据分开记录|
|影片与作品页面|media、site 与 Guide.html|两部成片，21 张实机原图，交互网页和双语实验索引|
|发行与交接|Start.cmd、Rebuild.cmd 和 tools/bundle.py|便携运行、源码重建、独立 ZIP、逐文件校验，详见交付目录的验收记录|

入口说明见 README.md。复现步骤见 docs/DEVELOPMENT.md。物理、计算和展示的验证范围分别见 docs/PHYSICS.md、docs/MODELS.md、TEST_RESULTS.md 与 KNOWN_LIMITATIONS.md。

