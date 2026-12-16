"""Orthographic lunar shot from LROC albedo and a ray-traced LOLA height field."""
import argparse
import numpy as np
from PIL import Image, ImageFilter

def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1.e-7)

def sphere_sample(map, v):
    h,w=map.shape
    x=(np.arctan2(v[...,0],v[...,2])/(2*np.pi)+.5)*w-.5
    y=np.clip((.5-np.arcsin(np.clip(v[...,1],-1,1))/np.pi)*h-.5,0,h-1)
    ix,iy=np.floor(x).astype('int32'),np.floor(y).astype('int32')
    fx,fy=(x-ix).astype('float32'),(y-iy).astype('float32')
    ip=(ix+1)%w; ix%=w; jp=np.minimum(iy+1,h-1)
    return (map[iy,ix]*(1-fx)+map[iy,ip]*fx)*(1-fy)+(map[jp,ix]*(1-fx)+map[jp,ip]*fx)*fy

def transform(angle, roll):
    a,b=np.radians(angle),np.radians(roll)
    return np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]],dtype='float32')@np.array([[np.cos(b),-np.sin(b),0],[np.sin(b),np.cos(b),0],[0,0,1]],dtype='float32')

def smooth(a,b,t):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3-2*v)

cli=argparse.ArgumentParser()
cli.add_argument('albedo')
cli.add_argument('elevation')
cli.add_argument('output')
cli.add_argument('--yaw',type=float,default=-10)
cli.add_argument('--size',type=int,default=1250)
cli.add_argument('--sun',type=float,default=.24)
cli.add_argument('--palette',choices=['silver','midnight','frost-rim','white-neon'],default='silver')
o=cli.parse_args()
albedo=np.asarray(Image.open(o.albedo).convert('L'),dtype='float32')/255
height=((np.asarray(Image.open(o.elevation),dtype='float32')-20000)*.0005/1737.4)*2.65
S=o.size
q=((np.arange(S,dtype='float32')+.5)*2/S-1)/.905
x,y=np.meshgrid(q,-q)
r2=x*x+y*y
candidate=r2<1.037
xx,yy=x[candidate],y[candidate]
rr=r2[candidate]
T=transform(o.yaw,-24)
# Trace from the camera into a shell that contains all raised topography.
# If a ray misses the perturbed silhouette, it stays transparent.
near=np.sqrt(np.maximum(0,1.019**2-rr))
far=np.maximum(-.18,np.sqrt(np.maximum(0,.981**2-rr))-.022)
z=near.copy();valid=np.zeros_like(z,dtype=bool);lower=z.copy();upper=z.copy()
for fraction in np.linspace(0,1,15,dtype=np.float32):
    v=near+(far-near)*fraction
    p=np.stack([xx,yy,v],axis=-1)
    dist=np.linalg.norm(p,axis=-1)
    surface=1+sphere_sample(height,(p/np.maximum(dist[:,None],.01))@T)
    found=(dist<=surface)&~valid
    lower=np.where(found,v,lower)
    upper=np.where(found,z,upper)
    z=v;valid|=found
for _ in range(5):
    m=(lower+upper)*.5
    p=np.stack([xx,yy,m],axis=-1)
    d=np.linalg.norm(p,axis=-1)
    inside=d<=1+sphere_sample(height,(p/np.maximum(d[:,None],.01))@T)
    lower=np.where(inside,m,lower);upper=np.where(inside,upper,m)
p=np.stack([xx[valid],yy[valid],((lower+upper)*.5)[valid]],axis=-1)
n=unit(p); w=n@T
east=unit(np.stack([n[...,2],np.zeros(len(n),dtype='float32'),-n[...,0]],axis=-1))
north=unit(np.cross(n,east))
d=.00165
gx=(sphere_sample(height,unit(w+d*(east@T)))-sphere_sample(height,unit(w-d*(east@T))))/(2*d)
gy=(sphere_sample(height,unit(w+d*(north@T)))-sphere_sample(height,unit(w-d*(north@T))))/(2*d)
normal=unit(n-(.81*gx[...,None])*east-(.81*gy[...,None])*north)
sun=unit(np.array([-.91,.40,o.sun],dtype='float32'))
cos0=n@sun; co=normal@sun
# Cast actual terrain occlusion: light rays test the real relief against
# the spherical horizon. A graded penumbra keeps distant cliffs legible.
shadow=np.zeros(len(n),dtype='float32')
origin=p+.00009*n
for step in (.0015,.0031,.0058,.010,.018,.030,.049,.077,.124):
    ray=origin+step*sun
    d=np.linalg.norm(ray,axis=-1)
    sy=1+sphere_sample(height,(ray/np.maximum(d[:,None],.01))@T)
    shadow=np.maximum(shadow,smooth(.00002,.0015,sy-d))
alb=sphere_sample(albedo,w)
tone=np.clip((alb-.37)*1.31+.48,.19,.82)
key=np.power(np.maximum(0,co),.67)*(1-.96*shadow)
ridge=smooth(.008,.20,co-cos0)*key
litColor=(np.array([.78,.86,1.0],dtype='float32')+smooth(.20,.94,key)[:,None]*np.array([.19,.12,.02],dtype='float32'))
shadowColor=np.array([.025,.046,.091],dtype='float32')+smooth(-.95,.57,n[:,1])[:,None]*np.array([.024,.039,.065],dtype='float32')
surface=shadowColor*(.53+.85*tone[:,None])+litColor*((.34+.87*tone)*key)[:,None]+ridge[:,None]*np.array([.10,.145,.16],dtype='float32')
bounce=(1-np.clip(n[:,2],0,1))**5*smooth(.0,.84,cos0)
surface+=bounce[:,None]*np.array([.035,.068,.123],dtype='float32')
if o.palette in ('midnight','frost-rim','white-neon'):
    # Match the scene's blue petals without tinting lunar greys to neon.
    # Three independent light contributions preserve rock chroma and shape.
    cold=np.array([.435,.626,.908],dtype='float32')
    frost=np.array([.180,.146,.069],dtype='float32')
    grazing=(.20+.84*tone)*key
    reflected=(1-smooth(.10,.45,key))*smooth(-.92,.17,-n[:,1])
    night=np.array([.023,.042,.083],dtype='float32')+.020*smooth(-.3,.84,n[:,1])[:,None]
    earth=night*(.66+.77*tone[:,None])+reflected[:,None]*np.array([.013,.028,.065],dtype='float32')
    beam=(cold+smooth(.31,.98,key)[:,None]*frost)*grazing[:,None]
    icy_ridge=ridge[:,None]*np.array([.090,.148,.209],dtype='float32')
    soft_limb=bounce[:,None]*np.array([.020,.044,.086],dtype='float32')
    surface=earth+beam+icy_ridge+soft_limb
    if o.palette=='frost-rim':
        # The highlight belongs to the sunward side and its real ridges.
        # Keep the disk's midtones blue and the dark hemisphere opaque.
        crescent=(1-smooth(.09,.40,n[:,2]))*smooth(.40,.98,cos0)*smooth(.12,.67,key)
        grain=.69+.31*smooth(.28,.65,tone)
        luminous=np.array([.78,.91,1.0],dtype='float32')
        edge=np.clip(crescent*grain*.9,0,.81)[:,None]
        silver_ridges=ridge[:,None]*np.array([.13,.185,.227],dtype='float32')
        surface=(surface*1.08+silver_ridges)*(1-edge)+luminous*edge
    if o.palette=='white-neon':
        # Contrast study only: spread the same cold light across the face.
        wash=np.array([.82,.93,1.0],dtype='float32')
        wide=smooth(.15,.83,key)[:,None]
        surface=earth+wash*((.34+.95*tone)*key)[:,None]+icy_ridge+soft_limb
        surface=surface*(1-wide*.27)+wide*wash*.27
image=np.zeros((S,S,4),dtype=np.uint8)
flat=np.flatnonzero(candidate)[valid]
image.reshape(-1,4)[flat,:3]=np.uint8(np.clip(surface,0,1)*255+.5)
image.reshape(-1,4)[flat,3]=255
# Downsample the traced horizon for a clean, subpixel limb.
im=Image.fromarray(image,'RGBA').resize((900,900),Image.Resampling.LANCZOS)
mask=im.getchannel('A')
im=im.filter(ImageFilter.UnsharpMask(radius=1.2,percent=58,threshold=3))
im.putalpha(mask)
im.save(o.output,quality=88,method=6,alpha_quality=100)
