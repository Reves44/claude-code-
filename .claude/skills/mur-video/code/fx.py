"""Five viral effects + transitions, learned from simon__saad. Frames are float RGB HxWx3 in 0..1, 24 fps."""
import sys;sys.path.insert(0,'v2')
from scene import *
CREAM=np.array([1,.985,.96],np.float32);ORANGE=np.array([.957,.416,.102],np.float32)
def silhouette(x,m):                     # 1-2 frames right before a cut
    return x*(1-m[...,None])+CREAM*m[...,None]
def cells(n,m):                          # cell rectangles
    return [(H*r//n,H*(r+1)//n,W*c//m,W*(c+1)//m) for r in range(n) for c in range(m)]
def grid_reveal(base,clips,i,order,step=1.5,center=None,line=4):
    """3x3. Base frame is split by black lines; cells flip to new clips one by one, each with a 1-frame white flash."""
    o=base.copy()
    for k,ci in enumerate(order):
        y0,y1,x0,x1=cells(3,3)[ci];t=i-k*step
        if t<0:continue
        if t<1:o[y0:y1,x0:x1]=CREAM
        else:o[y0:y1,x0:x1]=cv2.resize(clips[ci],(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)
    for y0,y1,x0,x1 in cells(3,3):o[y0:y0+line]=0;o[:,x0:x0+line]=0
    return o
def glow(obj,m,bg,i,tint=ORANGE,cx=None):
    """Cut-out object with a hot halo over a blurred backdrop. Starts black-and-white on a tinted backdrop, snaps to color."""
    b=blur(bg,26);l=b.mean(2,keepdims=True)
    k=np.clip(1-(i-2)/5,0,1);tinted=l**.9*1.15*tint+.04*tint;b=b*.55*(1-k)+tinted*k
    h1,h2,h3=blur(m,10),blur(m,34),blur(m,95)
    up=np.clip((H*.50-yy)/(H*.4),0,1)[...,None]
    warm=np.array([1,.55,.18],np.float32);cool=np.array([.35,.7,1],np.float32);edge=warm*(1-up)+cool*up
    f=1.25 if i<1 else 1.0
    x=b+(h3[...,None]*edge*.75+h2[...,None]*(edge*.5+.5)*.9+h1[...,None]*.55)*f
    o=obj if i>=6 else obj.mean(2,keepdims=True)*np.ones(3,np.float32)
    if i<1:o=np.ones_like(o)*CREAM
    return np.clip(x*(1-m[...,None])+o*m[...,None],0,1.2)
def bgswap(obj,m,bgs,i,hold=2,grow=.06,n=24,cx=.5,cy=.6):
    """Object stays put and slowly grows while the background changes every 2 frames."""
    z=1+grow*i/n;b=bgs[(i//hold)%len(bgs)];mm=zoom(m,z,cx,cy)[...,None];return b*(1-.45*blur(mm[...,0],30)[...,None]*(1-mm))*(1-mm)+zoom(obj,z,cx,cy)*mm
def vhs(x,rng,i=0):
    """Retro tape: faded purple blacks, cream highlights, soft detail, color bleed, faint scan lines."""
    x=blur(x,3.0)*.75+x*.25;l=x.mean(2,keepdims=True)
    c=x-l;c=cv2.GaussianBlur(c,(0,0),sigmaX=14,sigmaY=2);c=np.roll(c,7,1)
    x=l**.92+c*.9
    x=np.array([.085,.062,.10],np.float32)+x*np.array([.90,.86,.74],np.float32)
    x=x*(1-.055*((yy.astype(int)//3)%2))[...,None]
    jit=(rng.standard_normal(H)*.9).astype(np.float32);M=np.stack([xx+jit[:,None],yy],-1);x=cv2.remap(x,M,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    y=int((i*37)%H);x[y:y+5]=np.clip(x[y:y+5]+.10,0,1)
    return x
def t_grid(a,b,i,seed=5,n=5,m=3,per=3):   # ~6 frames: white squares hop around, leaving the new shot behind
    r=np.random.default_rng(seed).permutation(n*m);o=a.copy();C=cells(n,m)
    for k,ci in enumerate(r):
        y0,y1,x0,x1=C[ci];s=k//per
        if s<i:o[y0:y1,x0:x1]=b[y0:y1,x0:x1]
        elif s==i:o[y0:y1,x0:x1]=CREAM
    return o
def t_flash(b,i):                         # 4 frames, over-exposed then settling
    k=[.75,.45,.2,.08][min(i,3)];return np.clip(b*(1+1.2*k)+k*.55,0,1)
def t_whip(x,amt):                        # directional smear, amt in px
    k=max(3,int(amt)|1);return cv2.blur(x,(k,1)) if amt>3 else x
def t_glitch(x,i,seed=1):                 # 3-4 frames of pixel smear + color split
    r=np.random.default_rng(seed*100+i);s=r.standard_normal((48,27)).astype(np.float32);d=cv2.resize(s,(W,H),interpolation=cv2.INTER_NEAREST)
    a=[30,90,70,25][min(i,3)];o=np.empty_like(x)
    for c,e in enumerate((1.0,.45,-.35)):
        M=np.stack([xx+d*a*e,yy+np.round(d)*a*.12],-1).astype(np.float32);o[...,c]=cv2.remap(x[...,c],M,None,cv2.INTER_NEAREST,borderMode=cv2.BORDER_REFLECT)
    return o
