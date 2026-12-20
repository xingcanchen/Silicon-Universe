"""Confirm extracted packages, clean build and program tests before publishing the LOCAL delivery log."""
from pathlib import Path
import re,json,hashlib,sys,datetime,os,zipfile
from bundle import root,dest,digest,names
verify=(Path('build')/sys.argv[1]).resolve()
assert root/'build' in verify.parents
read=lambda p:json.loads(p.read_text('utf-8-sig'))
archive=[read(verify/(k+'.json')) for k in names]
for row in archive:
 p=dest/row['name']
 assert row['crcVerified'] and row['extractedAndCompared'] and p.stat().st_size==row['bytes']
 assert digest(p)==row['sha256']
for row in (dest/'SHA256SUMS.txt').read_text('utf8').splitlines():
 key,name=row.split('  ',1);assert key==digest(dest/name),name
portable=verify/'desktop'/names['desktop']
source=verify/'source'/'Silicon-Universe'
media=verify/'media'/'Silicon-Universe'
web=verify/'web'/names['web']
masters=verify/'masters'/'Silicon-Universe'
assert digest(web/'film.mp4')==digest(media/'media/Silicon-Universe-60s.mp4')
assert len(list((media/'media/screenshots').glob('*.png')))==21
assert len(list((masters/'film/public/clips').glob('*.mp4')))==26
lock=(source/'film/sound.sha256').read_text('utf8').splitlines()
for item in lock:
 h,s=item.split('  ',1)
 paths=[base/s for base in (source,masters,media) if (base/s).is_file()]
 assert paths and all(digest(p)==h for p in paths),s
def listing(d):
 return {p.relative_to(d).as_posix():digest(p) for p in d.rglob('*') if p.is_file()}
clean=verify/'重建 源码'/'Silicon-Universe'
render=listing(Path('build/app'))
for d in (source/'build/app',portable/'resources/app/build/app',clean/'build/app',clean/'release'/names['desktop']/'resources/app/build/app'):
 r=listing(d)
 assert r==render, (d,sorted(set(r)^set(render)),[k for k in r if k in render and r[k]!=render[k]])
for f in ('main.cjs','preload.cjs'):
 assert digest(Path('desktop')/f)==digest(portable/'resources/app/desktop'/f)==digest(clean/'desktop'/f)
def load(p):return read(verify/p)
desktop=load('exe/desktop.json')
launch=load('launcher.json')
guide=load('guide/guide.json')
pages=read(Path('evidence/ui/pages.json'))
ui=read(Path('evidence/ui/smoke.json'))
tour=read(Path('evidence/tour/tour.json'))
build=load('build.json')
cleanRun=load('recompiled/desktop.json')
assert build['installed'] and build['rebuilt'] and build['passed']==80
assert guide['ok'] and guide['links']==49 and not guide['errors']
assert launch['exitCode']==0 and launch['responding'] and launch['closedNormally'] and launch['profileCreated'] and launch['version']=='1.0.0'
assert desktop['ok'] and desktop['fullScreen'] and desktop['runtime']['packaged'] and not desktop['errors']
assert cleanRun['ok'] and cleanRun['fullScreen'] and cleanRun['runtime']['packaged'] and not cleanRun['errors']
assert all(k in desktop['downloads'] for k in ('data.csv','waves.csv','vcd.vcd'))
assert len(pages['runs'])==4 and not pages['errors'] and Path(pages['base']).resolve()==web
assert not ui['errors'] and len(ui['chapters'])==18 and len(ui['labs'])==49
assert tour['passed'] and len(tour['frames'])==12
assert read(Path('evidence/workflows/results.json'))['success']
assert not read(Path('evidence/scale/report.json'))['issues']
assert not read(Path('evidence/performance/native-release.json'))['errors']
assert len(read(Path('evidence/performance/run-release.json'))['runs'])==11
for f in [portable/'README.md',portable/'README.en.md',*(portable/'docs').glob('*.md'),*(portable.glob('*.md'))]:
 for href in re.findall(r'\]\(([^)\n]+)\)',f.read_text('utf8')):
  if href.startswith(('https://','http://')):continue
  assert (f.parent/href.split('#')[0]).is_file(),(f,href)
out={'checkedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'bundles':archive,'rendererFilesCompared':len(render),'lockedSources':len(lock),'launch':launch,'cleanBuild':build,'fromZip':desktop,'recompiled':cleanRun,'guide':guide,'site':pages}
(dest/'VERIFIED.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),'utf8')
usage=['完整解压，运行 Start.cmd。附交互实验手册。','独立网站，直接打开 index.html 或 portfolio.html。','应用、测试、文档、影片与网页工程，含可离线打开的前端构建。','两部影片、两份字幕、21 张原图、图标、标志和介绍。','26 个实拍或渲染片段，两条锁定混音，供剪辑工程使用。']
table=['|['+a['name']+']('+a['name']+')|'+str(a['entries'])+'|'+format(a['bytes']/1048576,'.1f')+'|'+usage[i]+'|' for i,a in enumerate(archive)]
md=['# 硅基宇宙 · Silicon Universe 1.0.0','',
 '双击 [Start.cmd](Silicon-Universe-win-x64/Start.cmd) 打开 Windows 版。第一次建议点「跟随 7 + 5」。按空格暂停，按 C 进入自动演示。按 Ctrl+K 搜索实验。也可以从 [双语实验手册](Silicon-Universe-win-x64/Guide.html) 打开浏览器版。两者分别保存进度。','',
 '## 包含文件','',
 '|文件|条目|MiB|用途|','|---|---:|---:|---|',*table,'',
 '桌面版只需要第一个包。源码、媒体和影片素材包共享 Silicon-Universe 目录，重剪时解至同一父目录。网站可单独复制。Windows 程序未签名。','',
 '## 解压与复测','',
 '- 完成于 '+out['checkedUTC']+'。五个压缩包均通过 ZIP CRC 检查。逐项解压至含中文和空格的目录，逐文件与原件对照 SHA-256。校验值见 [SHA256SUMS.txt](SHA256SUMS.txt)。',
 '- 直接执行解压版 Start.cmd。窗口标题为「'+launch['title']+'」，可响应并正常关闭。独立启动同一目录中的 EXE，硬件 WebGL、截屏、CSV、VCD 和全屏均通过。截图 '+str(desktop['captured'])+' 字节，三个导出文件共 '+str(sum(desktop['downloads'].values()))+' 字节。',
 '- 用独立源码副本，排除已有构建、依赖和发行目录。执行 Install.cmd 与 Rebuild.cmd，80 项测试通过。重建后启动独立 EXE，再验窗口、截图、表格、波形和全屏。'+str(len(render))+' 个前端文件与交付版逐字节一致。安装可复用本机包缓存，未模拟另一台全新 Windows。',
 '- 检查指南中 49 个实验入口和英文加法实验。解压版两页共四组浏览器场景通过，手机为模拟视口。',
 '- 两个包中的宣传片完全一致。核对 '+str(len(lock))+' 个受保护的声音、脚本、字幕和时标文件。成片抽听和全片程序检查详见测试记录。','',
 '[测试报告](Silicon-Universe-win-x64/TEST_RESULTS.md) · [性能报告](Silicon-Universe-win-x64/PERFORMANCE.md) · [已知限制](Silicon-Universe-win-x64/KNOWN_LIMITATIONS.md) · [验收原始记录](VERIFIED.json)','']
(dest/'DELIVERY.md').write_text('\n'.join(md),'utf8')
print('PASS',len(archive),'archives,',len(render),'renderer files,',len(lock),'audio and timing hashes, both desktop runs, CMD launcher, guide and site.')

