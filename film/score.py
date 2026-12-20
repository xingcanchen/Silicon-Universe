"""Assemble native 60 fps cues, SRTs and a new stereo electronic score. Offline."""
from pathlib import Path
import json, math,sys,hashlib
import soundfile as sf
import numpy as np
from scipy import signal
from scipy.ndimage import gaussian_filter1d
d=Path(__file__).resolve().parent
media=d.parent/'media';pub=d/'public';src=d/'src'
for p in [media,pub]:p.mkdir(exist_ok=True)
script=json.loads((d/'script.json').read_text('utf8'))
fps=60;sr=48000;step=sr//fps
def framecount(name):
 if name=='end':return 330
 r=(d/'sound'/(name+'.wav')).stat().st_size/48000
 return math.ceil((max(7,min(r,13))+.72)*60)
def stamp(t):
 t=round(t*1000/60)
 return '%02i:%02i:%02i,%03i'%(t//3600000,t//60000%60,t//1000%60,t%1000)
def captions(s,dur,snd):
 # Low-energy boundaries near the end of each spoken group. Never shift audio.
 lengths=[max(1,len(x.strip('，。？！、'))) for x in s['zh']]
 energy=np.abs(snd[:len(snd)//step*step].reshape((-1,step))).mean(1)
 energy=gaussian_filter1d(energy,1.25);energy/=energy.mean()+1e-8
 speech=np.nonzero(energy>.17)[0]
 offset=18
 bounds=[max(4,int(speech[0])+offset-5)]
 for k in range(1,len(lengths)):
  expected=round(speech[0]+(speech[-1]-speech[0])*sum(lengths[:k])/sum(lengths))
  radius=min(43,int(len(energy)*.123))
  choices=range(max(expected-radius,bounds[-1]-offset+48),min(len(energy)-40,expected+radius))
  loc=min(choices,key=lambda j:energy[j]+.14*((j-expected)/radius)**2)
  bounds.append(loc+offset)
 bounds.append(min(int(speech[-1])+offset+14,dur-3))
 return [dict(text=zh,en=en,start=start,end=end) for zh,en,start,end in zip(s['zh'],s['en'],bounds,bounds[1:])]
demo=[];lines={k:[] for k in ['zh','en']};t=0
narration={}
for s in script:
 name=s['id'];dur=framecount(name);cues=[]
 if s['voice']:
  x,rate=sf.read(d/'sound'/(name+'.wav'),dtype='float32')
  assert rate==24000 and x.ndim==1
  x=signal.resample_poly(x,2,1);x=signal.sosfilt(signal.butter(2,78,fs=sr,btype='highpass',output='sos'),x)
  x*=.116/np.sqrt(np.mean(x*x))
  x=.84*np.tanh(x/.84)
  n=min(1050,len(x)//4);x[:n]*=np.linspace(0,1,n);x[-n:]*=np.linspace(1,0,n)
  cues=captions(s,dur,x);narration[t+18]=x
  for ix,c in enumerate(cues):
   for k in ['zh','en']:
    lines[k].append(str(len(lines[k])+1)+'\n'+stamp(t+c['start'])+' --> '+stamp(t+c['end'])+'\n'+c['text' if k=='zh' else k]+'\n')
 demo.append(dict(name=name,at=t,dur=dur,cues=cues))
 t+=dur
print('Demo',t,t/60)
assert 180*60<=t<=300*60
for k,v in lines.items():
 (media/('Silicon-Universe-Demo.'+k+'.srt')).write_text('\n'.join(v),encoding='utf-8-sig')
trailer=[];t=0
for name,seconds,start,tag in [
 ('question',4,0,None),('home',3.5,.05,None),('lattice',3.5,.09,'Four bonds.'),('junction',3.5,.53,None),
 ('mos',3.5,.23,None),('gates',2.5,.617,'One switch.'),('xor',2.5,.21,None),('cell',3,.12,'Many paths.'),
 ('alu',2,.64,None),('cpu',3,.35,None),('cache',2.5,.55,None),('bento',2.5,0,None),
 ('silicon',3,.09,'Inside the die.'),('city',2.5,.33,None),('route',2,.22,None),('fabricate',2.5,.53,None),
 ('pack',1.5,.3,None),('bit',1.75,.48,None),('switch',1.75,.46,None),('result',3,.105,None),('end',6,0,None)]:
 dur=round(60*seconds)
 length=540 if name=='silicon' else 617 if name in ['city','pack'] else framecount(name)
 cut=min(int(length*start),length-dur-1)
 trailer.append(dict(name=name,at=t,dur=dur,fromFrame=max(0,cut),tag=tag,cues=[]));t+=dur
assert t==3600
(src/'timeline.json').write_text(json.dumps({'demo':demo,'trailer':trailer},ensure_ascii=False,indent=1),'utf8')
def score(plan,short):
 length=(plan[-1]['at']+plan[-1]['dur'])*step
 sec=length/sr
 rng=np.random.default_rng(119 if short else 711)
 track=np.zeros((length,2),np.float32)
 def add(t,y,amp,pan=0,send=0):
  for delay,g,b in [(0,1,pan),(.196,send,-pan),(.417,send*.57,pan*.6),(.796,send*.23,-pan*.73)]:
   if not g:continue
   i=int((t+delay)*sr);n=min(len(y),length-i)
   if n>0 and i>=0:track[i:i+n]+=y[:n,None]*(amp*g)*np.sqrt(np.array([[1-b,1+b]],dtype='f'))
 def tone(t,midi,dur,amp,pan=0,kind='bell'):
  f=440*2**((midi-69)/12);x=np.arange(int(dur*sr))/sr;a=x*2*np.pi*f
  if kind=='pad':
   v=(np.sin(a)+.57*np.sin(a*1.003+.75)+.25*np.sin(2.001*a))*np.sin(x/dur*np.pi)**1.58
  elif kind=='bass':
   v=(np.sin(a)+.205*np.sin(2*a)+.08*np.sin(3*a))*(1-np.exp(-x*28))*np.maximum(0,1-x/dur)**.84
  elif kind=='kick':
   v=np.sin(2*np.pi*(49*x+2.5*(1-np.exp(-x*41))))*(1-np.exp(-x*500))*np.exp(-11*x)
  else:
   v=(np.sin(a+.48*np.sin(a*2.006)*np.exp(-x*5))+.21*np.sin(2.003*a)*np.exp(-x*4)+.072*np.sin(3.96*a)*np.exp(-x*7))
   v*=np.exp(-5*x/dur)*(1-np.exp(-x*160))
  v[-500:]*=np.linspace(1,0,500)
  add(t,v,amp,pan,.27 if kind=='bell' else 0)
 def sweep(t,span,amp,pan):
  x=np.linspace(0,1,int(sr*span));n=rng.normal(0,1,len(x))
  z=signal.sosfilt(signal.butter(2,[420,3200],btype='bandpass',fs=sr,output='sos'),n)
  add(t,z*(x**2.24)*(1-np.exp(-(1-x)*45)),amp,pan,.16)
 beat=.5 if short else 60/84
 chords=[(38,[57,64,66,69]),(33,[57,61,64,71]),(35,[54,61,62,69]),(31,[55,57,62,66]),
         (38,[54,57,64,69]),(40,[55,59,62,66]),(35,[54,59,61,69]),(31,[55,62,66,69])]
 for i in range(math.ceil(sec/beat/8)):
  t=i*beat*8
  if t>=sec-3:break
  bass,chord=chords[i%len(chords)]
  state=t/sec;active=.1<state<.9 and not .57<state<.64
  for j,n in enumerate(chord):tone(t+.025*j,n,beat*11,.062,(j-1.5)*.36,'pad')
  for h in [0,4]:
   tone(t+h*beat,bass,beat*3.93,.215 if active else .135,0,'bass')
  motif=[0,1,3,2,0,3,1,2] if i%2==0 else [1,2,3,2,0,1,2,0]
  for j in range(8):
   at=t+j*beat
   if at>sec-3.6:break
   if j in [0,3,6] or active and (j%2==0 or short):
    tone(at,chord[motif[j]]+(12 if j in [0,3,6] else 0),beat*(4 if j==0 else 2.7),.105 if j in [0,3,6] else .056,.48*math.cos(i+j*2.53))
   if active:
    if j%2==0 or short:tone(at,36,.6,.20 if short else .13,kind='kick')
    h=np.arange(sr//9)/sr
    tick=signal.sosfilt(signal.butter(1,6800,btype='highpass',fs=sr,output='sos'),rng.normal(0,1,len(h)))*np.exp(-h*54)
    add(at+.5*beat,tick,.034 if short else .022,.33*(-1)**j)
 for i,s in enumerate(plan[1:]):
  t=s['at']/60
  if short and i%3==0 or s['name'] in ['home','silicon','result','end','assembly','cpu','switch']:
   sweep(t-.72,.74,.082,(-1)**i*.37)
   tone(t,38,.8,.205,kind='kick')
  if s['name']=='result':tone(t+(1.25 if short else 2.36),81,2.2,.20,.1)
 for j,n in enumerate([38,57,62,66,76]):tone(sec-5.05+.132*j,n,4.9,.145,.22*(j-2))
 track[:sr//5]*=np.linspace(0,1,sr//5)[:,None]
 track[-2*sr:]*=np.linspace(1,0,2*sr)[:,None]
 if not short:
  voice=np.zeros(length,dtype=np.float32)
  for i,y in narration.items():voice[step*i:step*i+len(y)]=y
  gate=gaussian_filter1d((np.abs(voice.reshape((-1,step))).mean(1)>.009).astype(float),9)
  track*=np.repeat(.22-.111*gate,step)[:,None]
  track+=voice[:,None]*1.26
 else:track*=.62
 track=.887*np.tanh(track/.887)
 target=pub/('trailer.wav' if short else 'demo.wav')
 sf.write(target,track,sr,subtype='PCM_24')
 print(target.name,sec,round(20*np.log10(np.max(np.abs(track))),2),round(10*np.log10(np.mean(track**2)),2))
if '--timing' not in sys.argv:
 score(trailer,True);score(demo,False)
 locked=[d/'script.json',src/'timeline.json',*sorted((d/'sound').glob('*.wav')),*sorted(pub.glob('*.wav')),*sorted(media.glob('*.srt'))]
 (d/'sound.sha256').write_text(''.join(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.relative_to(d.parent).as_posix()+'\n' for f in locked),'utf8')

