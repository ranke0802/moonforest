// (copied from the comparison page by sync.sh: do not change here)
// How she wears it. The cape is open in front: while her arms hang both halves lie over them and meet in the middle. As soon as an arm rises or a hand goes forward over the belt, that half opens at the slit and
// slides over the shoulder BEHIND the arm, and the arm stands free before it; brooch and chain hold it at the neck. Both arms up: a cloak down her back. That is how people fight in one, and nothing has to pass
// through a sleeve. When the arm sinks the cloth comes back over it a moment later, by its weight. No Babylon in here.
const D=Math.PI/180,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
export const WEAR=Object.freeze({
 // an upper arm lifted so far from hanging (deg), a hand so far before the hips (m) opens its half; the left one rests on the hilt with the elbow out: that is still under the cape
 lift:[30,42],ahead:[.21,.30],hilt:[52,64],rest:[10,30],
 // how quickly it opens and comes again (1/s), and how long it stays open after the arm was up (s): in a row of cuts it must not go to and fro
 quick:17,slow:7.5,wait:.80,
 // where the front edge stands when a hand rests on the hilt (deg from the front)
 rim:[9,66],
});
export function createWear(names,ang,spec=WEAR){
 const I=n=>names.indexOf(n),c0=I('Spine2'),hip=I('Hips')*12+9,arms=['Right','Left'].map(s=>({out:s==='Left'?1:-1,a:I(s+'Arm'),e:I(s+'ForeArm'),h:I(s+'Hand'),k:0,v:0,want:0,t:0,angle:0})),u=new Float64Array(3),l=new Float64Array(3),f=new Float64Array(3),o=new Float64Array(3);
 // open: right, left (0 … 1); hilt: how much the left arm rests on the hilt; shut: are the front edges together; rim: the front edge of each side as a direction (ahead, outwards)
 const pose={up:u,left:l,front:f,at:o,upright:1,open:new Float64Array(2),hilt:0,shut:1,rim:new Float64Array(4),arms};let hilts=0;
 return {pose,arms,rest(){for(const x of arms){x.k=x.want=x.v=x.t=0;}hilts=0;pose.open.fill(0);},
  // W: joints in the world (12 numbers each), M: bind -> world, neck: middle of the neck line; busy: she draws, fences, runs, rolls, flies; sheathed: the sword is in its sheath at her side; dt 0: at once
  read(dt,W,M,neck,busy=false,sheathed=false){
   const k=c0*12,n=(q,out)=>{const x=M[k+q],y=M[k+q+1],z=M[k+q+2],g=1/Math.sqrt(x*x+y*y+z*z);out[0]=x*g;out[1]=y*g;out[2]=z*g;};n(0,l);n(3,u);n(6,f);
   // upright she carries it by its weight: round the plumb line; rolling: round her own spine
   const up=pose.upright=smooth(.25,.65,u[1]);u[0]*=1-up;u[1]=u[1]*(1-up)+up;u[2]*=1-up;let g=1/Math.hypot(u[0],u[1],u[2]);u[0]*=g;u[1]*=g;u[2]*=g;g=f[0]*u[0]+f[1]*u[1]+f[2]*u[2];f[0]-=u[0]*g;f[1]-=u[1]*g;f[2]-=u[2]*g;g=1/Math.hypot(f[0],f[1],f[2]);f[0]*=g;f[1]*=g;f[2]*=g;l[0]=u[1]*f[2]-u[2]*f[1];l[1]=u[2]*f[0]-u[0]*f[2];l[2]=u[0]*f[1]-u[1]*f[0];o[0]=neck[0];o[1]=neck[1];o[2]=neck[2];
   for(let i=0;i<2;i++){const x=arms[i],A=x.a*12+9,E=x.e*12+9,H=x.h*12+9,dx=W[E]-W[A],dy=W[E+1]-W[A+1],dz=W[E+2]-W[A+2],own=i===1&&sheathed&&!busy,L=own?spec.hilt:spec.lift;x.angle=Math.acos(Math.max(-1,Math.min(1,-(dx*u[0]+dy*u[1]+dz*u[2])/Math.hypot(dx,dy,dz))))/D;
    x.ahead=(W[H]-W[hip])*f[0]+(W[H+1]-W[hip+1])*f[1]+(W[H+2]-W[hip+2])*f[2];const want=busy?1:Math.max(smooth(L[0],L[1],x.angle),smooth(spec.ahead[0]+(own?.10:0),spec.ahead[1]+(own?.10:0),x.ahead));
    if(own){const r=smooth(spec.rest[0],spec.rest[1],x.angle);hilts=dt>0?hilts+(r-hilts)*(1-Math.exp(-dt*6)):r;}else if(i===1)hilts=dt>0?hilts*Math.exp(-dt*6):0;
    // it goes at once and comes back a moment later
    if(!(dt>0)){x.k=x.want=want;x.v=0;}else{if(want>=x.want-.02){x.want=want;x.t=0;}else if((x.t+=dt)>spec.wait)x.want=want;const w=x.want>x.k?spec.quick:spec.slow,d=x.k-x.want,m=(x.v+w*d)*dt,e=Math.exp(-w*dt);x.v=(x.v-w*m)*e;x.k=x.want+(d+m)*e;}
    const q=pose.open[i]=Math.max(0,Math.min(1,x.k)),E1=(i?spec.rim[0]+(spec.rim[1]-spec.rim[0])*hilts:spec.rim[0])*(1-q)+110*q-3;pose.rim[i*2]=Math.cos(E1*D);pose.rim[i*2+1]=Math.sin(E1*D);}
   pose.hilt=hilts;pose.shut=1-smooth(.05,.45,Math.max(pose.open[0],pose.open[1]));return pose;},
  // is a thing of hers at x y z behind the front edge of its side, so that the cloth has to lie over it?
  covered(x,y,z){const X=x-o[0],Y=y-o[1],Z=z-o[2],F=X*f[0]+Y*f[1]+Z*f[2],L=X*l[0]+Y*l[1]+Z*l[2],s=L>0?1:0;if(pose.open[s]>.5)return false;return Math.abs(L)*pose.rim[s*2]-F*pose.rim[s*2+1]>0;}};
}
