"""Create inspection sheets of actual renders with no edits to sources."""
import sys,cv2,numpy as np
from pathlib import Path
out=Path(sys.argv[1]);w=int(sys.argv[2]);cols=int(sys.argv[3])
paths=[]
for expr in sys.argv[4:]:
 paths.extend(sorted(Path('.').glob(expr)))
rows=(len(paths)+cols-1)//cols
h=round(w*9/16)
grid=np.full((rows*(h+3),cols*(w+3),3),38,np.uint8)
for i,f in enumerate(paths):
 im=cv2.imdecode(np.fromfile(f,dtype=np.uint8),cv2.IMREAD_COLOR)
 if im is None: continue
 y,x=divmod(i,cols);y*=h+3;x*=w+3
 grid[y:y+h,x:x+w]=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
cv2.imencode('.jpg',grid,[cv2.IMWRITE_JPEG_QUALITY,93])[1].tofile(out)
print(len(paths),out)

