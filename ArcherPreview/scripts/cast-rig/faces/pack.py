# pack.py NAME ORIGINAL OUT.glb : hands the drawn face to export.mjs
import sys,pickle,json,base64,subprocess,os,numpy as np
W='/home/claude/faces/';k,src,out=sys.argv[1:4];d=pickle.load(open(W+k+'-new.pkl','rb'));b=lambda a:base64.b64encode(np.ascontiguousarray(a,'<f4').tobytes()).decode();on=np.flatnonzero(d['on'])
json.dump(dict(P=b(d['P']),N=b(d['N']),uv=b(d['cuv'][on]),face=on.tolist(),sheet=W+k+'-sheet.png'),open(W+k+'-new.json','w'))
body=[W+k+'-body.png'] if os.path.exists(W+k+'-body.png') and '--body' in sys.argv else []
subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'export.mjs'),src,W+k+'-new.json',out]+body,check=True)
