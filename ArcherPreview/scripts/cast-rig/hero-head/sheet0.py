from front import *
d=np.load('/tmp/head.npz');Q,I,UV,T,part=[d[k] for k in('Q','I','UV','T','part')]
f=T[part==1];tex=np.array(Image.open(io.BytesIO(image('V6_Face_Padded_Colour'))).convert('RGB'))
P=Q[I];im,Z,K=render(P,f,UV,tex,-.066,.066,.785,.917,15515)
Image.fromarray(im).save('/tmp/sheet0.png');np.savez('/tmp/sheet0.npz',im=im,Z=Z,K=K);print(im.shape)
Image.fromarray(im).resize((1400,1400)).save('/tmp/sheet0.jpg',quality=93)
