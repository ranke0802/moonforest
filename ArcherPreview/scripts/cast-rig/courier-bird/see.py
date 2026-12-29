from pose import *
rows=[];F0={'fold.L':.64,'fold.R':.64,'flank':1.008}
rows.append(np.concatenate([draw(skin({},{'wing.L':.001,'wing.R':.001,'flank':.86}),y) for y in(0,.8,1.57,np.pi)],1))
rows.append(np.concatenate([draw(skin({},{'wing.L':.001,'wing.R':.001,**F0}),y) for y in(0,.8,2.2,np.pi)],1))
for y,el in((np.pi,.45),(.6,.12),(2.5,.3)):rows.append(np.concatenate([draw(skin(wing(q),F0,pitch=.42),y,el) for q in(0,.25,.5,.75)],1))
Image.fromarray(np.concatenate(rows,0)).save('see.jpg',quality=90)

im=[draw(skin(wing(q),F0,pitch=.42),y,el,size=620,span=.44) for q,y,el in((.12,2.6,.35),(.4,2.6,.35),(.05,.7,.0),(.6,3.14,.5),(.25,.3,-.2),(.8,1.9,.3))]
Image.fromarray(np.concatenate([np.concatenate(im[:3],1),np.concatenate(im[3:],1)],0)).save('big.jpg',quality=92)
