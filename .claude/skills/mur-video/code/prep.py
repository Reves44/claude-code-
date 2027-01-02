import sys;sys.path.insert(0,'v2')
from phone import *
from rembg import new_session,remove
s=new_session('birefnet-general-lite');b=rd('media/g12.mp4',3.15,.05)[0].copy()
c=b.copy();c[:640]=b[640:660].mean((0,1)).astype(np.uint8)      # hide the phone so only the bowl is cut out
m=np.asarray(remove(Image.fromarray(c),session=s,only_mask=True),np.float32)/255;m[:640]=0
x=np.clip(b.astype(np.float32)/255,0,1)**1.05;y=detail(lut(x,GOLD)*.3+x*.7,.15,.5)
np.savez('v2/bowl.npz',x=y.astype(np.float32),m=m.astype(np.float32))
save(np.hstack([cv2.resize(y,(540,960)),np.repeat(cv2.resize(m,(540,960))[...,None],3,2)]).clip(0,1),'v2/bowl.png')
