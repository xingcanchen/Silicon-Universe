"""Validate production exports, including full decode and match to the source mix."""
import subprocess,json,hashlib,math,sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
dest=Path('evidence/film');dest.mkdir(parents=True,exist_ok=True)
for row in Path('film/sound.sha256').read_text('utf8').splitlines():
 key,f=row.split('  ',1);assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==key,f
script=json.loads(Path('film/src/timeline.json').read_text('utf8'))
jobs={'demo':'media/Silicon-Universe-Demo.mp4','trailer':'media/Silicon-Universe-60s.mp4'}
for edition,f in jobs.items():
 if len(sys.argv)>1 and edition not in sys.argv:continue
 plan=script[edition];length=sum(s['dur'] for s in plan)
 streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',f]))['streams']
 v=next(s for s in streams if s['codec_type']=='video');a=next(s for s in streams if s['codec_type']=='audio')
 assert (int(v['nb_frames']),v['r_frame_rate'],v['width'],v['height'])==(length,'60/1',1920,1080)
 assert abs(float(a['duration'])-length/60)<.12
 subprocess.run(['ffmpeg','-xerror','-v','error','-i',f,'-f','null','-'],check=True)
 def pcm(file):
  return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',file,'-vn','-ac','1','-ar','12000','-f','f32le','-']),np.float32)
 x=pcm('film/public/'+edition+'.wav');y=pcm(f)
 scores=[]
 for t in [2,length/120,length/60-6]:
  start=int(12000*t);m=x[start:start+36000];n=y[start-2400:start+38400]
  q=signal.correlate(n,m,'valid',method='fft');j=np.argmax(q)
  scores.append([t,round((int(j)-2400)/12,2),round(float(np.corrcoef(m,n[j:j+len(m)])[0,1]),5)])
 record=dict(file=f,duration=float(v['duration']),frames=length,video=v['codec_name'],audio=a['codec_name'],size=[1920,1080],fps=60,checks_seconds_ms_correlation=scores,bytes=Path(f).stat().st_size)
 print(record,flush=True)
 (dest/(edition+'.json')).write_text(json.dumps(record,indent=2),'utf8')
 selected=[s['at']+int(.66*s['dur']) for s in plan]
 expr='+'.join('eq(n\\,%d)'%n for n in selected)
 sub=dest/edition;sub.mkdir(exist_ok=True)
 subprocess.run(['ffmpeg','-y','-v','error','-i',f,'-vf','select='+expr+',scale=640:-2','-fps_mode','vfr','-q:v','2',str(sub/'%02d.jpg')],check=True)
 subprocess.run([sys.executable,'tools/contact.py',str(dest/(edition+'.jpg')),'310','5',sub.as_posix()+'/*.jpg'],check=True)
 assert all(abs(dt)<75 and score>.94 for _,dt,score in scores),scores

