"""Pack NASA LROC albedo with physical east/north slopes from LOLA."""
import sys
import numpy as np
from PIL import Image
w,h=2048,1024
albedo=np.asarray(Image.open(sys.argv[1]).convert('L').resize((w,h),Image.Resampling.LANCZOS),dtype=np.float32)/255
dem=Image.open(sys.argv[2]).convert('F').resize((w,h),Image.Resampling.BOX)
radii=(np.asarray(dem)-20000)*.0005/1737.4
lat=np.linspace(np.pi/2,-np.pi/2,h).reshape(-1,1)
east=(np.roll(radii,-1,1)-np.roll(radii,1,1))/(4*np.pi/w*np.maximum(.075,np.cos(lat)))
north=-(np.roll(radii,-1,0)-np.roll(radii,1,0))/(2*np.pi/h)
north[0]=north[-1]=0
tex=np.dstack((.5+east*.89, .5+north*.89, albedo))
Image.fromarray(np.uint8(np.clip(tex,0,1)*255+.5)).save(sys.argv[3],quality=85,subsampling=0,optimize=True)
