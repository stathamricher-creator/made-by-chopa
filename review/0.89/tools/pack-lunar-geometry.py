"""Generate signed heights in metres for the lunar sphere's mesh vertices."""
import sys
import numpy as np
from PIL import Image
w,h=384,164
im=Image.open(sys.argv[1]).convert('F').resize((w,h+1),Image.Resampling.LANCZOS)
meters=(np.asarray(im)-20000)*.5
meters[0]=meters[0].mean()
meters[-1]=meters[-1].mean()
meters=np.column_stack([meters,meters[:,0]])
meters.round().astype('<i2').tofile(sys.argv[2])
