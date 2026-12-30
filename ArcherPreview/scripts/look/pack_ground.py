"""Packs the painted layers (paint_ground.py) for the game: one grey picture a layer, 1024x1024, its four quarters the four things a texel
says (tone, kind / slope x, slope z). Grey, because WebP keeps only brightness at full size and sharp; the game puts them together again
(src/v03/look/ground-art.js). Usage: pack_ground.py <folder of .npy> <public/assets/look-r1> [quality]"""
import sys,io,numpy as np
from PIL import Image
src,out,q=sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 84
total=0
for name in ['turf','earth','litter','gravel','rock','noise']:
    a=np.load(f'{src}/{name}.npy');n=a.shape[0];sheet=np.zeros((2*n,2*n),np.uint8)
    for i in range(4):sheet[(i//2)*n:(i//2+1)*n,(i%2)*n:(i%2+1)*n]=a[...,i]
    im=Image.fromarray(sheet).convert('RGB');b=io.BytesIO();im.save(b,'WEBP',quality=q if name!='noise' else 94,method=6);data=b.getvalue();open(f'{out}/ground-{name}.webp','wb').write(data);total+=len(data)
    back=np.asarray(Image.open(io.BytesIO(data)).convert('L')).astype(int);print(name,len(data)//1024,'KB  mean error',round(float(np.abs(back-sheet).mean()),2),'worst quarter',[round(float(np.abs(back-sheet)[(i//2)*n:(i//2+1)*n,(i%2)*n:(i%2+1)*n].mean()),2) for i in range(4)])
print('together',total//1024,'KB')
