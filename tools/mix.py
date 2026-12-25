"""Format and trim existing Sound audio. Requires WAV source library; never generates new audio."""
import numpy as np
from pathlib import Path
import os,subprocess,tempfile,sys
from scipy.io import wavfile
src=Path(os.getenv('SOUND_SOURCE','/workspace/art/audio'))
fin=src/'final'
out=Path('public/audio')
fin.mkdir(exist_ok=True);out.mkdir(exist_ok=True,parents=True)
# in, out, tail-to-head crossfade, stereo
edits={
'drive': (0,63,0,True),'pursuit':(0,48,1.2,True),'city':(.06,21.6,1.8,True),
'electric':(.33,7.39,1.4,False),'motor':(.21,9.6,.56,False),
'foot':(.43,1.00,0,False),'tire':(1.065,2.865,.24,False),
'horn':(0,.85,0,False),'impact':(.00,1.36,0,False),
'door':(.32,1.92,0,False),'relay':(.48,3.04,0,False),
'cabin':(0,14,.92,True),'busbell':(.208,2.058,0,True),'passcard':(0,.71,0,True),
'sidewalk':(.155,76.155,0,True),
'wings':(.342,4.342,0,True),'storefront':(.043,4.043,0,True),
'cyclebell':(.021,4.021,0,True),'cup':(.152,3.391,0,True),'morning':(.047,13.047,1.533,True)}
for name,(s,e,f,stereo) in edits.items():
 if len(sys.argv)>1 and name not in sys.argv[1:]:continue
 rate,w=wavfile.read(src/f'{name}.wav')
 assert w.dtype==np.int16
 w=w.astype('f')/32768
 if w.ndim>1 and not stereo:w=w.mean(1)
 clip=w[round(s*rate):round(e*rate)].copy()
 if name=='busbell':
  # The mechanical press and the actual ringing notice have separate takes.
  r,ring=wavfile.read(src/'request.wav')
  assert r==rate and ring.dtype==np.int16
  clip*=.61
  clip+=ring[:len(clip)].astype('f')/32768
 if f:
  n=round(f*rate)
  mix=np.linspace(0,1,n,dtype='f').reshape((-1,1) if clip.ndim>1 else (-1,))
  clip[-n:]=clip[:n]*np.sqrt(mix)+clip[-n:]*np.sqrt(1-mix)
  clip=clip[n:]
 else:
  fadein=round(rate*.002);fadeout=round(rate*.038)
  clip[:fadein]*=np.linspace(0,1,fadein).reshape((-1,1) if clip.ndim>1 else (-1,))
  clip[-fadeout:]*=np.linspace(1,0,fadeout).reshape((-1,1) if clip.ndim>1 else (-1,))
 if name in ('wings','storefront','cyclebell','cup','morning'):
  # Preserve each take's dynamics while matching field recorder gain.
  clip*=min(.086/np.sqrt(np.mean(clip**2)),.91/np.max(abs(clip)))
  if name in ('wings','storefront','cyclebell'):assert len(clip)==4*rate
 else:clip*=min(5,.93/np.max(abs(clip)))
 dst=fin/(name+'.wav')
 wavfile.write(dst,rate,np.round(clip*32767).astype('<i2'))
 def db(x):return round(20*np.log10(max(x,1e-10)),2)
 with tempfile.TemporaryDirectory() as tmp:
  mp3=Path(tmp)/(name+'.mp3')
  subprocess.run(['ffmpeg','-v','error','-n','-i',str(dst),'-codec:a','libmp3lame','-q:a','2',str(mp3)],check=True)
  check=subprocess.check_output(['ffmpeg','-v','error','-i',str(mp3),'-f','s16le','-ac','1','-'])
  assert abs(len(check)/2-len(clip))<rate*.06
  (out/mp3.name).write_bytes(mp3.read_bytes())
  print(name,len(clip)/rate,'peak rms',db(np.max(abs(clip))),db(np.sqrt((clip**2).mean())),mp3.stat().st_size)

