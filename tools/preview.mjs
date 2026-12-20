import fs from 'node:fs';
import {build} from 'esbuild';
const dir='build/review';
const src=fs.readFileSync('src/main.jsx','utf8').split('\n').filter(x=>x.startsWith('import ')).filter(x=>fs.existsSync('src/'+x.split("'")[1]));
const ids=src.slice(1).filter(x=>x.includes("as c")).map(x=>x.match(/as c(\d)/)[1]);
const contents=src.join('\n')+'\nmount({'+ids.map(x=>x+':c'+x).join(',')+'})';
console.log('Reviewing:',ids.join(', '));
await build({stdin:{contents,loader:'jsx',resolveDir:process.cwd()+'/src'},outdir:dir,entryNames:'main',bundle:true,jsx:'automatic',minify:true,target:'chrome125',loader:{'.woff2':'file','.svg':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}});
fs.copyFileSync('src/index.html',dir+'/index.html');fs.copyFileSync('assets/logo.svg',dir+'/logo.svg');

