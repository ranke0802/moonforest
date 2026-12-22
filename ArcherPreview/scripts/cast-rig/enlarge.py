import ncnn,numpy as np,cv2,sys,time
src,dst,model=sys.argv[1:4]
net=ncnn.Net();net.opt.use_vulkan_compute=False;net.opt.num_threads=2;net.opt.use_fp16_packed=net.opt.use_fp16_storage=net.opt.use_fp16_arithmetic=net.opt.use_bf16_storage=False
net.load_param(f'r/models/{model}.param');net.load_model(f'r/models/{model}.bin')
im=cv2.imread(src,cv2.IMREAD_COLOR);x0=0
if len(sys.argv)>4:
    a=list(map(int,sys.argv[4].split(',')));im=im[a[1]:a[3],a[0]:a[2]]
h,w=im.shape[:2];T=192;P=12;S=4;out=np.zeros((h*S,w*S,3),np.uint8);t=time.time()
pad=cv2.copyMakeBorder(im,P,P,P,P,cv2.BORDER_REFLECT)
for y in range(0,h,T):
    for x in range(0,w,T):
        th=min(T,h-y);tw=min(T,w-x);c=pad[y:y+th+2*P,x:x+tw+2*P]
        if c.std()<1.2: out[y*S:(y+th)*S,x*S:(x+tw)*S]=cv2.resize(im[y:y+th,x:x+tw],(tw*S,th*S));continue
        arr=np.ascontiguousarray(c[:,:,::-1].transpose(2,0,1).astype(np.float32)/255);m=ncnn.Mat(arr).clone()
        ex=net.create_extractor();ex.input('data',m);_,o=ex.extract('output');o=np.array(o).transpose(1,2,0)[:,:,::-1]
        o=np.clip(o*255+.5,0,255).astype(np.uint8);out[y*S:(y+th)*S,x*S:(x+tw)*S]=o[P*S:P*S+th*S,P*S:P*S+tw*S]
    print(y,round(time.time()-t),flush=True)
cv2.imwrite(dst,out)
