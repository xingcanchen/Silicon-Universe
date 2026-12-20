import {launch,url} from './host.mjs';
import fs from 'node:fs';
const folder='media/screenshots';fs.mkdirSync(folder,{recursive:true});fs.mkdirSync('site/img',{recursive:true});
const plan=[
 ['00-home',0],['01-lattice',1,'si-bonds'],['01-junction',1,'pn-bias','en'],['02-transistor',2],['02-nanosheet',2,'mos-stack','en',{kind:'gaa',exploded:.68}],
 ['03-xor',3,'cmos-xor'],['03-cell',3,'cmos-cell','en'],['04-adder',4,'dig-add'],['05-pipeline',5],['06-memory',6,'','en'],
 ['07-wires',7,'city-route','zh',{explode:.76,level:1}],['07-heat',7,'city-heat','en'],['07-cell',7,'city-cell','zh',{level:4}],
 ['08-lithography',8,'fab-window'],['08-package',8,'fab-package','en',{stage:11}],
 ['09-input',9],['09-fields',9,'','en',{},2],['09-adder',9,'','zh',{},7],['09-result',9,'','zh',{},11],['10-chapters',0,'','en'],['11-home-en',0,'','en']
];
const browser=await launch(),errors=[];
try{
 for(const [name,ch,preset='',lang='zh',param={},stage=0] of plan){
  if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
  const page=await browser.newPage({viewport:{width:2560,height:1440}});
  page.on('pageerror',e=>errors.push([name,e.message]));
  await page.addInitScript(([ch,p,x])=>localStorage.setItem('su.1.params.'+ch+'.'+p,JSON.stringify(x)),[ch,preset,param]);
  await page.goto(url(undefined,{inspect:1,ch,lang,preset,quality:'high'}));
  await page.waitForFunction(()=>window.__su?.labs.length>0);
  if(name==='10-chapters')await page.evaluate(()=>window.__su.show('atlas'));
  if(ch===4)await page.locator('.dg-bread button').nth(1).click();
  for(let j=0;j<stage;j++)await page.locator('[data-journey=next]').click();
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await page.waitForTimeout(ch===7?3400:2050);
  if(await page.locator('.su-failure').count())throw Error(name);
  const pic=await page.screenshot({path:folder+'/'+name+'.png',timeout:40000});
  if(pic.length<52000)throw Error('Check '+name);
  await page.screenshot({type:'jpeg',quality:89,path:'site/img/'+name+'.jpg'});
  console.log(name,pic.length);await page.close()
 }
}finally{await browser.close()}
if(errors.length)throw Error(JSON.stringify(errors));
