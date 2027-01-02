// (copied from the comparison page by sync.sh: do not change here)
// The cloth of the new cape: heavy wool. A net of 41 columns (from her right front edge round behind her to the left one) and 12 rows (neck to hem). How it comes to rest on her arms, however she holds them, was worked out
// beforehand (drapes.js); that shape, set on her as she stands in THIS picture, is where every place is at home. On top of it come only two things:
//  1. it has weight: an arm that rises takes it along, an arm that sinks leaves it in the air, and it falls after it: each place comes home like a damped pendulum (longer the lower it hangs), swings over once and rests.
//     The same when she starts, stops or turns. Running, the hem stays back a hand's breadth.
//  2. it gives way: whatever of her would come through lifts the cloth off, always outwards, and lets it sink again slowly. The cloth over a knee or an elbow stands like a tent, without a corner.
// Both are worked out for the time that has passed, whatever that is: 60 or 240 pictures a second, even or not, give the same cape; and when she stands still nothing is left that could move.
// (Until 13:00 this was a net of threads under gravity; that solver still works out the drapes: cape2/lab/solver.js. In front of the author it trembled and was caught on the sheath: he has no use for that here.)
// No Babylon in here: the same file runs in the lab (cape2/lab) against every recorded movement. Nothing is made anew from picture to picture.
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sq=Math.sqrt,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);},min1=v=>v<1?v:1;
export const CLOTH=Object.freeze({
 half:20,rows:12,fine:2,
 // Short elbow-length A-line shoulder cape (2027-01-02, user rika-design-0102.jpg):
 // Asymmetric front opening (covers Rika's right chest wider, opens toward her left from the center moon clasp),
 // straight triangle/trapezoid A-line widening cleanly down to the flat horizontal hem (widest at hem, zero jar pinch).
 cut:[[0,13,.365],[4,42,.386],[10,92,.425],[16,144,.380],[20,180,.366]],
 cutR:[[0,13,.365],[4,42,.386],[10,92,.425],[16,144,.380],[20,180,.366]],
 cutL:[[0,42,.366],[4,69,.394],[10,102,.436],[16,148,.382],[20,180,.366]],
 round:.06,
 // how much cloth lies round her at a distance s from the neck, as a share of a flat circle: snug over shoulders, neat A-line flare below
 full:[.68,.13,.76],hangs:[.54,.13,.38],
 // the last row that goes with her chest; upper chest stays snug and closed, lower hem swings softly
 from:4,
 // the pendulum: its length against the cloth's own (longer: slower), its damping (1: comes back without swinging over), the quickest a short piece may be (1/s)
 long:1.12,calm:.82,quick:12,
 // how much of it is left behind: of her own starts and stops, of her turns, of what an arm does to it; and how far a place can stay behind at most (as a share of what hangs above it)
 left:[.18,.11,.10],most:.34,
 // running it streams back smoothly along airflow (deg) without flaring front panels open; falling stands out gently
 back:[10.5,4.8,.20],fall:.28,
 // no quicker than this does an arm take it along (m/s, seen from her neck); how quickly the first rows, which lie on her, settle again (1/s)
 hurry:7,settle:15,
 // nothing makes the hanging cloth quicker than this, seen from her neck (m/s): heavy cloth is never flung (what lies on shoulder and upper arm goes with them); and how far it may be drawn out for a moment when an arm goes up
 // quicker than that (of its length)
 give:1.25,
 fastest:7,
 // what presses against her swings only by this share
 inward:.22,
 // the tent over what lifts it: tighter lateral/downward falloff and prompt gravity settling (<0.5s return when arm lowers) without saddle stir-jump kinks
 tent:[1.85,.25,3.00],rise:[.055,.065,.10],sweep:16,sink:[.11,.22],air:[.0034,.0046],thin:.021,
 // (over neck and shoulders, the first four rows, only so much of that across)
 soften:.65,
 // steeper tent falloff over arms so elbows don't puff wide wings while still clearing sleeves cleanly
 over:.82,
 // an arm that presses from within takes the cloth along smoothly (no frame-to-frame horse-reins jitter) and drops back with gravity within 1s
 push:.075,takes:[.035,.11,.22],plumb:.85,
 // how far the drawn cloth stays off her arms (m)
 limb:.005,
});
// angle (deg from the front, + by her left) and length of each column; tip: 0 for smooth flat A-line hem (no sharp corner tips)
export function cutOf(spec=CLOTH){
 const h=spec.half,C=2*h+1,ang=new Float64Array(C),len=new Float64Array(C),tip=new Uint8Array(C),o=spec.round;
 const sampleSide=(T,k)=>{let i=0;while(i<T.length-2&&k>=T[i+1][0])i++;const [k0,a0,l0]=T[i],[k1,a1,l1]=T[i+1],t=(k-k0)/Math.max(1e-6,k1-k0),a=mix(a0,a1,t),l=mix(l0,l1,t);return [a,l];};
 const TR=spec.cutR??spec.cut,TL=spec.cutL??spec.cut;
 for(let k=0;k<=h;k++){
  const [aR,lR]=sampleSide(TR,k),[aL,lL]=sampleSide(TL,k);
  ang[k]=-aR;len[k]=lR;
  if(k<h){ang[C-1-k]=aL;len[C-1-k]=lL;}
 }
 void o;
 return {ang,len,C,tip};
}
// ring: the neck's line at rest, one place for each column (bind pose, m); held: [index of particle …] kept where `pin` says (all of row 0, the yoke, and the front edges down to the brooch)
export function createCloth({ring,held,spec=CLOTH}){
 const {ang,len,C,tip}=cutOf(spec),R=spec.rows,N=C*R,X=new Float64Array(N*3),V=new Float64Array(N*3),free=new Uint8Array(N).fill(1),pin=new Float64Array(held.length*3),down=new Float64Array(C),flat=new Float64Array(N),wide=new Float64Array(N);for(const i of held)free[i]=0;
 for(let c=0;c<C;c++)down[c]=len[c]/(R-1);const share=(T,s)=>T[0]*Math.min(s,T[1])+T[2]*Math.max(0,s-T[1]);
 for(let r=0;r<R;r++)for(let c=0;c<C-1;c++){const w0=Math.hypot(ring[c*3+3]-ring[c*3],ring[c*3+4]-ring[c*3+1],ring[c*3+5]-ring[c*3+2]),s=(len[c]+len[c+1])/2*r/(R-1),da=((ang[c]-ang[c+1]+720)%360)*D;flat[r*C+c]=w0+da*share(spec.full,s);wide[r*C+c]=Math.hypot(flat[r*C+c],(down[c+1]-down[c])*r);}
 // how far a row may be lifted: snug over shoulders (r=1..4) and localized clearance over lower arms/body/sheath (r=5..11)
 const most=[0,.018,.022,.026,.042,.095,.180,.260,.295,.295,.295,.295],mostA=[0,.004,.008,.018,.042,.15,.22,.28,.32,.32,.32,.32],mostS=[0,0,0,.02,.04,.08,.12,.14,.16,.16,.16,.16],
  // front closure shield: keep collar-to-chest front edges (d=0..4) closed over chest during walk/run/riding/swordplay while allowing gentle hem sway and full side over-arm clearance
  lies=Float64Array.from({length:C},(_,c)=>.35+.65*smooth(1,5,Math.min(c,C-1-c))),
  frontAllow=Float64Array.from({length:N},(_,i)=>{const r=i/C|0,c=i%C,de=Math.min(c,C-1-c);const upper=1-(1-smooth(3.5,9.5,r))*.92;const hem=1-(1-smooth(.8,5.2,de))*.88;return mix(hem,1,smooth(.8,5.2,de)*upper);});
 const h20=(C-1)/2,FROM=spec.from,FREE=(FROM+1)*C,TAU=Math.PI*2;
 // ---- each place's pendulum: its own time, how far it can stay behind
 const om=new Float64Array(N).fill(spec.settle),far=new Float64Array(N),hang=new Float64Array(N),half=Float64Array.from({length:C},(_,c)=>smooth(16,24,c)),upAt=new Float64Array(C),goes=new Float64Array(C),under=[new Float64Array(C),new Float64Array(C)],front=Float64Array.from({length:C},(_,c)=>1-smooth(5,11,c)),ring_=new Float64Array(N*4),lag=new Float64Array(N*5),rate=new Float64Array(N*5),seen=new Float64Array(N*3),B6=new Float64Array(14);
 for(let c=0;c<C;c++){for(let r=FROM+1;r<R;r++){const i=r*C+c,l=down[c]*(r-FROM);hang[i]=l;/* no two columns quite alike: the hem does not swing as one board */om[i]=Math.min(spec.quick,sq(9.8/(spec.long*l)))*(1+.05*Math.sin(c*1.3)+.03*Math.sin(c*2.9+1));far[i]=l*spec.most;}}
 // Where each place is against its home. Round her (rad), farther out and higher (m): what an arm has left in the air comes home round her body, never through it; to her left and ahead (m): what stays behind her own starts and
 // stops. lag: how much, rate: how quickly that changes; ring_: where its home was in the picture before (which way from the middle of her: left, ahead; how far; how high). What lifts it: her body, the sheath, an arm
 const S=new Float64Array(N),S5=new Float64Array(N),SA_=new Float64Array(N),D5=new Float64Array(N),raw=new Float64Array(N),raw5=new Float64Array(N),rawA=new Float64Array(N),outA=new Float64Array(N*3),soft=new Float64Array(N),out=new Float64Array(N*3),out5=new Float64Array(N*3),next=new Int16Array(N),next2=new Int16Array(N),next3=new Int16Array(N),tPush=new Float64Array(N*3);let touchSettling=false;
 // Single continuous upper-arm radial envelope: keeps cloth outside both upper arms in any direction (0mm effect at rest, smooth gravity return within 1s)
 const envRaw=new Float64Array(N),envSoft=new Float64Array(N),envCur=new Float64Array(N);let envSettling=false;
 const envRowW=Float64Array.from({length:R},(_,r)=>r<2?0:smooth(1.8,3.2,r));
 const envFrontW=Float64Array.from({length:N},(_,i)=>{const r=i/C|0,c=i%C,de=Math.min(c,C-1-c);return r<2?0:smooth(.6,3.2,de);});
 const armSpheres=new Float64Array(48);let armUprightW=0;const armFrame=new Float64Array(12);
 const apart=new Float64Array(N),at0=new Float64Array(3),v0=new Float64Array(3),vs=new Float64Array(3),air=new Float64Array(3),f0=new Float64Array(3);let limb=null,lain=null,atHome=null,sideU=null,sideF=null;let spin0=0,known=0,fast=0,flutterT=0,K=null,arms=null,started=false,count=0;
 // ---- the skirt: seen from the middle of her hips the cloth is always farther out than the leather, at every height and all round
 const SR=new Float64Array(24),SY=new Float64Array(24),SA=new Float64Array(24),SF=new Float64Array(12),TR=new Float64Array(96),TY=new Float64Array(96),TS=new Float64Array(96);let hasSkirt=false,topY=0,lowY=0,wideR=0;
 const angle=(y,x)=>{const a=Math.abs(x),b=Math.abs(y),m=a>b?a:b,n=a>b?b:a,q=n/(m+1e-12),s=q*q;let r=((-.0464964749*s+.15931422)*s-.327622764)*s*q+q;if(b>a)r=1.5707963268-r;if(x<0)r=3.1415926536-r;return y<0?-r:r;};
 function skirtAt(Z){// the strips' outsides in the hips' own frame: height and radius
  for(let e=0;e<12;e++)SF[e]=Z[72+e];for(let a=3;a<12;a+=3){const l=1/sq(SF[a]*SF[a]+SF[a+1]*SF[a+1]+SF[a+2]*SF[a+2]);SF[a]*=l;SF[a+1]*=l;SF[a+2]*=l;}
  for(let q=0;q<24;q++){const o=q*3,x=Z[o]-SF[0],y=Z[o+1]-SF[1],z=Z[o+2]-SF[2],a=x*SF[3]+y*SF[4]+z*SF[5],b=x*SF[9]+y*SF[10]+z*SF[11];SR[q]=sq(a*a+b*b);SA[q]=angle(a,b);SY[q]=x*SF[6]+y*SF[7]+z*SF[8];}
  // all round in 32 directions, between where the strips stand
  for(let j=0;j<3;j++){let q=0,a0=SA[j],a1=SA[3+j];while(a1<a0)a1+=TAU;const first=a0;let n=Math.ceil(a0/TAU*32-1e-9);for(let e=0;e<32;e++,n++){const a=n*TAU/32;while(a>a1&&q<7){q++;a0=a1;a1=SA[((q+1)&7)*3+j];while(a1<a0)a1+=TAU;if(q===7)a1=first+TAU;}const t=clamp((a-a0)/(a1-a0+1e-9),0,1),u=q*3+j,v=((q+1)&7)*3+j,o=(((n%32)+32)%32)*3+j;TR[o]=SR[u]+(SR[v]-SR[u])*t+.024*t*(1-t);TY[o]=SY[u]+(SY[v]-SY[u])*t;}}
  topY=-9;lowY=9;wideR=0;for(let e=0;e<96;e+=3){if(TY[e]>topY)topY=TY[e];if(TY[e+2]<lowY)lowY=TY[e+2];for(let j=0;j<3;j++)if(TR[e+j]>wideR)wideR=TR[e+j];TS[e]=(TR[e+1]-TR[e])/(TY[e+1]-TY[e]-1e-9);TS[e+1]=(TR[e+2]-TR[e+1])/(TY[e+2]-TY[e+1]-1e-9);}}
 // how far out the leather is at the height y in one of the 32 directions
 const strip=(o,y)=>{const y1=TY[o+1];if(y>=y1){const d=y-TY[o];return d<0?TR[o]+d*TS[o]:TR[o];}const y2=TY[o+2];return TR[o+1]+((y>y2?y:y2)-y1)*TS[o+1];};
 // how much a place is too near to the skirt (m, straight out from her hips); its way out is left in `sx sy sz`
 const way=new Float64Array(3);let sx=0,sy=0,sz=0,lack=0;function inSkirt(X,Y,Z,gap){lack=-1;const x=X-SF[0],y=Y-SF[1],z=Z-SF[2];if(x*x+y*y+z*z>.13)return 0;const h=x*SF[6]+y*SF[7]+z*SF[8];if(h>topY+.02||h<lowY-.004)return 0;const a=x*SF[3]+y*SF[4]+z*SF[5],b=x*SF[9]+y*SF[10]+z*SF[11],r=sq(a*a+b*b);if(r>wideR+gap)return 0;const g=(angle(a,b)/TAU*32+32)%32,q=(g|0)*3,f=g-(g|0),n=q===93?0:q+3;
  // (the last two centimetres above the belt and at the hem it lets go softly: no edge on which the cloth could jump)
  const low=TY[q+2]+(TY[n+2]-TY[q+2])*f,top=TY[q]+(TY[n]-TY[q])*f,k=clamp((h-low+.004)/.02,0,1)*clamp((top+.02-h)/.02,0,1);const need=lack=strip(q,h)*(1-f)+strip(n,h)*f+gap-r;if(k<=0||need<=0)return 0;const m=1/(r+1e-6);way[0]=sx=(SF[3]*a+SF[9]*b)*m;way[1]=sy=(SF[4]*a+SF[10]*b)*m;way[2]=sz=(SF[5]*a+SF[11]*b)*m;return need*k;}
 // ---- the bodies as they are asked: middle, axis (a unit), half its length, thickness in the middle and how much it grows towards the second end (m per m), the ball round it, how far out its far side can matter (m), plus precomputed a=half+thick, a*a, far=a+farRange
 const BT=15;let bodies=null,kind=null,mids=null;
 // out of a body: how far from x y z along the way w until it is clear; 0 if it is outside already
 function exit(x,y,z,wx,wy,wz,k,gap,thin){const B=bodies,o=k*BT,ux=B[o+3],uy=B[o+4],uz=B[o+5],half=B[o+6],rm=B[o+7],rt=B[o+8];x-=B[o];y-=B[o+1];z-=B[o+2];let s=0;for(let n=0;n<5;n++){let t=x*ux+y*uy+z*uz;t=t<-half?-half:t>half?half:t;const px=x-ux*t,py=y-uy*t,pz=z-uz*t;let rad=rm+rt*t;if(rad<thin)rad=thin;rad+=gap;const c=px*px+py*py+pz*pz-rad*rad;if(c>=-1e-7)return s;const b=px*wx+py*wy+pz*wz,g=sq(b*b-c)-b;s+=g;x+=wx*g;y+=wy*g;z+=wz*g;}return s;}
 // How much she stirs: the quickest of her arms and legs against her neck (m/s); it is noticed at once and forgotten in a fifth of a second. Standing still nothing lifts the cloth quickly: it has only slid there
 let stir=1;function stirs(n,dt,a,b,c){let m=0;const Kl=K,B=bodies,Z=mids,ar=arms;for(let k=0;k<n;k++){const o=k*9,e=k*3,q=k*BT,ax=Kl[o],ay=Kl[o+1],az=Kl[o+2],dx=Kl[o+3]-ax,dy=Kl[o+4]-ay,dz=Kl[o+5]-az,cx=ax+dx*.5,cy=ay+dy*.5,cz=az+dz*.5,x=cx-a,y=cy-b,z=cz-c,s=ar[k],arm=s===1||s===2||s>6;if(known&&s>0&&ay>-20){const u=x-Z[e],v=y-Z[e+1],w=z-Z[e+2],d=u*u+v*v+w*w;if(d>m)m=d;}Z[e]=x;Z[e+1]=y;Z[e+2]=z;
   const l=sq(dx*dx+dy*dy+dz*dz)+1e-9,i=1/l,ra=Kl[o+6],rb=Kl[o+7],thick=ra>rb?ra:rb,thin=arm||k===n-3?spec.thin:s===5?.062:0,half=l*.5,pad=(thick>thin?thick:thin)+.0075,farR=s===5?.43:s===4?.23:arm?.29:s===6?.07:.13,radSum=half+pad;B[q]=cx;B[q+1]=cy;B[q+2]=cz;B[q+3]=dx*i;B[q+4]=dy*i;B[q+5]=dz*i;B[q+6]=half;B[q+7]=(ra+rb)*.5;B[q+8]=(rb-ra)*i;B[q+9]=thin;B[q+10]=pad;B[q+11]=farR;B[q+12]=radSum;B[q+13]=radSum*radSum;B[q+14]=radSum+farR;kind[k]=s===5?1:arm?2:0;}
  const v=known?smooth(.06,.7,sq(m)/dt):1;stir=v>stir?v:stir+(v-stir)*(1-Math.exp(-dt/.2));}
 // Patch by patch (five columns, three rows): the ball round a patch as it lies now
 const PC=5,PR=3,BC=Math.ceil(C/PC),BR=Math.ceil(R/PR),PW=new Float64Array(12),WAYS=[out,out5,outA],near=new Uint8Array(128),airAt=Float64Array.from({length:N},(_,i)=>spec.air[0]+(spec.air[1]-spec.air[0])*Math.min(1,(i/C|0)/5)),leather=new Uint8Array(N);
 let bx=0,by=0,bz=0,bR=0;function ballOf(r0,r1,c0,c1){const Y=X;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let r=r0;r<r1;r++)for(let o=(r*C+c0)*3,e=(r*C+c1)*3;o<e;o+=3){const x=Y[o],y=Y[o+1],z=Y[o+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
  const a=(x0+x1)*.5,b=(y0+y1)*.5,g=(z0+z1)*.5;let m=0;for(let r=r0;r<r1;r++)for(let o=(r*C+c0)*3,e=(r*C+c1)*3;o<e;o+=3){const x=Y[o]-a,y=Y[o+1]-b,z=Y[o+2]-g,d=x*x+y*y+z*z;if(d>m)m=d;}bx=a;by=b;bz=g;bR=sq(m);}
 // What lifts the cloth: along its own way out, from where it would hang, the far side of every body it meets. What lies farther out than the cloth is let go softly: an arm before the cape stays before it (over 2 to 8 cm), a leg
 // that kicks out takes the cloth along (up to a fifth of a metre), and so does the sheath, whichever side of it the cloth belongs to.
 // Who comes into question: her trunk (two thirds of all bodies) goes with the cloth. Each place keeps a short list of its bodies, with a hand's breadth to spare, and the patches make theirs anew in turn: those of what swings
 // within a twentieth of a second, the others (all of them when she stands) within a seventh. Arms, legs, sheath and straps are looked through in every picture, by the patch; only while she stands they are in the lists too.
 const OWN=28,own=new Uint8Array(N*OWN),nown=new Uint8Array(N),whole=new Uint8Array(BC*BR),ask=new Int32Array(N*40);let order=null,trunks=0,turnNo=0,quiet=false,capeLowY=-1e9;
 function meet(n,dt){const B=bodies,ar=arms,kd=kind;if(!order||order.length!==n){const a=[],b=[];for(let k=0;k<n;k++)(k>=n-4||ar[k]>0&&ar[k]!==3?b:a).push(k);order=Uint8Array.from([...a,...b]);trunks=a.length;}
  quiet=known>1&&stir<.05;const long=Math.max(1,Math.min(12,.14/dt|0)),short=quiet?long:Math.max(1,Math.min(6,.055/dt|0));turnNo=(turnNo+1)%27720;let m=0;const floorCut=capeLowY-.07;
  for(let br=0;br<BR;br++)for(let bc=0;bc<BC;bc++){const b=br*BC+bc,mine=known<2||(br<2?(b+turnNo)%long===0:(b+turnNo)%short===0),limbs=!quiet||!(mine||whole[b]);if(!mine&&!limbs)continue;const r0=br?br*PR:1,r1=Math.min(R,br*PR+PR),c0=bc*PC,c1=Math.min(C,c0+PC);ballOf(r0,r1,c0,c1);const mx=bx,my=by,mz=bz,mR=bR;
   // its three ways out, taken together, and how far the single ones (its corners) lie off them
   for(let f=0;f<3;f++){const W=WAYS[f],q=f*4,a=(r0*C+c0)*3,g=(r0*C+c1-1)*3,h=((r1-1)*C+c0)*3,j=((r1-1)*C+c1-1)*3,x=W[a]+W[g]+W[h]+W[j],y=W[a+1]+W[g+1]+W[h+1]+W[j+1],z=W[a+2]+W[g+2]+W[h+2]+W[j+2],m=1/(sq(x*x+y*y+z*z)+1e-9),wx=x*m,wy=y*m,wz=z*m;let e=0;for(let v=0;v<4;v++){const o=v===0?a:v===1?g:v===2?h:j,dx=W[o]-wx,dy=W[o+1]-wy,dz=W[o+2]-wz,d=dx*dx+dy*dy+dz*dz;if(d>e)e=d;}PW[q]=wx;PW[q+1]=wy;PW[q+2]=wz;PW[q+3]=sq(e)*1.1+.02;}
   // who can be met by the patch at all: j from ja to jb of the order; more: to spare (m)
   if(mine){whole[b]=quiet?1:0;let np=0;for(let j=0,z=quiet?n:trunks;j<z;j++){const k=order[j],o=k*BT;if(B[o+1]+B[o+14]<floorCut)continue;const q=kd[k]*4,px=B[o]-mx,py=B[o+1]-my,pz=B[o+2]-mz,wx=PW[q],wy=PW[q+1],wz=PW[q+2],so=px*wx+py*wy+pz*wz,dd=px*px+py*py+pz*pz,wide=PW[q+3],e=wide*sq(dd)+mR+.05,a=B[o+6]+B[o+10],near_=a+mR+.06;if(dd>near_*near_){if(so<-a-e||so-e>a+B[o+11]||dd-so*so>(a+e)*(a+e))continue;const v=Math.abs(B[o+3]*wx+B[o+4]*wy+B[o+5]*wz)+wide;if(so<-B[o+6]*(v<1?v:1)-B[o+10]-e)continue;}near[np++]=k;}
    for(let r=r0;r<r1;r++)for(let c=c0;c<c1;c++){const i=r*C+c,j=i*3,at=i*OWN,X0=X[j],Y0=X[j+1],Z0=X[j+2];let q=0;for(let e=0;e<np&&q<OWN;e++){const k=near[e],o=k*BT,f=kd[k],W=WAYS[f],x=X0-B[o],y=Y0-B[o+1],z=Z0-B[o+2],ux=B[o+3],uy=B[o+4],uz=B[o+5],half=B[o+6],s=ux*x+uy*y+uz*z,t=s<-half?-half:s>half?half:s,d2=x*x+y*y+z*z,l=B[o+7]+B[o+8]*t+.062;if(d2+t*(t-2*s)<l*l){own[at+q++]=k|128;continue;}
      const wx=W[j],wy=W[j+1],wz=W[j+2],d1=wx*x+wy*y+wz*z,v=wx*ux+wy*uy+wz*uz,a=half+B[o+10]+.05;if(d1>half*(v<0?-v:v)+B[o+10]+.05||-d1>a+B[o+11]||d2-d1*d1>a*a)continue;own[at+q++]=k;}nown[i]=q;}}
   if(limbs)for(let g=trunks;g<n;g++){const k=order[g],o=k*BT;if(B[o+1]+B[o+14]<floorCut)continue;const cx=B[o],cy=B[o+1],cz=B[o+2],half=B[o+6],thick=B[o+10],f=kd[k],q=f*4,px=cx-mx,py=cy-my,pz=cz-mz,wx=PW[q],wy=PW[q+1],wz=PW[q+2],so=px*wx+py*wy+pz*wz,dd=px*px+py*py+pz*pz,wide=PW[q+3],e=wide*sq(dd)+mR,a=half+thick,aa=a*a,far=a+B[o+11];if(so<-a-e||so-e>far||dd-so*so>(a+e)*(a+e))continue;const v=Math.abs(B[o+3]*wx+B[o+4]*wy+B[o+5]*wz)+wide,ext=half*(v<1?v:1)+thick;if(so<-ext-e)continue;
    const W=WAYS[f];for(let r=r0;r<r1;r++)for(let i=r*C+c0,z=r*C+c1;i<z;i++){const j=i*3,x=X[j]-cx,y=X[j+1]-cy,z=X[j+2]-cz,d1=W[j]*x+W[j+1]*y+W[j+2]*z;if(d1>ext||-d1>far||x*x+y*y+z*z-d1*d1>aa)continue;ask[m++]=i<<7|k;}}}
  for(let i=C;i<N;i++){const j=i*3,X0=X[j],Y0=X[j+1],Z0=X[j+2];for(let g=i*OWN,e=g+nown[i];g<e;g++){const k=own[g]&127,f=kd[k];if(f!==0&&!quiet)continue;const o=k*BT,W=WAYS[f],x=X0-B[o],y=Y0-B[o+1],z=Z0-B[o+2],d1=W[j]*x+W[j+1]*y+W[j+2]*z;if(d1>B[o+12]||-d1>B[o+14]||x*x+y*y+z*z-d1*d1>B[o+13])continue;ask[m++]=i<<7|k;}}
  return m;}
 // the exact question, for the m of them that are left
 function lift(m){const B=bodies,ar=arms;for(let g=0;g<m;g++){const code=ask[g],k=code&127,i=code>>7,j=i*3,o=k*BT,f=kind[k],W=WAYS[f],O=f===0?raw:f===1?raw5:rawA,x=X[j]-B[o],y=X[j+1]-B[o+1],z=X[j+2]-B[o+2],ux=B[o+3],uy=B[o+4],uz=B[o+5],half=B[o+6],thin=B[o+9],wx=W[j],wy=W[j+1],wz=W[j+2],d1=wx*x+wy*y+wz*z;
   // where the way passes closest to its axis (t along it, sn along the way), and how far from it (squared)
   const b1=wx*ux+wy*uy+wz*uz,e1=ux*x+uy*y+uz*z,den=1-b1*b1,up=e1-b1*d1,t=den<1e-9?0:up>half*den?half:up<-half*den?-half:up/den,sn=t*b1-d1,h2=x*x+y*y+z*z+t*(t-2*e1)-sn*sn,gap=airAt[i];let rad=B[o+7]+B[o+8]*t;if(rad<thin)rad=thin;rad+=gap;const in2=rad*rad-h2;if(in2<=0||sn<0&&in2<sn*sn*den)continue;/* (beside the way, or wholly behind the cloth) */
   const ax=X[j]+wx*sn,ay=X[j+1]+wy*sn,az=X[j+2]+wz*sn,far=sn+exit(ax,ay,az,wx,wy,wz,k,gap,thin);if(far<=O[i])continue;
   // (how far out its near side is; only asked where that can matter)
   const side=ar[k],c=i%C,cl=side>6?under[side-7][c]:side===1||side===2?under[side-1][c]:1,u0=side===5?.05:side===4?.12:side===6?0:f===2?.02+.22*cl:.05,u1=side===5?.12:side===4?.22:side===6?.06:f===2?.08+.26*cl:.12;let v=far*smooth(0,.3,1-sq(h2>0?h2:0)/rad);if(f===2)v*=cl*frontAllow[i];/* an arm lifts its own half without prying closed chest panels open */else if(side===5)v*=1-smooth(0,.022,sn);/* what lies on the sheath and has sunk into it, not what hangs beside or below it */if(sn>u0)v*=1-smooth(u0,u1,sn-exit(ax,ay,az,-wx,-wy,-wz,k,gap,thin));if(v>O[i])O[i]=v;}}
 // What is left behind in the air never gets through an arm: seen from the arm it stays on the side where its home is; near by at once, farther off the more it may lag (a tent over the arm). H: homes, p: wear's pose
 // An arm that comes from within takes the cloth along softly, in a few hundredths of a second (what it is ahead by does not show: the cloth is drawn before it), and lets it go more slowly.
 const T0=new Float64Array(N*3),TV=new Float64Array(N*3);let taken=false,tvSettling=false,tentSettling=false;function give(H,p,dt){const on=p.press[0]>.02||p.press[1]>.02;if(!on&&!taken)return;T0.set(X);if(on)tentArms(H,p);const a=known?1-Math.exp(-dt/spec.takes[0]):1,b=known?1-Math.exp(-dt/(spec.takes[1]+(spec.takes[2]-spec.takes[1])*fast)):1;/* (running it stays out over the steps, it does not flap with the elbows) */taken=false;for(let i=3*C;i<N;i++){const o=i*3,x=X[o]-T0[o],y=X[o+1]-T0[o+1],z=X[o+2]-T0[o+2],u=TV[o],v=TV[o+1],w=TV[o+2],k=x*x+y*y+z*z>=u*u+v*v+w*w?a:b;TV[o]=u+(x-u)*k;TV[o+1]=v+(y-v)*k;TV[o+2]=w+(z-w)*k;if(Math.abs(TV[o]-u)+Math.abs(TV[o+1]-v)+Math.abs(TV[o+2]-w)>1.5e-4)tvSettling=true;if(Math.abs(TV[o])+Math.abs(TV[o+1])+Math.abs(TV[o+2])>1e-6)taken=true;X[o]=T0[o]+TV[o];X[o+1]=T0[o+1]+TV[o+1];X[o+2]=T0[o+2]+TV[o+2];}
  // Keep standing cape falling plumb without jar pinch; in running/combat ease plumb so swinging elbows don't balloon the hem sideways
  const stride=Math.max(fast,1-p.shut);
  if(taken){const keep=mix(.94,.52,smooth(.05,.45,stride));for(let i=4*C;i<N;i++){const o=i*3,e=o-C*3,x=TV[e],z=TV[e+2],h=sq(x*x+z*z);if(h<1e-4)continue;const lack=h*keep-(TV[o]*x+TV[o+2]*z)/h;if(lack>0){const k=lack/h;TV[o]+=x*k;TV[o+2]+=z*k;X[o]+=x*k;X[o+2]+=z*k;}}}}
 const OV2=sq(1+spec.over*spec.over),OV1=spec.over/OV2;function tentArms(H,p){for(let s=0;s<2;s++){const cv=p.press[s];if(cv<.02)continue;for(let g=0;g<2;g++){const L=p.limb,W=p.wrist,q=s*6,w=s*3,ax=g?L[q+3]:L[q],ay=g?L[q+4]:L[q+1],az=g?L[q+5]:L[q+2],dx=(g?W[w]:L[q+3])-ax,dy=(g?W[w+1]:L[q+4])-ay,dz=(g?W[w+2]:L[q+5])-az,dd=1/(dx*dx+dy*dy+dz*dz+1e-9),R1=g?.031:.035,c0=s?h20:0,c1=s?C:h20+1;for(let r=3;r<R;r++)for(let c=c0;c<c1;c++){const ii=r*C+c,fa=frontAllow[ii];if(fa<.08)continue;const o=ii*3,x=X[o]-ax,y=X[o+1]-ay,z=X[o+2]-az,hx=H[o]-ax+outA[o]*.35,hy=H[o+1]-ay+outA[o+1]*.35,hz=H[o+2]-az+outA[o+2]*.35;let t=(x*dx+y*dy+z*dz)*dd,v=(hx*dx+hy*dy+hz*dz)*dd;t=t<0?0:t>1?1:t;v=v<0?0:v>1?1:v;const x1=x-dx*t,y1=y-dy*t,z1=z-dz*t,a1=hx-dx*v,b1=hy-dy*v,e1=hz-dz*v,m0=sq(a1*a1+b1*b1+e1*e1)+1e-9,m=1/m0,near_=m0>R1*.7?1:m0<R1*.25?0:smooth(R1*.25,R1*.7,m0);if(near_<=0)continue;const n0=a1*m,n1=b1*m,n2=e1*m,along=x1*n0+y1*n1+z1*n2,q2=x1*x1+y1*y1+z1*z1-along*along,off=sq(q2>0?q2:0),need=off<R1*OV1?sq(R1*R1-off*off):R1*OV2-off*spec.over/* (round the arm, then straight off it: cloth over a pole) */,k=Math.min((need-along)*near_*cv*fa,mostA[r]*fa);/* (upper chest front panels stay closed; lower hem and side over-arm drape stay clear of sleeves) */if(k>0){X[o]+=n0*k;X[o+1]+=n1*k;X[o+2]+=n2*k;}}}}}
 // Single continuous 3D spherical-capsule rule: regardless of arm direction (run swing, 4-combo slashes, guards, push),
 // any cloth vertex whose radial ray intersects either upper-arm/puff-sleeve capsule (S -> E, true 3D distance h2 = perp^2 + du^2)
 // stays outside that capsule surface; vertices away from the arm (e.g. lower hem while riding, or standing rest inside the A-line) receive 0mm displacement.
 // Smooth continuous asymmetric follower (up tau=0.012s, down tau=0.14s) returns to exact rest shape within 1s when the arm lowers.
 function armEnvelope(dt,p){
  envSettling=false;armUprightW=0;
  const uprightW=smooth(.45,.85,p.upright);
  envRaw.fill(0);
  if(uprightW>.001&&p.limb){
   const l=p.left,u=p.up,f=p.front,a=p.at;
   const l0=l[0],l1=l[1],l2=l[2],u0=u[0],u1=u[1],u2=u[2],f0x=f[0],f1x=f[1],f2x=f[2],ax0=a[0],ay0=a[1],az0=a[2];
   armFrame[0]=ax0;armFrame[1]=ay0;armFrame[2]=az0;armFrame[3]=l0;armFrame[4]=l1;armFrame[5]=l2;armFrame[6]=u0;armFrame[7]=u1;armFrame[8]=u2;armFrame[9]=f0x;armFrame[10]=f1x;armFrame[11]=f2x;
   // 6 spheres along each upper arm S -> E:
   // coarse cloth tent uses slim radii (zero standing bulge & zero horse jitter), while fine sheet uses true puff-sleeve skin radii for exact 0mm surface clearance
   const Ts=[.10,.25,.50,.75,.95,1.05],Rs=[.038,.044,.050,.051,.048,.040],RsFine=[.042,.050,.058,.059,.054,.043];
   let pi=0;
   for(let s=0;s<2;s++){
    const q=s*6,sx=p.limb[q]-ax0,sy=p.limb[q+1]-ay0,sz=p.limb[q+2]-az0,ex=p.limb[q+3]-ax0,ey=p.limb[q+4]-ay0,ez=p.limb[q+5]-az0;
    const sl=sx*l0+sy*l1+sz*l2,su=sx*u0+sy*u1+sz*u2,sf=sx*f0x+sy*f1x+sz*f2x;
    const dl=ex*l0+ey*l1+ez*l2-sl,du=ex*u0+ey*u1+ez*u2-su,df=ex*f0x+ey*f1x+ez*f2x-sf;
    for(let k=0;k<6;k++){
     const t=Ts[k];
     armSpheres[pi]=sl+dl*t;armSpheres[pi+1]=su+du*t;armSpheres[pi+2]=sf+df*t;armSpheres[pi+3]=RsFine[k];
     pi+=4;
    }
   }
   armUprightW=uprightW;
   for(let r=2;r<R;r++){
    const rw=envRowW[r]*uprightW;if(rw<=.001)continue;
    for(let c=0;c<C;c++){
     const i=r*C+c,fw=envFrontW[i]*rw;if(fw<=.001)continue;
     const o=i*3,vx=X[o]-ax0,vy=X[o+1]-ay0,vz=X[o+2]-az0;
     const xl=vx*l0+vy*l1+vz*l2,xu=vx*u0+vy*u1+vz*u2,xf=vx*f0x+vy*f1x+vz*f2x;
     const radX=sq(xl*xl+xf*xf)+1e-6,rl=xl/radX,rf=xf/radX;
     let best=0;
     for(let p0=0;p0<48;p0+=4){
      const cl=armSpheres[p0],cu=armSpheres[p0+1],cf=armSpheres[p0+2],rArm=Rs[(p0>>2)%6];
      const du_=xu-cu,proj=cl*rl+cf*rf;
      if(proj<=.04)continue;
      const perp=cl*rf-cf*rl,h2=perp*perp+du_*du_,rSpan=rArm+.034;
      if(h2>=rSpan*rSpan)continue;
      const h=sq(h2),near=1-smooth(rArm,rSpan,h);
      const cap=h<rArm?sq(rArm*rArm-h2):0;
      const need=proj+cap+.001-radX;
      if(need>0){
       const push=need*near*fw;
       if(push>best)best=push;
      }
     }
     envRaw[i]=best;
    }
   }
  }
  // One-pass gentle neighbor smoothing (preserves exact minimum clearance envRaw[i] so cloth forms a smooth wool tent over the arm)
  let any=false;
  for(let i=2*C;i<N;i++)if(envRaw[i]>1e-5||envCur[i]>1e-5){any=true;break;}
  if(!any){envCur.fill(0);return;}
  envSoft.fill(0);
  for(let r=2;r<R;r++)for(let c=0;c<C;c++){
   const i=r*C+c,v=envRaw[i];
   const l_=c>0?envRaw[i-1]:v,r_=c<C-1?envRaw[i+1]:v,u_=r>2?envRaw[i-C]:0,d_=r<R-1?envRaw[i+C]:v;
   const sm=(v*3+l_+r_+u_+d_)/7;
   envSoft[i]=sm>v?sm:v;
  }
  // Smooth continuous asymmetric envelope follower (coarse cloth stays jitter-free on horse; fine armShell guarantees exact 0ms surface clearance)
  const kUp=known?1-Math.exp(-dt/.022):1,kDown=known?1-Math.exp(-dt/.14):1;
  for(let r=2;r<R;r++)for(let c=0;c<C;c++){
   const i=r*C+c,want=Math.min(.28,envSoft[i]),prev=envCur[i];
   const nextVal=prev+(want-prev)*(want>=prev?kUp:kDown);
   envCur[i]=nextVal<1e-5&&want===0?0:nextVal;
   if(Math.abs(envCur[i]-prev)>1.5e-4||envCur[i]>3e-4&&want<envCur[i])envSettling=true;
   if(envCur[i]>1e-5){
    const o=i*3;
    // Purely horizontal outward radial vector (outA): never hoists cloth vertically toward neck/chin!
    X[o]+=outA[o]*envCur[i];
    X[o+1]+=outA[o+1]*envCur[i];
    X[o+2]+=outA[o+2]*envCur[i];
   }
  }
 }
 // ---- one picture. H: where everything is at home now (drapes.js), rods: 9 numbers each (two ends, two thicknesses, slip); env: {home, pose (wear.js), shut, skirt, arm, floor}
 const covers=new Float64Array(2);function step(dt,rods,n,env){covers[0]=env.pose.press[0];covers[1]=env.pose.press[1];
  if(!started||!(dt>0))return;tvSettling=false;tentSettling=false;atHome=env.home;limb=env.limb??null;lain=env.ties??null;sideU=env.sideU??null;sideF=env.sideF??null;const H=env.home,p=env.pose,l=p.left,u=p.up,f=p.front,a=p.at;if(count!==n||K!==rods){K=rods;count=n;if(!mids||mids.length<n*3){mids=new Float64Array(n*3);bodies=new Float64Array(n*BT);kind=new Uint8Array(n);}}arms=env.arm;hasSkirt=!!env.skirt;if(hasSkirt)skirtAt(env.skirt);
  // ---- her own way: how fast, how quickly she turns (+ to her left), and what of both is new since the last picture
  const vx=(a[0]-at0[0])/dt,vy=(a[1]-at0[1])/dt,vz=(a[2]-at0[2])/dt,spin=clamp(((f[0]-f0[0])*l[0]+(f[1]-f0[1])*l[1]+(f[2]-f0[2])*l[2])/dt,-14,14),go=known>1?1:0,A=spec.left[0]*go,B=spec.left[1]*go,dx=(vx-v0[0])*A,dy=(vy-v0[1])*A,dz=(vz-v0[2])*A,sl=dx*l[0]+dy*l[1]+dz*l[2],sf=dx*f[0]+dy*f[1]+dz*f[2],ds=(spin-spin0)*B;
  if(!known){v0.fill(0);vs.fill(0);}else{v0[0]=vx;v0[1]=vy;v0[2]=vz;spin0=spin;const k=1-Math.exp(-dt/.12);vs[0]+=(vx-vs[0])*k;vs[1]+=(vy-vs[1])*k;vs[2]+=(vz-vs[2])*k;}
  at0[0]=a[0];at0[1]=a[1];at0[2]=a[2];f0[0]=f[0];f0[1]=f[1];f0[2]=f[2];
  // the air: it lies back against the way she goes, and stands out when she falls
  {const vl=vs[0]*l[0]+vs[1]*l[1]+vs[2]*l[2],vf=vs[0]*f[0]+vs[1]*f[1]+vs[2]*f[2],v=sq(vl*vl+vf*vf),k=1-Math.exp(-dt/spec.back[2]),g=v>1e-4?Math.tan(spec.back[0]*D)*smooth(0,spec.back[1],v)/v:0;air[0]+=(-vl*g-air[0])*k;air[1]+=(-vf*g-air[1])*k;air[2]+=(spec.fall*smooth(.8,6,-vs[1])-air[2])*k;fast=smooth(1.2,3.5,v);flutterT+=dt*(4.5+5.5*fast);}
  // ---- where each place would hang by itself
  const hx=hasSkirt?SF[0]:a[0],hy=hasSkirt?SF[1]:a[1]-.36,hz=hasSkirt?SF[2]:a[2],z=spec.calm,zz=sq(1-z*z);
  // the sheath sticks out behind her, not far from level: the cloth goes over it, up and square to it (the falls lie over it already; this is for where it swings)
  {const o=(n-4)*9,x=K[o+3]-K[o],y=K[o+4]-K[o+1],z=K[o+5]-K[o+2],m=1/(x*x+y*y+z*z+1e-9),g=(x*u[0]+y*u[1]+z*u[2])*m;let wx=u[0]-x*g,wy=u[1]-y*g,wz=u[2]-z*g;const q=1/(sq(wx*wx+wy*wy+wz*wz)+1e-6);wx*=q;wy*=q;wz*=q;for(let e=C*3;e<N*3;e+=3){out5[e]=wx;out5[e+1]=wy;out5[e+2]=wz;}}
  const ties=env.ties??null,vm=spec.hurry*dt,own=1-spec.left[2],bl=(hx-a[0])*l[0]+(hy-a[1])*l[1]+(hz-a[2])*l[2],bu=(hx-a[0])*u[0]+(hy-a[1])*u[1]+(hz-a[2])*u[2],bf=(hx-a[0])*f[0]+(hy-a[1])*f[1]+(hz-a[2])*f[2],tl=-bl,tu=-bu-.10,tf=-bf,ts=1/(tl*tl+tu*tu+tf*tf+1e-9);
  for(let c=0;c<C;c++){const g=half[c],o0=p.out[0],o1=p.out[1];upAt[c]=p.high[0]+(p.high[1]-p.high[0])*g;goes[c]=(p.follow[0]+(p.follow[1]-p.follow[0])*g)*own;under[0][c]=(1-g)*p.press[0];under[1][c]=g*p.press[1];}/* a forearm out of the cape is before its front columns; whatever hangs beside and behind lies over it still. The forearm of a raised arm is above the cape */
  // both upper arms in her own axes, from the neck: shoulder, way to the elbow, one over its length squared
  for(let g=0;g<12;g+=6){const L=p.limb;for(let e=0;e<2;e++){const x=L[g+e*3]-(e?L[g]:a[0]),y=L[g+e*3+1]-(e?L[g+1]:a[1]),z=L[g+e*3+2]-(e?L[g+2]:a[2]);B6[g+e*3]=x*l[0]+y*l[1]+z*l[2];B6[g+e*3+1]=x*u[0]+y*u[1]+z*u[2];B6[g+e*3+2]=x*f[0]+y*f[1]+z*f[2];}B6[12+g/6]=1/(B6[g+3]**2+B6[g+4]**2+B6[g+5]**2+1e-9);}
  const l0=l[0],l1=l[1],l2=l[2],u0=u[0],u1=u[1],u2=u[2],f0x=f[0],f1x=f[1],f2x=f[2],ax0=a[0],ay0=a[1],az0=a[2],air0=air[0],air1=air[1],air2=air[2],inw=1-spec.inward;
  for(let r=1;r<R;r++){const swings=r>FROM;for(let c=0;c<C;c++){const i=r*C+c,o=i*3,j=i*5,q=i*4,gx=H[o]-ax0,gy=H[o+1]-ay0,gz=H[o+2]-az0,hl=gx*l0+gy*l1+gz*l2,hu=gx*u0+gy*u1+gz*u2,hf=gx*f0x+gy*f1x+gz*f2x,O=om[i],zo=z*O;
    // its home, seen from the middle of hips and trunk at that height (below the hips level: so it is lifted no farther than it must and hangs plumb again under what it lies on)
    const a1=hl,b1=hu>-.10?hu+.10:0,c1=hf,far1=sq(a1*a1+c1*c1)+1e-6,ua=a1/far1,uc=c1/far1;let L0=lag[j],L1=lag[j+1],L2=lag[j+2],L3=lag[j+3],L4=lag[j+4],Q0=rate[j],Q3=rate[j+3],Q4=rate[j+4];const Q1=rate[j+1],Q2=rate[j+2];
    // its home has moved: that share of it which an arm carries goes along at once, but no quicker than cloth does; the rest of it stays where it was, in the air
    if(known){const dw=angle(ring_[q]*uc-ring_[q+1]*ua,ring_[q]*ua+ring_[q+1]*uc),dr=far1-ring_[q+2],dh=hu-ring_[q+3],d=sq(far1*far1*dw*dw+dr*dr+dh*dh),b=(1-(goes[c]*d>vm?vm/d:goes[c]))*(1-(ties&&!swings?ties[i]:0));L0-=dw*b;L1-=dr*b;L2-=dh*b;if(swings&&go){Q0+=ds;Q3-=sl;Q4-=sf;}}ring_[q]=ua;ring_[q+1]=uc;ring_[q+2]=far1;ring_[q+3]=hu;
    const p1=zo*dt,p2=O*zz*dt,p3=p2*p2,X0=1/(1+p1*(1+p1*(.5+p1*(1/6+p1*(1/24+p1/120))))),co=1-p3*(.5-p3*(1/24-p3*(1/720-p3/40320))),si=dt*(1-p3*(1/6-p3*(1/120-p3/5040))),ca=X0*(co+zo*si),cb=X0*si,cc=X0*(co-zo*si),cd=-O*O*cb;/* e^-p1, cos p2, sin p2 / its speed: over at most a tenth of a second a few terms are exact to 1e-6 */
    lag[j]=ca*L0+cb*Q0;rate[j]=cc*Q0+cd*L0;lag[j+1]=ca*L1+cb*Q1;rate[j+1]=cc*Q1+cd*L1;lag[j+2]=ca*L2+cb*Q2;rate[j+2]=cc*Q2+cd*L2;L0=lag[j];L1=lag[j+1];L2=lag[j+2];
    const w2=L0*L0,ct=w2<.25?1-w2*(.5-w2*(1/24-w2/720)):Math.cos(L0),st=w2<.25?L0*(1-w2*(1/6-w2*(1/120-w2/5040))):Math.sin(L0),ra=ua*ct-uc*st,rc=uc*ct+ua*st,out1=far1+L1>.03?far1+L1:.03;let x=hl-a1+ra*out1,q_=hf-c1+rc*out1;const y=hu+L2,m=1/sq(far1*far1+b1*b1),e1=ra*far1*m,e2=b1*m,e3=rc*far1*m;/* e: the way out of her from there */
    // what stays behind her own starts and stops: never farther than the cloth can swing; the air; what presses against her gives in
    if(swings){lag[j+3]=ca*L3+cb*Q3;rate[j+3]=cc*Q3+cd*L3;lag[j+4]=ca*L4+cb*Q4;rate[j+4]=cc*Q4+cd*L4;L3=lag[j+3];L4=lag[j+4];const n1=far[i],k=1/sq(1+(L3*L3+L4*L4)/(n1*n1)),L=hang[i],edgeCalm=.55+.45*smooth(0,6,Math.min(c,C-1-c));let al=(L3*k+(air0+e1*air2)*L)*edgeCalm,af=(L4*k+(air1+e3*air2)*L)*edgeCalm;if(fast>.02&&env.floor!=null){const wf=fast*L*.011*edgeCalm*(Math.sin(flutterT-r*.65+c*.42)+.40*Math.sin(flutterT*1.63-r*.95-c*.31));al+=e1*wf;af+=e3*wf;}const h=al*e1+af*e3;if(h<0){const k=h*inw/(e1*e1+e3*e3+.02);al-=e1*k;af-=e3*k;}x+=al;q_+=af;}
    out[o]=l0*e1+u0*e2+f0x*e3;out[o+1]=l1*e1+u1*e2+f1x*e3;out[o+2]=l2*e1+u2*e2+f2x*e3;
    // from an arm: over a low one outwards; from a raised one away from the arm itself, to whichever side of it the cloth hangs
    {const m=1/sq(ra*ra+rc*rc+1e-9),h1=ra*m,h3=rc*m;outA[o]=l0*h1+f0x*h3;outA[o+1]=l1*h1+f1x*h3;outA[o+2]=l2*h1+f2x*h3;}
    X[o]=ax0+l0*x+u0*y+f0x*q_;X[o+1]=ay0+l1*x+u1*y+f1x*q_;X[o+2]=az0+l2*x+u2*y+f2x*q_;}}
  if(p.wrist)give(H,p,dt);
  // the cloth is as long as it is: from the shoulders down no piece is drawn out
  let lowY_=1e9;
  {for(let c=0;c<C;c++){const o4=(FROM*C+c)*3;let px=X[o4],py=X[o4+1],pz=X[o4+2],qx=px,qy=py,qz=pz;if(py<lowY_)lowY_=py;for(let r=FROM+1;r<R;r++){const o=(r*C+c)*3,w=o-C*3,ax=X[o],ay=X[o+1],az=X[o+2],ex=ax-px,ey=ay-py,ez=az-pz,hx=H[o]-H[w],hy=H[o+1]-H[w+1],hz=H[o+2]-H[w+2],k=min1(sq((hx*hx+hy*hy+hz*hz)/(ex*ex+ey*ey+ez*ez+1e-12)));px=ax;py=ay;pz=az;X[o]=qx+=ex*k;X[o+1]=qy+=ey*k;X[o+2]=qz+=ez*k;if(qy<lowY_)lowY_=qy;}}}
  capeLowY=lowY_;
  // Skip skirt collision only when the short cape is well above the skirt top (+14cm margin, prevents riding-saddle toggle kinks).
  const skirtReachable=hasSkirt&&((lowY_-SF[1])*SF[7]<=topY+.14||p.upright<.85);
  if(!skirtReachable)hasSkirt=false;
  // ---- what lifts it
  stirs(n,dt,a[0],a[1],a[2]);raw.fill(0);raw5.fill(0);rawA.fill(0);lift(meet(n,dt));
  for(let r=1;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,q=lies[c],top=most[r]*q,topA=mostA[r]*q*frontAllow[i],topS=mostS[r]*q;let s=raw[i];if(r>4&&hasSkirt){const o=i*3,g=inSkirt(X[o],X[o+1],X[o+2],airAt[i]);leather[i]=lack>-.024?1:0;if(g>0){const k=out[o]*sx+out[o+1]*sy+out[o+2]*sz,h=g/(k>.4?k:.4);if(h>s)s=h;}}else leather[i]=0;raw[i]=s<top?s:top;if(raw5[i]>topS)raw5[i]=topS;if(r>4&&(raw5[i]>0||S5[i]>.004))leather[i]=1;if(rawA[i]>topA)rawA[i]=topA;}
  for(let i=C;i<N-1;i++){const o=i*3,x=X[o+3]-X[o],y=X[o+4]-X[o+1],z=X[o+5]-X[o+2];apart[i]=sq(x*x+y*y+z*z);}
  tent(raw,S,dt,env.shut);tent(raw5,S5,dt,0,.70,D5);tent(rawA,SA_,dt,env.shut,.92,null,spec.push);
  for(let i=C;i<N;i++){const o=i*3,s=S[i],t=S5[i],a_=SA_[i];X[o]+=out[o]*s+out5[o]*t+outA[o]*a_;X[o+1]+=out[o+1]*s+out5[o+1]*t+outA[o+1]*a_;X[o+2]+=out[o+2]*s+out5[o+2]*t+outA[o+2]*a_;}
  touch(n,dt);env.beside?.(X,C,N);
  if(env.floor!=null){const y=env.floor;for(let o=C*3+1;o<N*3;o+=3)if(X[o]<y)X[o]=y;}
  // the hanging part is never quicker than heavy cloth can be, nor drawn out by more than a little
  {const top=spec.fastest*dt,Y=seen;for(let c=0;c<C;c++){const L1=down[c]*spec.give;for(let r=2;r<R;r++){const i=r*C+c,o=i*3,u3=o-C*3,L=Math.max(L1,sq((H[o]-H[u3])**2+(H[o+1]-H[u3+1])**2+(H[o+2]-H[u3+2])**2)*spec.give),tie=ties&&r<=FROM?ties[i]:0;const x=X[o]-a[0],y=X[o+1]-a[1],z=X[o+2]-a[2];let p=x*l[0]+y*l[1]+z*l[2],q=x*u[0]+y*u[1]+z*u[2],s=x*f[0]+y*f[1]+z*f[2],moved=false;if(known&&tie<.95){const d0=p-Y[o],d1=q-Y[o+1],d2=s-Y[o+2],d=d0*d0+d1*d1+d2*d2,m=top/(1-tie);if(d>m*m){const k=m/sq(d);p=Y[o]+d0*k;q=Y[o+1]+d1*k;s=Y[o+2]+d2*k;moved=true;}}
   if(r>FROM){const w=o-C*3,e0=p-Y[w],e1=q-Y[w+1],e2=s-Y[w+2],e=e0*e0+e1*e1+e2*e2;if(e>L*L){const k=L/sq(e);p=Y[w]+e0*k;q=Y[w+1]+e1*k;s=Y[w+2]+e2*k;moved=true;}}
   if(moved){X[o]=a[0]+l[0]*p+u[0]*q+f[0]*s;X[o+1]=a[1]+l[1]*p+u[1]*q+f[1]*s;X[o+2]=a[2]+l[2]*p+u[2]*q+f[2]*s;}Y[o]=p;Y[o+1]=q;Y[o+2]=s;}}}
  // Apply single continuous upper-arm radial envelope after base cloth settling (zero discontinuity with speed limiter!)
  armEnvelope(dt,p);
  // Collar (row 0) and upper shoulder yoke (row 1) stay firmly anchored to neck/chest (at most 4mm lateral ease, never hoisting upward)
  for(let q=0;q<held.length;q++){const i=held[q],o=i*3,e=q*3,k=i>=C&&i<2*C?Math.min(S[i],.004):0;X[o]=pin[e]+out[o]*k;X[o+1]=pin[e+1]+Math.min(0,out[o+1])*k;X[o+2]=pin[e+2]+out[o+2]*k;}
  known=Math.min(2,known+1);}
 // what still touches a body lies beside it: straight off it, by a centimetre; what is in deeper has been lifted already or is meant to be there (over two centimetres more that lets go softly: no place where the
 // cloth could snap from one side to the other). And which two bodies are nearest to each place: the drawn sheet asks those
 function touch(n,dt){touchSettling=false;const B=bodies,ar=arms,floorCut=capeLowY-.07,kt=known?1-Math.exp(-dt/.045):1;for(let br=0;br<BR;br++)for(let bc=0;bc<BC;bc++){const r0=br?br*PR:2,r1=Math.min(R,br*PR+PR),c0=bc*PC,c1=Math.min(C,c0+PC);let np=0;if(!quiet||!whole[br*BC+bc]){ballOf(r0,r1,c0,c1);for(let j=trunks;j<n;j++){const k=order[j],o=k*BT;if(B[o+1]+B[o+12]+.04<floorCut)continue;const x=bx-B[o],y=by-B[o+1],z=bz-B[o+2],d=x*x+y*y+z*z,h=B[o+6],a=B[o+10]+.034+bR;if(d>(a+h)*(a+h))continue;const e=x*B[o+3]+y*B[o+4]+z*B[o+5],t=e<-h?-h:e>h?h:e;if(d+t*(t-2*e)<a*a)near[np++]=k;}}
  for(let r=r0;r<r1;r++)for(let c=c0;c<c1;c++){const i=r*C+c,j=i*3,at=i*OWN,gap=airAt[i],mt=nown[i],m=mt+np,lifted=S[i]+S5[i]+SA_[i]>.018;const x0=X[j],y0=X[j+1],z0=X[j+2];let x=x0,y=y0,z=z0,n1=-1,n2=-1,n3=-1,d1=.034,d2=.034,d3=.034;for(let e=0;e<m;e++){let k;if(e<mt){k=own[at+e];if(k<128&&!lifted)continue;k&=127;if(!quiet&&kind[k])continue;}else k=near[e-mt];const o=k*BT,px=x-B[o],py=y-B[o+1],pz=z-B[o+2],ux=B[o+3],uy=B[o+4],uz=B[o+5],h=B[o+6],s=px*ux+py*uy+pz*uz,t=s<-h?-h:s>h?h:s,e2=px*px+py*py+pz*pz+t*(t-2*s),rad=B[o+7]+B[o+8]*t;if(e2>(rad+.034)*(rad+.034))continue;const l=sq(e2>0?e2:0),d=l-rad;if(d<d1){n3=n2;d3=d2;n2=n1;d2=d1;n1=k;d1=d;}else if(d<d2){n3=n2;d3=d2;n2=k;d2=d;}else if(d<d3){n3=k;d3=d;}
      const q=gap-d;if(q<=0||q>=.030)continue;const f=q*(1-smooth(.004,.030,q))/(l+1e-9);x+=(px-ux*t)*f;y+=(py-uy*t)*f;z+=(pz-uz*t)*f;}
   const tx=x-x0,ty=y-y0,tz=z-z0,px_=tPush[j],py_=tPush[j+1],pz_=tPush[j+2];
   tPush[j]=px_+(tx-px_)*kt;tPush[j+1]=py_+(ty-py_)*kt;tPush[j+2]=pz_+(tz-pz_)*kt;
   if(Math.abs(tPush[j]-px_)+Math.abs(tPush[j+1]-py_)+Math.abs(tPush[j+2]-pz_)>1.5e-4)touchSettling=true;
   X[j]=x0+tPush[j];X[j+1]=y0+tPush[j+1];X[j+2]=z0+tPush[j+2];next[i]=n1;next2[i]=n2;next3[i]=n3;}}}
 // what is lifted at one place lifts the cloth round it: a tent, its corners rounded; it rises at once and sinks slowly
 // (speed: the sheath takes the cloth along softly, both ways: it is swept behind it, it does not leap there)
 function tent(W,O,dt,shut,ka=spec.tent[0],speed=null,push=0){{let any=false;for(let i=C;i<N;i++)if(W[i]>0||O[i]>1e-5){any=true;break;}if(!any){O.fill(0);speed?.fill(0);return;}}const [,kd0,ku]=spec.tent,kd=mix(kd0,.09,fast);for(let i=0;i<C;i++)soft[i]=0;for(let i=C;i<N;i++)soft[i]=W[i];
  // (across, down and up, across once more: whatever lies farther down is reached first where the cloth is narrow)
  for(let pass=0;pass<2;pass++){if(pass){for(let r=2;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,v=soft[i-C]-kd*down[c];if(v>soft[i])soft[i]=v;}for(let r=R-2;r>0;r--)for(let c=0;c<C;c++){const i=r*C+c,v=soft[i+C]-ku*down[c];if(v>soft[i])soft[i]=v;}}
   for(let r=1;r<R;r++){const e=r*C;if(shut>.5){const v=soft[e+C-1]-.01,w=soft[e]-.01;if(v>soft[e])soft[e]=v;if(w>soft[e+C-1])soft[e+C-1]=w;}const k=r<5?ka*spec.soften:ka;/* (over the shoulder it is round, not a tent's corner) */let q=soft[e];for(let i=e+1;i<e+C;i++){const v=q-k*apart[i-1];q=soft[i];if(v>q)soft[i]=q=v;}for(let i=e+C-2;i>=e;i--){const v=q-k*apart[i];q=soft[i];if(v>q)soft[i]=q=v;}}}
  const k=1-Math.exp(-dt/(spec.sink[0]+(spec.sink[1]-spec.sink[0])*fast)),k0=known?1-Math.exp(-dt/(push||spec.rise[0]+(spec.rise[1]-spec.rise[0])*fast+spec.rise[2]*(1-stir))):1,expSweep=speed?Math.exp(-spec.sweep*dt):0;for(let r=1;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,a=c?i-1:i,b=c<C-1?i+1:i,u=r>1?i-C:i,d=r<R-1?i+C:i,m=(soft[i]*4+soft[a]+soft[b]+soft[u]+soft[d])/8,w=m>W[i]?m:W[i],prev=O[i];if(speed){if(!known){O[i]=w;speed[i]=0;continue;}const d=O[i]-w,q=(speed[i]+spec.sweep*d)*dt;speed[i]=(speed[i]-spec.sweep*q)*expSweep;O[i]=w+(d+q)*expSweep;if(Math.abs(O[i]-prev)>1.5e-4||Math.abs(speed[i])>.005)tentSettling=true;continue;}O[i]+=(w-O[i])*(w>=O[i]?k0:k);if(Math.abs(O[i]-prev)>1.5e-4)tentSettling=true;}}
 // hung on her as she stands now
 function set(at){X.set(at);TV.fill(0);envCur.fill(0);tPush.fill(0);taken=false;tvSettling=false;tentSettling=false;envSettling=false;touchSettling=false;lag.fill(0);rate.fill(0);S.fill(0);S5.fill(0);SA_.fill(0);D5.fill(0);air.fill(0);flutterT=0;known=0;started=true;}
 function isQuiet(){
  if(!started||known<2||stir>=.03||fast>=.01||tvSettling||tentSettling||envSettling||touchSettling)return false;
  if(Math.abs(air[0])+Math.abs(air[1])+Math.abs(air[2])>.003)return false;
  for(let i=FREE*5;i<N*5;i++)if(Math.abs(rate[i])>.025||Math.abs(lag[i])>.006)return false;
  return true;
 }
 return {covers,outA,lag,rate,air,C,R,N,X,V,pin,held,ang,len,tip,down,wide,flat,step,set,isQuiet,spec,free,next,next2,next3,out,inSkirt,leather,lift:S,lift5:S5,liftA:SA_,armSpheres,armFrame,get armUprightW(){return armUprightW;},get skirted(){return hasSkirt;},get limb(){return limb;},get home(){return atHome;},get lain(){return lain;},get sideU(){return sideU;},get sideF(){return sideF;},get rods(){return K;},get bodies(){return bodies;},way,get started(){return started;},calm(){}};
}
// ---- what is drawn: between the reckoned places a soft curve through four, held off her once more, and the folds on it
export const FOLDS=Object.freeze({
 // where the hollows between them run (columns), how high each may stand (m), how much of what the surplus asks, how quickly they follow and turn (1/s)
 // Gentle back vertical pleats (center back columns ~13..27) while keeping the front & side A-line clean.
 at:[1.5,5.4,9.1,12.8,16.2,19.0,21.0,23.8,27.2,31.1,34.7,38.5],most:.0080,share:.88,own:.82,from:.15,over:.20,follow:8,swing:14,round:.82});
// of each drawn place, on the flat cut: how far from the edge (m), and where along the edge (m) that is: for the stitches
export function edgeOf(cloth,C2,R2){const {C,R,ang,len}=cloth,F=cloth.spec.fine,at=(u,v)=>{const c=Math.min(C-2,u|0),f=u-c,a=(ang[c]>0&&ang[c+1]<0||ang[c]<0&&ang[c+1]>0?(ang[c]<0?ang[c]*(1-f)+(ang[c+1]-360)*f:ang[c]*(1-f)+(ang[c+1]+360)*f):ang[c]*(1-f)+ang[c+1]*f)*D,s=.07+(len[c]*(1-f)+len[c+1]*f)*v;return [Math.sin(a)*s,Math.cos(a)*s];},line=[],from=[0];
 for(let r=2;r<R2;r++)line.push(at(0,r/(R2-1)));const hemStartIdx=line.length-1;for(let c=1;c<C2;c++)line.push(at(c/F,1));const hemEndIdx=line.length-1;for(let r=R2-2;r>1;r--)line.push(at(C-1,r/(R2-1)));for(let i=1;i<line.length;i++)from.push(from[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
 const hemA=from[hemStartIdx],hemB=from[hemEndIdx],hemMid=(hemA+hemB)*.5,hemHalf=(hemB-hemA)*.5;
 const E=new Float32Array(C2*R2),L=new Float32Array(C2*R2);for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){const [x,y]=at(c/F,r/(R2-1));let best=1e9,l=0;for(let i=1;i<line.length;i++){const [ax,ay]=line[i-1],dx=line[i][0]-ax,dy=line[i][1]-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy+1e-12),0,1),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(d<best){best=d;l=from[i-1]+(from[i]-from[i-1])*t;}}E[r*C2+c]=best;L[r*C2+c]=hemHalf-Math.abs(l-hemMid);}return {E,L};}
export function createSheet(cloth,folds=FOLDS,give=null){// give(n): [places, ways] to write into
 const {C,R,X,flat,down,tip}=cloth,F=cloth.spec.fine,C2=(C-1)*F+1,R2=(R-1)*F+1,n=C2*R2,[P,N]=give?give(n):[new Float32Array(n*3),new Float32Array(n*3)],high=new Float32Array(C*R),deep=new Float32Array(n),tall=new Float32Array(n),tight=new Float32Array(C*R),half=(C-1)/2,I=[];
 for(let r=0;r<R2-1;r++)for(let c=0;c<C2-1;c++){const a=r*C2+c,b=a+1,d=a+C2,e=d+1;if((r+c)&1)I.push(a,b,d,b,e,d);else I.push(a,e,d,a,b,e);}
 const W=[...Array(F)].map((_,i)=>{const t=i/F,t2=t*t,t3=t2*t;return [(-t+2*t2-t3)/2,(2-5*t2+3*t3)/2,(t+4*t2-3*t3)/2,(t3-t2)/2];});
 // each drawn place on its fold: 0 in the hollow, 1 on the back; the hollows wander a little on their way down
 const back=new Float32Array(n),H=folds.at,rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
 for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){const v=r/(R2-1),u=clamp(c/F+.35*Math.sin(v*3.2+c*.14)*Math.sin(Math.PI*c/(C2-1))*v,0,C-1);let g=-1;for(let i=0;i<H.length-1;i++)if(u>=H[i]&&u<=H[i+1])g=i;if(g<0)continue;const w=(u-H[g])/(H[g+1]-H[g]),skew=.10*(rnd(g+3)-.5),w1=clamp(w+skew*Math.sin(Math.PI*w),0,1);const aDeg=Math.abs(cloth.ang[Math.min(C-1,Math.round(c/F))]),backBoost=.22+.78*smooth(125,160,aDeg);back[r*C2+c]=Math.sin(Math.PI*w1)**folds.round*(.85+.25*rnd(g+1))*backBoost;}
 function lay(){
  if(F===2){
   for(let r=0;r<R;r++){const row=r*2*C2,low=clamp((r-R*.55)/(R*.35),0,1);for(let c=0;c<C;c++){const p=(r*C+c)*3,o=(row+c*2)*3;P[o]=X[p];P[o+1]=X[p+1];P[o+2]=X[p+2];if(c===C-1)break;const g=o+3,fl0=low>0&&(tip[c]||c===half),fl1=low>0&&(tip[c+1]||c+1===half);for(let e=0;e<3;e++){const b=X[p+e],d=X[p+3+e];let a=c?X[p-3+e]:2*b-d,h=c<C-2?X[p+6+e]:2*d-b;if(fl0)a+=(2*b-d-a)*low;if(fl1)h+=(2*d-b-h)*low;P[g+e]=-.0625*(a+h)+.5625*(b+d);}}}
   const S=C2*6,m3=C2*3;for(let r=0;r<R-1;r++){const row=r*S,z=m3,lin=r<3?.60:0,rNot0=r>0,rNotLast=r<R-2;for(let i=0;i<m3;i++){const o=row+i,b=P[o],d=P[o+S],a=rNot0?P[o-S]:2*b-d,h=rNotLast?P[o+2*S]:2*d-b,cr=-.0625*(a+h)+.5625*(b+d);P[o+z]=lin?cr+((b+d)*.5-cr)*lin:cr;}}
   return;
  }
  for(let r=0;r<R;r++){const row=r*F*C2,low=clamp((r-R*.55)/(R*.35),0,1);/* towards the hem a corner stays a corner */for(let c=0;c<C;c++){const p=(r*C+c)*3,o=(row+c*F)*3;P[o]=X[p];P[o+1]=X[p+1];P[o+2]=X[p+2];if(c===C-1)break;for(let q=1;q<F;q++){const w=W[q],g=o+q*3;for(let e=0;e<3;e++){const b=X[p+e],d=X[p+3+e];let a=c?X[p-3+e]:2*b-d,h=c<C-2?X[p+6+e]:2*d-b;if(low>0){if(tip[c]||c===half)a+=(2*b-d-a)*low;if(tip[c+1]||c+1===half)h+=(2*d-b-h)*low;}P[g+e]=w[0]*a+w[1]*b+w[2]*d+w[3]*h;}}}}
  const S=C2*3*F;for(let r=0;r<R-1;r++)for(let q=1;q<F;q++){const w=W[q],row=r*F*C2*3,z=q*C2*3,lin=r<3?.60:0,t=q/F;for(let i=0;i<C2*3;i++){const o=row+i,b=P[o],d=P[o+S],a=r?P[o-S]:2*b-d,h=r<R-2?P[o+2*S]:2*d-b,cr=w[0]*a+w[1]*b+w[2]*d+w[3]*h;P[o+z]=lin?cr+(b+(d-b)*t-cr)*lin:cr;}}}
 // the two front edges and what is beside them run without corners from the neck to below the breast
 function edges(){const S=C2*3;for(let pass=0;pass<3;pass++)for(let k=0;k<3;k++){const w=.25*(1-k*.3);for(let s=0;s<2;s++){const c=(s?C2-1-k:k)*3;for(let r=1;r<15;r++){const o=r*S+c;for(let e=0;e<3;e++)P[o+e]+=(P[o-S+e]-2*P[o+e]+P[o+S+e])*w;}}}}
 function ways(){for(let r=0;r<R2;r++){const up=(r?r-1:0)*C2,dn=(r<R2-1?r+1:r)*C2,row=r*C2;for(let c=0;c<C2;c++){const l=(row+(c?c-1:0))*3,q=(row+(c<C2-1?c+1:c))*3,u=(up+c)*3,d=(dn+c)*3,ax=P[q]-P[l],ay=P[q+1]-P[l+1],az=P[q+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,o=(row+c)*3,k=1/(sq(x*x+y*y+z*z)+1e-12);N[o]=x*k;N[o+1]=y*k;N[o+2]=z*k;}}}
 // the drawn places off her: whatever is near the four places of the net round them, straight off it
 // (mesh by mesh of the net: its two by two drawn places have the same neighbours; the last row and the last column come with the mesh before)
 const near4=new Int16Array(12);function clear(gap){const {next,next2,next3,bodies:B}=cloth,stride=B.length/(cloth.rods.length/9)|0;for(let r0=2;r0<R-1;r0++){/* (above that it lies under the fur) */const ra=r0*F,rb=r0===R-2?R2:ra+F;for(let c0=0;c0<C-1;c0++){const i0=r0*C+c0;let n=0;
   for(let q=0;q<4;q++){const i=i0+(q&1)+(q>>1)*C,a=next[i];if(a<0)continue;for(let m=0;m<3;m++){const b=m===0?a:m===1?next2[i]:next3[i];if(b<0)break;let old=false;for(let e=0;e<n;e++)if(near4[e]===b){old=true;break;}if(!old)near4[n++]=b;}}if(!n)continue;
   const ca=c0*F,cb=c0===C-2?C2:ca+F;for(let e=0;e<n;e++){const o=near4[e]*stride,cx=B[o],cy=B[o+1],cz=B[o+2],ux=B[o+3],uy=B[o+4],uz=B[o+5],h=B[o+6],rm=B[o+7]+gap,rt=B[o+8];
    for(let r=ra;r<rb;r++)for(let c=ca;c<cb;c++){const j=(r*C2+c)*3,x=P[j]-cx,y=P[j+1]-cy,z=P[j+2]-cz,s=x*ux+y*uy+z*uz,t=s<-h?-h:s>h?h:s,e2=x*x+y*y+z*z+t*(t-2*s),all=rm+rt*t;if(e2>=all*all)continue;const l=sq(e2>0?e2:0),q=all-l;if(q>=.024)continue;const f=q*(1-smooth(.004,.024,q))/(l+1e-9);P[j]+=(x-ux*t)*f;P[j+1]+=(y-uy*t)*f;P[j+2]+=(z-uz*t)*f;}}}}}
 // (only the meshes with a corner that hangs near the leather)
 function skirt(gap){if(!cloth.skirted)return;const {inSkirt,leather:Z,way}=cloth;for(let r0=1;r0<R-1;r0++){const ra=r0*F,rb=r0===R-2?R2:ra+F;for(let c0=0;c0<C-1;c0++){const i=r0*C+c0;if(!(Z[i]|Z[i+1]|Z[i+C]|Z[i+C+1]))continue;const ca=c0*F,cb=c0===C-2?C2:ca+F;for(let r=ra;r<rb;r++)for(let c=ca;c<cb;c++){const o=(r*C2+c)*3,h=inSkirt(P[o],P[o+1],P[o+2],gap);if(h>0){const s=h/(1+h/.03);/* (a whirling skirt lifts the cloth, it does not throw it) */P[o]+=way[0]*s;P[o+1]+=way[1]*s;P[o+2]+=way[2]*s;}}}}}
 // how high the folds stand: from how much narrower the cloth is there than it was cut
 const span=new Float64Array(C*R),lift=new Float64Array(C*R),grown=new Float64Array(C*R);for(let r=0;r<R;r++)for(let c=0;c<C;c++){const a=c<2?0:c-2,b=c>C-3?C-1:c+2,i=r*C+c,h=(down[b]-down[a])*r;let L=0;for(let q=a;q<b;q++)L+=flat[r*C+q];span[i]=L;lift[i]=h*h;grown[i]=clamp((cloth.len[c]*r/(R-1)-folds.from)/folds.over,0,1);}
 function gather(dt){const k=dt>0?1-Math.exp(-dt*folds.follow):1,s0=folds.share*.6366,top=folds.most,lain=cloth.lain,own=lain?.own;/* (what lies on her lies flat: folds begin where the cloth hangs) */for(let r=0;r<R;r++)for(let c=0;c<C;c++){const a=c<2?0:c-2,b=c>C-3?C-1:c+2,p=(r*C+a)*3,q=(r*C+b)*3,i=r*C+c,x=X[q]-X[p],y=X[q+1]-X[p+1],z=X[q+2]-X[p+2],w=x*x+y*y+z*z-lift[i],d=sq(w>1e-6?w:1e-6),L=span[i],one=3.7/(b-a),e=d*one,lam=e>.02?e:.02,m=L*one/lam-1,g=s0*lam*sq(m>0?m:0),want=(g<top?g:top)*grown[i]*(lain?1-.92*lain[i]:1)*(own?1-folds.own*own[i]:1),t=L/(d>.02?d:.02);high[i]+=(want-high[i])*k;tight[i]+=((t<9?t:9)-tight[i])*k;}}
 // A fold stands out along the cloth's own upright (over the places round it) as far as that points away from her, else straight away from her: both are the same whichever way round the cloth lies there, so nothing can flip.
 // Asked at the places of the net; a drawn place lies on one of them or halfway between two or four.
 const stand=new Float64Array(C*R*5),line=new Float64Array(C*5+5);function fold(dt){const now=dt>0?1-Math.exp(-dt*folds.swing):1,{out}=cloth,Z=stand,T=line,sx=F*3,sy=C2*F*3;for(let r=1;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,h=high[i],z=i*5;Z[z+3]=h;Z[z+4]=tight[i];if(h<1e-4){Z[z]=Z[z+1]=Z[z+2]=0;continue;}const o=(r*F*C2+c*F)*3,a=c?o-sx:o,b=c<C-1?o+sx:o,u=o-sy,d=r<R-1?o+sy:o,ax=P[b]-P[a],ay=P[b+1]-P[a+1],az=P[b+2]-P[a+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2],nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,j=i*3,ox=out[j],oy=out[j+1],oz=out[j+2],m2=sq(nx*nx+ny*ny+nz*nz),g=(nx*ox+ny*oy+nz*oz)/((m2+1e-9)*(m2+.004)),dx=ox*.35+nx*g,dy=oy*.35+ny*g,dz=oz*.35+nz*g,q=h/(sq(dx*dx+dy*dy+dz*dz)+1e-6);/* (it turns over softly: a fold does not leap from one side to the other) */Z[z]+=(dx*q-Z[z])*now;Z[z+1]+=(dy*q-Z[z+1])*now;Z[z+2]+=(dz*q-Z[z+2])*now;}
  for(let r=0;r<R2;r++){const a=(r>>1)*C*5,b=r&1?a+C*5:a;for(let q=0;q<C*5;q++)T[q]=(Z[a+q]+Z[b+q])*.5;for(let c=0;c<C2;c++){const i=r*C2+c,b=back[i],q=(c>>1)*5,e=c&1?q+5:q;tall[i]=(T[q+4]+T[e+4])*.5;deep[i]=(T[q+3]+T[e+3])*.5*2.5*(1-b);if(b<=0)continue;const o=i*3,z=b*.5;P[o]+=(T[q]+T[e])*z;P[o+1]+=(T[q+1]+T[e+1])*z;P[o+2]+=(T[q+2]+T[e+2])*z;}}}
 // The last word on arms and cloth: no drawn place of the cloth within a finger's breadth of an arm, whatever has moved it there, and always on the side it lies on in the drapes (sideU, sideF: over the arm; before her
 // shoulder and under a forearm that is out). What has got to the other side of the arm's middle goes back over it, seen by the cloth's own upright (Q): so it is not torn over the arm. Two rounds, for elbow and wrist.
 // Y, Q: places and ways out of a net of C2 columns; rows: which row of the sheet each of its rows is (halves too): the sheet itself, or the finer one that is drawn (fine.js)
 const LB=new Float64Array(12),lists=[[],[]];let listed=null;
 function limbs(gap,Y=P,Q=N,rows=null){const L=cloth.limb,K=cloth.rods;if(!L||!K)return;if(listed!==L){listed=L;lists[0]=[];lists[1]=[];for(let k=0;k<L.length;k++)if(L[k])lists[(L[k]-1)&1].push(k);}
  for(let s=0;s<2;s++){const b=s*6;LB[b]=LB[b+1]=LB[b+2]=1e9;LB[b+3]=LB[b+4]=LB[b+5]=-1e9;for(const k of lists[s]){const o=k*9,q=(K[o+6]>K[o+7]?K[o+6]:K[o+7])+gap;for(let e=0;e<3;e++){const u=K[o+e],v=K[o+3+e],lo=(u<v?u:v)-q,hi=(u>v?u:v)+q;if(lo<LB[b+e])LB[b+e]=lo;if(hi>LB[b+3+e])LB[b+3+e]=hi;}}}
  const A0=cloth.home,R3=rows?rows.length:R2;for(let r3=0;r3<R3;r3++){const r=rows?rows[r3]:r3;if(r<4)continue;/* (above that it lies under the fur, held at her neck) */const r0=Math.min(R-1,r>>1),r1=Math.min(R-1,Math.ceil(r/2));for(let c=0;c<C2;c++){const j=(r3*C2+c)*3;for(let s=0;s<2;s++){const b=s*6;if(cloth.covers[s]<.5)continue;/* (an arm that is out is before the cape) */let x=Y[j],y=Y[j+1],z=Y[j+2];if(x<LB[b]||y<LB[b+1]||z<LB[b+2]||x>LB[b+3]||y>LB[b+4]||z>LB[b+5])continue;
    let moved=false;const own=s?c>=half*F-2:c<=half*F+2,list=lists[s];for(let turn=0;turn<2;turn++){let hit=false;for(let q=0;q<list.length;q++){const k=list[q],o=k*9,ax=K[o],ay=K[o+1],az=K[o+2],dx=K[o+3]-ax,dy=K[o+4]-ay,dz=K[o+5]-az,px=x-ax,py=y-ay,pz=z-az,dd=dx*dx+dy*dy+dz*dz+1e-12;let t=(px*dx+py*dy+pz*dz)/dd;t=t<0?0:t>1?1:t;let ex=px-dx*t,ey=py-dy*t,ez=pz-dz*t;const rad=K[o+6]+(K[o+7]-K[o+6])*t+gap,e2=ex*ex+ey*ey+ez*ez;if(e2>=rad*rad)continue;hit=moved=true;
      // out on the side where these places are at home, along one way for all that lie round them: nothing can leap from one side of the arm to the other
      const c0=c>>1,c1=c0+(c&1),i0=(r0*C+c0)*3,i1=(r0*C+c1)*3,i2=(r1*C+c0)*3,i3=(r1*C+c1)*3;let hx=(A0[i0]+A0[i1]+A0[i2]+A0[i3])*.25-ax,hy=(A0[i0+1]+A0[i1+1]+A0[i2+1]+A0[i3+1])*.25-ay,hz=(A0[i0+2]+A0[i1+2]+A0[i2+2]+A0[i3+2])*.25-az;{const O=cloth.outA,k=.0875;hx+=(O[i0]+O[i1]+O[i2]+O[i3])*k;hy+=(O[i0+1]+O[i1+1]+O[i2+1]+O[i3+1])*k;hz+=(O[i0+2]+O[i1+2]+O[i2+2]+O[i3+2])*k;}const g=(hx*dx+hy*dy+hz*dz)/dd;hx-=dx*g;hy-=dy*g;hz-=dz*g;const m=sq(hx*hx+hy*hy+hz*hz)+1e-9,q_=m/rad,give=(q_>.6?1:q_<.2?0:smooth(.2,.6,q_))*min1((cloth.covers[s]-.5)*2),b_=(ex*hx+ey*hy+ez*hz)/m,l=(sq(b_*b_-e2+rad*rad)-b_)*give/m;x+=hx*l;y+=hy*l;z+=hz*l;}if(!hit)break;}
    if(moved){Y[j]=x;Y[j+1]=y;Y[j+2]=z;}}}}}
 // Exact fine-surface upper-arm shell: pushes only fine sheet vertices that actually fall inside Rika's measured puff-sleeve spheres straight outward horizontally (0mm at rest, 0mm horse jitter, exact 0mm sleeve clipping).
 function armShell(){
  const uw=cloth.armUprightW;
  if(!(uw>.001))return;
  const sp=cloth.armSpheres,fr=cloth.armFrame;
  const ax0=fr[0],ay0=fr[1],az0=fr[2],l0=fr[3],l1=fr[4],l2=fr[5],u0=fr[6],u1=fr[7],u2=fr[8],f0x=fr[9],f1x=fr[10],f2x=fr[11];
  for(let r=3;r<R2;r++){
   const rw=smooth(2.2,4.5,r)*uw;
   for(let c=2;c<C2-2;c++){
    const de=Math.min(c,C2-1-c),fw=smooth(1.5,5.5,de)*rw;
    const o=(r*C2+c)*3,vx=P[o]-ax0,vy=P[o+1]-ay0,vz=P[o+2]-az0;
    const xl=vx*l0+vy*l1+vz*l2,xu=vx*u0+vy*u1+vz*u2,xf=vx*f0x+vy*f1x+vz*f2x;
    const radX=sq(xl*xl+xf*xf)+1e-6,rl=xl/radX,rf=xf/radX;
    let best=0;
    for(let p0=0;p0<48;p0+=4){
     const cl=sp[p0],cu=sp[p0+1],cf=sp[p0+2],rArm=sp[p0+3];
     const du_=xu-cu,proj=cl*rl+cf*rf;
     if(proj<=-.05)continue;
     const perp=cl*rf-cf*rl,h2=perp*perp+du_*du_,rSpan=rArm+.022;
     if(h2>=rSpan*rSpan)continue;
     const h=sq(h2),near=1-smooth(rArm,rSpan,h);
     const cap=h<rArm?sq(rArm*rArm-h2):0;
     const need=proj+cap+.002-radX;
     if(need>0){const push=need*near*fw;if(push>best)best=push;}
    }
    if(best>1e-5){
     const dx=l0*rl+f0x*rf,dy=l1*rl+f1x*rf,dz=l2*rl+f2x*rf;
     P[o]+=dx*best;P[o+1]+=dy*best;P[o+2]+=dz*best;
    }
   }
  }
 }
 return {C2,R2,n,P,N,I:Uint16Array.from(I),...edgeOf(cloth,C2,R2),high,deep,tall,back,lay,edges,ways,clear,skirt,gather,fold,limbs,
  draw(dt,air=.004){lay();edges();clear(air);skirt(air);gather(dt);fold(dt);armShell();ways();}};
}
