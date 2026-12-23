# shoulder_e.py : Elena's shoulder joints where her shoulders are (user 2026-12-23: "어깨를 후드로 잡았네"). They sat 9.8 cm from the middle,
# under the hood's edge, in line with the painted sleeves; a woman of 160 cm has them 13 cm out, inside the cape. The elbow stays where it is.
# Works on e-rig.pkl after fix/finish; the clips keep the direction of the limb.
import pickle,numpy as np,sys
D=pickle.load(open('e-rig.pkl','rb'))
SA=np.array([float(a) for a in sys.argv[1:4]]) if len(sys.argv)>3 else np.array([.130,1.284,-.014]);CL=np.array([.030,1.309,-.006])
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
BB=np.array(D['BB'],float);nm=list(D['name'])
for s,sg in(('Left',1),('Right',-1)):
    c,a,f=(nm.index(s+k) for k in('Shoulder','Arm','ForeArm'));m=np.array([sg,1,1]);old=BB[f][:3,3]-BB[a][:3,3];BB[c][:3,3]=CL*m;BB[a][:3,3]=SA*m;new=BB[f][:3,3]-BB[a][:3,3];BB[a][:3,:3]=align(old,new)@BB[a][:3,:3]
    print(s,'upper arm %.1f cm -> %.1f'%(np.linalg.norm(old)*100,np.linalg.norm(new)*100),'out %.1f -> %.1f deg'%(np.degrees(np.arctan2(abs(old[0]),-old[1])),np.degrees(np.arctan2(new[0]*sg,-new[1]))))
D['BB']=BB;pickle.dump(D,open('e-rig.pkl','wb'))
