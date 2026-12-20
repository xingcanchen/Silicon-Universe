"""Analyze both finished movies on every frame, plus audio peaks and subtitle timing."""
from pathlib import Path
import numpy as np
import json,re,subprocess as sp,itertools,sys
out=Path("evidence/film/timeline-qc.json")
data={}
for key in ['Demo','60s']:
 f='media/Silicon-Universe-'+key+'.mp4'
 rec=json.loads(Path('evidence/film/'+('demo' if key=='Demo' else 'trailer')+'.json').read_text('utf8'))
 frames=rec['frames']
 cmd=['ffmpeg','-v','error','-threads','4','-i',f,'-an','-vf','scale=192:108:flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-']
 stream=sp.Popen(cmd,stdout=sp.PIPE)
 prev=None
 maxima=[];luma=[];difference=[]
 for i in range(frames):
  block=stream.stdout.read(192*108)
  assert len(block)==192*108,i
  frame=np.frombuffer(block,np.uint8).astype(np.int16)
  maxima.append(int(frame.max()))
  luma.append(float(frame.mean()))
  if prev is not None:difference.append(float(np.mean(abs(frame-prev))))
  prev=frame
 assert stream.stdout.read(1)==b'' and stream.wait()==0
 def longest(mask):
  runs=[];j=0
  for k,items in itertools.groupby(mask):
   n=sum(1 for _ in items)
   if k:runs.append((n,j))
   j+=n
  n,first=max(runs,default=(0,0));return dict(frames=n,atSecond=round(first/60,3))
 meter=sp.run(['ffmpeg','-v','info','-i',f,'-vn','-filter:a','ebur128=peak=true:framelog=verbose','-f','null','-'],stdout=sp.DEVNULL,stderr=sp.PIPE,check=True).stderr.decode('utf8','replace').split('Summary:')[-1]
 def read(k):
  return float(re.search(k+r'\s*([-0-9.]+)',meter)[1])
 item=dict(frames=frames,LUFS=read('I:'),peak_dBTP=read('Peak:'),range_LU=read('LRA:'),darkestMean8=round(min(luma),2),brightestMean8=round(max(luma),2),blackRun=longest(np.array(maxima)<9),exactRepeatedRun=longest(np.array(difference)==0),stillRun=longest(np.array(difference)<.025))
 if key=='Demo':
  stamps=[]
  for code in ['zh','en']:
   srt=Path('media/Silicon-Universe-Demo.'+code+'.srt').read_text('utf-8-sig')
   tc=re.findall(r'(\d\d):(\d\d):(\d\d),(\d\d\d)',srt)
   times=[3600000*int(h)+60000*int(m)+1000*int(s)+int(ms) for h,m,s,ms in tc]
   assert times and times==sorted(times) and len(times)%2==0 and times[-1]<=1000*rec['duration']+1
   assert all(e>s for s,e in zip(times[::2],times[1::2]))
   stamps.append(times)
  assert stamps[0]==stamps[1];item['bilingualCues']=len(stamps[0])//2
 data[key]=item;out.write_text(json.dumps(data,indent=2),'utf8');print(key,item,flush=True)

