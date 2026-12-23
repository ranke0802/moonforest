// orast.c : triangles with a texture, seen straight on, z-buffered; 2x2 samples a pixel. A: n*3 (u right, y up, d toward the eye), in pixels
#include <math.h>
#include <string.h>
void orast(int nt,const int*I,const float*A,const float*uv,const unsigned char*T,int tw,int th,int w,int h,float*Z,unsigned char*C){
 for(int t=0;t<nt;t++){const float*a=A+3*I[3*t],*b=A+3*I[3*t+1],*c=A+3*I[3*t+2];const float*ua=uv+2*I[3*t],*ub=uv+2*I[3*t+1],*uc=uv+2*I[3*t+2];
  float d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(fabsf(d)<1e-9f)continue;
  int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w-1)x1=w-1;if(y1>h-1)y1=h-1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f,l0=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/d,l1=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/d,l2=1-l0-l1;if(l0<0||l1<0||l2<0)continue;
   float z=l0*a[2]+l1*b[2]+l2*c[2];int k=y*w+x;if(z<=Z[k])continue;Z[k]=z;float U=(l0*ua[0]+l1*ub[0]+l2*uc[0])*tw-.5f,V=(l0*ua[1]+l1*ub[1]+l2*uc[1])*th-.5f;int i=(int)floorf(U),j=(int)floorf(V);float fu=U-i,fv=V-j;
   #define P(ii,jj) (T+3*(((jj)<0?0:(jj)>th-1?th-1:(jj))*tw+((ii)<0?0:(ii)>tw-1?tw-1:(ii))))
   const unsigned char*p=P(i,j),*q=P(i+1,j),*r=P(i,j+1),*s=P(i+1,j+1);for(int m=0;m<3;m++)C[3*k+m]=(unsigned char)((p[m]*(1-fu)+q[m]*fu)*(1-fv)+(r[m]*(1-fu)+s[m]*fu)*fv+.5f);}
 }}
