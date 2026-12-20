"""Create private delivery archives. No uploads. Run from the project root."""
from pathlib import Path,PurePosixPath
import argparse,hashlib,os,zipfile,json,time,sys
root=Path(__file__).resolve().parents[1]
os.chdir(root)
dest=Path('release');dest.mkdir(exist_ok=True)
name='Silicon-Universe'
names={'desktop':name+'-win-x64','web':name+'-Website','source':name+'-Source','media':name+'-Media','masters':name+'-Film-Assets'}
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def members(key):
 def files(folder):
  for p in Path(folder).rglob('*'):
   if p.is_file() and not set(p.parts).intersection(['__pycache__','node_modules','.git']) and p.suffix not in ['.log','.part','.pyc'] and not p.name.lower() in ['thumbs.db','.ds_store']:yield p
 if key=='desktop':
  folder=dest/names[key]
  assert (folder/'Silicon Universe.exe').is_file() and (folder/'Guide.html').is_file()
  for p in files(folder):yield p,names[key]+'/'+p.relative_to(folder).as_posix()
  return
 if key=='web':
  assert digest(Path('site/film.mp4'))==digest(Path('media/Silicon-Universe-60s.mp4'))
  art=('00-home','01-lattice','02-nanosheet','05-pipeline','07-wires','08-lithography','09-adder','11-home-en','orbit')
  paths=[Path('site')/x for x in ('index.html','portfolio.html','app.js','page.css','interactive.css','film.mp4','logo.svg','THIRD_PARTY_NOTICES.txt','fonts/inter.woff2','fonts/plex.woff2')]
  paths.extend(Path('site/img')/(x+'.jpg') for x in art)
  for p in paths:yield p,names[key]+'/'+p.relative_to('site').as_posix()
  return
 paths=[]
 if key=='media':
  paths.extend(Path('media').glob(name+'-*'))
  gallery=list(files('media/screenshots'));assert len(gallery)==21
  paths.extend(gallery);paths.extend(files('assets'))
  paths.extend(map(Path,['docs/INTRO.md','docs/CREDITS.md']))
 elif key=='masters':
  paths.extend(files('film/public'))
  assert len([f for f in paths if f.suffix=='.mp4'])==26
  paths.extend([Path('film/sound.sha256'),Path('docs/CREDITS.md')])
 elif key=='source':
  paths.extend(Path(x) for x in ['.gitignore','package.json','package-lock.json','Start.cmd','Rebuild.cmd','Install.cmd','THIRD_PARTY_NOTICES.txt','Guide.html'])
  paths.extend(Path('.').glob('*.md'))
  for folder in ['src','desktop','tools','assets','docs','tests','film/src','film/sound','evidence','build/app']:
   paths.extend(files(folder))
  paths.extend(p for p in Path('film').iterdir() if p.is_file() and p.suffix in ['.mjs','.cmd','.py','.cjs','.json','.sha256'])
  paths.extend(p for p in files('site') if p.name!='film.mp4')
  paths.extend(Path('media').glob('*.srt'))
 else:raise ValueError(key)
 for p in paths:yield p,name+'/'+p.as_posix()
def make(key,extract):
 pairs=sorted(members(key),key=lambda x:x[1])
 assert len(set(n.casefold() for _,n in pairs))==len(pairs)
 zip_path=dest/(names[key]+'.zip')
 staging=zip_path.with_suffix('.part')
 with zipfile.ZipFile(staging,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5,strict_timestamps=False) as z:
  for p,n in pairs:
   assert p.is_file() and root in p.resolve().parents and not p.is_symlink(),p
   assert '..' not in PurePosixPath(n).parts and not n.startswith('/') and ':' not in n
   mode=zipfile.ZIP_STORED if p.suffix.lower() in ('.woff2','.mp4','.png','.jpg','.ico','.pak') else zipfile.ZIP_DEFLATED
   z.write(p,n,compress_type=mode)
 with zipfile.ZipFile(staging) as z:
  assert len(z.namelist())==len(pairs) and z.testzip() is None
  if extract:
   folder=Path('build')/extract/key
   assert (root/'build') in folder.resolve().parents and not folder.exists(),folder
   folder.mkdir(parents=True)
   z.extractall(folder)
   for p,n in pairs:
    assert digest(p)==digest(folder/n),n
 staging.replace(zip_path)
 info=dict(name=zip_path.name,entries=len(pairs),bytes=zip_path.stat().st_size,sha256=digest(zip_path),crcVerified=True,extractedAndCompared=bool(extract))
 print(json.dumps(info),flush=True)
 return info
def manifest():
 rows=[]
 for k,n in names.items():
  p=dest/(n+'.zip')
  rows.append(digest(p)+'  '+p.name)
 for p in [Path('media')/(name+'-'+s) for s in ['Demo.mp4','60s.mp4','Demo.zh.srt','Demo.en.srt','Gallery.jpg']]:
  rows.append(digest(p)+'  ../'+p.as_posix())
 (dest/'SHA256SUMS.txt').write_text('\n'.join(rows)+'\n','utf8')
 print('Wrote release/SHA256SUMS.txt')
if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('items',nargs='*')
 ap.add_argument('--extract',help='New verification folder under build. All file bytes will be compared with the originals.')
 ap.add_argument('--manifest',action='store_true')
 args=ap.parse_args()
 if args.extract:
  assert Path(args.extract).name==args.extract and args.extract not in {'.','..'}
 items=args.items or list(names)
 for k in items:
  if k not in names:raise ValueError(k)
  info=make(k,args.extract)
  if args.extract:(Path('build')/args.extract/(k+'.json')).write_text(json.dumps(info,indent=2),'utf8')
 if args.manifest or len(items)==len(names):manifest()

