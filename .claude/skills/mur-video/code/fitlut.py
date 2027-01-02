import cv2,numpy as np
from scipy.ndimage import gaussian_filter
c=cv2.VideoCapture('ref2/ref.mp4');F=[];n=0
while 1:
    ok,f=c.read()
    if not ok:break
    if n>=int(9.0*60) and n%12==0:F.append(f)
    n+=1
print(n,len(F),F[0].shape)
A=F[0].astype(float).mean((1,2));rows=np.where(A>12)[0];print('rows',rows[0],rows[-1])
# panel tops: find by row energy
on=A>18;e=np.flatnonzero(np.diff(on.astype(int)));print(e)
best=None
t0=288;h=600
g=[cv2.cvtColor(f,cv2.COLOR_BGR2GRAY) for f in F]
tpl=cv2.Canny(g[0][330:800,60:1020],60,150)
r=cv2.matchTemplate(cv2.Canny(g[0][900:],60,150),tpl,cv2.TM_CCOEFF_NORMED);_,v,_,l=cv2.minMaxLoc(r);dy=900+l[1]-330;dx=l[0]-60;print('offset',dy,dx,round(v,3))
X=[];Y=[]
for f in F:
    a=cv2.GaussianBlur(f[330:800,60:1020],(0,0),2)[::3,::3];b=cv2.GaussianBlur(f[330+dy:800+dy,60+dx:1020+dx],(0,0),2)[::3,::3]
    X.append(b.reshape(-1,3)[:,::-1]/255);Y.append(a.reshape(-1,3)[:,::-1]/255)
X=np.concatenate(X);Y=np.concatenate(Y)
for lo,hi in((0,.1),(.1,.2),(.2,.35),(.35,.5),(.5,.7),(.7,1)):
    m=X.mean(1);k=(m>=lo)&(m<hi);print(lo,hi,k.sum(),(X[k].mean(0)*255).round(),'->',(Y[k].mean(0)*255).round())
# ridge fit of quadratic+cubic features, for smooth extrapolation
def P(x):
    r,g,b=x.T;m=x.mean(1)
    return np.stack([np.ones_like(r),r,g,b,r*r,g*g,b*b,r*g,g*b,r*b,m**3],1)
p=P(X);W=np.linalg.solve(p.T@p+len(p)*1e-4*np.eye(p.shape[1]),p.T@Y)
print('err',abs(p@W-Y).mean()*255, 'baseline',abs(X-Y).mean()*255)
N=33;v=np.linspace(0,1,N);B,G,R=np.meshgrid(v,v,v,indexing='ij');L=np.clip(P(np.stack([R,G,B],-1).reshape(-1,3))@W,0,1)
open('v2/gym_teal.cube','w').write(f'TITLE "MUR gym teal"\nLUT_3D_SIZE {N}\n'+'\n'.join('%.5f %.5f %.5f'%tuple(q) for q in L)+'\n')
