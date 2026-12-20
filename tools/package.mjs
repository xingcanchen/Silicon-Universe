import {rcedit} from 'rcedit';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
const p=JSON.parse(fs.readFileSync('package.json','utf8'));
const out='release/Silicon-Universe-win-x64',app=out+'/resources/app',dist='node_modules/electron/dist';
if(!fs.existsSync(dist+'/electron.exe'))throw Error('Install the Electron runtime using Install.cmd');
if(!fs.existsSync('build/app/index.html'))throw Error('npm run build is required.');
fs.mkdirSync(app,{recursive:true});
const copy=(a,b)=>fs.cpSync(a,b,{recursive:true,force:true});
for(const entry of fs.readdirSync(dist)){
 if(entry==='resources'||entry==='electron.exe')continue;
 copy(dist+'/'+entry,out+'/'+entry)
}
const exe=out+'/Silicon Universe.exe';
copy(dist+'/electron.exe',exe);
await rcedit(exe,{'icon':path.resolve('assets/SiliconUniverse.ico'),'file-version':p.version,'product-version':p.version,'version-string':{ProductName:p.productName,FileDescription:p.description,OriginalFilename:'Silicon Universe.exe',InternalName:'Silicon Universe',CompanyName:'Silicon Universe',LegalCopyright:'Silicon Universe project · See third-party notices'}});
copy('desktop',app+'/desktop');copy('build/app',app+'/build/app');copy('assets',app+'/assets');
fs.writeFileSync(app+'/package.json',JSON.stringify({name:p.name,productName:p.productName,version:p.version,main:p.main,private:true},null,2));
const notices=['Silicon Universe 1.0 · bundled dependency notices','Chromium notices are in LICENSES.chromium.html. The adjacent LICENSE belongs to Electron.'];
for(const name of ['react','react-dom','scheduler','three','lucide-react','html-to-image','@fontsource-variable/inter','@fontsource-variable/noto-sans-sc','@fontsource-variable/space-grotesk','@fontsource/ibm-plex-mono']){
 const dir='node_modules/'+name;
 const file=fs.readdirSync(dir).find(n=>/^licen[cs]e(\.md|\.txt)?$/i.test(n));
 if(!file)throw Error('No license for '+name);
 const info=JSON.parse(fs.readFileSync(dir+'/package.json','utf8'));
 notices.push(name+' '+info.version,fs.readFileSync(dir+'/'+file,'utf8'));
}
fs.writeFileSync('THIRD_PARTY_NOTICES.txt',notices.join('\n\n'));
copy('THIRD_PARTY_NOTICES.txt',out+'/THIRD_PARTY_NOTICES.txt');
for(const f of ['README.md','README.en.md','docs','KNOWN_LIMITATIONS.md','ARCHITECTURE.md','PERFORMANCE.md','TEST_RESULTS.md'])if(fs.existsSync(f))copy(f,out+'/'+f);
if(fs.existsSync('Guide.html'))fs.writeFileSync(out+'/Guide.html',fs.readFileSync('Guide.html','utf8').replaceAll('build/app/','resources/app/build/app/'));
fs.writeFileSync(out+'/Start.cmd','@echo off\r\nstart "" "%~dp0Silicon Universe.exe"\r\n');
console.log('Built '+path.resolve(exe));

