// Small things people left in the cave, laid into the same skin as the rock (one drawing, one light), each point with a colour of its own: in Elena's room a woven rug, a table of planks with
// her books, washing on a line, a stool with two cups, a sprig of blue; in Halian's laboratory a cage and the iron of the glass vessels (the glass is drawn with the crystals: gems.js, VESSELS). What stands high enough to bump into is told to places.js.
import {ROCK,noise,columnAt,rockAt} from './rock.js';
import {fields,at} from './fields.js';
import {withParts} from './drip.js';
export const VESSELS=Object.freeze([[-41.9,-24.6,.40,2.3],[-40.7,-25.6,.40,2.3],[-39.4,-26.3,.34,1.9]].map(Object.freeze));// x, z, radius, height
export const CAGE=Object.freeze({x:-26.3,z:-16.4,yaw:1.5,w:2.0,d:1.5,h:2.15});
export const TABLE=Object.freeze({x:-6.45,z:-34.75,yaw:.07,w:1.24,d:.62,h:.66});// of planks, by her bed: the lantern and the prayer book lie on it (places.js CLUES)
export const STOOL=Object.freeze({x:-7.0,z:-31.4,r:.21,h:.44});
const C=Object.freeze({red:[.092,.022,.020],wine:[.060,.016,.022],sand:[.150,.112,.060],night:[.022,.030,.062],moss:[.034,.046,.022],page:[.190,.165,.120],leather:[.062,.034,.018],green:[.020,.038,.026],blue:[.020,.030,.062],wood:[.072,.044,.024],iron:[.026,.025,.028],herb:[.050,.064,.030],dry:[.078,.066,.034],lilac:[.070,.050,.092],cup:[.105,.098,.088],flower:[.045,.085,.230],string:[.085,.070,.048],linen:[.150,.138,.112],dyed:[.034,.052,.092],rose:[.098,.050,.046]});
export function* addThings(skin){
 const P=[],N=[],K=[],T=new Map(),V=skin.positions.length/3,t=ROCK.tile,tx=Math.ceil((ROCK.x1-ROCK.x0)/t),list=(x,z)=>{const key=Math.floor((z-ROCK.z0)/t)*tx+Math.floor((x-ROCK.x0)/t);return T.get(key)??T.set(key,[]).get(key);},floor=(x,z)=>at(fields().height,x,z);
 const put=(p,n,c)=>{P.push(p[0],p[1],p[2]);N.push(n[0],n[1],n[2]);K.push(c[0],c[1],c[2]);return V+P.length/3-1;};
 // corners as seen from outside, either way round: the slant says which side is out
 const face=(q,n,c,idx)=>{const o=q.map(p=>put(p,n,c)),[a,b,d]=q,m=[(b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]),(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]),(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])],out=m[0]*n[0]+m[1]*n[1]+m[2]*n[2]>0;for(let i=2;i<o.length;i++)out?idx.push(o[0],o[i],o[i-1]):idx.push(o[0],o[i-1],o[i]);};
 const box=(x,y,z,yaw,w,h,d,c,ends=c)=>{const A=Math.cos(yaw),B=Math.sin(yaw),at3=(u,v,s)=>[x+u*A+s*B,y+v,z-u*B+s*A],dir=(u,s)=>[u*A+s*B,0,-u*B+s*A],idx=list(x,z),a=w/2,b=d/2;face([at3(-a,h,-b),at3(a,h,-b),at3(a,h,b),at3(-a,h,b)],[0,1,0],c,idx);face([at3(-a,0,b),at3(a,0,b),at3(a,h,b),at3(-a,h,b)],dir(0,1),ends,idx);face([at3(-a,0,-b),at3(a,0,-b),at3(a,h,-b),at3(-a,h,-b)],dir(0,-1),ends,idx);face([at3(a,0,-b),at3(a,0,b),at3(a,h,b),at3(a,h,-b)],dir(1,0),ends,idx);face([at3(-a,0,-b),at3(-a,0,b),at3(-a,h,b),at3(-a,h,-b)],dir(-1,0),c,idx);};
 const post=(a,b,r,c,sides=6,r1=r)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,u=d.map(v=>v/l),s=Math.abs(u[1])>.9?[1,0,0]:[0,1,0];let e=[u[1]*s[2]-u[2]*s[1],u[2]*s[0]-u[0]*s[2],u[0]*s[1]-u[1]*s[0]];const el=Math.hypot(...e);e=e.map(v=>v/el);const f=[u[1]*e[2]-u[2]*e[1],u[2]*e[0]-u[0]*e[2],u[0]*e[1]-u[1]*e[0]],idx=list(a[0],a[2]);
  for(let i=0;i<sides;i++){const g=i/sides*6.2832,h=(i+1)/sides*6.2832,n=k=>e.map((v,j)=>v*Math.cos(k)+f[j]*Math.sin(k)),n0=n(g),n1=n(h),m=n((g+h)/2);face([a.map((v,j)=>v+n0[j]*r),a.map((v,j)=>v+n1[j]*r),b.map((v,j)=>v+n1[j]*r1),b.map((v,j)=>v+n0[j]*r1)],m,c,idx);}
  face(Array.from({length:sides},(_,i)=>{const g=i/sides*6.2832;return b.map((v,j)=>v+(e[j]*Math.cos(g)+f[j]*Math.sin(g))*r1);}),u,c,idx);};
 // ---- her room: the rug, woven in stripes and small diamonds, one corner turned over
 {const x=-7.5,z=-32.7,yaw=.18,w=2.7,d=1.75,A=Math.cos(yaw),B=Math.sin(yaw),nx=36,nz=24,y=floor(x,z)+.016,idx=list(x,z),ids=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=i/nx-.5,v=j/nz-.5,eu=Math.abs(u)*2,ev=Math.abs(v)*2,dia=Math.abs(((u*nx/6+50)%1)-.5)+Math.abs(((v*nz/6+50)%1)-.5),c=eu>.955||ev>.93?C.sand:eu>.90||ev>.85?C.night:eu>.84||ev>.77?C.sand:dia<.24?C.sand:dia<.36?C.wine:C.red,fade=.72+.42*noise(u*9+4,1,v*9),wave=.006*Math.sin(u*17+v*9);
    ids.push(put([x+u*w*A+v*d*B,y+wave,z-u*w*B+v*d*A],[0,1,0],c.map(k=>k*fade)));}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=ids[j*(nx+1)+i],b=ids[j*(nx+1)+i+1],c=ids[(j+1)*(nx+1)+i],e=ids[(j+1)*(nx+1)+i+1];idx.push(a,b,c,b,e,c);}}
 // books: by the bed, by the shelf, one left open on the rug
 const covers=[C.leather,C.green,C.blue,C.wine,C.wood];for(const [x,z,n,s,on=0] of [[-6.86,-34.86,3,1,TABLE.h],[-10.05,-34.35,3,5],[-4.55,-34.35,5,9],[-9.4,-30.1,2,14]]){let y=floor(x,z)+.005+on;for(let i=0;i<n;i++){const h=.035+.030*noise(s,i*2.1,3);box(x+(noise(s+i,1,2)-.5)*.05,y,z+(noise(s+i,5,2)-.5)*.05,noise(s*1.7,i*1.9,6)*3.1,.21+.05*noise(i,s,1),h,.155,covers[(s+i)%5],C.page);y+=h+.002;}}
 // the prayer book lies open on the table, a dried blue flower on its last page
 {const x=TABLE.x-.08,z=TABLE.z+.08,y=floor(TABLE.x,TABLE.z)+TABLE.h+.004;box(x+.10,y+.026,z-.02,1.1,.075,.004,.010,C.flower);box(x-.085,y,z,.5,.165,.022,.22,C.page);box(x+.075,y,z-.085,.5,.165,.026,.22,C.page);}
 // a line along the wall over the bed: what she has washed hangs on it to dry - two sheets of linen, a blue cloth with a pale stripe, a towel - and at its end two bundles of herbs
 {const c={},wall=(x,y,z)=>{let q=z;while(q>-41&&(columnAt(x,q,c),rockAt(c,y))>.10)q-=.05;return q;},y=floor(-8,-34)+2.24,ends=[-11.0,-5.4].map(x=>[x,y,wall(x,y,-34.4)]),n=28,line=[];
  for(let i=0;i<=n;i++){const s=i/n,x=ends[0][0]+(ends[1][0]-ends[0][0])*s;line.push([x,y-.20*4*s*(1-s),Math.max(ends[0][2]+(ends[1][2]-ends[0][2])*s,wall(x,y-.45,-34.4)+.20,wall(x,y-.9,-34.4)+.20)]);if(i)post(line[i-1],line[i],.008,C.string,4);}
  const on=x=>{const s=Math.max(0,Math.min(n-1e-6,(x-ends[0][0])/(ends[1][0]-ends[0][0])*n)),i=s|0,k=s-i;return line[i].map((v,j)=>v+(line[i+1][j]-v)*k);};
  // one cloth: thrown over the line, the longer half before the wall, hanging in folds that open downward; its hem not quite straight. from both sides, the far side darker
  const cloth=(x0,wide,long,back,tone,stripe,seed)=>{const W=14,H=9,idx=list(x0,-35);for(const [side,len] of [[1,long],[-1,back]]){const rows=[];
    for(let j=0;j<=H;j++){const v=j/H,row=[];for(let i=0;i<=W;i++){const u=i/W,p=on(x0+wide*u*(1-.05*v)+wide*.025*v),fold=Math.sin(u*9.2+seed*2.1+Math.sin(v*2.2+seed)*.6)*.6+Math.sin(u*17+seed*5.3)*.28,deep=fold*(.010+.052*v),hem=(noise(u*3.1+seed,seed,2)-.5)*.09*v+.030*Math.sin(u*3.14)*v;row.push([p[0]+deep*.25,p[1]+.010-len*v+hem,p[2]+side*(.012+.030*Math.min(1,v*5))+deep,fold]);}rows.push(row);}
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){const q=[rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]],v=(j+.5)/H,mark=stripe&&len===long&&(v>.70&&v<.79||v>.84&&v<.89),t=mark?stripe:tone,f=(q[0][3]+q[1][3]+q[2][3]+q[3][3])/4,k=(.84+.24*f)*(side>0?1:.66),e=(q[1][3]-q[0][3]+q[2][3]-q[3][3])*.5,m=[-e*1.6*(.2+v),.10,1],l=Math.hypot(...m);
     face(q,m.map(z=>z/l),t.map(z=>z*k),idx);face(q,m.map(z=>-z/l),t.map(z=>z*k*.6),idx);}}};
  cloth(-10.55,.92,.86,.42,C.linen,null,1.3);cloth(-9.42,.60,.66,.30,C.dyed,C.linen,4.1);cloth(-8.60,1.02,.94,.36,C.linen.map(v=>v*.92),null,7.7);cloth(-7.36,.44,.58,.26,C.rose,C.linen,2.6);
  // the herbs: stems tied together, heads down
  for(const [k,x] of [-6.62,-6.08].entries()){const p=on(x),kind=k?C.lilac:C.herb,len=.50+.08*k;for(let i=0;i<26;i++){const a=i*2.4,r=.020+.080*Math.sqrt(noise(k*3+1,i,1)),L=len*(.62+.42*noise(i,k,4)),q=[p[0]+Math.cos(a)*r*1.5,p[1]-L,p[2]+.03+Math.sin(a)*r*1.1],top=[p[0]+Math.cos(a)*.012,p[1]-.02,p[2]+Math.sin(a)*.012];post(top,q,.0045,C.dry,3,.003);
    for(let b=0;b<4;b++){const s=.46+.17*b,o=top.map((v,j)=>v+(q[j]-v)*s),g=a+b*2.1,w=.020+.012*noise(i,b,3),d=[Math.cos(g)*w,-.040-.012*b,Math.abs(Math.sin(g))*w+.004];face([o,[o[0]+d[0]*1.2-.010,o[1]+d[1]*.5,o[2]+d[2]],[o[0]+d[0]*1.7,o[1]+d[1]*1.5,o[2]+d[2]*1.3],[o[0]+d[0]*.8+.010,o[1]+d[1],o[2]+d[2]]],[Math.cos(g)*.35,.10,.93],(b===3&&k?C.lilac:kind).map(v=>v*(.72+.42*noise(i,b,8))),list(p[0],p[2]));}}post([p[0],p[1]-.07,p[2]],[p[0],p[1]-.105,p[2]],.026,C.string,6);}}
 // the table: four planks with a gap, two rails under them, four legs a little aslant
 {const {x,z,yaw,w,d,h}=TABLE,A=Math.cos(yaw),B=Math.sin(yaw),y=floor(x,z),p=(u,v,s)=>[x+u*A+s*B,y+v,z-u*B+s*A];for(let i=0;i<4;i++){const s=(i-1.5)*d/4,q=p((noise(i,3,1)-.5)*.03,h-.034,s);box(q[0],q[1],q[2],yaw+(noise(i,7,2)-.5)*.012,w*(1-.02*(i%2)),.034,d/4-.008,C.wood.map(v=>v*(.86+.30*noise(i*1.7,2,4))));}
  for(const u of [-1,1]){const q=p(u*w*.40,h-.090,0);box(q[0],q[1],q[2],yaw,.055,.056,d*.94,C.wood.map(v=>v*.74));for(const s of [-1,1])post(p(u*w*.445,0,s*d*.43),p(u*w*.40,h-.04,s*d*.36),.030,C.wood.map(v=>v*.82),5,.026);}}
 // a stool with two cups, and in one of them a sprig of blue
 {const {x,z,r,h}=STOOL,y=floor(x,z);post([x,y+h-.05,z],[x,y+h,z],r,C.wood,12);for(let i=0;i<3;i++){const a=i*2.094+.4;post([x+Math.cos(a)*r*1.02,y,z+Math.sin(a)*r*1.02],[x+Math.cos(a)*r*.62,y+h-.05,z+Math.sin(a)*r*.62],.024,C.wood,5);}
  for(const [dx,dz] of [[-.07,.05],[.08,-.05]])post([x+dx,y+h,z+dz],[x+dx,y+h+.085,z+dz],.030,C.cup,9,.038);for(let i=0;i<5;i++){const a=i*1.257,b=[x+.08+Math.cos(a)*.035,y+h+.22+.03*(i%2),z-.05+Math.sin(a)*.035];post([x+.08,y+h+.07,z-.05],b,.003,C.green,3);post([b[0],b[1]-.012,b[2]],[b[0],b[1]+.012,b[2]],.017,C.flower,6,.010);}}
 // ---- the laboratory: a cage of iron bars, and foot and head of each vessel
 {const {x,z,yaw,w,d,h}=CAGE,A=Math.cos(yaw),B=Math.sin(yaw),y=floor(x,z),p=(u,v,s)=>[x+u*A+s*B,y+v,z-u*B+s*A];for(const v of [.05,h*.5,h])for(const [a,b] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])post(p(a[0]*w/2,v,a[1]*d/2),p(b[0]*w/2,v,b[1]*d/2),.034,C.iron,5);
  for(let i=0;i<=7;i++)for(const s of [-1,1])post(p((i/7-.5)*w,0,s*d/2),p((i/7-.5)*w,h,s*d/2),.020,C.iron,5);for(let i=1;i<5;i++)for(const s of [-1,1])post(p(s*w/2,0,(i/5-.5)*d),p(s*w/2,h,(i/5-.5)*d),.020,C.iron,5);for(let i=1;i<6;i++)post(p((i/6-.5)*w,h,-d/2),p((i/6-.5)*w,h,d/2),.018,C.iron,5);}
 for(const [x,z,r,h] of VESSELS){const y=floor(x,z);post([x,y-.05,z],[x,y+.26,z],r*1.22,C.iron,14,r*1.10);post([x,y+.26+h,z],[x,y+.44+h,z],r*1.10,C.iron,14,r*.72);for(let i=0;i<4;i++){const a=i*1.571+.6;post([x+Math.cos(a)*r*1.06,y+.2,z+Math.sin(a)*r*1.06],[x+Math.cos(a)*r*1.06,y+.3+h,z+Math.sin(a)*r*1.06],.022,C.iron,5);}post([x,y+.44+h,z],[x-.4,y+1.5+h,z-.7],.05,C.iron,6);}
 yield 0;const out=withParts(skin,P,N,T,'things');out.things.tint=Float32Array.from(K);return out;
}
