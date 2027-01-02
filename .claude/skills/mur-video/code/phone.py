import sys;sys.path.insert(0,'v2')
from scene import *
PW,PH=540,912
def stage(col):
    c=np.array(col,np.float32);b=np.zeros((H,W,3),np.float32)+.008*c
    t=np.clip((yy+200)/1900,0,1);w=70+t*430;d=np.abs(xx-W/2)/w
    cone=np.exp(-d**3.2)*(1.0-.80*t**.55)*.62
    fl=np.exp(-((((xx-W/2)/470)**2+((yy-1640)/120)**2))**2.2)*.40
    wall=np.exp(-(((xx-W/2)/600)**2+((yy-900)/700)**2))*.05
    return b+(cone+fl+wall)[...,None]*c
def rr(w,h,r,s=3):
    im=Image.new('L',(w*s,h*s),0);ImageDraw.Draw(im).rounded_rectangle((0,0,w*s-1,h*s-1),r*s,fill=255);return np.asarray(im.resize((w,h),Image.LANCZOS),np.float32)/255
BODY=rr(PW,PH,78);SCR=rr(PW-28,PH-28,66)
def appframe(a):
    """a: app frame RGB float (588x960 recording) -> phone rgba. Shows the recording full width, unaltered content."""
    sw,sh=PW-28,PH-28;top=54;hh=round(a.shape[0]*sw/a.shape[1]);v=cv2.resize(a,(sw,hh),interpolation=cv2.INTER_AREA)
    scr=np.zeros((sh,sw,3),np.float32)+v[:3].mean((0,1));n=min(hh,sh-top);scr[top:top+n]=v[:n]
    if top+n<sh:scr[top+n:]=v[n-3:n].mean((0,1))
    o=np.zeros((PH,PW,3),np.float32);e=np.abs(np.linspace(-1,1,PW))**14;o+=.045+(.45*e)[None,:,None]
    o[14:-14,14:-14]=o[14:-14,14:-14]*(1-SCR[...,None])+scr*SCR[...,None]
    iw,ih=150,40;x0=(PW-iw)//2;isl=rr(iw,ih,20)[...,None];o[26:26+ih,x0:x0+iw]*=1-isl
    return o,BODY
def place(x,o,a,cx,cy,s,yaw,light):
    """perspective phone with soft contact light"""
    w,h=PW*s/2,PH*s/2;c,sn=np.cos(yaw),np.sin(yaw);P=[]
    for u,v in((-1,-1),(1,-1),(1,1),(-1,1)):
        z=1/(1+u*sn*.28);P.append((cx+u*w*c*z,cy+v*h*z))
    M=cv2.getPerspectiveTransform(np.float32([(0,0),(PW,0),(PW,PH),(0,PH)]),np.float32(P))
    al=cv2.warpPerspective(a,M,(W,H),flags=cv2.INTER_AREA);ov=cv2.warpPerspective(o,M,(W,H),flags=cv2.INTER_LINEAR)
    x=x+blur(al,90)[...,None]*np.array(light,np.float32)*.10
    sh=np.roll(blur(al,30),30,0)[...,None];x=x*(1-.5*sh*(1-al[...,None]))
    return x*(1-al[...,None])+ov*al[...,None],al
