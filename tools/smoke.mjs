import {launch,url} from './host.mjs';
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
const args=new Set(process.argv.slice(2));
const out='evidence/ui',shots='build/qa';
for(const f of [out,shots])fs.mkdirSync(f,{recursive:true});
const report={started:new Date().toISOString(),checks:[],errors:[],chapters:[],labs:[],screens:[]};
function ok(name){report.checks.push(name);console.log('PASS',name)}
const b=await launch();
try{
const page=await b.newPage({viewport:{width:1600,height:900},acceptDownloads:true});
page.setDefaultTimeout(12000);
page.on('pageerror',e=>{report.errors.push(e.stack);console.error(e.message.slice(0,150))});
page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.error(m.text().slice(0,150))}});
const wait=ms=>page.waitForTimeout(ms);
const btn=k=>page.locator('[data-action="'+k+'"]').first();
const key=k=>page.keyboard.press(k);
const click=async k=>btn(k).click();
const ready=async()=>{await page.waitForFunction(()=>window.__su);await page.evaluate(()=>document.fonts.ready);await wait(130)};
const healthy=async()=>{
 const error=await page.locator('.su-failure,.su-glerror').allInnerTexts();assert.equal(error.length,0,error.join(' '));
 assert.ok(!report.errors.length,report.errors[0]);assert.ok(await page.locator('.su-app').isVisible());
};
const picture=async(n,delay=620)=>{
 await wait(delay);await page.evaluate(()=>document.fonts.ready);await healthy();
 await page.screenshot({path:shots+'/'+n+'.png'});report.screens.push(n);
};
await page.goto(url(undefined,{inspect:1}));await ready();await healthy();
assert.equal(await page.locator('.home-card').count(),9);
const labs=await page.evaluate(()=>window.__su.labs);assert.ok(labs.length>=20);
assert.equal(new Set(labs.map(x=>x[1])).size,labs.length);
console.log(labs.length,'experiments');report.experimentCount=labs.length;
await click('atlas');assert.equal(await page.locator('[data-link]').count(),9);await key('Escape');
await key('Control+k');await page.locator('.su-searchbox input').fill('rv32i');await key('Enter');await page.waitForSelector('[data-current="5"]');await healthy();
ok('Home, chapter atlas and keyboard search');
await click('home');await page.locator('.home-actions button').first().click();await page.waitForSelector('[data-current="9"]');
const next=page.locator('[data-journey="next"]');
for(let i=0;i<12;i++){
 if(i)await next.click();
 await page.waitForSelector('[data-journey-frame="'+i+'"]');
 if(i===6){await page.locator('[data-bit="1"]').first().click();await page.locator('[data-bit="2"]').first().click()}
 if(i===7){await page.locator('.ju-diagram [role=button]').first().click()}
 if(i===8){await page.locator('.ju-diagram [role=button]').last().click()}
 if(i===9){const stage=page.locator('canvas.sugl');assert.ok(await stage.isVisible());await stage.hover();await page.mouse.wheel(0,-140)}
 await picture('journey-'+String(i).padStart(2,'0'),i===9?1650:810);
}
assert.equal(await page.locator('.ju-end h2').innerText(),'12');
assert.ok(await page.locator('.ju-pass.ok').isVisible());
ok('All 12 journey levels, bit/gate/device selection, x3 = 12');
await page.locator('[data-field=A]').fill('2147483647');await page.locator('[data-field=B]').fill('1');await page.locator('.ju-mini-edit button').click();
for(let i=1;i<11;i++)await next.click();
assert.equal(await page.locator('.ju-end h2').innerText(),'2147483648');
await page.locator('.journey [role=switch]').first().click();assert.equal(await page.locator('.ju-end h2').innerText(),'-2147483648');
await page.locator('[data-field=A]').fill('4294967296');assert.ok(await page.locator('.ju-mini-edit button').isDisabled());
await page.locator('[data-field=A]').fill('108');await page.locator('[data-field=B]').fill('-6');
await page.locator('.ju-mini-edit button').click();for(let i=1;i<11;i++)await next.click();assert.equal(await page.locator('.ju-end h2').innerText(),'102');ok('Editable inputs, wrap, signed interpretation, range rejection and negative operand');
for(const k of ['data','waves','vcd']){
 await click('export');const req=page.waitForEvent('download');await page.locator('[data-save="'+k+'"]').click();
 const dl=await req;const dest=out+'/journey-'+k+(k==='vcd'?'.vcd':'.csv');
 await dl.saveAs(dest);const str=fs.readFileSync(dest,'utf8');assert.ok(str.includes(k==='data'?'ADD x3, x1, x2':k==='vcd'?'$enddefinitions':'WB_ADD'))
}
ok('Actual CSV and VCD downloads');
await click('reset');await page.locator('.modal-reset button.primary').click();
assert.equal(await page.locator('[data-field=A]').inputValue(),'7');
await click('done');await click('lang');await page.reload();await ready();
assert.ok(await page.evaluate(()=>window.__su.completed.includes(9)));
await click('settings');await page.locator('.modal-settings .su-tabs').nth(1).locator('button').first().click();await key('Escape');
await page.reload();await ready();assert.equal(await page.evaluate(()=>window.__su.quality),'eco');
await page.evaluate(()=>window.__su.prefs({quality:'high'}));await click('help');await key('Escape');
ok('Reset, chapter progress, quality persistence, language and help');
for(const lang of ['en','zh']){
 await page.setViewportSize(lang==='en'?{width:1366,height:768}:{width:1920,height:1080});
 await page.evaluate(lang=>window.__su.prefs({lang}),lang);
 for(let n=1;n<=9;n++){
  await page.locator('[data-chapter="'+n+'"]').first().click();
  await page.waitForSelector('[data-current="'+n+'"]');
  await picture(lang+'-'+n,[1,2,7,8].includes(n)?1300:680);
  const snap=await page.evaluate(()=>{
   const a=window.__su;
   const over=Array.from(document.querySelectorAll('.su-header,.su-footer,.su-rail,.su-tools,.su-stage,.su-btn,.su-select select,.su-stat')).filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+9).map(e=>[e.className,e.innerText?.slice(0,60),e.scrollWidth-e.clientWidth]);
   const data=a.snapshot();return {ch:a.ch,lang:a.lang,scene:a.scene(),rows:data?.data?.length,over}
  });
  report.chapters.push(snap);assert.equal(snap.ch,n);assert.ok(snap.rows>0,'No CSV rows for '+n);
 }
 ok('Nine chapter workspaces rendered, '+lang);
}
await page.locator('[data-chapter="1"]').click();
await page.locator('.su-rail input[type=range]').first().focus();await key('Home');await wait(160);
const value=await page.locator('.su-rail input[type=range]').first().inputValue();
await page.locator('[data-chapter="3"]').click();await page.locator('[data-chapter="1"]').click();assert.equal(await page.locator('.su-rail input[type=range]').first().inputValue(),value);
ok('Model parameter survives navigation');
await click('home');await click('lang');await page.reload();await ready();assert.equal(await page.evaluate(()=>window.__su.lang),'en');
await click('labs');await page.locator('[data-experiment="city-cell"]').click();await wait(450);assert.equal(await page.evaluate(()=>window.__su.preset),'city-cell');
await page.locator('[data-scale="3"]').click();await picture('inverter',2400);
await click('pause');assert.ok(await page.evaluate(()=>window.__su.paused));await click('pause');
await click('cinema');await page.waitForSelector('.su-cinema');await wait(500);await click('endCinema');await page.waitForSelector('.su-sidebar');
ok('Experiment library, standard-cell camera, pause and cinema');
if(!args.has('--quick')){
 await page.setViewportSize({width:1440,height:900});
 for(const [n,id] of labs){
   await page.evaluate(([n,id])=>window.__su.openChapter(n,id,'lab'),[n,id]);
   await page.waitForSelector('[data-current="'+n+'"]');await wait(200);await healthy();
   const rec=await page.evaluate(()=>{
    const api=window.__su;return {id:api.exercise?.id,stepCount:api.exercise?.steps?.length,goal:api.exercise?.goal,rows:api.snapshot()?.data?.length,stageHeight:document.querySelector('.su-stage')?.clientHeight}
   });
   assert.equal(rec.id,id);assert.ok(rec.stepCount&&rec.goal[0]&&rec.goal[1]&&rec.rows>0&&rec.stageHeight>120,id);
   report.labs.push(rec)
 }
 ok('Every experiment: bilingual goal, steps, data and visible stage')
}
await healthy();
}catch(e){
 report.failure=e.stack;console.error(e.stack?.slice(0,1350));process.exitCode=1;
 for(const p of b.contexts().flatMap(x=>x.pages()))try{await p.screenshot({path:shots+'/failure.png',timeout:3000})}catch{}
}finally{
 report.finished=new Date().toISOString();
 fs.writeFileSync(out+'/smoke.json',JSON.stringify(report,null,2));await b.close()
}

