"""Extract a foreground gas filament from the existing CHOPA panorama."""
import sys
import numpy as np
from PIL import Image,ImageFilter
p=Image.open(sys.argv[1]).convert('RGB').crop((1360,148,2590,480)).resize((1008,272),Image.Resampling.LANCZOS)
p=p.filter(ImageFilter.MedianFilter(9))
a=np.asarray(p,dtype='float32')/255
h,w=a.shape[:2]
x,y=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h))
def smooth(lo,hi,k):
 t=np.clip((k-lo)/(hi-lo),0,1)
 return t*t*(3-2*t)
# Pull the filament, not the sky's own dark plate or its point stars.
l=.12*a[...,0]+.37*a[...,1]+.51*a[...,2]
gas=smooth(.049,.365,l)
feather=smooth(0,.15,x)*(1-smooth(.83,1,x))*smooth(0,.18,y)*(1-smooth(.72,1,y))
alpha=np.clip(gas*feather*.52,0,.49)
rgb=np.stack([.075+.24*gas,.125+.34*gas,.235+.44*gas],axis=-1)
im=Image.fromarray(np.uint8(np.dstack((rgb,alpha))*255+.5),'RGBA')
im.save(sys.argv[2],quality=80,method=6,alpha_quality=90)
