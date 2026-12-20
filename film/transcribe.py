"""Listen to the delivered takes locally. Does not upload recordings."""
from pathlib import Path
import os,sys,json
import torch, torchaudio, soundfile as sf
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf-8')
d=Path(__file__).resolve().parent
model=WhisperModel(os.environ.get('SU_WHISPER',r'models\faster-whisper-large-v3'),device='cuda',compute_type='float16')
a={}
for line in json.loads((d/'script.json').read_text('utf8')):
 if not line['voice']:continue
 p=d/'sound'/(line['id']+'.wav')
 if not p.exists():continue
 y,s=sf.read(p,dtype='float32')
 y=torchaudio.functional.resample(torch.from_numpy(y),s,16000).numpy()
 segs,_=model.transcribe(y,language='zh',initial_prompt='以下是关于硅基宇宙、半导体、栅极、势垒、耗尽区和指令流水线的讲解。',condition_on_previous_text=False,beam_size=4,word_timestamps=True,vad_filter=False)
 words=[dict(word=w.word,start=w.start,end=w.end) for seg in segs for w in seg.words]
 a[line['id']]=words
 print(line['id'],''.join(w['word'] for w in words),flush=True)
 (d/'asr.json').write_text(json.dumps(a,ensure_ascii=False,indent=1),'utf8')

