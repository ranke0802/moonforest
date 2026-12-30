// (copied from the comparison page by sync.sh: do not change here)
// How she wears it: always the same way, over both shoulders. What changes are her arms, and they carry it. For a number of ways to hold an arm the cloth's fall over it was worked out beforehand (drapes.js); here is
// asked, for each arm by itself, which of those are near to how she holds it at this moment, and how near. Nothing in here knows of weapons, guards or speed, and nothing waits. No Babylon in here.
const D=Math.PI/180,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
export const WEAR=Object.freeze({
 // how far apart two ways to hold an arm are that share the cloth between them (measured over the upper arm's direction and the hand's place seen from the shoulder, in arms' lengths), and how much the hand counts
 near:.17,hand:.8,
 // cloth does not follow a hand from picture to picture: how quickly the shares go over (1/s)
 quick:28,
 // a rising arm takes the cloth along at once; one that sinks leaves it behind, and it falls after it: how quickly the cloth of a half must be raised on average for the one or the other (m/s)
 raise:.10,
});
// how she holds an arm: the upper arm's direction and the place of the hand from the shoulder (in lengths of the arm), outwards, up, ahead. l, u, f: her left, up and ahead; sg: +1 her left arm
export function holdOf(W,A,E,H,l,u,f,sg,o,at=0){const ax=W[E]-W[A],ay=W[E+1]-W[A+1],az=W[E+2]-W[A+2],hx=W[H]-W[A],hy=W[H+1]-W[A+1],hz=W[H+2]-W[A+2],bx=hx-ax,by=hy-ay,bz=hz-az,a=Math.sqrt(ax*ax+ay*ay+az*az)+1e-9,all=a+Math.sqrt(bx*bx+by*by+bz*bz);
 o[at]=(ax*l[0]+ay*l[1]+az*l[2])*sg/a;o[at+1]=(ax*u[0]+ay*u[1]+az*u[2])/a;o[at+2]=(ax*f[0]+ay*f[1]+az*f[2])/a;o[at+3]=(hx*l[0]+hy*l[1]+hz*l[2])*sg/all;o[at+4]=(hx*u[0]+hy*u[1]+hz*u[2])/all;o[at+5]=(hx*f[0]+hy*f[1]+hz*f[2])/all;return o;}
// her own axes: upright she carries the cape by its weight, round the plumb line; rolling, round her own spine. M: the chest's way from its bind pose (12 numbers from k on)
export function axesOf(M,k,l,u,f){const n=(q,out)=>{const x=M[k+q],y=M[k+q+1],z=M[k+q+2],g=1/Math.sqrt(x*x+y*y+z*z);out[0]=x*g;out[1]=y*g;out[2]=z*g;};n(3,u);n(6,f);const up=smooth(.25,.65,u[1]);u[0]*=1-up;u[1]=u[1]*(1-up)+up;u[2]*=1-up;let g=1/Math.sqrt(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);u[0]*=g;u[1]*=g;u[2]*=g;g=f[0]*u[0]+f[1]*u[1]+f[2]*u[2];f[0]-=u[0]*g;f[1]-=u[1]*g;f[2]-=u[2]*g;
 g=1/Math.sqrt(f[0]*f[0]+f[1]*f[1]+f[2]*f[2]);f[0]*=g;f[1]*=g;f[2]*=g;l[0]=u[1]*f[2]-u[2]*f[1];l[1]=u[2]*f[0]-u[0]*f[2];l[2]=u[0]*f[1]-u[1]*f[0];return up;}
// both arms (right, left: shoulder, elbow, wrist, knuckles) from the middle of the neck line, and her chest's own three ways, all in her upright frame (metres of the model)
export function armsOf(W,arms,M,k,pose,scale){const {left:l,up:u,front:f,at,arm,chest}=pose,m=1/scale;for(let s=0;s<2;s++)for(let q=0;q<4;q++){const o=arms[s][q],e=(s*4+q)*3,x=(W[o]-at[0])*m,y=(W[o+1]-at[1])*m,z=(W[o+2]-at[2])*m;arm[e]=x*l[0]+y*l[1]+z*l[2];arm[e+1]=x*u[0]+y*u[1]+z*u[2];arm[e+2]=x*f[0]+y*f[1]+z*f[2];}
 for(let a=0;a<3;a++){const x=M[k+a*3],y=M[k+a*3+1],z=M[k+a*3+2],g=1/Math.sqrt(x*x+y*y+z*z);chest[a*3]=(x*l[0]+y*l[1]+z*l[2])*g;chest[a*3+1]=(x*u[0]+y*u[1]+z*u[2])*g;chest[a*3+2]=(x*f[0]+y*f[1]+z*f[2])*g;}}
// keys: for each drape [her right arm, her left arm], each [six numbers of holdOf, how far it is up over its shoulder (0 … 1), how far the forearm is out of the cape (0 … 1), how high the half lies on average (m over the
// hanging one)]
export function createWear(names,keys,spec=WEAR){
 const I=n=>names.indexOf(n),chest=I('Spine2')*12,n=keys.length,K=[0,1].map(s=>Float64Array.from(keys.flatMap(k=>k[s].slice(0,6)))),up=[0,1].map(s=>Float64Array.from(keys,k=>k[s][6])),out=[0,1].map(s=>Float64Array.from(keys,k=>k[s][7])),high=[0,1].map(s=>Float64Array.from(keys,k=>k[s][8])),
  arms=['Right','Left'].map(s=>[I(s+'Arm')*12+9,I(s+'ForeArm')*12+9,I(s+'Hand')*12+9,I(s+'HandMiddle1')*12+9]),u=new Float64Array(3),l=new Float64Array(3),f=new Float64Array(3),o=new Float64Array(3),h=new Float64Array(6),was=new Float64Array(2),raw=new Float64Array(n),pace=[new Float64Array(n),new Float64Array(n)];
 // limb: each upper arm from shoulder to elbow (in the world); share: how much of each drape each half takes; high: how far its arm is over the shoulder; out: how far the forearm is out; follow: does the cloth go with the arm (1) or fall after it (0)
 const pose={up:u,left:l,front:f,at:o,upright:1,share:[new Float64Array(n),new Float64Array(n)],high:new Float64Array(2),out:new Float64Array(2),lift:new Float64Array(2),follow:new Float64Array(2),limb:new Float64Array(12),arm:new Float64Array(24),chest:new Float64Array(9),shut:1};let known=false;
 return {pose,rest(){known=false;},
  // W: joints in the world (12 numbers each), M: bind -> world, neck: middle of the neck line; sheath: is one at her side? (the first drape was worked out without, all others over it)
  read(dt,W,M,neck,sheath=true,scale=1){pose.upright=axesOf(M,chest,l,u,f);o[0]=neck[0];o[1]=neck[1];o[2]=neck[2];armsOf(W,arms,M,chest,pose,scale);
   const first=!known||!(dt>0),fade=first?0:Math.exp(-spec.quick*dt);for(let s=0;s<2;s++){const [A,E,H]=arms[s],Z=K[s],w=pose.share[s],v=pace[s];holdOf(W,A,E,H,l,u,f,s?1:-1,h);for(let e=0;e<3;e++){pose.limb[s*6+e]=W[A+e];pose.limb[s*6+3+e]=W[E+e];}let least=1e9;for(let i=0;i<n;i++){const k=i*6,a=h[0]-Z[k],b=h[1]-Z[k+1],c=h[2]-Z[k+2],d=h[3]-Z[k+3],e=h[4]-Z[k+4],g=h[5]-Z[k+5],q=a*a+b*b+c*c+(d*d+e*e+g*g)*spec.hand;raw[i]=(i>0)===sheath?q:q+.6;if(raw[i]<least)least=raw[i];}
    // the nearest ones, softly; far from all of them they share more evenly. What counts for less than a thirtieth of the nearest counts for nothing
    const two=2*(spec.near*spec.near+.10*least);let sum=0;for(let i=0;i<n;i++){const x=Math.exp((least-raw[i])/two)-.035;raw[i]=x>0?x:0;sum+=raw[i];}
    let a=0,b=0,c=0,all=0;for(let i=0;i<n;i++){const to=raw[i]/sum;if(first){w[i]=to;v[i]=0;}else if(to>0||w[i]>0){const d=w[i]-to,m=(v[i]+spec.quick*d)*dt;v[i]=(v[i]-spec.quick*m)*fade;const x=to+(d+m)*fade;w[i]=x>1e-4?x:0;}all+=w[i];}
    for(let i=0;i<n;i++){const x=w[i];if(x===0)continue;w[i]/=all;a+=w[i]*up[s][i];b+=w[i]*out[s][i];c+=w[i]*high[s][i];}pose.high[s]=a;pose.out[s]=b;
    pose.follow[s]=first?1:Math.max(0,Math.min(1,.5+(c-was[s])/dt/spec.raise));was[s]=pose.lift[s]=c;}
   known=true;pose.shut=1-smooth(.05,.45,Math.max(pose.out[0],pose.out[1]));return pose;}};
}
