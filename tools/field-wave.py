"""Make mobile recorder waveforms from the actual shipped effects."""
import json, subprocess
from pathlib import Path
import numpy as np
signals=[]
for k in ('wings','storefront','cyclebell'):
    raw=subprocess.check_output(['ffmpeg','-v','error','-i','public/audio/'+k+'.mp3','-ac','1','-ar','24000','-f','f32le','-'])
    data=np.frombuffer(raw,'<f4')
    assert abs(len(data)/24000-4)<.05
    frames=np.array_split(data,96)
    peaks=np.array([np.sqrt(np.mean(frame**2)) for frame in frames])
    signals.append([round(100*n) for n in (peaks/peaks.max())**.49])
Path('src/ui/takes.json').write_text(json.dumps(signals,separators=(',',':'))+'\n')
