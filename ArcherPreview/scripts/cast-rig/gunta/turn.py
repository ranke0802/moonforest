import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):
    exec(open('/home/claude/gunta/g/pen.py').read().split("hair=(wh")[0])
import importlib.util as iu;_s=iu.spec_from_file_location("see_g","/home/claude/gunta/g/see.py");_m=iu.module_from_spec(_s);_s.loader.exec_module(_m);scene=_m.scene
r=[]
for y,pi,cam in((40,0,0),(40,0,-60),(-40,0,60),(0,20,30),(0,-20,150),(-40,-20,-150),(40,20,-30),(-40,20,180)):
    P=dict(body=pose(B_,y,pi).astype('f4'),head=pose(H_,y,pi).astype('f4'));r.append(scene(cam,25,.36,1.47,800,P=P))
cv2.imwrite('/home/claude/gunta/g/turn.jpg',np.concatenate([row(r[:4]),row(r[4:])]),[1,88])
