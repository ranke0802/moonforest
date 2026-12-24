
q=(p[:,1]>1.468)&(p[:,1]<1.502)&(p[:,2]<.016)&(p[:,2]>-.050)
m=np.zeros((N,N),'u1');m[ys[q],xs[q]]=d[ys[q],xs[q]]>10;c_,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=8);nn=0
for k in range(1,c_):
    x,y,w_,h_,a=st[k]
    if a<8 or a>4000:continue
    patch[y:y+h_,x:x+w_]|=l[y:y+h_,x:x+w_]==k;nn+=a
log.append(('flecks at the root of the tail',nn))
