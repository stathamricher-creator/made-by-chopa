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
size=1440
q=((np.arange(size,dtype='float32')+.5)*2/size-1)/.982
x,y=np.meshgrid(q,-q)
r2=x*x+y*y
z=np.sqrt(np.maximum(0,1-r2))
n=norm(np.stack([x,y,z],axis=-1))
ang=np.radians(13)
R=np.array([[np.cos(ang),-np.sin(ang),0],[np.sin(ang),np.cos(ang),0],[0,0,1]],dtype='float32')
world=n@R
col=np.asarray(Image.open(Color).convert('L'),dtype='float32')/255
terrain=(np.asarray(Image.open(Height),dtype='float32')-20000)*.0005/1737.4
# Gradients measured along two orthogonal unit tangents, in lunar radii.
tx=norm(np.stack([n[...,2],np.zeros_like(z),-n[...,0]],axis=-1))
ty=norm(np.cross(n,tx))
d=.0038
hx=(lookup(terrain,norm(world+d*(tx@R)))-lookup(terrain,norm(world-d*(tx@R))))/(2*d)
hy=(lookup(terrain,norm(world+d*(ty@R)))-lookup(terrain,norm(world-d*(ty@R))))/(2*d)
bump=norm(n-1.42*(hx[...,None]*tx+hy[...,None]*ty))
sun=norm(np.array([.63,.43,.63],dtype='float32'))
unperturbed=n@sun
slope=bump@sun
# Soft terrain shadows toward the terminator, cool reflected light on the dark hemisphere.
diffuse=np.maximum(0, .67*slope+.33*unperturbed)
direct=np.power(diffuse,.69)*np.clip((unperturbed+.095)/.18,0,1)
alb=lookup(col,world)
alb=np.clip((alb-.30)*1.46+.47,.17,.89)
key=np.array([.97,.988,1.04]); fill=np.array([.255,.352,.565])
illum=direct[...,None]*key+(0.27+.18*z[...,None])*fill
edge=(1-z)**4*np.maximum(0,unperturbed)
rgb=np.clip(alb[...,None]*illum+edge[...,None]*np.array([.036,.068,.115]),0,1)
alpha=np.clip((1-np.sqrt(r2))*size/2+.5,0,1)
im=Image.fromarray(np.uint8(np.dstack((rgb,alpha))*255+.5),'RGBA').resize((768,768),Image.Resampling.LANCZOS)
im=im.filter(ImageFilter.UnsharpMask(radius=1.1,percent=106,threshold=3))
# Keep the analytic silhouette; sharpen the painted surface only.
im.putalpha(Image.fromarray(np.uint8(alpha*255+.5)).resize((768,768),Image.Resampling.LANCZOS))
im.save(Out,quality=87,method=6,alpha_quality=100)
