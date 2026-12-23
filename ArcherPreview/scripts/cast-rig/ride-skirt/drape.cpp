// drape.cpp: the skirt let fall over a seated body, a horse and whoever sits before her. All in metres, in the frame of her hips (bind orientation).
// g++ -O3 -march=native -fopenmp drape.cpp -o drape ; ./drape in.bin out.bin
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstring>
#include <cstdint>
using namespace std;
struct V{float x,y,z;V operator+(V o)const{return{x+o.x,y+o.y,z+o.z};}V operator-(V o)const{return{x-o.x,y-o.y,z-o.z};}V operator*(float k)const{return{x*k,y*k,z*k};}};
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}static float len(V a){return sqrtf(dot(a,a));}
struct Grid{V o;float h;int nx,ny,nz;vector<float>d;
 float at(int i,int j,int k)const{i=min(max(i,0),nx-1);j=min(max(j,0),ny-1);k=min(max(k,0),nz-1);return d[(k*(size_t)ny+j)*nx+i];}
 float f(V p,V*n)const{float x=(p.x-o.x)/h,y=(p.y-o.y)/h,z=(p.z-o.z)/h;if(x<1||y<1||z<1||x>nx-3||y>ny-3||z>nz-3)return 1;int i=x,j=y,k=z;x-=i;y-=j;z-=k;float c[2][2][2];for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int e=0;e<2;e++)c[a][b][e]=at(i+a,j+b,k+e);
  float c00=c[0][0][0]*(1-x)+c[1][0][0]*x,c10=c[0][1][0]*(1-x)+c[1][1][0]*x,c01=c[0][0][1]*(1-x)+c[1][0][1]*x,c11=c[0][1][1]*(1-x)+c[1][1][1]*x;
  float v=(c00*(1-y)+c10*y)*(1-z)+(c01*(1-y)+c11*y)*z;
  if(n){auto g=[&](int I,int J,int K,int a,int b,int e){return at(I+a,J+b,K+e)-at(I-a,J-b,K-e);};int I=x>.5?i+1:i,J=y>.5?j+1:j,K=z>.5?k+1:k;V q={g(I,J,K,1,0,0),g(I,J,K,0,1,0),g(I,J,K,0,0,1)};float l=len(q);*n=l>1e-6?q*(1/l):V{0,1,0};}
  return v;}};
static FILE*F;template<class T>static void rd(vector<T>&v){int32_t n;if(fread(&n,4,1,F)!=1)exit(2);v.resize(n);if(n&&fread(v.data(),sizeof(T),n,F)!=(size_t)n)exit(3);}
int main(int c,char**a){F=fopen(a[1],"rb");vector<float>par;rd(par);
 // x0: start, pin: 0 free..1 fixed, tri; body beads per stage; grids: horse, front rider
 vector<float>x0,pin;vector<int32_t>tri;rd(x0);rd(pin);rd(tri);int N=pin.size();
 vector<float>legs0,legs1;rd(legs0);rd(legs1); // capsules: ax ay az ra bx by bz rb  (at the start, and seated)
 vector<float>xs;rd(xs);vector<int32_t>ea,eb;vector<float>el;rd(ea);rd(eb);rd(el);
 Grid G[2];for(auto&g:G){vector<float>m;rd(m);rd(g.d);g.o={m[0],m[1],m[2]};g.h=m[3];g.nx=m[4];g.ny=m[5];g.nz=m[6];}
 fclose(F);
 float dt=1/120.f,rise=par[0],settle=par[1],margin=par[2],bend=par[3],mu=par[4],give=par[5],damp=par[6],thick=par[7],grav=par[8],crush=par[9];int iters=par[10];float drop=par[11],ahead=par[12];
 vector<V>x(N),v(N,V{0,0,0}),p(N),r(N);for(int i=0;i<N;i++){r[i]={x0[3*i],x0[3*i+1],x0[3*i+2]};x[i]={xs[3*i],xs[3*i+1],xs[3*i+2]};}
 struct E{int a,b;float l;float k,kc;};vector<E>e;for(size_t i=0;i<ea.size();i++)e.push_back({ea[i],eb[i],el[3*i],el[3*i+1],el[3*i+2]});
 // colours for a stable parallel-free sweep: shuffled once
 srand(7);for(size_t i=e.size();i>1;i--)swap(e[i-1],e[rand()%i]);
 vector<float>w(N);for(int i=0;i<N;i++)w[i]=pin[i]>=.999f?0:1;
 int nc=legs0.size()/8,steps=(rise+settle)/dt;float hs=.022f;
 for(int s=0;s<steps;s++){float t=min(1.f,s*dt/rise);t=t*t*(3-2*t);bool late=s*dt>rise;
  vector<float>L(legs0.size());for(size_t i=0;i<L.size();i++)L[i]=legs0[i]+(legs1[i]-legs0[i])*min(1.f,t*1.6f);
  V off[2]={{0,(1-t)*-drop,0},{0,0,(1-t)*ahead}};
  float dm=late?damp:damp*.5f;for(int i=0;i<N;i++){if(!w[i]){p[i]=r[i];continue;}v[i]=v[i]*(1-dm*dt);v[i].y-=grav*dt;float l=len(v[i]);if(l>3)v[i]=v[i]*(3/l);p[i]=x[i]+v[i]*dt;}
  // cloth keeps off cloth: a hash of the points
  vector<pair<int64_t,int>>H;if(thick>0){H.resize(N);for(int i=0;i<N;i++){int64_t a=floorf(p[i].x/hs)+512,b=floorf(p[i].y/hs)+512,d=floorf(p[i].z/hs)+512;H[i]={(a<<40)|(b<<20)|d,i};}sort(H.begin(),H.end());}
  for(int it=0;it<iters;it++){
   for(auto&q:e){V d=p[q.b]-p[q.a];float l=len(d),W=w[q.a]+w[q.b];if(!W||l<1e-7)continue;float k=l>q.l?q.k:q.kc;float g=(l-q.l)/l/W*k;if(l>q.l&&q.k>=1){g=(l-q.l*(1+give))/l/W;if(l<q.l*(1+give))g=0;}p[q.a]=p[q.a]+d*(g*w[q.a]);p[q.b]=p[q.b]-d*(g*w[q.b]);}
   for(int i=0;i<N;i++)if(w[i]&&pin[i]>0)p[i]=p[i]+(r[i]-p[i])*(pin[i]*.5f);
   if(thick>0&&it%4==1){for(int i=0;i<N;i++){int64_t a=floorf(p[i].x/hs)+512,b=floorf(p[i].y/hs)+512,d=floorf(p[i].z/hs)+512;for(int da=-1;da<=1;da++)for(int db=-1;db<=1;db++){int64_t k0=((a+da)<<40)|((b+db)<<20)|(d-1);auto f=lower_bound(H.begin(),H.end(),make_pair(k0,-1));for(;f!=H.end()&&f->first<=k0+2;++f){int j=f->second;if(j<=i)continue;V q=p[j]-p[i];float l=len(q),m=thick;if(l<m&&l>1e-6){float g=(m-l)/l*.5f;p[i]=p[i]-q*(g*w[i]);p[j]=p[j]+q*(g*w[j]);}}}}}
   for(int i=0;i<N;i++){if(!w[i])continue;V q=p[i];
    for(int k=0;k<nc;k++){const float*l=&L[8*k];V A={l[0],l[1],l[2]},B={l[4],l[5],l[6]},d=B-A;float u=dot(q-A,d)/max(1e-9f,dot(d,d));u=min(1.f,max(0.f,u));V m=A+d*u,n=q-m;float R=l[3]+(l[7]-l[3])*u+margin,D=len(n);if(D<R&&D>1e-6){V to=m+n*(R/D);V mv=to-q;q=to;V sl=q-x[i];V nn=n*(1/D);sl=sl-nn*dot(sl,nn);q=q-sl*(it==iters-1?mu:0);}}
    for(int k=0;k<2;k++){V n;float D=G[k].f(q-off[k],&n);if(D<margin){q=q+n*(margin-D);if(it==iters-1){V sl=q-x[i];sl=sl-n*dot(sl,n);q=q-sl*mu;}}}
    p[i]=q;}
  }
  for(int i=0;i<N;i++){v[i]=(p[i]-x[i])*(1/dt);x[i]=p[i];}
 }
 float st=0;int n=0;for(auto&q:e)if(q.k>=1){st=max(st,len(x[q.a]-x[q.b])/q.l);if(len(x[q.a]-x[q.b])>q.l*1.1)n++;}float deep=1,sp=0;for(int i=0;i<N;i++){for(int k=0;k<2;k++)deep=min(deep,G[k].f(x[i],0));sp=max(sp,w[i]?len(v[i]):0);}
 fprintf(stderr,"stretch max %.2f, over 10%%: %d of %zu; deepest %.1f mm; still moving %.3f m/s\n",st,n,e.size(),deep*1000,sp);
 F=fopen(a[2],"wb");fwrite(x.data(),12,N,F);fclose(F);}
