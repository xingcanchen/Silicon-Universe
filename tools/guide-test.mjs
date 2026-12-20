import {launch,url} from './host.mjs';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const file=process.argv[2]||'Guide.html';
const b=await launch(),report={guide:file,errors:[]},directory=process.env.SU_GUIDE_OUT||'evidence/ui';
fs.mkdirSync(directory,{recursive:true});
try{
 const p=await b.newPage({viewport:{width:1440,height:900}});
 const observe=page=>{page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push(r.url())})};
 observe(p);await p.goto(url(file));
 const paths=await p.locator('article a').evaluateAll(links=>links.map(a=>a.href));
 assert.equal(paths.length,49);assert.equal(new Set(paths).size,49);
 for(const path of paths)assert.ok(fs.existsSync(fileURLToPath(path)));
 report.links=paths.length;
 await p.screenshot({path:directory+'/guide.jpg',type:'jpeg',quality:89});
 await p.fill('#q','09.01');assert.equal(await p.locator('h3').innerText(),'追踪 7 + 5');
 await p.click('#lang');assert.equal(await p.locator('h3').innerText(),'Follow 7 + 5');
 const [lab]=await Promise.all([p.context().waitForEvent('page'),p.locator('article a').click()]);
 observe(lab);await lab.waitForSelector('.ju-start');
 assert.equal(await lab.locator('[data-field=A]').inputValue(),'7');
 assert.equal(await lab.locator('[data-field=B]').inputValue(),'5');
 await lab.locator('[data-journey=next]').click();await lab.waitForSelector('.ju-program');
 report.destination=await lab.title();
 assert.equal(await lab.evaluate(()=>document.documentElement.lang),'en');
 await lab.close();await p.fill('#q','');await p.selectOption('#chapter','5');
 assert.equal(await p.locator('article').count(),8);
 await p.selectOption('#chapter','0');
 for(const w of [320,393,1024,1440]){
  await p.setViewportSize({width:w,height:852});
  for(let n=0;n<2;n++){
   await p.click('#lang');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w)
  }
 }
 assert.deepEqual(report.errors,[]);report.ok=true;console.log(report);
}finally{await b.close();fs.writeFileSync(directory+'/guide.json',JSON.stringify(report,null,2))}

