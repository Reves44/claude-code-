# forced alignment of known lyrics on a vocal track -> word start/end
import sys,torch,torchaudio,json,subprocess,numpy as np
from torchaudio.functional import forced_align,merge_tokens
f,out=sys.argv[1:3];L=(sys.argv[3]+' '+sys.argv[3]).upper().split()
B=torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H;m=B.get_model().eval();lab=B.get_labels()
a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
with torch.inference_mode(): e=torch.log_softmax(m(torch.from_numpy(a)[None])[0],-1)
t=[];own=[]
for i,w in enumerate(L):
    for c in w+'|':t.append(lab.index(c));own.append(i if c!='|' else -1)
al,s=forced_align(e,torch.tensor([t]),blank=0);sp=merge_tokens(al[0],s[0].exp());r=len(a)/16000/e.shape[1];W={}
for q,i in zip(sp,own):
    if i<0:continue
    W.setdefault(i,[q.start*r,q.end*r,[]]);W[i][1]=q.end*r;W[i][2].append(float(q.score))
o=[(L[i].lower(),round(W[i][0],3),round(W[i][1],3),round(float(np.mean(W[i][2])),2)) for i in sorted(W)]
json.dump(o,open(out,'w'));print(f,round(float(np.mean([x[3] for x in o])),3),' '.join(f'{a}@{b}' for a,b,c,d in o))
