// The right arm of the one on the throne from the elbow on (c2-table): a wide sleeve and a hand with long fingers, one of which he lifts and draws through the air. Its corners are worked out from the bends of its
// joints, as often as they change. No engine in here. The frame is the forearm's: z along it from the elbow, y up, x toward his thumb; the hand turns about the wrist. A man's size, but longer in the fingers.
export const FORE=.255;
const FINGERS=Object.freeze([ // root, lengths of the three bones, how thick
 Object.freeze({at:Object.freeze([.036,.004,.092]),long:Object.freeze([.066,.046,.040]),r:Object.freeze([.0112,.0096,.0080,.0012]),aside:.10}),
 Object.freeze({at:Object.freeze([.012,.008,.098]),long:Object.freeze([.072,.050,.043]),r:Object.freeze([.0114,.0098,.0082,.0012]),aside:.02}),
 Object.freeze({at:Object.freeze([-.012,.005,.093]),long:Object.freeze([.066,.047,.041]),r:Object.freeze([.0108,.0094,.0078,.0012]),aside:-.06}),
 Object.freeze({at:Object.freeze([-.034,-.002,.083]),long:Object.freeze([.050,.036,.034]),r:Object.freeze([.0096,.0084,.0070,.0011]),aside:-.15})]);
const THUMB=Object.freeze({at:Object.freeze([.030,-.010,.030]),long:Object.freeze([.048,.042,.036]),r:Object.freeze([.0140,.0118,.0092,.0012])});
const ROUND=7,RINGS=8;/* rings along a finger */
// How far each joint is bent (radians): four fingers of three, then the thumb of two and how far it stands off. rest: over the end of the arm of the throne; draw: one finger out; flick: that finger under the thumb, then let go.
export const BENDS=Object.freeze({
 rest:Object.freeze([.42,.50,.30, .50,.60,.36, .58,.66,.40, .66,.72,.42, .30,.30,.55]),
 draw:Object.freeze([.02,.06,.04, .95,1.05,.50, 1.10,1.10,.55, 1.18,1.12,.55, .55,.45,.30]),
 cock:Object.freeze([.80,1.25,.75, .55,.80,.45, .60,.85,.45, .70,.85,.45, .62,.50,.22]),
 flick:Object.freeze([.05,.10,.06, .45,.60,.35, .52,.66,.38, .60,.70,.40, .40,.35,.45]),
});
const SLEEVE=11;
export const HAND_CORNERS=(4*(RINGS+1)+(RINGS+1)+9+SLEEVE+1)*ROUND;
export function handFaces(){
 const I=[];let base=0;const run=rings=>{for(let i=0;i<rings;i++)for(let a=0;a<ROUND;a++){const b=(a+1)%ROUND,u=base+i*ROUND,v=u+ROUND;I.push(u+a,u+b,v+b,u+a,v+b,v+a);}base+=(rings+1)*ROUND;};
 for(let f=0;f<5;f++)run(RINGS);run(8);run(SLEEVE);return I;
}
// bends: fifteen numbers (BENDS); wrist: how far the hand is raised over the line of the forearm (radians). Writes corners into P (HAND_CORNERS*3 long) and the tip of the first finger into tip [x,y,z].
export function handCorners(P,bends,tip,wrist=0){
 let o=0;const ring=(cx,cy,cz,ax,ay,az,bx,by,bz,ra,rb)=>{for(let a=0;a<ROUND;a++){const q=a/ROUND*Math.PI*2,c=Math.cos(q)*ra,s=Math.sin(q)*rb;P[o++]=cx+ax*c+bx*s;P[o++]=cy+ay*c+by*s;P[o++]=cz+az*c+bz*s;}};
 const finger=(row,b,first)=>{
  // the finger bends in a plane that stands a little aside; angle 0: straight ahead, then down
  const ca=Math.cos(row.aside),sa=Math.sin(row.aside);let [x,y,z]=row.at,angle=0,done=0;const total=row.long[0]+row.long[1]+row.long[2];
  for(let i=0;i<=RINGS;i++){
   const want=total*i/RINGS;x=row.at[0];y=row.at[1];z=row.at[2];angle=0;done=0;let k=0;for(;k<3;k++){angle+=b[k];const step=Math.min(row.long[k],want-done);const f=Math.cos(angle)*step;y-=Math.sin(angle)*step;x+=sa*f;z+=ca*f;done+=step;if(done>=want-1e-7)break;}
   const t=i/RINGS*3,j=Math.min(2,Math.floor(t)),r=row.r[j]+(row.r[j+1]-row.r[j])*(t-j),knuckle=1+.10*Math.max(0,1-Math.abs((t%1)-(t%1>.5?1:0))*5)*(i>0&&i<RINGS?1:0),ux=Math.sin(angle)*sa,uy=Math.cos(angle),uz=Math.sin(angle)*ca;
   ring(x,y,z,ca,0,-sa,ux,uy,uz,r*knuckle,r*knuckle*.94);
  }
  if(first){tip[0]=x;tip[1]=y;tip[2]=z;}
 };
 for(let f=0;f<4;f++){B[0]=bends[f*3];B[1]=bends[f*3+1];B[2]=bends[f*3+2];finger(FINGERS[f],B,f===0);}
 // the thumb: out to its side and down, then in under the first finger
 {const [b0,b1,off]=[bends[12],bends[13],bends[14]];let total=0;for(const l of THUMB.long)total+=l;for(let i=0;i<=RINGS;i++){const want=total*i/RINGS;let [x,y,z]=THUMB.at,done=0,turn=off;for(let k=0;k<3;k++){if(k)turn-=k===1?b0:b1;const step=Math.min(THUMB.long[k],want-done),down=.32+.18*k;x+=Math.sin(turn)*Math.cos(down)*step;z+=Math.cos(turn)*Math.cos(down)*step;y-=Math.sin(down)*step;done+=step;if(done>=want-1e-7)break;}
   const t=i/RINGS*3,j=Math.min(2,Math.floor(t)),r=THUMB.r[j]+(THUMB.r[j+1]-THUMB.r[j])*(t-j),c=Math.cos(turn),s=Math.sin(turn);ring(x,y,z,c,0,-s,s*.35,.93,c*.35,r,r*.9);}}
 // the back of the hand, from the wrist to the roots
 for(let i=0;i<=8;i++){const t=i/8,z=-.012+.112*t,w=.024+.022*Math.sin(Math.min(1,t*1.25)*Math.PI*.5),h=.018+.003*Math.sin(t*Math.PI)-.006*t;ring(.001,.001*t,z,1,0,0,0,1,0,w*(1-.18*Math.max(0,t-.85)/.15),h);}
 // all of it about the wrist, to the end of the forearm
 {const c=Math.cos(wrist),s=Math.sin(wrist),turn=(q,k)=>{const y=q[k+1],z=q[k+2];q[k+1]=y*c+z*s;q[k+2]=z*c-y*s+FORE;};for(let k=0;k<o;k+=3)turn(P,k);turn(tip,0);}
 // the sleeve: close at the elbow, wide where the hand comes out, and there it hangs
 for(let i=0;i<=SLEEVE;i++){const t=i/SLEEVE,z=-.050+(FORE+.030)*t,wide=.052+.030*t*t+.004*Math.sin(t*21),drop=.105*t*t*t;for(let a=0;a<ROUND;a++){const q=a/ROUND*Math.PI*2,c=Math.cos(q),s=Math.sin(q),low=Math.max(0,-s);P[o++]=c*wide*(1-.25*low*t);P[o++]=s*wide*.92-low*drop;P[o++]=z-low*.050*t*t;}}
 return P;
}
const B=[0,0,0];
