// sdf.cpp: signed distance of closed-ish meshes on a grid. ./sdf in.bin out.bin ; in: [ox oy oz h nx ny nz], then per solid: verts, tris (all solids united)
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstdint>
using namespace std;static FILE*F;template<class T>static bool rd(vector<T>&v){int32_t n;if(fread(&n,4,1,F)!=1)return false;v.resize(n);return !n||fread(v.data(),sizeof(T),n,F)==(size_t)n;}
static float pt(const float*p,const float*a,const float*b,const float*c){auto D=[](const float*x,const float*y){return x[0]*y[0]+x[1]*y[1]+x[2]*y[2];};float ab[3],ac[3],ap[3];for(int i=0;i<3;i++){ab[i]=b[i]-a[i];ac[i]=c[i]-a[i];ap[i]=p[i]-a[i];}
 float d1=D(ab,ap),d2=D(ac,ap);float q[3];auto R=[&](float v,float w){for(int i=0;i<3;i++)q[i]=ap[i]-ab[i]*v-ac[i]*w;return D(q,q);};if(d1<=0&&d2<=0)return R(0,0);
 float bp[3];for(int i=0;i<3;i++)bp[i]=p[i]-b[i];float d3=D(ab,bp),d4=D(ac,bp);if(d3>=0&&d4<=d3)return R(1,0);float vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return R(d1/(d1-d3),0);
 float cp[3];for(int i=0;i<3;i++)cp[i]=p[i]-c[i];float d5=D(ab,cp),d6=D(ac,cp);if(d6>=0&&d5<=d6)return R(0,1);float vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return R(0,d2/(d2-d6));float va=d3*d6-d5*d4;if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){float w=(d4-d3)/((d4-d3)+(d5-d6));return R(1-w,w);}
 float dn=va+vb+vc;if(fabsf(dn)<1e-20)return R(0,0);return R(vb/dn,vc/dn);}
int main(int c,char**a){F=fopen(a[1],"rb");vector<float>m;rd(m);float o[3]={m[0],m[1],m[2]},h=m[3];int n[3]={(int)m[4],(int)m[5],(int)m[6]};size_t N=(size_t)n[0]*n[1]*n[2];const int B=9;vector<float>out(N,B*h);
 vector<float>v;vector<int32_t>t;vector<float>d(N);vector<uint8_t>in(N);int k=0;
 while(rd(v)&&rd(t)){fill(d.begin(),d.end(),1e9f);fill(in.begin(),in.end(),0);int T=t.size()/3;vector<vector<float>>col[3];for(int x=0;x<3;x++)col[x].resize((size_t)n[(x+1)%3]*n[(x+2)%3]);
  for(int i=0;i<T;i++){const float*A=&v[3*t[3*i]],*Bq=&v[3*t[3*i+1]],*C=&v[3*t[3*i+2]];int lo[3],hi[3];bool off=false;for(int x=0;x<3;x++){lo[x]=max(0,(int)floorf((min({A[x],Bq[x],C[x]})-o[x])/h)-B);hi[x]=min(n[x]-1,(int)ceilf((max({A[x],Bq[x],C[x]})-o[x])/h)+B);if(lo[x]>hi[x])off=true;}
   if(!off)for(int z=lo[2];z<=hi[2];z++)for(int y=lo[1];y<=hi[1];y++)for(int x=lo[0];x<=hi[0];x++){float p[3]={o[0]+x*h,o[1]+y*h,o[2]+z*h};float q=pt(p,A,Bq,C);float&r=d[((size_t)z*n[1]+y)*n[0]+x];if(q<r)r=q;}
   for(int x=0;x<3;x++){int u=(x+1)%3,w=(x+2)%3;float e=1.3e-5f,g=(Bq[w]-C[w])*(A[u]-C[u])+(C[u]-Bq[u])*(A[w]-C[w]);if(fabsf(g)<1e-14f)continue;int i0=max(0,(int)ceilf((min({A[u],Bq[u],C[u]})-o[u])/h)-1),i1=min(n[u]-1,(int)floorf((max({A[u],Bq[u],C[u]})-o[u])/h)+1),j0=max(0,(int)ceilf((min({A[w],Bq[w],C[w]})-o[w])/h)-1),j1=min(n[w]-1,(int)floorf((max({A[w],Bq[w],C[w]})-o[w])/h)+1);
    for(int i=i0;i<=i1;i++)for(int j=j0;j<=j1;j++){float pu=o[u]+i*h+e,pw=o[w]+j*h+1.7f*e;float s=((Bq[w]-C[w])*(pu-C[u])+(C[u]-Bq[u])*(pw-C[w]))/g,l=((C[w]-A[w])*(pu-C[u])+(A[u]-C[u])*(pw-C[w]))/g,q=1-s-l;if(s<0||l<0||q<0)continue;col[x][(size_t)j*n[u]+i].push_back(s*A[x]+l*Bq[x]+q*C[x]);}}}
  for(int x=0;x<3;x++){int u=(x+1)%3,w=(x+2)%3;for(int j=0;j<n[w];j++)for(int i=0;i<n[u];i++){auto&q=col[x][(size_t)j*n[u]+i];if(q.size()<2)continue;sort(q.begin(),q.end());size_t f=0;for(int s=0;s<n[x];s++){float p=o[x]+s*h;while(f<q.size()&&q[f]<p)f++;if((f&1)&&f<q.size()){int id[3];id[x]=s;id[u]=i;id[w]=j;in[((size_t)id[2]*n[1]+id[1])*n[0]+id[0]]++;}}}}
  // inside, deeper than the band: how deep, step by step
  vector<uint32_t>q;for(size_t i=0;i<N;i++){float r=d[i]<1e8?sqrtf(d[i]):1e9f;d[i]=in[i]>=2?-(r>1e8?1e9f:r):min(r,B*h);if(d[i]>-1e8&&d[i]<0)q.push_back(i);}
  size_t xy=(size_t)n[0]*n[1];for(size_t f=0;f<q.size();f++){size_t i=q[f];int x=i%n[0],y=i/n[0]%n[1],z=i/xy;auto go=[&](size_t j){if(d[j]<-1e8){d[j]=d[i]-h*.8f;q.push_back(j);}};if(x)go(i-1);if(x<n[0]-1)go(i+1);if(y)go(i-n[0]);if(y<n[1]-1)go(i+n[0]);if(z)go(i-xy);if(z<n[2]-1)go(i+xy);}
  for(size_t i=0;i<N;i++){if(d[i]<-1e8)d[i]=-.2f;out[i]=min(out[i],d[i]);}k++;}
 fclose(F);size_t s=0;for(float x:out)s+=x<0;fprintf(stderr,"%d solids, %.1f litres inside\n",k,s*h*h*h*1000);F=fopen(a[2],"wb");fwrite(out.data(),4,N,F);fclose(F);}
