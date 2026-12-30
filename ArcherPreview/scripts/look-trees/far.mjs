// far.mjs <folder with painted cells (.rgba)> <out folder> [trees.bin] : takes the eight pictures of every tree for the distance (src/v03/look/trees-far.js) with a small renderer of its own, no browser: the same bunches, limbs and cells
// that the game draws near by. Writes far-shade, far-line, far-way (raw grey pages); far.py puts them into public/assets/look-r1/far.webp. Run after bake.mjs, whenever shapes or cells change.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {BARK_CELL,CARD,CELLS,PATCH,POINT,ACROSS,ALONG,fromOctahedron,octahedron} from '../../src/v03/look/trees-grow.js';
import {fromHalf,readLibrary} from '../../src/v03/look/trees-library.js';
// (FAR_LAYOUT: another copy of trees-far.js, while new sizes are tried)
const {SIDES,UNDER,farLayout}=await import(process.env.FAR_LAYOUT??'../../src/v03/look/trees-far.js');
const H=path.dirname(fileURLToPath(import.meta.url)),[cellsAt,out,trees=path.join(H,'../../public/assets/look-r1/trees.bin')]=process.argv.slice(2),library=await readLibrary(fs.readFileSync(trees)),layout=farLayout(library.shapes),t0=Date.now();
const SS=4,N=256,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// every cell with its smaller copies
const cells=CELLS.map(name=>{let m=new Uint8Array(fs.readFileSync(path.join(cellsAt,name+'.rgba'))),s=N;const list=[{d:m,s}];while(s>4){const h=s>>1,o=new Uint8Array(h*h*4);for(let y=0;y<h;y++)for(let x=0;x<h;x++)for(let c=0;c<4;c++)o[(y*h+x)*4+c]=(m[(2*y*s+2*x)*4+c]+m[(2*y*s+2*x+1)*4+c]+m[((2*y+1)*s+2*x)*4+c]+m[((2*y+1)*s+2*x+1)*4+c]+2)>>2;m=o;s=h;list.push({d:m,s});}return list;});
const Q=[0,0,0,0],read=(list,u,v,lod)=>{const {d,s}=list[Math.min(list.length-1,Math.max(0,Math.round(lod)))],x=u*s-.5,y=(1-v)*s-.5,x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0,w=a=>((a%s)+s)%s,i=(w(y0)*s+w(x0))*4,j=(w(y0)*s+w(x0+1))*4,k=(w(y0+1)*s+w(x0))*4,m=(w(y0+1)*s+w(x0+1))*4;for(let c=0;c<4;c++)Q[c]=((d[i+c]*(1-fx)+d[j+c]*fx)*(1-fy)+(d[k+c]*(1-fx)+d[m+c]*fx)*fy)/255;return Q;};
const W=layout.width,HH=layout.height,shade=new Uint8Array(W*HH),line=new Uint8Array(W*HH),wayX=new Uint8Array(W*HH/4).fill(128),wayZ=new Uint8Array(W*HH/4).fill(128),half=a=>{const o=new Float32Array(a.length);for(let i=0;i<a.length;i++)o[i]=fromHalf(a[i]);return o;};
library.shapes.forEach((s,number)=>{const L=layout.list[number];if(!L)return;
 const cards=half(library.cards.subarray(s.c0*CARD,(s.c0+s.cn)*CARD)),wood=half(library.wood.subarray(s.wood[0][0]*PATCH,(s.wood[0][0]+s.wood[0][1])*PATCH)),w=L.wide*SS,h=L.tall*SS,k=h/(s.top+UNDER);
 const depth=new Float32Array(w*h),kind=new Uint8Array(w*h),own=new Float32Array(w*h),nx=new Float32Array(w*h),ny=new Float32Array(w*h),nz=new Float32Array(w*h);
 for(let side=0;side<SIDES;side++){
  depth.fill(-1e9);kind.fill(0);const a=side/SIDES*2*Math.PI,v=[Math.sin(a),0,Math.cos(a)],r=[Math.cos(a),0,-Math.sin(a)],put=p=>[w/2+(p[0]*r[0]+p[2]*r[2])*k,h-(p[1]+UNDER)*k,p[0]*v[0]+p[2]*v[2]];
  const V=[],tri=(A,B,C,va,vb,vc,paint)=>{const area=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(area)<1e-6)return;const x0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),x1=Math.min(w-1,Math.floor(Math.max(A[0],B[0],C[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(A[1],B[1],C[1])-.5)),n=va.length;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,wa=((B[0]-px)*(C[1]-py)-(C[0]-px)*(B[1]-py))/area,wb=((C[0]-px)*(A[1]-py)-(A[0]-px)*(C[1]-py))/area,wc=1-wa-wb;if(wa<0||wb<0||wc<0)continue;const z=wa*A[2]+wb*B[2]+wc*C[2],i=y*w+x;if(z<=depth[i])continue;for(let q=0;q<n;q++)V[q]=wa*va[q]+wb*vb[q]+wc*vc[q];if(paint(i))depth[i]=z;}};
  for(let i=0;i<s.cn;i++){const o=i*CARD,U=(e)=>fromOctahedron(cards[o+e],cards[o+e+1]),p=[cards[o],cards[o+1],cards[o+2]],g=U(4),big=U(6),sky=U(8),vis=cards[o+10],raw=cards[o+11],hangs=raw<-1,kept=raw<0,turn=Math.abs(raw)-(hangs?1:0),look=U(12),layer=Math.floor(cards[o+14]),num=cards[o+14]-layer;
   const facing=look[0]*v[0]+look[2]*v[2],back=turn>.5&&!kept?smooth(-.58,-.22,facing):1;if(back<.02)continue;const f=facing<0&&!hangs?(turn>.5&&!kept?0:-1):1;let n=[0,1,2].map(q=>mix(look[q]*f,v[q],turn));const nl=Math.hypot(...n)||1;n=n.map(q=>q/nl);
   let R=[g[1]*n[2]-g[2]*n[1],g[2]*n[0]-g[0]*n[2],g[0]*n[1]-g[1]*n[0]];const rl=Math.hypot(...R)||1;R=R.map(q=>q/rl);const u=turn<.3||kept?g:[n[1]*R[2]-n[2]*R[1],n[2]*R[0]-n[0]*R[2],n[0]*R[1]-n[1]*R[0]],e=cards[o+3]*back,ax=hangs?.86:kept?1:.84+.34*(num*7.3%1),bx=kept?1:1.12-.28*(num*13.7%1),list=cells[layer],lod=Math.log2(Math.max(1,N/(2*e*k))),curve=kept?.34:.62;
   const P=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{const off=[0,1,2].map(q=>R[q]*x*ax+u[q]*y*bx);return [put([0,1,2].map(q=>p[q]+off[q]*e)),[(x+1)/2,(y+1)/2,...[0,1,2].map(q=>sky[q]+off[q]*curve+big[q]*.35)]];});
   const paint=i=>{read(list,V[0],V[1],lod);if(Q[3]<.5)return false;kind[i]=1;own[i]=(mix(.46,1,vis)+((Q[0]-.54)*.42+(Q[1]-.5)*.20+(num-.5)*.05+(s.kind==='fir'&&kept&&!hangs?(V[1]*2-1)*.46-.20:0))/.75)/1.62;nx[i]=V[2];ny[i]=V[3];nz[i]=V[4];return true;};
   tri(P[0][0],P[1][0],P[2][0],P[0][1],P[1][1],P[2][1],paint);tri(P[0][0],P[2][0],P[3][0],P[0][1],P[2][1],P[3][1],paint);}
  const bark=cells[BARK_CELL[s.bark]],leaves=cells[CELLS.indexOf('leaves')];
  for(let q=0;q<wood.length;q+=PATCH){const at=(i,j)=>{const o=q+(j*(ACROSS+1)+i)*POINT,n=fromOctahedron(wood[o+4],wood[o+5]);return [put([wood[o],wood[o+1],wood[o+2]]),[wood[o+6],wood[o+7],n[0],n[1],n[2],wood[o+3]]];};
   for(let j=0;j<ALONG;j++)for(let i=0;i<ACROSS;i++){const A=at(i,j),B=at(i+1,j),C=at(i+1,j+1),D=at(i,j+1),core=A[1][5]<0,paint=e=>{if(core){read(leaves,V[0],V[1],2);const rim=Math.abs(V[2]*v[0]+V[4]*v[2]);if(Q[1]>rim*2.1+.12)return false;kind[e]=1;own[e]=.10+.10*-V[5]+(Q[0]-.5)*.45;}else{read(bark,V[0],V[1],2);kind[e]=2;own[e]=clamp(V[5])*.92+(Q[0]-.5)*.30-(Q[1]<.3?.10:0);}nx[e]=V[2];ny[e]=V[3];nz[e]=V[4];return true;};
    tri(A[0],B[0],C[0],A[1],B[1],C[1],paint);tri(A[0],C[0],D[0],A[1],C[1],D[1],paint);}}
  // to its own size: how far every texel lies within the outline, which of the two it shows, the middle of what is there
  const far=5*SS,inside=distance(kind,w,h,true,far),outside=distance(kind,w,h,false,far),[X,Y]=L.at[side],n=new Float32Array(L.wide*L.tall*3),full=new Uint8Array(L.wide*L.tall),tone=new Float32Array(L.wide*L.tall);
  for(let y=0;y<L.tall;y++)for(let x=0;x<L.wide;x++){let d=0,leaf=0,stem=0,sl=0,sw=0,a0=0,b0=0,c0=0;for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const e=(y*SS+j)*w+x*SS+i;d+=inside[e]-outside[e];if(kind[e]===1){leaf++;sl+=own[e];}else if(kind[e]===2){stem++;sw+=own[e];}if(kind[e]){a0+=nx[e];b0+=ny[e];c0+=nz[e];}}
   const o=y*L.wide+x;line[(Y+y)*W+X+x]=Math.round(clamp(.5+d/(SS*SS)/SS/5)*255);if(leaf+stem){full[o]=1;tone[o]=leaf>=stem?.5+.5*clamp(sl/leaf,.02,1):.5*(1-clamp(sw/stem,.02,1));const l=Math.hypot(a0,b0,c0)||1;n[o*3]=a0/l;n[o*3+1]=b0/l;n[o*3+2]=c0/l;}}
  // a texel of wood all alone among leaves is a dark speck, no limb: it takes the tone of the leaves round it
  {const was=tone.slice();for(let y=1;y<L.tall-1;y++)for(let x=1;x<L.wide-1;x++){const o=y*L.wide+x;if(!full[o]||was[o]>=.5)continue;let wood=0,leaves=0,t=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){if(!i&&!j)continue;const e=o+j*L.wide+i;if(!full[e])continue;if(was[e]<.5)wood++;else{leaves++;t+=was[e];}}if(wood<=2&&leaves>=4)tone[o]=Math.max(.5,t/leaves*.94);}}
  // what is empty takes the nearest colour, so that nothing dark or foreign comes in at the edge
  for(let round=0;round<6;round++){const was=full.slice();for(let y=0;y<L.tall;y++)for(let x=0;x<L.wide;x++){const o=y*L.wide+x;if(was[o])continue;let c=0,t=0,p=0,q=0,z=0;for(const [i,j] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]]){const xx=x+i,yy=y+j;if(xx<0||yy<0||xx>=L.wide||yy>=L.tall)continue;const e=yy*L.wide+xx;if(!was[e])continue;c++;t+=tone[e];p+=n[e*3];q+=n[e*3+1];z+=n[e*3+2];}if(c){full[o]=1;tone[o]=t/c;n[o*3]=p/c;n[o*3+1]=q/c;n[o*3+2]=z/c;}}}
  for(let y=0;y<L.tall;y++)for(let x=0;x<L.wide;x++)shade[(Y+y)*W+X+x]=Math.round((full[y*L.wide+x]?tone[y*L.wide+x]:.75)*255);
  for(let y=0;y<L.tall;y+=2)for(let x=0;x<L.wide;x+=2){let p=0,q=0,z=0;for(const e of [y*L.wide+x,y*L.wide+x+1,(y+1)*L.wide+x,(y+1)*L.wide+x+1]){p+=n[e*3];q+=n[e*3+1];z+=n[e*3+2];}const l=Math.hypot(p,q,z);if(l<1e-6)continue;const [g,b]=octahedron([p/l,q/l,z/l]),e=((Y+y)/2)*(W/2)+(X+x)/2;wayX[e]=Math.round((g*.5+.5)*255);wayZ[e]=Math.round((b*.5+.5)*255);}
 }
 if(number%8===0)console.log(s.name,'wide',L.wide,((Date.now()-t0)/1000).toFixed(0)+' s');
});
// steps to the nearest texel of the other sort, at most `most`
function distance(kind,w,h,of,most){const d=new Float32Array(w*h);for(let i=0;i<d.length;i++)d[i]=(kind[i]>0)===of?most:0;const D=Math.SQRT2;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!d[i])continue;let m=d[i];if(x)m=Math.min(m,d[i-1]+1);if(y){m=Math.min(m,d[i-w]+1);if(x)m=Math.min(m,d[i-w-1]+D);if(x<w-1)m=Math.min(m,d[i-w+1]+D);}d[i]=m;}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!d[i])continue;let m=d[i];if(x<w-1)m=Math.min(m,d[i+1]+1);if(y<h-1){m=Math.min(m,d[i+w]+1);if(x<w-1)m=Math.min(m,d[i+w+1]+D);if(x)m=Math.min(m,d[i+w-1]+D);}d[i]=m;}return d;}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'far-shade.raw'),shade);fs.writeFileSync(path.join(out,'far-line.raw'),line);fs.writeFileSync(path.join(out,'far-way.raw'),Buffer.concat([wayX,wayZ]));
fs.writeFileSync(path.join(out,'far.json'),JSON.stringify({width:W,height:HH}));console.log('page',W+' x '+HH,'on the chip',((W*HH*2.5)*4/3/1048576).toFixed(1),'MB',((Date.now()-t0)/1000).toFixed(0)+' s');
