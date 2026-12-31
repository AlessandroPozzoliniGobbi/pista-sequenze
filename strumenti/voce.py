import json,sys,numpy as np,subprocess
from piper import PiperVoice,SynthesisConfig
v=PiperVoice.load(sys.argv[1])
C=lambda l:SynthesisConfig(length_scale=l,noise_scale=.4,noise_w_scale=.5)
class A: pass
def gen(x):
    a=A(); p=[]
    n,r=x.split('. ',1)
    for t,l in ((n+'.',1.35),(r,1.12)):
      for q in v.synthesize(t,C(l)): p+=[q.audio_float_array,np.zeros(5000,dtype=np.float32)]
    a.samples=np.concatenate(p); a.sample_rate=22050; return a
frasi=json.load(open('frasi.json')); out=bytearray(); idx={}
for k,x in frasi.items():
    a=gen(x); s=np.array(a.samples,dtype=np.float32)
    n=np.where(abs(s)>.004)[0]; s=s[max(0,n[0]-1500):n[-1]+2500]; s=s/abs(s).max()*.9
    m=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(a.sample_rate),'-ac','1','-i','-','-af','loudnorm=I=-15:TP=-1','-ar','22050','-b:a','32k','-write_xing','0','-id3v2_version','0','-f','mp3','-'],input=s.astype(np.float32).tobytes(),stdout=subprocess.PIPE,check=True).stdout
    idx[k]=[len(out),len(m)]; out+=m
open('voce.mp3','wb').write(out); json.dump(idx,open('voce.json','w'),separators=(',',':')); print(len(idx),len(out))
