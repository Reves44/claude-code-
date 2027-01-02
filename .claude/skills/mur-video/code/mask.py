import glob,os
from rembg import new_session,remove
from PIL import Image
s=new_session('birefnet-general-lite')
for f in glob.glob('v2/im/*_*.png'):
    if f.endswith('mask.png'):continue
    o=f[:-4]+'.mask.png'
    if not os.path.exists(o):remove(Image.open(f).convert('RGB'),session=s,only_mask=True).save(o);print(o)
