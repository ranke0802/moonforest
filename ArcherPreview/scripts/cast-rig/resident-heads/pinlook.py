# pinlook.py NAME : the two side drawings as fitted by their outline, beside the model, 100-px grid, for cast.py pins ((place on the model),(place on the drawing))
from base import *
from cast import CAST
who=sys.argv[1];C=CAST[who];H=Head(C['head']);H.tex=cv2.resize(H.tex,(2048,2048),interpolation=cv2.INTER_AREA);d=np.load(HERE+'/w/%s-warped.npz'%who);R=[]
for k,y in(('left',90),('right',-90)):
    m=view([H],y,0,1.04,(0,.5,0),1024,light=.0);r=[]
    for im in(m,d[k+'_w']):
        im=im.copy()
        for q in range(0,1024,100):im[::2,q]=(255,90,0);im[q,::2]=(255,90,0);cv2.putText(im,str(q),(q+2,12),0,.45,(0,0,190),1);cv2.putText(im,str(q),(2,q-3),0,.45,(0,0,190),1)
        r.append(im[100:900])
    R.append(r)
grid(R,HERE+'/w/%s-pins.jpg'%who)
