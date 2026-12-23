// Small software renderer with the game's look: unlit texture x vertex colour (linear), back-face hull ink in screen pixels.
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct{int w,h;float*p;}Mip;static Mip mip[16];static int nm=0;
static float lin(float c){return c<=.04045f?c/12.92f:powf((c+.055f)/1.055f,2.4f);}
void settex(const unsigned char*rgb,int w,int h){for(int i=0;i<nm;i++)free(mip[i].p);nm=0;Mip m={w,h,malloc(sizeof(float)*3*w*h)};float t[256];for(int i=0;i<256;i++)t[i]=lin(i/255.f);for(int i=0;i<w*h*3;i++)m.p[i]=t[rgb[i]];mip[nm++]=m;
 while(m.w>1&&m.h>1){Mip n={m.w/2,m.h/2,malloc(sizeof(float)*3*(m.w/2)*(m.h/2))};for(int y=0;y<n.h;y++)for(int x=0;x<n.w;x++)for(int c=0;c<3;c++)n.p[(y*n.w+x)*3+c]=.25f*(m.p[(2*y*m.w+2*x)*3+c]+m.p[(2*y*m.w+2*x+1)*3+c]+m.p[((2*y+1)*m.w+2*x)*3+c]+m.p[((2*y+1)*m.w+2*x+1)*3+c]);mip[nm++]=n;m=n;}}
static void bil(const Mip*m,float u,float v,float*o){float x=u*m->w-.5f,y=v*m->h-.5f;int x0=(int)floorf(x),y0=(int)floorf(y);float fx=x-x0,fy=y-y0;for(int c=0;c<3;c++)o[c]=0;for(int j=0;j<2;j++)for(int i=0;i<2;i++){int a=((x0+i)%m->w+m->w)%m->w,b=((y0+j)%m->h+m->h)%m->h;float w=(i?fx:1-fx)*(j?fy:1-fy);const float*q=m->p+(b*m->w+a)*3;for(int c=0;c<3;c++)o[c]+=w*q[c];}}
static void samp(float u,float v,float l,float*o){if(l<0)l=0;if(l>nm-1.001f)l=nm-1.001f;int k=(int)l;float f=l-k,a[3],b[3];bil(&mip[k],u,v,a);bil(&mip[k+1],u,v,b);for(int c=0;c<3;c++)o[c]=a[c]+(b[c]-a[c])*f;}
typedef struct{float x,y,z,w,a[8];}V;// clip pos, attrs: uv, rgb
static V mixv(const V*p,const V*q,float t){V r;float*a=(float*)&r;const float*b=(const float*)p,*c=(const float*)q;for(int i=0;i<12;i++)a[i]=b[i]+(c[i]-b[i])*t;return r;}
// mode 0: surface; 1: ink hull (front faces culled). cull: 1 cull back faces on surfaces; 2: paint back faces magenta
static void tri(V*A,V*B,V*C,int W,int H,float*col,float*zb,int mode,int cull,const float*ink){
 V in[4]={*A,*B,*C},out[5];int n=0;const float nw=.05f;for(int i=0;i<3;i++){V*p=&in[i],*q=&in[(i+1)%3];int a=p->w>nw,b=q->w>nw;if(a)out[n++]=*p;if(a!=b)out[n++]=mixv(p,q,(nw-p->w)/(q->w-p->w));}if(n<3)return;
 for(int k=1;k+1<n;k++){V*T[3]={&out[0],&out[k],&out[k+1]};float X[3],Y[3],I[3];for(int i=0;i<3;i++){I[i]=1/T[i]->w;X[i]=(T[i]->x*I[i]*.5f+.5f)*W;Y[i]=(.5f-T[i]->y*I[i]*.5f)*H;}
  float d=(X[1]-X[0])*(Y[2]-Y[0])-(Y[1]-Y[0])*(X[2]-X[0]);if(fabsf(d)<1e-7f)continue;int front=d<0;if(mode==1&&front)continue;if(mode==0&&cull==1&&!front)continue;
  int x0=(int)fmaxf(0,floorf(fminf(X[0],fminf(X[1],X[2])))),x1=(int)fminf(W-1,ceilf(fmaxf(X[0],fmaxf(X[1],X[2])))),y0=(int)fmaxf(0,floorf(fminf(Y[0],fminf(Y[1],Y[2])))),y1=(int)fminf(H-1,ceilf(fmaxf(Y[0],fmaxf(Y[1],Y[2]))));
  float dux=((Y[2]-Y[0]))/d,duy=-(X[2]-X[0])/d,dvx=-(Y[1]-Y[0])/d,dvy=(X[1]-X[0])/d;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f-X[0],py=y+.5f-Y[0],b=px*dux+py*duy,c=px*dvx+py*dvy,a=1-b-c;if(a<0||b<0||c<0)continue;
   float iw=a*I[0]+b*I[1]+c*I[2];int i=y*W+x;float zz=mode==1?iw*(1-.0006f):iw;if(zz<=zb[i])continue;
   if(mode==1){for(int q=0;q<3;q++)col[i*3+q]=ink[q];continue;}
   zb[i]=zz;float at[8];for(int q=0;q<5;q++)at[q]=(a*I[0]*T[0]->a[q]+b*I[1]*T[1]->a[q]+c*I[2]*T[2]->a[q])/iw;
   if(cull==2&&!front){col[i*3]=1;col[i*3+1]=0;col[i*3+2]=1;continue;}
   float l=0;{float g[2][2];for(int e=0;e<2;e++){float A1=dux,B1=dvx;if(e){A1=duy;B1=dvy;}float C1=-A1-B1;float diw=C1*I[0]+A1*I[1]+B1*I[2];for(int q=0;q<2;q++){float du=(C1*I[0]*T[0]->a[q]+A1*I[1]*T[1]->a[q]+B1*I[2]*T[2]->a[q]-at[q]*diw)/iw;g[e][q]=du*(q?mip[0].h:mip[0].w);}}float r=fmaxf(g[0][0]*g[0][0]+g[0][1]*g[0][1],g[1][0]*g[1][0]+g[1][1]*g[1][1]);l=.5f*log2f(r+1e-9f)-.4f;}
   float o[3];samp(at[0],at[1],l,o);for(int q=0;q<3;q++)col[i*3+q]=o[q]*at[2+q];}}}
// v: n x 11 (pos3 nor3 uv2 rgb3); f: m x 3; vp: row-major 4x4 (column vectors)
void render(const float*v,int n,const int*f,int m,const float*vp,int W,int H,float*col,float*zb,float inkpx,int cull,const float*ink){
 V*P=malloc(sizeof(V)*n),*Q=malloc(sizeof(V)*n);for(int i=0;i<n;i++){const float*a=v+11*i;float c[4],e[4];for(int r=0;r<4;r++){c[r]=vp[4*r]*a[0]+vp[4*r+1]*a[1]+vp[4*r+2]*a[2]+vp[4*r+3];e[r]=c[r]+vp[4*r]*a[3]+vp[4*r+1]*a[4]+vp[4*r+2]*a[5];}
  V*p=&P[i];p->x=c[0];p->y=c[1];p->z=c[2];p->w=c[3];for(int q=0;q<5;q++)p->a[q]=a[6+q];Q[i]=*p;float dx=(e[0]/e[3]-c[0]/c[3])*W,dy=(e[1]/e[3]-c[1]/c[3])*H,l=sqrtf(dx*dx+dy*dy);if(l>1e-3f){Q[i].x+=dx/l*inkpx*2/W*c[3];Q[i].y+=dy/l*inkpx*2/H*c[3];}}
 for(int t=0;t<m;t++)tri(&P[f[3*t]],&P[f[3*t+1]],&P[f[3*t+2]],W,H,col,zb,0,cull,ink);
 if(inkpx>0)for(int t=0;t<m;t++)tri(&Q[f[3*t]],&Q[f[3*t+1]],&Q[f[3*t+2]],W,H,col,zb,1,0,ink);free(P);free(Q);}
// ---- occlusion: rays against the triangles through a BVH ----
typedef struct{float lo[3],hi[3];int l,r,s,e;}N;static N*nd;static int nn;static float*tv;static int*ix;static float*ce;
static int build(int s,int e){int me=nn++;N*q=&nd[me];for(int c=0;c<3;c++){q->lo[c]=1e9;q->hi[c]=-1e9;}for(int i=s;i<e;i++)for(int k=0;k<3;k++)for(int c=0;c<3;c++){float x=tv[ix[i]*9+k*3+c];if(x<q->lo[c])q->lo[c]=x;if(x>q->hi[c])q->hi[c]=x;}q->s=s;q->e=e;q->l=-1;if(e-s<=4)return me;int ax=0;for(int c=1;c<3;c++)if(q->hi[c]-q->lo[c]>q->hi[ax]-q->lo[ax])ax=c;float md=.5f*(q->hi[ax]+q->lo[ax]);int i=s,j=e-1;while(i<=j){if(ce[ix[i]*3+ax]<md)i++;else{int t=ix[i];ix[i]=ix[j];ix[j--]=t;}}if(i==s||i==e)i=(s+e)/2;int l=build(s,i),r=build(i,e);nd[me].l=l;nd[me].r=r;return me;}
void bvh(const float*tris,int m){free(nd);free(tv);free(ix);free(ce);nd=malloc(sizeof(N)*(2*m+2));tv=malloc(36*m);memcpy(tv,tris,36*m);ix=malloc(4*m);ce=malloc(12*m);nn=0;for(int i=0;i<m;i++){ix[i]=i;for(int c=0;c<3;c++)ce[i*3+c]=(tv[i*9+c]+tv[i*9+3+c]+tv[i*9+6+c])/3;}build(0,m);}
static float hit(const float*o,const float*d,float far){float inv[3];for(int c=0;c<3;c++)inv[c]=1/(fabsf(d[c])<1e-9f?1e-9f:d[c]);int st[64],n=0;st[n++]=0;float best=far;while(n){N*q=&nd[st[--n]];float a=1e-4f,b=best;for(int c=0;c<3;c++){float t0=(q->lo[c]-o[c])*inv[c],t1=(q->hi[c]-o[c])*inv[c];if(t0>t1){float t=t0;t0=t1;t1=t;}if(t0>a)a=t0;if(t1<b)b=t1;}if(a>b)continue;if(q->l<0){for(int i=q->s;i<q->e;i++){const float*T=tv+ix[i]*9;float e1[3],e2[3],p[3],s[3],w[3];for(int c=0;c<3;c++){e1[c]=T[3+c]-T[c];e2[c]=T[6+c]-T[c];s[c]=o[c]-T[c];}p[0]=d[1]*e2[2]-d[2]*e2[1];p[1]=d[2]*e2[0]-d[0]*e2[2];p[2]=d[0]*e2[1]-d[1]*e2[0];float D=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];if(fabsf(D)<1e-12f)continue;float u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])/D;if(u<0||u>1)continue;w[0]=s[1]*e1[2]-s[2]*e1[1];w[1]=s[2]*e1[0]-s[0]*e1[2];w[2]=s[0]*e1[1]-s[1]*e1[0];float v=(d[0]*w[0]+d[1]*w[1]+d[2]*w[2])/D;if(v<0||u+v>1)continue;float t=(e2[0]*w[0]+e2[1]*w[1]+e2[2]*w[2])/D;if(t>1e-4f&&t<best)best=t;}}else{st[n++]=q->l;st[n++]=q->r;}}return best;}
// p,nrm: k x 3. out: k x 2: near occlusion (falls off by `far`), and the share of the upper sky seen from there
void ao(const float*p,const float*nrm,int k,int rays,float far,float*out){for(int i=0;i<k;i++){const float*n=nrm+3*i;float a[3]={fabsf(n[0])<.9f?1.f:0,fabsf(n[0])<.9f?0:1.f,0},b[3],t[3];t[0]=n[1]*a[2]-n[2]*a[1];t[1]=n[2]*a[0]-n[0]*a[2];t[2]=n[0]*a[1]-n[1]*a[0];float l=sqrtf(t[0]*t[0]+t[1]*t[1]+t[2]*t[2]);for(int c=0;c<3;c++)t[c]/=l;b[0]=n[1]*t[2]-n[2]*t[1];b[1]=n[2]*t[0]-n[0]*t[2];b[2]=n[0]*t[1]-n[1]*t[0];
  float occ=0,sky=0,tot=0;for(int r=0;r<rays;r++){float u=(r+.5f)/rays,ph=2.39996323f*r,s=sqrtf(u),z=sqrtf(1-u),d[3],o[3];for(int c=0;c<3;c++){d[c]=t[c]*s*cosf(ph)+b[c]*s*sinf(ph)+n[c]*z;o[c]=p[3*i+c]+n[c]*.003f;}
   float h=hit(o,d,30);float gy=d[1]<0?-o[1]/d[1]:1e9f;if(gy<h)h=gy;occ+=h<far?1-h/far:0;float w=.35f+.65f*(d[1]*.5f+.5f);tot+=1;if(h>25)sky+=w;else sky+=w*.0f;}out[2*i]=1-occ/rays;out[2*i+1]=sky/tot;}}
