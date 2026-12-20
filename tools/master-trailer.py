"""Re-encode only the music delivery track, preserving the rendered video packets and source WAV."""
from pathlib import Path
from hashlib import sha256
import shutil,subprocess as sp,json,tempfile
target=Path("media/Silicon-Universe-60s.mp4")
audio=Path("film/public/trailer.wav")
expected=next(s.split()[0] for s in Path('film/sound.sha256').read_text('utf8').splitlines() if s.endswith(audio.as_posix()))
assert sha256(audio.read_bytes()).hexdigest()==expected
assert target.is_file()
def fingerprint(f):
 return sp.check_output(['ffmpeg','-v','error','-i',str(f),'-map','0:v:0','-c','copy','-f','hash','-hash','sha256','-']).strip().decode('ascii')
with tempfile.TemporaryDirectory(dir='build',prefix='mux-') as tmp:
 new=Path(tmp)/'master.mp4'
 sp.run(['ffmpeg','-v','error','-i',str(target),'-i',str(audio),'-map','0:v:0','-map','1:a:0','-c:v','copy','-af','volume=5dB','-c:a','aac','-b:a','320k','-ar','48000','-movflags','+faststart',str(new)],check=True)
 vf=fingerprint(target)
 assert vf==fingerprint(new)
 sp.run(['ffmpeg','-xerror','-v','error','-i',str(new),'-f','null','-'],check=True)
 backup=Path('build')/('trailer-'+sha256(target.read_bytes()).hexdigest()[:14]+'.mp4')
 if not backup.is_file():shutil.copy2(target,backup)
 proof=dict(videoPackets=vf,sourceWAV=expected,deliveryGainDB=5,audio='AAC stereo 320k 48 kHz')
 Path('evidence/film').mkdir(parents=True,exist_ok=True)
 Path('evidence/film/master.json').write_text(json.dumps(proof,indent=2),'utf8')
 new.replace(target)
 print(proof)

