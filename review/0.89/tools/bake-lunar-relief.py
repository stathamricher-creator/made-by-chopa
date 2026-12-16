"""Bake NASA LROC color + LOLA elevation into an antialiased ortho moon."""
import sys
import numpy as np
from PIL import Image, ImageFilter
Color, Height, Out = sys.argv[1:4]
def norm(v):
    return v / np.maximum(1e-8, np.linalg.norm(v, axis=-1, keepdims=True))
def lookup(tex, n):
    h,w=tex.shape
    px=(np.arctan2(n[...,0],n[...,2])/(2*np.pi)+.5)*w-.5
    py=np.clip((.5-np.arcsin(np.clip(n[...,1],-1,1))/np.pi)*h-.5,0,h-1)
    ix,iy=np.floor(px).astype('int32'),np.floor(py).astype('int32')
    fx,fy=px-ix,py-iy
    yp=np.minimum(iy+1,h-1)
    return ((1-fx)*tex[iy,ix%w]+fx*tex[iy,(ix+1)%w])*(1-fy)+((1-fx)*tex[yp,ix%w]+fx*tex[yp,(ix+1)%w])*fy
size=1536
q=((np.arange(size,dtype='float32')+.5)*2/size-1)/.982
x,y=np.meshgrid(q,-q)
r2=x*x+y*y
z=np.sqrt(np.maximum(0,1-r2))
n=norm(np.stack([x,y,z],axis=-1))
ang=np.radians(8)
R=np.array([[np.cos(ang),-np.sin(ang),0],[np.sin(ang),np.cos(ang),0],[0,0,1]],dtype='float32')
world=n@R
col=np.asarray(Image.open(Color).convert('L'),dtype='float32')/255
terrain=(np.asarray(Image.open(Height),dtype='float32')-20000)*.0005/1737.4
# Gradients measured along two orthogonal unit tangents, in lunar radii.
tx=norm(np.stack([n[...,2],np.zeros_like(z),-n[...,0]],axis=-1))
ty=norm(np.cross(n,tx))
d=.0027
hx=(lookup(terrain,norm(world+d*(tx@R)))-lookup(terrain,norm(world-d*(tx@R))))/(2*d)
hy=(lookup(terrain,norm(world+d*(ty@R)))-lookup(terrain,norm(world-d*(ty@R))))/(2*d)
bump=norm(n-1.42*(hx[...,None]*tx+hy[...,None]*ty))
sun=norm(np.array([.78,.41,.53],dtype='float32'))
cosine=n@sun
slope=bump@sun
# High ground can shadow the floors of craters in grazing light. March
# along the light vector across the measured elevation, once at bake time.
surface=1+1.5*lookup(terrain,world)
origin=(surface+.00013)[...,None]*n
occlusion=np.zeros_like(z)
for step in (.0025,.005,.009,.016,.028,.043,.07):
    ray=origin+step*sun
    radius=np.linalg.norm(ray,axis=-1)
    land=1+1.5*lookup(terrain,(ray/np.maximum(radius[...,None],.01))@R)
    occlusion=np.maximum(occlusion,np.clip((land-radius)*1450,0,1))
direct=np.clip((.76*slope+.24*cosine),0,1)**.69
direct*=np.clip((cosine+.045)/.095,0,1)*(1-.69*occlusion*np.clip((.45-cosine)/.40,0,1))
alb=lookup(col,world)
detail=np.clip((alb-.44)*1.12+.54,.20,.91)
# Palette taken from the meadow: ink blue reflected light, cobalt
# midtones and blue-white on the high, sunlit crater walls.
fill=np.stack([.032+.017*z,.049+.033*z,.114+.074*z],axis=-1)*(.51+detail[...,None]*.73)
cobalt=np.array([.44,.67,1.02])
bright=np.array([.71,.86,1.0])
key=cobalt+(bright-cobalt)*np.clip((direct-.38)/.62,0,1)[...,None]
rim=(1-z)**5*np.clip((cosine-.17)/.83,0,1)
rgb=np.clip(fill+direct[...,None]*key*(.26+detail[...,None]*.84)+rim[...,None]*np.array([.045,.108,.188]),0,1)
alpha=np.clip((1-np.sqrt(r2))*size/2+.5,0,1)
im=Image.fromarray(np.uint8(np.dstack((rgb,alpha))*255+.5),'RGBA').resize((1024,1024),Image.Resampling.LANCZOS)
im=im.filter(ImageFilter.UnsharpMask(radius=1.1,percent=86,threshold=3))
# Keep the analytic silhouette; sharpen the painted surface only.
im.putalpha(Image.fromarray(np.uint8(alpha*255+.5)).resize((1024,1024),Image.Resampling.LANCZOS))
im.save(Out,quality=87,method=6,alpha_quality=100)
