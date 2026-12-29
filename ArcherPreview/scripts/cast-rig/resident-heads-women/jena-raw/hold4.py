from curls import *
d=pickle.load(open('w/herbalist-full.pkl','rb'));h=d['parts']['head'];hc=samp(np.load('w/herbalist-hairmask.npy').astype('f4')[...,None],h['U'][h['F']].mean(1))[:,0]>.4;hg=hanging(h,hc);hold(h,d['names'],hg,most=.78);pickle.dump(d,open('w/herbalist-full.pkl','wb'));print('curls held, corners',int(hg.sum()))
