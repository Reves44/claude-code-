import sys;sys.path.insert(0,'v2')
import cut;from cut import *
A=json.load(open('v2/nb21.al.json'));t=[max(0,a[1]-.045) for a in A];END=22.05;OUT=25.3
fr=lambda s:round(s*FPS)
def I(s,*a):return ((s,'InterTight',*a),)
def sc(n,col,texts,t0,z=(1,1.05),hz=.5,inn=None,out=None):
    """still scene; texts=[(lines,cy,start,behind)]"""
    def f(k,i,d):
        x,m=still(n);p=i/max(d,1);zz=z[0]+(z[1]-z[0])*p;x=zoom(x,zz,cy=.72);mm=zoom(m,zz,cy=.72)
        ox=int(60+i*3.1);x=x*(1+hz*(HZ[:H,ox:ox+W]-.5)[...,None]*1.3)
        for L,cy,s,bh in texts:
            x=puttext(x,zoom(text(L,cy),1+.025*p,cy=cy/H),1 if k==0 else min(1,(i-fr(s)+fr(t0)+1)/(5 if d>8 else 2)),COL[col],mm if bh else None,bright=BR if hz>.2 else None,op=.94)
        x=finish(x,rngof(k,i),vig=.25,hal=.30,grain=.016)
        if out=='sil' and i>=d-2:x=silhouette(x,mm)
        if inn=='glitch' and i<3:x=t_glitch(x,2-i+1)
        return x
    return f
def w1(w,n,col,a,b,cy=1130,mx=600,width=985,z=(1,1.05),hz=.5,**kw):SHOTS.append((t[a],t[b],sc(n,col,[(big(w,width,mx),cy,t[a],True)],t[a],z,hz,**kw)))
SHOTS=cut.SHOTS
# ---- chorus 1: one light, one word
SHOTS.append((0,t[1],sc('roof_7','d',[(big('i',mx=760),1010,0,True)],0,(1.0,1.02),.06)))
w1('eat','eat_19','r',1,2,1170,z=(1,1.07))
w1('i','rope_7','b',2,3,1100,760);w1('lift','dead_7','w',3,4,1130,z=(1,1.06))
w1('every','curl_7','o',4,5,1100);w1('rep','squat_7','b',5,6,1180)
w1('every','push_7','r',6,7,1150);w1('plate','plate_7','w',7,8,1080)
w1("i'm",'phone_7','o',8,9,1130)
APP=None
def app(s,n):
    return rd_app(s,n)
@functools.lru_cache(4)
def rd_app(s,n):
    b=subprocess.run(['ffmpeg','-v','error','-ss',str(s),'-i','media/u3.mp4','-vf',f'fps={FPS}','-frames:v',str(n),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    return np.frombuffer(b,np.uint8).reshape(-1,960,588,3)
def phone(col,tcol,s,texts,t0,cy=1215,sc_=1.0,yaw=(-.42,-.16),inn=None):
    st=stage(col)
    def f(k,i,d):
        p=i/max(d,1);e=1-(1-p)**2;a=rd_app(s,d+1);o,al=appframe(a[min(i,len(a)-1)].astype(np.float32)/255)
        ox=int(60+i*3.1);x=st*(1+.5*(HZ[:H,ox:ox+W]-.5)[...,None]*1.3)
        for L,c,s0,_ in texts:x=puttext(x,text(L,c),min(1,(i-fr(s0)+fr(t0)+1)/5),COL[tcol],None,bright=BR,op=.94)
        x,_=place(x,o,al,540,cy-10*p,sc_*(1+.03*p),yaw[0]+(yaw[1]-yaw[0])*e,col)
        x=finish(x,rngof(k,i),vig=.2,hal=.16,grain=.014)
        return t_flash(x,i) if inn=='flash' and i<4 else x
    return f
SHOTS.append((t[9],t[11],phone((1,.45,.12),'o',.1,[(big('tracking',1000),640,t[9],0),((('It','Pinyon',270,345,0,0),),815,t[10],0)],t[9])))
w1('i','night_7','t',11,12,1010,700,hz=.12);w1('eat','plate_7','w',12,13,1100,z=(1.02,1.10))
w1('i','curl_7','o',13,14,1100,760);w1('lift','squat_7','b',14,15,1190,z=(1,1.06))
SHOTS.append((t[15],t[20],sc('night_7','t',[(I('you can',180,0,0,-.055),400,t[15],1),((('Sleep','Pinyon',455,-10,0,0),),700,t[17],1),(I('on me',180,-210,0,-.055),880,t[18],1)],t[15],(1,1.06),.1)))
SHOTS.append((t[20],t[24],sc('rain_7','t',[(I("i don't",200,0,0,-.055),470,t[20],1),(I('ever',200,0,0,-.055),650,t[22],1),((('Quit','Pinyon',490,-15,0,0),),1000,t[23],1)],t[20],(1,1.07),.12,out='sil')))
# ---- chorus 2: the five effects + gym grades
Z=np.load('v2/bowl.npz');BX,BM=Z['x'],cv2.GaussianBlur(Z['m'],(0,0),1.5)
def white(x,L,cy,k):
    a=text(L,cy);x=x*(1-.38*blur(a,40)[...,None]*min(1,max(0,k)));return puttext(x,a,k,COL['W'],None,glow=.12,op=.97)
def f_glow(k,i,d):
    bg=clip('g02',1.9,.05)(0);b=min(1,i/d);x=glow(zoom(BX,1+.05*b,cy=.73),zoom(BM,1+.05*b,cy=.73),bg,i);m=zoom(BM,1+.05*b,cy=.73)
    x=puttext(x,text(big('i eat',940,520),800),min(1,(i+2)/5),COL['g'] if i>=6 else (1,1,1),m,glow=.25,op=.95)
    return finish(x,rngof(k,i),vig=.25,hal=.12,grain=.014)
SHOTS.append((t[24],t[26],f_glow))
def f_clip(c,L,cy,t0,texts=None,inn=None,post=None):
    def f(k,i,d):
        x=finish(c()(i) if callable(c) else c(i),rngof(k,i),vig=.35,hal=.22,grain=.016)
        if post:x=post(x,rngof(k,i+99),i)
        for L_,cy_,s in texts:x=white(x,L_,cy_,min(1,(i-fr(s)+fr(t0)+1)/5))
        if inn=='flash' and i<4:x=t_flash(x,i)
        if inn=='whip' and i<4:x=t_whip(x,[420,220,90,30][i])
        return x
    return f
def lz(*a,**k):return functools.lru_cache(1)(lambda:clip(*a,**k))
S2=150
SHOTS.append((t[26],t[27],f_clip(lz('g18',4.3,.5),0,0,t[26],[(I('i',S2*1.5//1,0,0,-.05),1250,t[26])],'whip')))
SHOTS.append((t[27],t[28],f_clip(lz('g02',1.45,1.0),0,0,t[27],[(I('lift',300,0,0,-.055),1480,t[27])],'flash')))
GR=[('g02',1.35,GOLD,.9,1),('g03',2,GOLD,.9,1),('g18',4.3,GOLD,.9,1),('d_sprint',1.2,TEAL,.9,3.2),None,('d_k2',1.2,TEAL,.55,2.2),('g04',2,GOLD,.9,1),('d_burpee',4,TEAL,.9,2.9),('g13',5,GOLD,.9,1)]
@functools.lru_cache(1)
def gcl(d=None):return [clip(g[0],g[1],1.1,1,g[2],g[3],g[4],cl=.1) if g else None for g in GR]
@functools.lru_cache(1)
def _base():return clip('g02',1.45,.9)
def f_grid(k,i,d):
    c=gcl();fs=[finish(q(i),rngof(k,i+j),vig=.15,hal=.1,grain=.01) if q else None for j,q in enumerate(c)]
    ti=np.ones((H,W,3),np.float32)*CREAM;tx=text((('every','InterTight',360,0,-60,-.06),('rep','InterTight',520,0,330,-.06)),900);ti=ti*(1-tx[...,None])+tx[...,None]*.02
    fs[0]=finish(zoom(still('squat_7')[0],1.5+.004*i,cy=.68),rngof(k,i),grain=.01);fs[4]=ti;base=finish(_base()(i),rngof(k,i),grain=.01)
    return grid_reveal(base,fs,i+1,[4,2,1,3,5,0,7,8,6],step=1.6)
SHOTS.append((t[28],t[30],f_grid))
@functools.lru_cache(1)
def bgs():
    o=[]
    for g in [('g02',1.9,GOLD,.9,1),('g18',5,GOLD,.9,1),('d_k2',1.4,TEAL,.55,2.2),('g03',2,GOLD,.9,1),('g04',2,GOLD,.9,1),('d_sprint',1.4,TEAL,.9,3.2),('d_burpee',4,TEAL,.9,2.9)]:
        o.append(blur(clip(g[0],g[1],.05,1,g[2],g[3],g[4],cl=.1)(0),3))
    for n in('dead_7','hill_7','rain_7'):o.append(blur(still(n)[0],3))
    return [o[j] for j in(0,7,3,8,1,4,5,9,2,6)]
def f_swap(k,i,d):
    x=bgswap(BX,BM,bgs(),i,2,.07,d,cy=.73);x=finish(x,rngof(k,i),vig=.2,hal=.1,grain=.014)
    return white(white(x,I('every',210,0,0,-.055),520,min(1,(i+2)/4)),I('plate',300,0,0,-.055),770,min(1,(i-fr(t[31])+fr(t[30])+1)/4))
SHOTS.append((t[30],t[32],f_swap))
SHOTS.append((t[32],t[35],phone((.35,.6,1),'t',20.1,[(I("i'm",170,0,0,-.055),400,t[32],0),(big('tracking',1000),640,t[33],0),((('It','Pinyon',270,345,0,0),),815,t[34],0)],t[32],yaw=(.42,.14),inn='flash')))
SHOTS.append((t[35],t[37],f_clip(lz('g13',3.5,1.6,mix=.35),0,0,t[35],[(I('i',230,-330,0,-.055),760,t[35]),(I('eat',230,315,0,-.055),760,t[36])],'whip')))
SHOTS.append((t[37],t[39],f_clip(lz('g03',2.6,1.1),0,0,t[37],[(I('i',210,-410,0,-.055),1560,t[37]),(I('lift',210,-215,0,-.055),1560,t[38])],'flash')))
def raw(p,s,d,g,ga):
    a=rd(f'media/{p}.mp4',s,d)
    return lambda i:np.clip(cv2.bilateralFilter(a[min(i,len(a)-1)],7,20,7).astype(np.float32)/255*ga,0,1)**g
SHOTS.append((t[39],t[44],f_clip(functools.lru_cache(1)(lambda:raw('d_k1',.72,1.9,.62,2.2)),0,0,t[39],[(I('you can',150,0,0,-.055),470,t[39]),((('Sleep','Pinyon',430,-10,0,0),),760,t[41]),(I('on me',150,0,0,-.055),910,t[42])],'whip',vhs)))
SHOTS.append((t[44],END,sc('hill_7','g',[(I("i don't",200,0,0,-.055),400,t[44],1),(I('ever',200,0,0,-.055),590,t[46],1),((('Quit','Pinyon',490,-15,0,0),),950,t[47],1)],t[44],(1,1.07),.05,inn='glitch')))
@functools.lru_cache(1)
def logo():
    a=np.asarray(Image.open('logo_t.png').convert('RGB'),np.float32)/255;s=np.clip((a[...,0]-a[...,2]-.12)/.5,0,1);s=s[220:420,100:520]
    h=int(760*s.shape[0]/s.shape[1]);return cv2.resize(s,(760,h),interpolation=cv2.INTER_CUBIC).clip(0,1)
def f_end(k,i,d):
    st=stage((1,.45,.12));ox=int(60+i*2);x=st*(1+.5*(HZ[:H,ox:ox+W]-.5)[...,None]*1.3);e=1-np.exp(-i/9)
    L=np.zeros((H,W),np.float32);g=logo();y0=270;L[y0:y0+g.shape[0],160:920]=g
    x=puttext(x,L,min(1,(i+1)/6),(1.,.47,.12),None,glow=.5)
    x=puttext(x,text(I('try it free for 7 days',84,0,0,-.035),740),min(1,(i-10)/6),COL['W'],None,glow=.15)
    x=puttext(x,text(I('search “MUR Nutrition” on the App Store',46,0,0,-.01),815),min(1,(i-16)/6),(.93,.86,.78),None,glow=.1)
    a=rd_app(.02,d+1);o,al=appframe(a[0].astype(np.float32)/255)
    x,_=place(x,o,al,540,1330+120*(1-e),.92,-.34+.22*e,(1,.45,.12));x=finish(x,rngof(k,i),vig=.2,hal=.14,grain=.014)
    if i<6:
        h=sc('hill_7','g',[(I("i don't",200,0,0,-.055),400,0,1),(I('ever',200,0,0,-.055),590,0,1),((('Quit','Pinyon',490,-15,0,0),),950,0,1)],0,(1.07,1.07),.05)(1,20,40);x=t_grid(h,x,i)
    if i>d-10:x=x*((d-1-i)/9)**.8
    return x
SHOTS.append((END,OUT,f_end))
if __name__=='__main__':
    ids=[int(a) for a in sys.argv[1:]] or list(range(len(SHOTS)))
    print(len(SHOTS),[(k,round(a,2),round(b,2)) for k,(a,b,_) in enumerate(SHOTS)])
    ids.sort(key=lambda k:SHOTS[k][0]-SHOTS[k][1])
    with Pool(4) as p:
        for r in p.imap_unordered(cut.render,ids):print('SEG',*r,flush=True)
    open('v2/list.txt','w').write(''.join(f"file 'seg/{k:02d}.mp4'\n" for k in range(len(SHOTS))))
    subprocess.run('ffmpeg -v error -y -f concat -i v2/list.txt -c copy v2/v.mp4',shell=True)
