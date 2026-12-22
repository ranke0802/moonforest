#include <math.h>
#include <string.h>
// v: n*3 (px, py, depth; larger = nearer), f: m*3, out id (W*H int, -1), bary b (W*H*2), z buffer
void ras(const float*v,const int*f,int m,int W,int H,int*id,float*b,float*z,int cons){
 for(int i=0;i<W*H;i++){id[i]=-1;z[i]=-1e30f;}
 for(int t=0;t<m;t++){const float*A=v+3*f[3*t],*B=v+3*f[3*t+1],*C=v+3*f[3*t+2];
  float d=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(fabsf(d)<1e-9f)continue;
  float x0=fminf(A[0],fminf(B[0],C[0])),x1=fmaxf(A[0],fmaxf(B[0],C[0])),y0=fminf(A[1],fminf(B[1],C[1])),y1=fmaxf(A[1],fmaxf(B[1],C[1]));
  int X0=(int)floorf(x0),X1=(int)ceilf(x1),Y0=(int)floorf(y0),Y1=(int)ceilf(y1);if(X0<0)X0=0;if(Y0<0)Y0=0;if(X1>=W)X1=W-1;if(Y1>=H)Y1=H-1;
  for(int y=Y0;y<=Y1;y++)for(int x=X0;x<=X1;x++){float px=x+.5f,py=y+.5f;
   float u=((px-A[0])*(C[1]-A[1])-(py-A[1])*(C[0]-A[0]))/d,w=((B[0]-A[0])*(py-A[1])-(B[1]-A[1])*(px-A[0]))/d,e=cons?-.02f:0;
   if(u<e||w<e||u+w>1-e)continue;float q=A[2]+u*(B[2]-A[2])+w*(C[2]-A[2]);int k=y*W+x;if(q>z[k]){z[k]=q;id[k]=t;b[2*k]=u;b[2*k+1]=w;}}
 }}
