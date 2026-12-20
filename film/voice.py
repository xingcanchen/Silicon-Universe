"""Generate the original narrator on this machine, or reproduce from the local WAVs."""
import os,sys,json,time
from pathlib import Path
os.environ['HF_HUB_OFFLINE']='1'
os.environ['TRANSFORMERS_OFFLINE']='1'
os.environ['TOKENIZERS_PARALLELISM']='false'
os.environ['QT_QPA_PLATFORM']='offscreen'
sys.stdout.reconfigure(encoding='utf-8')
import torch,soundfile as sf
from qwen_tts import Qwen3TTSModel
base=Path(__file__).parent
out=base/'sound';out.mkdir(exist_ok=True)
models=Path(os.environ.get('SU_VOICE_MODELS',r'models'))
def get_model(mode):
 return Qwen3TTSModel.from_pretrained(str(models/('Qwen3-TTS-12Hz-1.7B-'+mode)),device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
def seed(v):
 torch.manual_seed(v);torch.cuda.manual_seed_all(v)
ref='七加五，等于十二。这个答案，你可能脱口而出。可是一块硅，又是怎样算出它的呢？'
if 'design' in sys.argv:
 model=get_model('VoiceDesign')
 for sd in (71,193):
  seed(sd)
  wav,sr=model.generate_voice_design(text=ref,language='Chinese',instruct='纪录片的普通话女旁白，约三十岁，音色偏低、清澈温润，吐字清晰，像给观众讲一个有趣的科技故事。语速自然流畅，开头准确简洁，后半句带一点好奇，亲切平静，不用播音腔或夸张的语气。录音棚干声。',max_new_tokens=270)
  sf.write(out/f'design-{sd}.wav',wav[0],sr);print(sd,len(wav[0])/sr,flush=True)
else:
 model=get_model('Base')
 voice=model.create_voice_clone_prompt(ref_audio=str(out/'design-71.wav'),ref_text=ref,x_vector_only_mode=False)
 script=json.loads((base/'script.json').read_text('utf8'))
 task=[s for s in script if s['voice'] and s['id']!='question' and (s['id'] in sys.argv[1:] or (len(sys.argv)==1 and not (out/(s['id']+'.wav')).exists()))]
 batch=int(os.environ.get('SU_BATCH','4'))
 for i in range(0,len(task),batch):
  group=task[i:i+batch]
  t=time.time();seed(int(os.environ.get('SU_TAKE','139'))+i)
  print('Generating',[s['id'] for s in group],flush=True)
  wav,sr=model.generate_voice_clone(text=[s['voice'] for s in group],language='Chinese',voice_clone_prompt=voice,max_new_tokens=240)
  for s,w in zip(group,wav):
   sf.write(out/(s['id']+'.wav'),w,sr)
   print(s['id'],len(w)/sr,round(time.time()-t,1),flush=True)

