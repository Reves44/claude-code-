import numpy as np,soundfile as sf,json
from scipy.signal import butter,sosfilt
sr=44100;v,_=sf.read('v2/nb21.voc.wav');b,_=sf.read('v2/nb21.ins.wav')
for s in range(0,24):print(s,*(round(20*np.log10(x[s*sr:(s+1)*sr].std()+1e-6)) for x in(v,b)),end=' | ')
n=int(25.3*sr);END=22.05;BAR=4*60/90
V=np.zeros((n,2));m=min(n,len(v));V[:m]=v[:m];B=np.zeros((n,2));m=min(n,len(b));B[:m]=b[:m]
# instrumental carries the end card: same beat position, 4 bars earlier
src=b[int((END-4*BAR)*sr):int((25.3-4*BAR)*sr)];i0=int(END*sr);x=int(.06*sr);f=np.linspace(0,1,x)[:,None]
B[i0:]=src[:n-i0]*1.0;B[i0:i0+x]=B[i0:i0+x]*f+b[i0:i0+x]*(1-f)
e=np.ones(n);e[int(21.95*sr):int(22.2*sr)]=np.linspace(1,0,int(22.2*sr)-int(21.95*sr));e[int(22.2*sr):]=0;V*=e[:,None]
t=np.arange(n)/sr;r=np.random.default_rng(1);X=np.zeros(n)
def add(s,a):i=int(s*sr);a=a[:n-i];X[i:i+len(a)]+=a
def boom(d=1.1,g=.5):
    q=np.arange(int(d*sr))/sr;return g*np.sin(2*np.pi*(38*q+22*(1-np.exp(-q*9))))*np.exp(-q*4)
def whoosh(d=.34,g=.10):
    q=np.linspace(0,1,int(d*sr));z=sosfilt(butter(2,[500,5000],'band',fs=sr,output='sos'),r.standard_normal(len(q)));return g*z*np.sin(np.pi*q**1.6)**2
def tick(g=.10):
    q=np.arange(int(.03*sr))/sr;return g*np.sin(2*np.pi*2300*q)*np.exp(-q*160)
A=[a[1]-.045 for a in json.load(open('v2/nb21.al.json'))]
for s in(A[24],END):add(s,boom())
for s in(A[24]-.25,A[26]-.2,A[35]-.2,A[39]-.2,END-.28):add(s,whoosh())
for k in range(9):add(A[28]+k*1.6/24,tick())       # grid cells ticking over
M=V*1.12+B*.95+X[:,None];fd=int(.9*sr);M[-fd:]*=np.linspace(1,0,fd)[:,None]**1.5
M/=abs(M).max()/.95;sf.write('v2/mix.wav',M,sr)
