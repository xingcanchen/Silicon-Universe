// Drive the real controls. Use inspection only to read the exact CSV payloads and state.
import {launch,url} from './host.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const folder='evidence/workflows';
fs.mkdirSync(folder,{recursive:true});
const browser=await launch(),report={started:new Date(),checks:[],errors:[]};
const p=await browser.newPage({viewport:{width:1600,height:900},acceptDownloads:true});
p.setDefaultTimeout(12000);
p.on('pageerror',e=>report.errors.push(e.stack));
p.on('console',msg=>{if(msg.type()==='error')report.errors.push(msg.text().slice(0,500))});
const click=s=>p.locator(s).first().click();
const btn=name=>p.getByRole('button',{name,exact:true}).first();
const action=name=>click('[data-action="'+name+'"]');
const sample=()=>p.evaluate(()=>window.__su.snapshot());
const point=()=>p.evaluate(()=>window.__su.snapshot().data[1]);
const mark=(name,r)=>{report.checks.push({name,...r});console.log('PASS',name);assert.deepEqual(report.errors,[])};
const shot=async name=>{await p.waitForTimeout(520);await p.screenshot({path:folder+'/'+name+'.jpg',quality:88,type:'jpeg'})};
const preset=async id=>{
 await action('home');await action('labs');await click('[data-experiment="'+id+'"]');
 await p.waitForFunction(id=>window.__su.preset===id&&document.querySelector('.su-stage'),id);
};
try{
 await p.goto(url(undefined,{lang:'en',inspect:1}));await p.waitForSelector('.home-card');
 await preset('pn-bias');const bias=p.getByRole('slider',{name:/Applied bias/});
 const widths=[];
 for(const v of [-1,0,.3]){await bias.fill(String(v));const row=await point();assert.equal(row[4],v);widths.push(row[7])}
 assert.ok(widths[0]>widths[1]&&widths[1]>widths[2]);
 mark('Junction bias changes exported depletion width in the correct direction',{widths});
 await preset('mos-threshold');
 const gs=p.getByRole('slider',{name:'Gate–source VGS'});
 const sampleI=[];
 for(const v of [.2,.45,1.2]){await gs.fill(String(v));const row=await point();assert.equal(row[6],v);sampleI.push(row[10])}
 assert.equal(sampleI[0],0);assert.equal(sampleI[1],0);assert.ok(sampleI[2]>0);
 await btn('PMOS').click();const pm=await point();assert.ok(pm[10]<0&&pm[6]===-1.2);
 mark('NMOS cutoff, equality and mirror PMOS polarity',{sampleI,pmos:pm[10]});
 await preset('cmos-xor');
 const truth={};
 for(let i=0;i<4;i++){
  const {waves}=await sample();const keys=waves[0],values=waves.at(-1);
  const a=values[keys.indexOf('A')],b=values[keys.indexOf('B')],y=values[keys.indexOf('Y')];
  assert.equal(a^b,y);truth[''+a+b]=y;await click('.lg-bottom button[title="Step"]')
 }
 assert.equal(Object.keys(truth).length,4);
 await p.getByRole('combobox',{name:'Gate type'}).selectOption('NOR');
 await click('.guide-controls .su-btn:not([disabled])');
 await p.waitForTimeout(220);
 const beforeTour=await p.evaluate(()=>[window.__su.preset,window.__su.mode,window.__su.step,localStorage.getItem('su.1.params.3.cmos-xor')]);
 await action('cinema');await p.waitForSelector('.su-cinema');await p.waitForTimeout(2600);await action('endCinema');
 await p.waitForSelector('.su-guide');await p.waitForTimeout(450);
 const afterTour=await p.evaluate(()=>[window.__su.preset,window.__su.mode,window.__su.step,localStorage.getItem('su.1.params.3.cmos-xor')]);
 assert.deepEqual(afterTour,beforeTour);assert.equal(await p.getByRole('combobox',{name:'Gate type'}).inputValue(),'NOR');
 assert.equal(await p.evaluate(()=>localStorage.getItem('su.1.params.3.')),null);
 mark('XOR, saved gate and same-lab resume after automatic cinema',{truth,beforeTour,afterTour});
 await btn('Finish lab').click();const progress=await p.evaluate(()=>[window.__su.finished.includes('cmos-xor'),window.__su.completed.includes(3)]);
 assert.deepEqual(progress,[true,false]);
 await preset('dig-register');
 const old=(await sample()).waves;await btn('Half cycle').click();const next=(await sample()).waves;
 assert.ok(next.length>old.length);
 const headers=next[0].map(String);
 assert.ok(next.at(-1).includes(165));
 mark('Individual lab progress and edge-triggered register',{progress,headers,last:next.at(-1)});
 await preset('cpu-load');await btn('Assembly').click();
 const editor=p.locator('.cpu5-editor textarea');
 await editor.fill('ADDI x37, x1, 2');await btn('Assemble').click();
 const invalid=await p.getByRole('alert').innerText();assert.ok(invalid.includes('L1'));
 const source=['.data 0','.word 21, 0','.text','LW x4, 0(x0)','ADD x5, x4, x4','SW x5, 4(x0)','LW x6, 4(x0)','ADDI x7, x6, 1'].join('\n');
 await editor.fill(source);await editor.press('Control+Enter');await p.waitForSelector('.cpu5-editor [role=alert]',{state:'hidden'});
 await btn('Datapath').click();await btn('Finish').click();await p.waitForSelector('.cpu5-check.checked');
 const dump=(await sample()).data,bag=Object.fromEntries(dump[0].map((k,i)=>[k,dump.at(-1)[i]]));
 assert.equal(bag.x4,21);assert.equal(bag.x5,42);assert.equal(bag.x6,42);assert.equal(bag.x7,43);
 await shot('cpu-custom');
 await btn('Single cycle').click();await btn('Finish').click();
 const single=(await sample()).data;assert.equal(single.length,6);assert.equal(single.at(-1)[single[0].indexOf('x7')],43);
 await btn('5-stage pipeline').click();await btn('Finish').click();await btn('Replay memory traffic').click();
 await p.waitForSelector('.mem6-scenario');await btn('Finish').click();await p.waitForSelector('.mem6-verified');
 const trace=(await sample()).data.slice(1).map(r=>[r[3],r[4],r[6]]);
 assert.deepEqual(trace,[['R',0,21],['W',4,42],['R',4,42]]);
 await shot('cache-replay');
 mark('Editor rejects a bad register, pipeline agrees with single-cycle and L1 replay',{invalid,source,cycles:dump.length-1,singleCycles:single.length-1,x7:bag.x7,trace});
 const hit=[];
 for(const id of ['mem-row','mem-column']){
  await preset(id);await btn('Finish').click();const data=(await sample()).data;
  assert.equal(data.length,257);hit.push(data.at(-1)[data[0].indexOf('L1_hit_rate')])
 }
 assert.deepEqual(hit,[.75,0]);mark('Same matrix, cold row and column hit rates',{hit});
 await preset('fab-cmp');const select=p.getByRole('combobox',{name:'Select process'});
 const phases=[];
 for(let stage=0;stage<12;stage++){
  await select.selectOption(String(stage));await p.waitForTimeout(65);
  const row=await p.evaluate(()=>window.__su.snapshot().data[0]);assert.equal(row[1],stage+1);
  phases.push(row[2])
 }
 await select.selectOption('8');const excess=[];
 for(const value of ['0','0.5','1']){
  await p.getByRole('slider',{name:/Scrub operation/}).fill(value);
  const sheet=(await sample()).data;
  assert.equal(sheet[4][1],Number(value));
  excess.push(sheet[4][sheet[3].indexOf('excess')]);
  await shot('cmp-'+value.replace('.','_'))
 }
 assert.deepEqual(excess,[1,.5,0]);mark('Twelve processes and scrubbed CMP overburden',{phases,excess});
 await preset('journey-add');await p.locator('[data-field=A]').fill('25');await p.locator('[data-field=B]').fill('17');
 await click('[data-journey=next]');
 const read=()=>p.evaluate(()=>window.__su.snapshot().data.find(r=>r[0]==='Verified')[3]);assert.equal(await read(),42);
 await action('home');await click('.home-actions button');assert.equal(await p.locator('[data-field=A]').inputValue(),'7');
 assert.equal(await read(),12);await click('[data-journey=next]');
 assert.equal(await read(),12);
 await click('[data-journey=play]');await p.locator('.ju-bottom select').selectOption('4');await p.waitForTimeout(1250);
 await action('pause');const stage=()=>p.locator('.ju-screen').getAttribute('data-journey-frame');
 const freeze=await stage();await p.waitForTimeout(1150);assert.equal(await stage(),freeze);
 await action('pause');await p.waitForSelector('[data-journey-frame="11"]',{timeout:18000});
 assert.equal(await p.locator('.ju-end h2').innerText(),'12');mark('Home example, exported operands, automatic playback, pause and resume',{freeze});
 await action('home');await action('settings');await p.keyboard.press('Escape');
 const saved=await p.evaluate(()=>localStorage.getItem('su.1.params.5.cpu-load'));
 assert.equal(JSON.parse(saved).custom,source);
 mark('Custom assembly persisted independently of subsequent chapter switches',{});
 report.success=true
}catch(e){report.failure=e.stack;console.error(e.stack.slice(0,1200));await shot('failure').catch(()=>{});process.exitCode=1}
finally{report.finished=new Date();await browser.close();fs.writeFileSync(folder+'/results.json',JSON.stringify(report,null,2))}

