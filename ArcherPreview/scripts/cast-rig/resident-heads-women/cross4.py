# cross4.py : exact: edges of bow and loose hair that go through a triangle of her clothes, clip by clip (the longest piece behind the cloth, mm); and the open collar: whether one looks through between neck and collar as she nods
import sys;code=open('clip4.py').read().split("E_=np.unique")[0];exec(code)
sys.argv=['cross.py','herbalist','headthin'];src=open('cross.py').read();a=src.index('@njit(fastmath=True)');b=src.index('def go(M)');exec(src[a:b])
P0=open('pen.py').read();sys.argv=['pen.py','herbalist','headthin'];keep=(q,h,Wb,Wh,tail,ext,Fc,isbow);exec(P0.split("print('turned by hand")[0]);exec(P0[P0.index("# as the game holds them"):P0.index("print('clips, calmed")]);import re
q,h,Wb,Wh,tail,ext,Fc,isbow=keep;put=lambda P,W,M:np.einsum('vj,jab,va->vb',W,M,np.c_[P,np.ones(len(P))])[:,:3];cam=lambda c,k:np.asarray(calm(clipM(c,k),.28 if re.search('Idle|Walk',c) else .66)).transpose(0,2,1)
eg=lambda F:np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0)
eb=eg(q['F'][isbow[q['F']].all(1)]);Ft=h['F'][(h['F']>=len(h['P'])-nt).all(1)]-(len(h['P'])-nt);et=eg(Ft)
for c in JT['clips']:
    r=[]
    for k in range(len(JT['clips'][c])):
        M=cam(c,k);B=put(q['P'],Wb,M);H=put(h['P'][tail],Wh[tail],M);T=B[Fc];x=hits(B[eb[:,0]],B[eb[:,1]],T);y=hits(H[et[:,0]],H[et[:,1]],T);r.append((x[0],x[1],y[0],y[1],k,y[2].round(2).tolist(),x[2].round(2).tolist()))
    a=max(r,key=lambda v:v[1]);b=max(r,key=lambda v:v[3]);print('%-22s bow: %d edges, %.1f mm at %d %s | hair: %d edges, %.1f mm at %d %s'%(c,a[0],a[1],a[4],a[6],b[2],b[3],b[4],b[5]),flush=True)
