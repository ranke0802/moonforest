# 엘레나의 메시·뼈대·클립을 numpy로
import sys;sys.path.insert(0,'/home/claude/fallen/rig')
import numpy as np
from look import G
class B:
    def __init__(s,path='elena-plain.glb'):
        g=s.g=G(path);j=g.j;s.J=[g.name[i].replace('mixamorig:','') for i in g.sk];s.ix={n:i for i,n in enumerate(s.J)}
        for q in j['meshes'][0]['primitives']:
            if j['materials'][q['material']]['name'].endswith('body'):
                a=q['attributes'];s.P=g.acc(a['POSITION']);s.N=g.acc(a['NORMAL']);s.uv=g.acc(a['TEXCOORD_0']);s.jn=g.acc(a['JOINTS_0']).astype(int);w=g.acc(a['WEIGHTS_0']);s.w=w/w.sum(1,keepdims=True);s.i=g.acc(q['indices']).astype(int).reshape(-1,3)
        s.W=np.zeros((len(s.P),len(s.J)));np.add.at(s.W,(np.arange(len(s.P))[:,None],s.jn),s.w)
        s.bind=np.stack([g.bind[i] for i in g.sk])
