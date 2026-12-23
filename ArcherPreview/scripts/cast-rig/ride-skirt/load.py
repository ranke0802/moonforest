import numpy as np,json,base64
def f(s,t='f4'):return np.frombuffer(base64.b64decode(s),t)
def load(tag,name,first=None):
    d=json.load(open(f'in/{tag}-{name}.json'));o={'joints':{k:np.array(v).reshape(4,4).T for k,v in d['joints'].items()},'sk':d['sk']}
    for k in('elena','horse','joachim'):
        o[k]=[(m['name'],f(m['p']).reshape(-1,3).astype(float),f(m['i'],'u4').reshape(-1,3).astype(int) if 'i' in m else None) for m in d[k]]
        if first:
            T={(n,len(p)):t for n,p,t in first[k]};o[k]=[(n,p,T[(n,len(p))]) for n,p,_ in o[k] if (n,len(p)) in T]
    return o
