"""usage: cut.py            render all shots then join;  cut.py 3 7   re-render just those"""
import sys,json,os;sys.path.insert(0,'v2')
from phone import *
from fx import *
from multiprocessing import Pool
cv2.setNumThreads(1)
LOGO='logo_t.png'
def clip(p,t,dur,speed=1,L=GOLD,g=.9,gain=1,crop=None,mix=1.0,cl=.25):
    """exposure -> LUT -> clarity/sharpness, one frame at a time"""
    a=rd(f'media/{p}.mp4',t,dur,speed,crop)
    def f(i):
        x=a[min(i,len(a)-1)]
        if gain>1.5:x=cv2.bilateralFilter(x,7,20,7)
        x=np.clip(x.astype(np.float32)/255*gain,0,1)**g;y=lut(x,L);return detail(y*mix+x*(1-mix),cl,.5)
    return f
def rngof(k,i):return np.random.default_rng(k*1000+i)
def lab(x,k=1):return x
def small(t):return((t,'InterTight',170,0,0,-.06),)
def S_spot(n,w,col,cy=1150,mx=600,**kw):
    def f(k,i,d):return spot(n,i,d,big(w,mx=mx) if isinstance(w,str) else w,cy,col,min(1,(i+1)/5),rngof(k,i),**kw)
    return f
SHOTS=[]  # filled by plan.py
def render(k):
    t0,t1,f=SHOTS[k];n0,n1=round(t0*FPS),round(t1*FPS);d=n1-n0
    o=f'v2/seg/{k:02d}.mp4';p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-preset','medium','-crf','14','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',o],stdin=subprocess.PIPE)
    for i in range(d):
        r=rngof(k,i+500);y=np.clip(f(k,i,d),0,1)*255+r.random((H,W,1),dtype=np.float32)   # dither: no banding in dark gradients
        p.stdin.write(np.clip(y,0,255).astype(np.uint8).tobytes())
    p.stdin.close();p.wait();return k,d
