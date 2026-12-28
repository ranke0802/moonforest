# bodyplain.py NAME : a body that is light enough already (chief, smith, Baltan: 7,000 to 13,400 triangles) goes on as it is
import pickle,sys,numpy as np
O='/home/claude/heads2/w/'+sys.argv[1];d=pickle.load(open(O+'-full.pkl','rb'));b=d['parts']['body'];n=np.array(d['names'],object)[b['J'][np.arange(len(b['P'])),b['W'].argmax(1)]];b['kind']=np.array(['hands' if 'Hand' in str(x) else 'cloth' for x in n[b['F'][:,0]]],object);pickle.dump({**d,'parts':dict(body=b)},open(O+'-bodythin.pkl','wb'));print(len(b['F']))
