// Generate tables from the recorder JSON. Check calculations against frame timestamps.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const prefix='evidence/performance/',read=id=>JSON.parse(fs.readFileSync(prefix+id+'.json','utf8'));
const preferred=id=>fs.existsSync(prefix+id+'-release.json')?id+'-release':id;
const cpu=preferred('native'),gpu=preferred('run'),native=read(cpu),chrome=read(gpu);
const label={Home:'首页芯片',Interconnect:'硅城互连',Lattice:'硅晶格'};
const avg=a=>a.reduce((a,b)=>a+b)/a.length;
const stats=(r,native)=>{
 const dt=r.frameIntervals||r.intervals;
 assert.ok(dt.length>60&&dt.every(x=>x>0));
 const bottom=dt.slice().sort((x,y)=>y-x).slice(0,Math.ceil(dt.length*.01));
 assert.ok(Math.abs(r.fps-1000/avg(dt))<.25);
 assert.ok(Math.abs(r.low-1000/avg(bottom))<.25);
 if(native)assert.ok(r.visibility.every(s=>s.status==='visible')&&r.renderer.includes('4090'));
 return {count:dt.length,stalls:dt.filter(x=>x>16.67).length,over:100*dt.filter(x=>x>16.67).length/dt.length,max:Math.max(...dt)}
};
assert.equal(native.runs.length,3);assert.equal(chrome.runs.length,11);assert.deepEqual(native.errors,[]);
const f=x=>x==null?'未测得':Number(x).toFixed(2);
const raster=x=>x.draw.width+'×'+x.draw.height;
const rows=native.runs.map(r=>{stats(r,true);return '|'+[label[r.trace],raster(r),f(r.fps),f(r.low),f(r.p99ms),f(r.cpu),f(r.gpu),f(r.dedicatedMiB),f(r.wsMiB),f(r.privateMiB)].join('|')+'|'}).join('\n');
const pace=native.runs.map(r=>{const s=stats(r,true);return '|'+[label[r.trace],s.count,f(s.over)+'%',f(s.max),r.draw.calls,r.draw.triangles,r.gpuSamples].join('|')+'|'}).join('\n');
const web=chrome.runs.map(r=>{stats(r,false);return '|'+[r.width+'×'+r.height,label[r.trace],({high:'高',eco:'节能',ultra:'超高'})[r.quality],raster(r),f(r.fps),f(r.low),f(r.cpu),f(r.gpu),f(r.vramMiB),f(r.ramMiB)].join('|')+'|'}).join('\n');
const valid=native.runs.every(r=>r.fps>=60);
const prev=cpu!=='native'&&fs.existsSync(prefix+'native.json')?read('native'):null;
const repeat=prev?'前一轮同机桌面版的三组「平均 / 1% Low」为 '+prev.runs.map(r=>label[r.trace]+' '+f(r.fps)+' / '+f(r.low)).join('、')+' FPS。该轮首屏耗时 '+f(prev.launchToHomeMs/1000)+' 秒。上表独立列出复测，没有拼接不同轮次的最佳值。':'';
const body=[
 '# 性能实测 · Silicon Universe 1.0','',
 '## 先看 Windows 发行版','',
 '实测环境为 '+chrome.platform+'，'+native.cpu+'，系统报告 '+native.logicalCPUs+' 个逻辑处理器，'+chrome.ramGiB+' GiB 可见内存，'+chrome.gpu.deviceString+' 24 GB，驱动 '+chrome.gpu.driverVersion+'。GPU 路径为 WebGL 2 → ANGLE → Direct3D 11。桌面运行时为 Electron '+native.windows.version+' / Chromium '+native.windows.chrome+'。','',
 '桌面测试开始于 '+native.started+'。全屏 '+native.windows.size.width+'×'+native.windows.size.height+'，'+native.windows.hz+' Hz，像素比 '+native.windows.scale+'，高画质。'+(valid?'三个场景的平均帧率均超过 60 FPS。':'存在平均帧率不足 60 FPS 的场景。')+' 最低 1% Low 为 '+f(Math.min(...native.runs.map(r=>r.low)))+' FPS。启动新用户目录，从发起启动到检测到首页画布并经过两次动画回调用时 **'+f(native.launchToHomeMs/1000)+' 秒**。此值包含自动化连接，未清空系统文件缓存，不能视为多次冷启动的均值。','',
 '|场景|画布像素|平均 FPS|1% Low FPS|P99 毫秒|CPU %|GPU %|专用显存 MiB|工作集 MiB|私有字节 MiB|',
 '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',rows,'',
 '|场景|帧间隔样本|超过 16.67 ms 的比例|最长间隔 ms|末帧绘制调用|末帧三角形|GPU 样本数|',
 '|---|---:|---:|---:|---:|---:|---:|',pace,'',repeat,'',
 '## 如何读取','',
 '- 硅城启用自动环绕，展示 1,100 条信号网，展开量 0.72。晶格使用四面体键预设。首页使用真实的封装模型。每次载入等字体就绪，并额外预热至少 4.15 秒。每场持续 '+native.seconds+' 秒。截图放在计时区间之后。工作区中的面板、图表和文字也参与合成，所以 3D 画布通常小于整个窗口。',
 '- 平均 FPS 为 1,000 除以平均帧间隔毫秒。将最长的 1% 间隔向上取整，1,000 除以这部分均值即 1% Low。P99 列是这组最慢间隔中最短的一项。计时依据同一页面的 requestAnimationFrame，衡量应用绘制节奏。没有使用外部采集卡测量实际扫描输出，也没有测端到端输入延迟。',
 '- CPU 为 Electron 各进程累计 CPU 时间差，按采样用时和逻辑处理器数归一。工作集、私有字节分别是采样结束时各进程相应值之和，共享页可能重复计数。两者含义不同，不能相加。',
 '- GPU 由 Windows 性能计数器按 Electron 的 GPU 进程 PID 每秒读取。每次取最忙的引擎，再对时间求平均。专用显存统计同一 PID，未覆盖桌面合成器等进程。引擎占用并非 CUDA 核心使用率。','',
 '## 1080p、1440p 与 4K 视口','',
 '独立 Chrome '+chrome.chrome+' 的无头 WebGL 2 测试开始于 '+chrome.started+'。每组预热 3.1 秒，采样 '+chrome.secs+' 秒，桌面缩放模拟为 100%。此表用不同尺寸的浏览器视口评估画质成本，4K 没有使用一台独立的 4K 显示器。','',
 '|视口|场景|画质|画布像素|平均 FPS|1% Low FPS|CPU %|整卡 GPU %|整卡显存 MiB|工作集 MiB|',
 '|---|---|---|---:|---:|---:|---:|---:|---:|---:|',web,'',
 '这里的 CPU 来自 Chrome DevTools 的进程时间差，工作集来自这些 PID。nvidia-smi 约每 400 ms 采样整张卡，包括其它应用和驱动资源。因此这两列不应直接与上表按进程计的 GPU 数值相比。单轮样本会受系统调度、刷新节奏和并行负载影响，不能仅凭两个档位的顺序断言哪一个总是更快。','',
 '## 调校和重测','',
 '在 1440p 建议先用高画质。若 4K 或多任务时出现抖动，可选节能档或单独关掉景深、阴影和辉光。节能内部比例最高 0.78。高画质最高 1.35。超高为设备像素比的 1.15 倍，上限 2。设置里可打开帧率和绘制统计。暂停后场景可以跳过重绘，不能用暂停画面判断性能。','',
 '源码中用 node tools/native-perf.mjs 和 node tools/perf.mjs 分别复测。原始间隔、进程和 GPU 样本保存在 evidence/performance/'+cpu+'.json 和 '+gpu+'.json。node tools/report-perf.mjs 复核间隔与 FPS 后生成此表。',''
].join('\n');
fs.writeFileSync('PERFORMANCE.md',body);
console.log('Checked',cpu,gpu,'native target',valid)

