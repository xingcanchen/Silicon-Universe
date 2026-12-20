const gallery=[
 ['01-lattice','在原子之间，寻找四面体。','Find the tetrahedron in silicon.'],
 ['02-nanosheet','拆开包覆沟道的栅极。','Expose the gate around each nanosheet.'],
 ['05-pipeline','定位加载指令引起的停顿。','Isolate a load-use stall.'],
 ['07-wires','沿过孔跟踪跨层布线。','Follow a signal through the metal stack.'],
 ['08-lithography','观察掩膜图形如何转移。','See how a mask transfers a pattern.'],
 ['09-adder','放大一次进位。','Inspect a carry in a full adder.']
];
export function markup(career,en){
 const t=(a,b)=>en?b:a;
 const title=career?t('译码时读到两个零，怎么算出 12？','Decode reads two zeros. How does the sum reach 12?'):t('一条指令，十二个视角。','One instruction. Twelve views.');
 const summary=career?t('跟踪一次加法，观察操作数如何从不同级旁路到 ALU。试着输入更大的数，看看生成的指令和写回周期如何变化。','Track an addition as the operands arrive from two different pipeline stages. Enter larger values to see the instruction sequence and write-back cycle change.'):t('改写两个整数。网页与桌面软件共用同一个 RV32I 计算模型。点选流水线阶段，就能查看这一拍的实际数据。','Change either integer. The same RV32I model powers this page and the desktop lab. Select a pipeline stage to read its data for that cycle.');
 const parts=career?[
  ['01','RV32I',t('执行与校验','Execution and verification'),t('汇编生成机器字。单周期和五级流水线在指令提交时与独立参考解释器核对。另有 128 个程序用于差分测试。','The assembler emits machine words. Single-cycle and pipelined execution are checked against a separate interpreter at retirement, including a seeded differential test of 128 programs.')],
  ['02','WEBGL 2',t('从封装进入单元','Package to cell'),t('程序化布局包含 2,183 个标准单元。分层几何、实例化和相机目标切换让用户能从封装连续缩放到单个反相器。','A procedural layout contains 2,183 standard cells. Instancing, scale-dependent geometry and orbit-target changes connect the package to a single inverter.')],
  ['03','CACHE',t('把假设变成实验','From a claim to a test'),t('在 256 B、双路、16 B 行长的冷缓存上回放 16 × 16 矩阵访问。逐行命中 192 次，逐列命中 0 次。每次替换都能在导出记录中定位。','Replay a 16 × 16 scan through a cold 256 B, 2-way L1 with 16 B lines. Row order hits 192 times. Column order hits zero times. Each replacement appears in the exported trace.')]
 ]:[
  ['01','01 — 03',t('让电流通过','Control a current'),t('改变 PN 结偏置，扫过 MOS 阈值，再切换 CMOS 上拉与下拉网络。','Bias a junction, sweep through a MOS threshold and toggle complementary switch networks.')],
  ['02','04 — 06',t('让数据流动','Move a word'),t('从全加器到 RV32I。编辑一段程序，把它的实际访存记录交给缓存重放。','Trace a full adder, edit an RV32I program and replay its real memory accesses through a cache.')],
  ['03','07 — 09',t('回到一块硅','Return to silicon'),t('分离金属互连，检查制造剖面。最后沿着同一次计算，从指令走到晶体管。','Separate metal layers and inspect a fabrication cross-section. Then follow the same calculation down to its transistors.')]
 ];
 return '<nav><strong><img src="logo.svg" alt="">Silicon Universe</strong><a href="'+(career?'index':'portfolio')+'.html">'+(career?t('项目主页','Overview'):t('项目案例','Case study'))+'</a><button id="lang">'+(en?'中文':'EN')+'</button></nav>'+
 '<main><header><div class="intro"><small>'+(career?'COMPUTER ARCHITECTURE &nbsp; / &nbsp; GRAPHICS':'WINDOWS &nbsp; · &nbsp; WEBGL 2')+'</small><h1>'+t('硅基宇宙','Silicon<br>Universe')+'</h1><h2>'+t('从一个电子，到一个计算宇宙','From a Single Electron to a Computing Universe')+'</h2><a class="pill" href="#trace">'+t('试算 7 + 5','Try 7 + 5')+' ↘</a><a href="#reel">'+t('观看短片','Watch film')+' ▶</a></div><div class="model"><img alt="'+t('芯片封装','Chip package')+'" src="img/orbit.jpg"><div id="scene"></div><span>'+t('拖动旋转','Drag to orbit')+'</span></div></header>'+
 '<section id="trace"><small>01 &nbsp; / &nbsp; RV32I</small><h2>'+title+'</h2><p>'+summary+'</p><article><div class="calc"><input aria-label="A" value="7" id="a" maxlength="11" inputmode="numeric"><i>+</i><input aria-label="B" value="5" id="b" maxlength="11" inputmode="numeric"><i>=</i><output id="sum">12</output></div>'+
 '<div class="read"><div class="asm"><small>RV32I</small><pre id="code"></pre></div><div class="pipe"><div id="stages">'+['IF','ID','EX','MEM','WB'].map(k=>'<button data-stage="'+k+'">'+k+'</button>').join('')+'</div><div id="value"></div></div></div>'+
 '<div class="report"><div id="check" role="status"></div><button id="sign" aria-pressed="false">'+t('按有符号读取','View signed')+'</button></div></article></section>'+
 '<section><small>02 &nbsp; / &nbsp; '+(career?'ENGINEERING':'LABS')+'</small><h2>'+(career?t('三个工程问题。','Three engineering decisions.'):t('九章，49 个动手实验。','Nine chapters. 49 experiments.'))+'</h2>'+
 '<div class="chapters">'+parts.map(([n,label,h,p])=>'<div><small>'+label+'</small><h3>'+h+'</h3><p>'+p+'</p></div>').join('')+'</div>'+
 '<div class="gallery">'+gallery.map(([id,a,b])=>'<figure><a target="_blank" rel="noopener" href="img/'+id+'.jpg"><img loading="lazy" src="img/'+id+'.jpg" alt="'+t(a,b)+'"></a><figcaption>'+t(a,b)+'</figcaption></figure>').join('')+'</div></section>'+
 '<section id="reel"><small>03 &nbsp; / &nbsp; FILM</small><h2>'+t('60 秒，穿过一颗芯片。','Through a chip in 60 seconds.')+'</h2><video controls preload="none" playsinline poster="img/'+(en?'11-home-en':'00-home')+'.jpg" src="film.mp4"></video></section></main><footer>Silicon Universe &nbsp; · &nbsp; Electron / React / Three.js <a href="#">↑ '+t('返回顶部','Top')+'</a></footer>'
}

