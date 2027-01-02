import cv2,numpy as np,subprocess,functools
from PIL import Image,ImageDraw,ImageFont
W,H,FPS=1080,1920,24
def font(n,s,w=None):
    f=ImageFont.truetype(f'fonts/{n}.ttf',s)
    return f
def rd(p,t0,dur,speed=1.0,crop=None,eq=''):
    """decode clip -> float RGB frames W x H"""
    n=int(round(dur*FPS))+1
    vf=(eq+',' if eq else '')+(f'crop={crop},' if crop else '')+f'setpts=(PTS-STARTPTS)/{speed},fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}'
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(t0),'-i',p,'-vf',vf,'-frames:v',str(n),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    a=np.frombuffer(r,np.uint8);return a[:len(a)//(W*H*3)*W*H*3].reshape(-1,H,W,3)
def cube(p):
    v=[list(map(float,l.split())) for l in open(p) if l[:1].isdigit() or l[:1]=='-'];N=round(len(v)**(1/3));return np.array(v,np.float32).reshape(N,N,N,3)
TEAL=cube('v2/gym_teal.cube')
def lut(x,L):
    from scipy.ndimage import map_coordinates
    N=L.shape[0];q=(np.clip(x,0,1)*255).astype(np.int32)
    k=(q>>2);key=(k[...,2]<<12)|(k[...,1]<<6)|k[...,0]
    return _tab(id(L),L)[key] if False else _tri(x,L)
def _tri(x,L):
    N=L.shape[0];p=np.clip(x,0,1)*(N-1);i=np.minimum(p.astype(np.int32),N-2);f=(p-i).astype(np.float32);o=0
    for b in(0,1):
        for g in(0,1):
            for r in(0,1):
                w=(f[...,2] if b else 1-f[...,2])*(f[...,1] if g else 1-f[...,1])*(f[...,0] if r else 1-f[...,0])
                o=o+w[...,None]*L[i[...,2]+b,i[...,1]+g,i[...,0]+r]
    return o
def blur(x,s):
    k=max(1,int(s//3));a=cv2.resize(x,(W//k,H//k),interpolation=cv2.INTER_AREA) if k>1 else x
    a=cv2.GaussianBlur(a,(0,0),s/k);return cv2.resize(a,(W,H)) if k>1 else a
def detail(x,clarity=.2,sharp=.5):
    l=x.mean(2,keepdims=True);m=1-np.abs(2*l-1)
    x=x+clarity*1.2*(x-blur(x,32))*m
    return x+sharp*.7*(x-cv2.GaussianBlur(x,(0,0),1.2))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
RAD=np.sqrt(((xx-W/2)/(W*.75))**2+((yy-H/2)/(H*.62))**2)
def finish(x,rng,halo=(1,.45,.2),vig=.35,hal=.35,grain=.022):
    hi=np.clip(x-.62,0,1);x=x+hal*(blur(hi,42)*1.1+blur(hi,10)*np.array(halo,np.float32)*.7)
    x=x*(1-vig*np.clip(RAD-.45,0,1)[...,None]**1.5)
    x=np.where(x>.82,.82+(1-np.exp(-(x-.82)/.16))*.16,x)          # soft shoulder: never clip to white
    g=rng.standard_normal((H//2,W//2)).astype(np.float32);g=cv2.resize(g,(W,H))
    return np.clip(x+(grain*g*(1.1-x.mean(2)))[...,None],0,1)
SUB=8
@functools.lru_cache(64)
def text(lines,cy):
    """lines: ((txt,font,size,dx,dy,track),..) -> alpha HxW centred at cy"""
    im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im)
    for t,fn,s,dx,dy,tr in lines:
        f=font(fn,s);ws=[f.getlength(c) for c in t] if tr else None
        if tr:
            tot=f.getlength(t)+tr*s*(len(t)-1);x=W/2+dx-tot/2
            for i,c in enumerate(t):
                d.text((x+f.getlength(t[:i+1])-f.getlength(c)+tr*s*i,cy+dy),c,font=f,fill=255,anchor='ls')
        else:d.text((W/2+dx,cy+dy),t,font=f,fill=255,anchor='ms')
    return np.asarray(im,np.float32)/255
def fit(t,fn,width,mx,tr=-.055):
    f=font(fn,200);return int(min(mx,width/((f.getlength(t)+tr*200*(len(t)-1))/200)))
def puttext(x,a,k,col,matte=None,glow=.35,bright=None,op=1.0):
    """k = 0..1 reveal: blur-in + fade, like the reference (5 frames)"""
    if k<=0:return x
    if k<1:a=blur(a,1+18*(1-k)**1.5)*(k**.7)
    a=a*op
    if bright is not None:a=a*bright
    g=blur(a,26)*glow
    if matte is not None:a=a*(1-matte);g=g*(1-.6*matte)
    c=np.array(col,np.float32);x=x+g[...,None]*c*(1-x)*.6
    return x*(1-a[...,None])+c*a[...,None]
def zoom(x,z,cx=.5,cy=.6,inter=cv2.INTER_LINEAR):
    M=np.float32([[z,0,W*cx*(1-z)],[0,z,H*cy*(1-z)]]);return cv2.warpAffine(x,M,(W,H),flags=inter,borderMode=cv2.BORDER_REFLECT)
