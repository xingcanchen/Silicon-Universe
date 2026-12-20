import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
const watch=process.argv.includes('--watch');
const dest='build/app';
fs.mkdirSync(dest,{recursive:true});
const options={entryPoints:['src/main.jsx'],outdir:dest,bundle:true,jsx:'automatic',format:'iife',target:'chrome125',
  minify:!watch,legalComments:'eof',logLevel:'info',assetNames:'assets/[name]-[hash]',loader:{'.woff2':'file','.svg':'dataurl','.png':'file'},
  define:{'process.env.NODE_ENV':JSON.stringify(watch?'development':'production')},
  plugins:[{name:'page',setup(build){build.onEnd(r=>{if(!r.errors.length){
    fs.copyFileSync('src/index.html',dest+'/index.html');
    fs.copyFileSync('assets/logo.svg',dest+'/logo.svg');
  }})}}]};
if(watch){const context=await esbuild.context(options);await context.watch();}else await esbuild.build(options);

