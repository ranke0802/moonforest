// pose.c : joints -> matrices, for src/pose-core.js (2026-12-30). Built by build.sh into src/pose-core-wasm.js.
// The engine's own arithmetic (Babylon 9.31: Matrix.ComposeToRef, MultiplyMatricesToArray, Skeleton._computeTransformMatrices): every step is done in
// 64 bits and stored in 32, in the engine's order of additions, two numbers at a time. No fast-math, no fused operations: the results are the engine's to
// the last bit (tests/v04-pose-core.test.js).
#include <wasm_simd128.h>
typedef float f32; typedef double f64; typedef int i32; typedef v128_t V;
#define EXPORT(n) __attribute__((export_name(#n)))
#define MUL wasm_f64x2_mul
#define ADD wasm_f64x2_add
#define SPLAT wasm_f64x2_splat
static inline V lo(V a){return wasm_f64x2_promote_low_f32x4(a);}
static inline V hi(V a){return wasm_f64x2_promote_low_f32x4(wasm_i64x2_shuffle(a,a,1,1));}
static inline V both(V a,V b){return wasm_i64x2_shuffle(wasm_f32x4_demote_f64x2_zero(a),wasm_f32x4_demote_f64x2_zero(b),0,2);}
// out = a x b, all sixteen numbers as they are.
static void multiply(const f32*restrict a,const f32*restrict b,f32*restrict out){
 const V b0=wasm_v128_load(b),b1=wasm_v128_load(b+4),b2=wasm_v128_load(b+8),b3=wasm_v128_load(b+12);
 const V l0=lo(b0),h0=hi(b0),l1=lo(b1),h1=hi(b1),l2=lo(b2),h2=hi(b2),l3=lo(b3),h3=hi(b3);
 for(i32 r=0;r<16;r+=4){
  const V x=SPLAT((f64)a[r]),y=SPLAT((f64)a[r+1]),z=SPLAT((f64)a[r+2]),w=SPLAT((f64)a[r+3]);
  wasm_v128_store(out+r,both(ADD(ADD(ADD(MUL(x,l0),MUL(y,l1)),MUL(z,l2)),MUL(w,l3)),ADD(ADD(ADD(MUL(x,h0),MUL(y,h1)),MUL(z,h2)),MUL(w,h3))));
 }
}
// t: px py pz qx qy qz qw sx sy sz
static inline void compose(const f64*restrict t,f32*restrict m){
 const f64 x=t[3],y=t[4],z=t[5],w=t[6],x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2,sx=t[7],sy=t[8],sz=t[9];
 m[0]=(f32)((1-(yy+zz))*sx);m[1]=(f32)((xy+wz)*sx);m[2]=(f32)((xz-wy)*sx);m[3]=0;
 m[4]=(f32)((xy-wz)*sy);m[5]=(f32)((1-(xx+zz))*sy);m[6]=(f32)((yz+wx)*sy);m[7]=0;
 m[8]=(f32)((xz+wy)*sz);m[9]=(f32)((yz-wx)*sz);m[10]=(f32)((1-(xx+yy))*sz);m[11]=0;
 m[12]=(f32)t[0];m[13]=(f32)t[1];m[14]=(f32)t[2];m[15]=1;
}
// The palette of a skeleton: bone i = its joint's numbers -> its own matrix -> chain -> with the inverse of its rest place. to[i]: where in the palette, or -1.
// w = 2 is the mark of a joint that turns by angles (src/still-pose-skip.js): that skeleton is the engine's; returns 1 before anything is written.
EXPORT(palette) i32 palette(i32 n,const f64*restrict trs,const i32*restrict parent,const i32*restrict to,const f32*restrict inverse,f32*restrict chain,f32*restrict out){
 f32 local[16] __attribute__((aligned(16)));
 for(i32 i=0;i<n;i++)if(trs[i*10+6]==2)return 1;
 for(i32 i=0;i<n;i++){
  f32*own=chain+i*16;const i32 p=parent[i];
  if(p<0)compose(trs+i*10,own);else{compose(trs+i*10,local);multiply(local,chain+p*16,own);}
  if(to[i]>=0)multiply(inverse+i*16,own,out+to[i]*16);
 }
 return 0;
}
extern unsigned char __heap_base;
EXPORT(heap) i32 heap(void){return ((i32)&__heap_base+15)&~15;}
