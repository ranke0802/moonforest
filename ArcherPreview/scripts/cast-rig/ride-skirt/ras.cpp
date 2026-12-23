// ras.cpp: a quick picture. ./ras in.bin out.ppm : [W H views], per view [yaw pitch cx cy cz span], then meshes: colour rgb, verts, tris (two-sided toon)
#include <cstdio>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstdint>
using namespace std;static FILE*F;template<class T>static bool rd(vector<T>&v){int32_t n;if(fread(&n,4,1,F)!=1)return false;v.resize(n);return !n||fread(v.data(),sizeof(T),n,F)==(size_t)n;}
int main(int c,char**a){F=fopen(a[1],"rb");vector<float>g;rd(g);int W=g[0],H=g[1],K=g[2],per=g[3];int rows=(K+per-1)/per;vector<uint8_t>im((size_t)W*per*H*rows*3,235);vector<vector<float>>zb(K,vector<float>((size_t)W*H,-1e9));vector<float>col,v;vector<int32_t>t;
 while(rd(col)&&rd(v)&&rd(t))for(int k=0;k<K;k++){float*q=&g[4+6*k];float cy=cosf(q[0]),sy=sinf(q[0]),cp=cosf(q[1]),sp=sinf(q[1]),S=H/q[5];int n=v.size()/3;vector<float>s(n*3);
  // the camera stands at yaw q0 (0: ahead of her, looking back; pi/2: on her left), pitch up
  for(int i=0;i<n;i++){float x=v[3*i]-q[2],y=v[3*i+1]-q[3],z=v[3*i+2]-q[4];float f=x*sy+z*cy,r=x*cy-z*sy;float d=f*cp+y*sp,u=y*cp-f*sp;s[3*i]=W/2+r*S;s[3*i+1]=H/2-u*S;s[3*i+2]=d;}
  vector<float> vn(n*3,0.f);for(size_t i=0;i<t.size();i+=3){float*A=&s[3*t[i]],*B=&s[3*t[i+1]],*C=&s[3*t[i+2]];float u0=B[0]-A[0],u1=B[1]-A[1],u2=(B[2]-A[2])*S,w0=C[0]-A[0],w1=C[1]-A[1],w2=(C[2]-A[2])*S;float a=u1*w2-u2*w1,b=u2*w0-u0*w2,c=u0*w1-u1*w0;for(int e=0;e<3;e++){vn[3*t[i+e]]+=a;vn[3*t[i+e]+1]+=b;vn[3*t[i+e]+2]+=c;}}int ox=(k%per)*W,oy=(k/per)*H;for(size_t i=0;i<t.size();i+=3){float*A=&s[3*t[i]],*B=&s[3*t[i+1]],*C=&s[3*t[i+2]];float area=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(fabsf(area)<1e-9)continue;
   bool back=area>0;float m=back?.62f:1;float*Na=&vn[3*t[i]],*Nb=&vn[3*t[i+1]],*Nc=&vn[3*t[i+2]];auto lit=[&](float w1,float w2){float n0=Na[0]*(1-w1-w2)+Nb[0]*w1+Nc[0]*w2,n1=Na[1]*(1-w1-w2)+Nb[1]*w1+Nc[1]*w2,n2=Na[2]*(1-w1-w2)+Nb[2]*w1+Nc[2]*w2;float l=sqrtf(n0*n0+n1*n1+n2*n2)+1e-9f;n0/=l;n1/=l;n2/=l;if(n2>0==!back&&0){}if(back==(n2>0)?false:true){n0=n0;}float sg=n2>0?-1:1;return .40f+.60f*max(0.f,sg*(-.35f*n0-.60f*n1-.72f*n2));};
   int x0=max(0,(int)floorf(min({A[0],B[0],C[0]}))),x1=min(W-1,(int)ceilf(max({A[0],B[0],C[0]}))),y0=max(0,(int)floorf(min({A[1],B[1],C[1]}))),y1=min(H-1,(int)ceilf(max({A[1],B[1],C[1]})));
   for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;float w1=((px-A[0])*(C[1]-A[1])-(py-A[1])*(C[0]-A[0]))/area,w2=((B[0]-A[0])*(py-A[1])-(B[1]-A[1])*(px-A[0]))/area;if(w1<0||w2<0||w1+w2>1)continue;float d=A[2]+(B[2]-A[2])*w1+(C[2]-A[2])*w2;float&z=zb[k][(size_t)y*W+x];if(d>z){z=d;uint8_t*p=&im[((size_t)(oy+y)*W*per+ox+x)*3];float li=lit(w1,w2);for(int e=0;e<3;e++)p[e]=min(255.f,col[e]*li*m);}}}}
 fclose(F);F=fopen(a[2],"wb");fprintf(F,"P6 %d %d 255\n",W*per,H*rows);fwrite(im.data(),1,im.size(),F);fclose(F);}
