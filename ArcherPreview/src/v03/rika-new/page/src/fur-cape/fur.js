// (copied from the comparison page by sync.sh: do not change here)
// The fur of the new cape: a soft, thick roll round her neck and along the hood's rim, drawn like Elena's hair and scarf: long silky locks that fall outwards and down from the roll's crest, one over the other, all of
// them lying one way; three flat warm tones and a sheen, few lines, one calm light band from afar. Everything hangs on the ring of frames that trim.js lays each picture (25: place, along, away from the neck, up):
// nothing in here knows her measures. Only shape and movement, no Babylon; how it is painted: fur-paint.js.
const D=Math.PI/180,rnd=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);},smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
export const FUR=Object.freeze({frames:25,
 // the roll across: snug fluffy white fur collar sitting cleanly below the chin (rika-design-0102.jpg)
 off:.0275,over:.0045,wide:.0330,thick:.0185,on:.014,// on: how far it goes on beyond the last frame at each end, towards the brooch
 // rows of locks like shingles, the lowest first: where on the roll they spring (deg: 0 away from the neck, 90 up), how far round they reach (the last two the other way, towards her neck), how many, how wide (m),
 // how high their tips stand off
 rows:[{at:24,reach:64,n:58,wide:.0205,lift:.0040},{at:56,reach:76,n:50,wide:.0220,lift:.0052},{at:88,reach:76,n:48,wide:.0215,lift:.0058},{at:112,reach:70,n:43,wide:.0205,lift:.0056},{at:104,reach:-58,n:37,wide:.0220,lift:.0046},{at:132,reach:-56,n:30,wide:.0225,lift:.0036}]});
// len: how long the ring is up to each frame (m), so that the locks stand evenly
export function buildFur(F=FUR,len=null){
 const P=[],N=[],A=[],B=[],O=[],I=[],last=F.frames-1,L=len??Array.from({length:F.frames},(_,i)=>i*.0275),all=L[last],E=F.on,at=s=>{let i=0;while(i<last-1&&L[i+1]<s)i++;return Math.max(.001,Math.min(last-.001,i+(s-L[i])/Math.max(1e-6,L[i+1]-L[i])));};
 const {off,over,wide:W,thick:H}=F,on=a=>[off+Math.cos(a)*W,over+Math.sin(a)*H],way=a=>{const x=Math.cos(a)/W,y=Math.sin(a)/H,l=Math.hypot(x,y);return [x/l,y/l];},end=s=>.50+.50*smooth(0,.034,Math.min(s,all-s)+E),past=s=>s<0?s:s>all?s-all:0;
 // place in the frame, way out of it, [place on the ring, 0 root … 1 tip, across -1 … 1, a lot], [way out of the roll: away, up; how much it lags; how broad its line of ink], way out of the lock's own outline
 const put=(u,x,y,z,n,t,q,r,m,lag,ink,o)=>{P.push(x,y,z);let l=Math.hypot(...n)||1;N.push(n[0]/l,n[1]/l,n[2]/l);A.push(u,t,q,r);B.push(m[0],m[1],lag,ink);l=Math.hypot(...o)||1;O.push(o[0]/l,o[1]/l,o[2]/l);return P.length/3-1;};
 // the roll under the locks: seen only in the gaps
 const S=7,G=24;for(let i=0;i<=G;i++){const s=-E+(all+2*E)*i/G,e=end(s)*(i===0||i===G?.35:1);for(let k=0;k<S;k++){const a=(-62+k*(262/(S-1)))*D,c=on(a),m=way(a);put(at(s),past(s),off+(c[0]-off)*e*.93,over+(c[1]-over)*e*.93,[0,m[0],m[1]],0,s*78+k*.9,-1,m,0,0,[0,m[0],m[1]]);}}
 for(let i=0;i<G;i++)for(let k=0;k<S-1;k++){const a=i*S+k,b=a+1,c=a+S,d=c+1;I.push(a,c,b,b,c,d);}
 const roll=I.length;let id=0;
 F.rows.forEach((R,r)=>{for(let i=0;i<R.n;i++){id++;const q1=rnd(id),q2=rnd(id+500),q3=Math.round(rnd(id+900)*254)/255,q4=rnd(id+1300),s=Math.max(.003-E,Math.min(all-.003+E,(i+.5+(r%2?.25:-.25)+(q1-.5)*.6)/R.n*(all+2*E)-E)),x0=past(s),e=end(s),u=at(s),big=q4>.76?1.16:q4<.22?.86:1,a0=(R.at+(q2-.5)*16)*D,w=R.wide*(.82+.36*q1)*big*(.72+.28*e)*.5,near=Math.min(s,all-s)+E,side=s<all/2?-1:1,a1=a0-R.reach*D*(.86+.26*q3)*Math.min(1.08,big);
   // all of them lie one way, in slow waves along the roll, each only a little otherwise; at the two ends in front towards the closing
   const g=Math.sin(s*46+.7*r)+.5*Math.sin(s*103+r*2.2),lean=.10*side*(R.reach>0?1:-1)+g*.12+(q4-.5)*.18+side*.55*(1-smooth(0,.05,near)),bow=(q2-.5)*.12+g*.05,tip=R.lift*(.65+.70*q3)*(big>1?1.3:1)*(.6+.4*e);
   const l=Math.hypot((Math.cos(a1)-Math.cos(a0))*W,(Math.sin(a1)-Math.sin(a0))*H)*e+.004,sense=R.reach>0?1:-1;
   const at1=(t,q,h,d)=>{const a=a0+(a1-a0)*t,m=way(a),p=on(a),k=tip*t*t+h;return {m,x:x0+(lean*(.2*t+.8*t*t)+bow*Math.sin(t*5.4)+d*t*t)*l+q*w,y:off+(p[0]-off)*e+m[0]*k,z:over+(p[1]-over)*e+m[1]*k};};
   // out: across (-1, 1) and along (0, 1) for the line of ink
   const put1=(t,q,h,ink,oq,ot,d=0)=>{const p=at1(t,q,h,d),b=at1(t-.06,q,h,d),y=[p.x-b.x,p.y-b.y,p.z-b.z],n=Math.hypot(...y)||1;return put(u,p.x,p.y,p.z,[q*.62,p.m[0],p.m[1]],t,q,q3,p.m,t*t,ink,[oq+ot*y[0]/n,ot*y[1]/n+p.m[0]*.35,ot*y[2]/n+p.m[1]*.35]);};
   // one lock with two ends: the longer one bends, the shorter one parts from it
   const f=q1>.5?1:-1,less=.74+.18*q2,a=put1(0,-.72,.0006,.45,-1,0),b=put1(0,.72,.0006,.45,1,0),c=put1(.42,-1,.0010,.6,-1,0),M=put1(.44,.06*f,.0040,.6,0,.2),x=put1(.42,1,.0010,.6,1,0);
   const X=put1(.76,-.80*f,.0012,.9,-f,.15),Y=put1(.75,-.10*f,.0028,.8,f*.8,.3),T=put1(1,-.50*f,.0014,1.05,-.2*f,1,-.07*f),V=put1(less,.62*f,.0016,1,.3*f,1,.11*f),lo=f>0?c:x,ro=f>0?x:c;
   I.push(a,c,M,a,M,b,b,M,x,lo,X,Y,lo,Y,M,X,T,Y,M,V,ro);}});
 return {n:P.length/3,roll,P:Float32Array.from(P),N:Float32Array.from(N),A:Float32Array.from(A),B:Float32Array.from(B),O:Float32Array.from(O),I:Uint16Array.from(I)};}

// The hair comes a moment after the roll: a few millimetres against the way it goes, never more, on a spring without a swing of its own, solved for the time that has passed: whatever the picture rate, nothing trembles.
export const LAG=Object.freeze({late:.011,most:.0055,soon:.045,spring:15});
export function createLag(n,L=LAG){const was=new Float64Array(n*3),at=new Float64Array(n*3),v=new Float64Array(n*3),s=new Float64Array(n*3);let begun=false;
 return {rest(){begun=false;},step(dt,ring,sway){
  if(!begun||!(dt>0)){for(let i=0;i<n;i++)for(let e=0;e<3;e++){const k=i*3+e;if(!begun)at[k]=v[k]=s[k]=0;was[k]=ring[i*16+e];sway[i*4+e]=at[k];}begun=true;return;}
  const g=1-Math.exp(-dt/L.soon),w=L.spring,E=Math.exp(-w*dt);for(let i=0;i<n;i++){const k=i*3,o=i*16;for(let e=0;e<3;e++){const u=(ring[o+e]-was[k+e])/dt;was[k+e]=ring[o+e];s[k+e]+=(Math.max(-20,Math.min(20,u))-s[k+e])*g;}
   const m=Math.hypot(s[k],s[k+1],s[k+2]),f=m>1e-5?-L.most*Math.tanh(m*L.late/L.most)/m:0;for(let e=0;e<3;e++){const q=k+e,to=s[q]*f,x=at[q]-to,d=(v[q]+w*x)*dt;v[q]=(v[q]-w*d)*E;at[q]=to+(x+d)*E;sway[i*4+e]=at[q];}}}};}
