import sys,os;sys.path.insert(0,'v2')
from eng import *
GOLD=cube('v2/black_gold.cube')
COL=dict(w=(.90,.95,1.),r=(1.,.66,.55),o=(1.,.80,.56),b=(.66,.80,1.),d=(1.,.86,.64),t=(.80,.93,1.),g=(1.,.84,.55),W=(.97,.97,.96))
@functools.lru_cache(40)
def still(n):
    im=Image.open(f'v2/im/{n}.png').convert('RGB');s=max(W/im.width,H/im.height);im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    l,t=(im.width-W)//2,(im.height-H)//2;box=(l,t,l+W,t+H)
    x=np.asarray(im.crop(box),np.float32)/255;mp=f'v2/im/{n}.mask.png';m=None
    if os.path.exists(mp):m=np.asarray(Image.open(mp).convert('L').resize(im.size,Image.LANCZOS).crop(box),np.float32)/255;m=cv2.GaussianBlur(m,(0,0),1.1)
    x=x+.35*(x-cv2.GaussianBlur(x,(0,0),1.6))
    if n.startswith('roof'):x=np.clip(x,0,1)**1.55*np.array([1.06,.98,.90],np.float32)
    if n.startswith('hill'):x=x.mean(2,keepdims=True)*.38+x*.62;x=x*np.array([1.06,.97,.98],np.float32)
    return np.clip(x,0,1),m
_h=np.random.default_rng(3)
def haze():
    o=0
    for s in(5,11,23):o=o+cv2.resize(_h.standard_normal((s*2,s)).astype(np.float32),(W*2,H*2),interpolation=cv2.INTER_CUBIC)/ (s**.5)
    return (o-o.min())/(o.max()-o.min())
HZ=haze()
BR=np.clip(1.05-.42*np.sqrt(((xx-W/2)/(W*.55))**2+((yy-H*.36)/(H*.30))**2),.5,1)
def spot(n,i,dur,lines,cy,col,k,rng,z0=1.0,z1=1.05,hz=.5,fl=1.0,op=.93,behind=True,sat=1.0):
    """i frame index in shot; dur frames; k reveal 0..1"""
    x,m=still(n);p=i/max(dur,1);z=z0+(z1-z0)*p
    x=zoom(x,z,cy=.72);mm=zoom(m,z,cy=.72) if m is not None and behind else None
    ox=int(60+i*3.1);h=HZ[:H,ox:ox+W];x=x*(1+hz*(h-.5)[...,None]*1.3)
    x=x*fl
    if lines:x=puttext(x,zoom(text(lines,cy),1+.025*p,cy=cy/H),k,COL[col],mm,bright=BR,op=op)
    return finish(x,rng,vig=.25,hal=.30,grain=.016)
def big(t,width=985,mx=620):s=fit(t,'InterTight',width,mx);return((t,'InterTight',s,0,0,-.055),)
def save(x,p):Image.fromarray((x*255).astype(np.uint8)).save(p)
