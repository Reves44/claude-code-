import sys,numpy as np,subprocess,json
from faster_whisper import WhisperModel
def dec(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
m=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=3)
for f in sys.argv[1:]:
    s,_=m.transcribe(dec(f),beam_size=5,condition_on_previous_text=False,word_timestamps=True)
    w=[(x.word.strip(),round(float(x.start),2),round(float(x.end),2)) for y in s for x in y.words]
    json.dump(w,open(f[:-4]+'.json','w'));print('##',f,' '.join(f'{a}@{b}' for a,b,c in w),flush=True)
