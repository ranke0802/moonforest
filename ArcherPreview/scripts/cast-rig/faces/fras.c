// fras.c : triangles seen straight on, z-buffered: which triangle and where in it. A: n*3 (x right, y down, d toward the eye) in pixels
#include <math.h>
void fras(int nt,const int*I,const float*A,int w,int h,float*Z,int*T,float*B,int cull){
 for(int t=0;t<nt;t++){const float*a=A+3*I[3*t],*b=A+3*I[3*t+1],*c=A+3*I[3*t+2];
  float d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(fabsf(d)<1e-9f)continue;if(cull&&d>0)continue;
  int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w-1)x1=w-1;if(y1>h-1)y1=h-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f,l0=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/d,l1=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/d,l2=1-l0-l1,e=-1e-4f;if(l0<e||l1<e||l2<e)continue;
   float z=l0*a[2]+l1*b[2]+l2*c[2];int k=y*w+x;if(z<=Z[k])continue;Z[k]=z;T[k]=t;B[2*k]=l0;B[2*k+1]=l1;}
 }}
