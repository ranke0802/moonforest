from be import *
def ray(o,d,V,I):   # o (n,3) d (n,3) -> nearest hit
    A=V[I[:,0]];e1=V[I[:,1]]-A;e2=V[I[:,2]]-A;out=np.full(len(o),9.)
    for k in range(len(o)):
        h=np.cross(d[k],e2);a=(e1*h).sum(1);ok=np.abs(a)>1e-12;f=np.where(ok,1/np.where(ok,a,1),0);s=o[k]-A;u=f*(s*h).sum(1);q=np.cross(s,e1);w=f*(q@d[k]);t=f*(e2*q).sum(1);m=ok&(u>=0)&(w>=0)&(u+w<=1)&(t>1e-4)
        if m.any():out[k]=t[m].min()
    return out
if __name__=='__main__':
    v,old,ok=belong();cape=v|(old>.02);Ic=I[cape[I].all(1)]
    body=I[ok[I[:,0]]&~cape[I].any(1)]
    for s,sg in(('Left',1),('Right',-1)):
        A,E=[b.bind[b.ix[s+k]][:3,3] for k in('Arm','ForeArm')];u=(E-A)/np.linalg.norm(E-A);f=np.array([0,0,1.]);f-=f@u*u;f/=np.linalg.norm(f);o=np.cross(f,u);o*=np.sign(o[0]*sg)
        print(s,'망토까지 거리 cm, 앞0 바깥90 뒤180 안270 | 몸까지');
        for t in(-3,-1,1.7,5.3,8.9,12.5,14.7,17,19):
            ph=np.radians(np.arange(0,360,30));D=np.cos(ph)[:,None]*f+np.sin(ph)[:,None]*o;C=np.repeat((A+u*t/100)[None],12,0);print(f'{t:5}',' '.join(f'{x*100:5.1f}' if x<1 else '    -' for x in ray(C,D,P,Ic)),'|',' '.join(f'{x*100:5.1f}' if x<1 else '    -' for x in ray(C,D,P,body)))
