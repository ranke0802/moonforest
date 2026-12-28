// The witch of lament crawling out of Elena (0.4, user 2026-12-24): her own skinned body, posed by its joints. There is
// no swap to hide: she is there, folded up inside the flesh (elena-turn-mass.js), and what comes out of it is her.
//
// Laid over her prayer idle, every frame, after her animator has sampled it: the pelvis carried low, tipped and
// smaller while she is inside; the back bent joint by joint; the hair lying over it as in her idle; each limb set by two
// bones to where its hand is to be (planted hands stay where they are on the floor while the body moves over them).
// At the end of the cut every weight is 1 / 0 and the pose is the idle itself, so the fight begins without a step.
//
// Nothing of hers is changed: what her clips do not write every frame (scales, every channel that never varies) is kept
// on bind() and put back by release(). No allocation per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// The order they are listed in is the order of TURN_LIMBS in the cut (elena-turn-cut.js). hand: metres (at her full
// size) from the wrist joint to the fingertips; thick: the radius of the limb where it goes through the skin.
export const RIG_LIMBS=Object.freeze([
 Object.freeze({name:'FrontHand.L',hand:.62,thick:.17}),Object.freeze({name:'MidHand.R',hand:.74,thick:.17}),
 Object.freeze({name:'FrontFoot.R',hand:.52,thick:.23,foot:true}),Object.freeze({name:'MidHand.L',hand:.58,thick:.17}),
 Object.freeze({name:'OuterHand.R',hand:.60,thick:.16}),Object.freeze({name:'OuterHand.L',hand:.55,thick:.16}),
 Object.freeze({name:'RearOuterHand.R',hand:.50,thick:.15}),Object.freeze({name:'RearHand.L',hand:.52,thick:.15}),
 Object.freeze({name:'RearInnerHand.R',hand:.48,thick:.14}),Object.freeze({name:'InnerHand.L',hand:.50,thick:.14}),
]);
const BACK=Object.freeze(['DEF_Spine','DEF_Chest','DEF_Neck','DEF_Head']);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
// What a limb of hers can do (2026-12-28, user: "이런식으로 휘어지는건 어떻게 안되는건가? 관절처럼 보이게 해달라고 했는데"): fold: how far an elbow shuts; wrist: how far
// a hand that bears no weight leans from its forearm (a planted one leans as the idle has it); lift: how high off the floor (metres, full
// size) it is free. elbow, hand: how fast the elbow goes round to its side and a free hand to its turn, a second: they follow, they are not
// stopped at a limit (stopped, a limb between two limits trembled; user, 2026-12-28 15:14: "변신할 때 튀어나오는 팔다리가 엄청 떨리는데").
export const REACH_OF_A_JOINT=Object.freeze({fold:138*Math.PI/180,wrist:33*Math.PI/180,lift:.42,elbow:8,hand:18});
const FOLD_COS=Math.cos(REACH_OF_A_JOINT.fold);

export function createTurnRig(){
 const limbs=RIG_LIMBS.map(spec=>({spec,upper:null,fore:null,palm:null,volume:null,fingers:[],l1:1,l2:1,
  // What the cut asks for: at: how far the hand is on its way (0 the idle's own place .. see place()), x,y,z the wrist's
  // wanted place in the world, own: 1 = the idle's own hand, reach: 1 = the hand in line with the forearm, claw: how the fingers hook,
  // size: the limb's own scale, bend: which way the elbow goes (0 its own .. 1 up and out);
  // packed: 1 = folded up inside the flesh, where nobody sees how (no limit of a joint holds there);
  // px,py,pz: a wanted side for the elbow (the world), when it is not all zero.
  want:{x:0,y:0,z:0,own:1,reach:0,claw:0,size:1,bend:0,px:0,py:0,pz:0,packed:0},
  // What came of it (world): the shoulder, the elbow, the wrist, the fingertips, and the idle's own wrist.
  shoulder:new Vector3(),idleShoulder:new Vector3(),elbow:new Vector3(),wrist:new Vector3(),tip:new Vector3(),home:new Vector3(),homeElbow:new Vector3(),homeQ:new Quaternion(),hinge:new Vector3(),pole:new Vector3(),reachDir:new Vector3(),line:new Vector3(0,1,0),knuckles:new Vector3(0,1,0),handWas:new Quaternion(),elbowSide:new Vector3(),told:false,upperQ:new Quaternion(),foreQ:new Quaternion()}));
 const back=BACK.map(()=>({node:null,q:new Quaternion(),parentQ:new Quaternion()})),hair=[],cloth=[],kept=[],mane=[];
 const body={scale:1,torso:1,strands:1,x:0,y:0,z:0,pitch:0,roll:0,turn:0},bow={spine:0,chest:0,neck:0,head:0,side:0},arms={open:0,node:[null,null]};
 let lastSize=0,foe=null,animator=null,abdomen=null,halo=null,haloSize=1,head=null,clasp=null;
 // Work values.
 const m=new Matrix(),m2=new Matrix(),inv=new Matrix(),vs=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3(),axisX=new Vector3(),axisY=new Vector3(),axisZ=new Vector3(),q=new Quaternion(),q2=new Quaternion(),q3=new Quaternion(),bodyQ=new Quaternion(),headAt=new Vector3(),at=new Vector3(),turnQ=new Quaternion(),axisN=new Vector3(),h1=new Vector3(),d2=new Vector3(),fore=new Vector3(),keepQ=new Quaternion(),handQ=new Quaternion(),turn2=new Quaternion(),turn3=new Quaternion(),rest0=new Quaternion(),up=new Vector3(0,1,0),down=new Vector3(0,-1,0),one=new Vector3(1,1,1);
 function keep(node){if(node&&!kept.some(k=>k.node===node))kept.push({node,p:node.position.clone(),s:node.scaling.clone(),q:node.rotationQuaternion?.clone()??null});}
 function restore(){for(let i=0;i<kept.length;i++){const k=kept[i];k.node.position.copyFrom(k.p);k.node.scaling.copyFrom(k.s);if(k.q)k.node.rotationQuaternion.copyFrom(k.q);}}
 // from, to: unit vectors; the shortest turn between them.
 function swing(from,to,out){
  const dot=from.x*to.x+from.y*to.y+from.z*to.z;
  if(dot<-.99995){Quaternion.RotationAxisToRef(Math.abs(from.y)<.9?Vector3.CrossToRef(from,up,d).normalize():Vector3.CrossToRef(from,axisX,d).normalize(),Math.PI,out);return out;}
  out.copyFromFloats(from.y*to.z-from.z*to.y,from.z*to.x-from.x*to.z,from.x*to.y-from.y*to.x,1+dot);out.normalize();return out;
 }
 // The turn that takes a bone's line u and its hinge n to a new line and hinge (unit vectors, n square to u).
 function hinged(u,n,u2,n2,out){
  swing(u,u2,out);h1.copyFrom(n).applyRotationQuaternionInPlace(out);
  const sin=(h1.y*n2.z-h1.z*n2.y)*u2.x+(h1.z*n2.x-h1.x*n2.z)*u2.y+(h1.x*n2.y-h1.y*n2.x)*u2.z,cos=h1.x*n2.x+h1.y*n2.y+h1.z*n2.z;
  Quaternion.RotationAxisToRef(u2,Math.atan2(sin,cos),turn2);turn2.multiplyToRef(out,turn3);out.copyFrom(turn3);return out;
 }
 // Writes a joint's own turn from its wanted turn in the world and its parent's.
 function local(node,parentQ,worldQ){parentQ.conjugateToRef(q3);q3.multiplyToRef(worldQ,node.rotationQuaternion);}
 // Her hair is one piece of skin with her head, her back and her hips: a strand led anywhere but where the body goes draws that
 // skin out like toffee (2026-12-28, user: "늘어난 엿가락"). So every joint keeps the place it has over her hips in the idle, the
 // first ones halfway with the bowed head.
 const FOLLOW=[.45,.9,1];
 function keepMane(){abdomen.getWorldMatrix().invertToRef(inv);for(const g of mane)g.node.getWorldMatrix().multiplyToRef(inv,g.over);}
 function lay(){
  for(const g of mane){
   const n=g.node;n.markAsDirty();n.computeWorldMatrix(true).decompose(vs,q,at);g.over.multiplyToRef(abdomen.getWorldMatrix(),m);m.decompose(d2,q2,a);
   Vector3.LerpToRef(at,a,g.follow,at);Quaternion.SlerpToRef(q,q2,g.follow,q);Vector3.LerpToRef(vs,d2,g.follow,vs);
   Matrix.ComposeToRef(vs,q,at,m);n.parent.getWorldMatrix().invertToRef(inv);m.multiplyToRef(inv,m2);m2.decompose(n.scaling,n.rotationQuaternion,n.position);n.markAsDirty();n.computeWorldMatrix(true);
  }
 }
 // A cloth of three joints hangs as it does, and turns out along the floor where it would go through it.
 function strand(line,parent,k0,S){
  const floor=foe.actor.position.y+.07,HS=S*animator.actor.scaling.y;let low=false;
  turnQ.copyFrom(parent.absoluteRotationQuaternion);Vector3.TransformCoordinatesToRef(line[0].position,parent.getWorldMatrix(),at);
  if(at.y-floor>1.75*HS*(line[1]?.position.y??0)+HS*(line[2]?.position.y??0))return;
  for(let k=0;k<line.length;k++){
   const n=line[k],long=(k+1<line.length?line[k+1].position.y:line[k].position.y)*HS;
   turnQ.multiplyToRef(n.rotationQuaternion,q);a.copyFrom(up).applyRotationQuaternionInPlace(q);c.copyFrom(a);
   c.normalize();const least=(floor-at.y)/Math.max(.05,long);
   if(c.y<least){low=true;const y=Math.max(-.98,Math.min(.6,least)),fx=c.x+axisZ.x*.35+k0*.12*axisX.x,fz=c.z+axisZ.z*.35+k0*.12*axisX.z,flat=Math.hypot(fx,fz)||1,w=Math.sqrt(1-y*y);c.copyFromFloats(fx/flat*w,y,fz/flat*w);}
   if(low){swing(a,c,q2);q2.multiplyToRef(q,q);local(n,turnQ,q);}
   turnQ.copyFrom(q);at.x+=c.x*long;at.y+=c.y*long;at.z+=c.z*long;
  }
 }
 return {
  limbs,body,bow,arms,
  get bound(){return foe;},
  get headAt(){return headAt;},
  get claspAt(){return clasp?.getAbsolutePosition?.()??headAt;},
  set halo(v){haloSize=v;},get halo(){return haloSize;},
  get abdomenAt(){return b;},
  bind(next){
   if(foe===next)return !!abdomen;this.release();
   const nodes=next?.nodes,anim=next?.animator;
   if(!nodes?.DEF_Abdomen||typeof anim?.refreshPose!=='function'||typeof anim.sample!=='function')return false;
   foe=next;animator=anim;abdomen=nodes.DEF_Abdomen;halo=nodes.CTRL_Halo_Orbit??null;clasp=nodes.DEF_Prayer_Clasp??null;
   for(let i=0;i<BACK.length;i++)back[i].node=nodes[BACK[i]]??null;head=back[3].node;
   hair.length=0;for(const name in nodes)if(/^DEF_Hair_\d_1$/.test(name)){const line=name.slice(0,-1);hair.push([nodes[name],nodes[line+2],nodes[line+3]].filter(Boolean));}
   mane.length=0;for(let k=0;k<3;k++)for(const line of hair)if(line[k])mane.push({node:line[k],follow:FOLLOW[k],over:new Matrix()});
   cloth.length=0;for(let i=1;i<=3;i++){const line=[1,2,3].map(k=>nodes['DEF_Cloth_'+i+'_'+k]).filter(Boolean);if(line.length===3)cloth.push(line);}
   arms.node[0]=nodes['DEF_Prayer_UpperArm.L']??null;arms.node[1]=nodes['DEF_Prayer_UpperArm.R']??null;
   for(const limb of limbs){
    const id='DEF_'+limb.spec.name,foot=limb.spec.foot;
    limb.upper=nodes[id+(foot?'_Thigh':'_UpperArm')]??null;limb.fore=nodes[id+(foot?'_Shin':'_Forearm')]??null;limb.palm=nodes[id+(foot?'_Foot':'_Palm')]??null;limb.volume=nodes[id+'_Forearm_Volume']??null;
    limb.fingers.length=0;for(let f=1;f<=5;f++)for(let k=1;k<=3;k++){const node=nodes[id+(foot?'_Toe':'_Finger')+f+'_'+k];if(node)limb.fingers.push({node,k});}
    keep(limb.upper);keep(limb.fore);keep(limb.palm);keep(limb.volume);for(const f of limb.fingers)keep(f.node);
   }
   // Which way each hand really points (its palm bone does not always lie along the fingers): from the wrist to the fingers' ends.
   for(const limb of limbs){
    limb.line.setAll(0);if(!limb.palm){limb.line.y=1;continue;}limb.palm.getWorldMatrix().invertToRef(inv);let n=0;
    for(const g of limb.fingers)if(g.k===3){Vector3.TransformCoordinatesToRef(g.node.getAbsolutePosition(),inv,a);if(a.lengthSquared()>1e-8){limb.line.addInPlace(a.normalize());n++;}}
    if(n)limb.line.normalize();else limb.line.y=1;
    limb.knuckles.setAll(0);n=0;for(const g of limb.fingers)if(g.k===1){Vector3.TransformCoordinatesToRef(g.node.getAbsolutePosition(),inv,a);if(a.lengthSquared()>1e-8){limb.knuckles.addInPlace(a.normalize());n++;}}
    if(n)limb.knuckles.normalize();else limb.knuckles.copyFrom(limb.line);limb.told=false;
   }
   keep(abdomen);keep(halo);for(const j of back)keep(j.node);for(const list of [hair,cloth])for(const line of list)for(const n of line)keep(n);keep(arms.node[0]);keep(arms.node[1]);
   return true;
  },
  // Her idle for this moment, then the cut's pose over it.
  apply(dt){
   if(!foe||!abdomen)return false;
   restore();animator.sampleInterval=0;animator.transition(foe.brain?.idle??'idle');animator.update(Math.max(dt,1e-4));
   const actorQ=foe.actor.absoluteRotationQuaternion??Quaternion.IdentityReadOnly;
   axisX.copyFromFloats(1,0,0).applyRotationQuaternionInPlace(actorQ);axisY.copyFromFloats(0,1,0);axisZ.copyFromFloats(0,0,1).applyRotationQuaternionInPlace(actorQ);
   const S=body.scale;
   // 1 · what the idle has: every hand's own place and turn, the back's turns, the hair over the back.
   keepMane();
   for(let i=0;i<limbs.length;i++){
    const l=limbs[i];if(!l.upper||!l.fore||!l.palm)continue;
    l.home.copyFrom(l.palm.getAbsolutePosition());l.homeElbow.copyFrom(l.fore.getAbsolutePosition());l.shoulder.copyFrom(l.upper.getAbsolutePosition());l.idleShoulder.copyFrom(l.shoulder);
    l.homeQ.copyFrom(l.palm.absoluteRotationQuaternion);l.upperQ.copyFrom(l.upper.absoluteRotationQuaternion);l.foreQ.copyFrom(l.fore.absoluteRotationQuaternion);
    l.l1=Vector3.Distance(l.shoulder,l.homeElbow);l.l2=Vector3.Distance(l.homeElbow,l.home);
    // The hinge her elbow was modelled with: the line the two bones turn about, and the side the elbow stands out to.
    a.copyFrom(l.homeElbow).subtractInPlace(l.shoulder);b.copyFrom(l.home).subtractInPlace(l.homeElbow);Vector3.CrossToRef(a,b,l.hinge);l.hinge.normalize();
    l.reachDir.copyFrom(l.home).subtractInPlace(l.shoulder).normalize();Vector3.CrossToRef(l.reachDir,l.hinge,l.pole);l.pole.normalize();if(Vector3.Dot(l.pole,a)<0)l.pole.scaleInPlace(-1);
   }
   for(let i=0;i<back.length;i++){const j=back[i];if(!j.node)continue;j.q.copyFrom(j.node.absoluteRotationQuaternion);j.parentQ.copyFrom((i?back[i-1].node:abdomen).absoluteRotationQuaternion);}
   // 2 · the pelvis: carried, tipped, smaller.
   a.copyFrom(abdomen.getAbsolutePosition());a.x+=axisX.x*body.x+axisZ.x*body.z;a.y+=body.y;a.z+=axisX.z*body.x+axisZ.z*body.z;
   abdomen.parent.getWorldMatrix().invertToRef(inv);Vector3.TransformCoordinatesToRef(a,inv,abdomen.position);
   abdomen.scaling.scaleInPlace(S);
   Quaternion.RotationAxisToRef(axisX,body.pitch,q);Quaternion.RotationAxisToRef(axisZ,body.roll,q2);q.multiplyToRef(q2,q);Quaternion.RotationAxisToRef(axisY,body.turn,q2);q2.multiplyToRef(q,q);
   q2.copyFrom(abdomen.absoluteRotationQuaternion);q.multiplyToRef(q2,bodyQ);
   abdomen.parent.absoluteRotationQuaternion.conjugateToRef(q3);q3.multiplyToRef(bodyQ,abdomen.rotationQuaternion);
   // 3 · the back, joint by joint: each adds its own turn about her side.
   for(let i=0;i<back.length;i++){
    const j=back[i];if(!j.node)continue;const turn=i===0?bow.spine:i===1?bow.chest:i===2?bow.neck:bow.head;
    Quaternion.RotationAxisToRef(axisX,turn,q);
    if(i>=2&&bow.side){Quaternion.RotationAxisToRef(axisZ,bow.side*.5,q2);q.multiplyToRef(q2,q);}
    q.multiplyToRef(j.q,q2);local(j.node,j.parentQ,q2);
   }
   // 4 · her own two arms opened from the clasp (0: as she always holds them).
   if(arms.open)for(let i=0;i<2;i++){const n=arms.node[i];if(!n)continue;Quaternion.RotationAxisToRef(axisZ,(i?1:-1)*arms.open,q);n.parent.absoluteRotationQuaternion.conjugateToRef(q3);q3.multiplyToRef(q,q2);q2.multiplyToRef(n.absoluteRotationQuaternion,n.rotationQuaternion);}
   if(body.torso!==1&&back[0].node)back[0].node.scaling.scaleInPlace(Math.max(.05,body.torso));
   if(halo)halo.scaling.scaleInPlace(Math.max(.001,haloSize));
   abdomen.markAsDirty();abdomen.computeWorldMatrix(true);
   for(let i=0;i<back.length;i++){const n=back[i].node;if(n){n.markAsDirty();n.computeWorldMatrix(true);}}
   // 5 · the hair goes with her back as it does in her idle, her cloths hang from the hips and lie down on the floor.
   if(body.strands!==1)for(const line of hair)line[0].scaling.scaleInPlace(body.strands);else lay();
   for(let i=0;i<cloth.length;i++)strand(cloth[i],abdomen,i-1,S);
   // 6 · the limbs.
   const world=abdomen.getWorldMatrix(),bq=abdomen.absoluteRotationQuaternion;
   // Under a cut of the picture her size changes at once (elena-turn-cut.js): nothing is followed across it.
   if(Math.abs(S-lastSize)>.03*S)for(const l of limbs)l.told=false;lastSize=S;
   for(let i=0;i<limbs.length;i++){
    const l=limbs[i],w=l.want;if(!l.upper||!l.fore||!l.palm)continue;
    const size=Math.max(.02,w.size),s=S*size;l.upper.scaling.scaleInPlace(size);
    Vector3.TransformCoordinatesToRef(l.upper.position,world,l.shoulder);
    const l1=l.l1*s,l2=l.l2*s,o=w.own;
    // Where the wrist is to be: the idle's own place (lower for a smaller hand), or the cut's.
    const hx=l.home.x,hy=foe.actor.position.y+(l.home.y-foe.actor.position.y)*s,hz=l.home.z;
    a.copyFromFloats(w.x+(hx-w.x)*o,w.y+(hy-w.y)*o,w.z+(hz-w.z)*o);
    const up0=(1-w.packed)*clamp((a.y-hy)/(REACH_OF_A_JOINT.lift*s)),free=up0*up0*(3-2*up0);
    // Never farther than the limb is long: a hand at the floor comes in along the floor, one in the air straight at the shoulder, and what is between
    // the two is between them (a choice of one or the other threw the hand half a metre from one picture to the next).
    const most=(l1+l2)*.985;let dx=a.x-l.shoulder.x,dy=a.y-l.shoulder.y,dz=a.z-l.shoulder.z;const far=Math.hypot(dx,dy,dz);
    if(far>most){
     const flat=Math.hypot(dx,dz)||1e-6,deep=Math.min(Math.abs(dy),most*.97)*Math.sign(dy),in0=Math.min(1,Math.sqrt(most*most-deep*deep)/flat),in1=most/far;
     dx*=in0+(in1-in0)*free;dz*=in0+(in1-in0)*free;dy=deep+(dy*in1-deep)*free;
     const now=Math.hypot(dx,dy,dz);if(now>most){dx*=most/now;dy*=most/now;dz*=most/now;}
    }
    const dist=Math.max(1e-3,Math.hypot(dx,dy,dz)),near=Math.max(Math.abs(l1-l2)*1.02+1e-3,free*Math.min(Math.sqrt(l1*l1+l2*l2+2*l1*l2*FOLD_COS),Vector3.Distance(l.home,l.idleShoulder)*s)),D=Math.max(dist,near);
    // The elbow stands out to the side it does when the whole limb is swung over to its new line as it is (nothing twists);
    // the cut may ask for another side: up and away from her, or one it names.
    b.copyFromFloats(dx/dist,dy/dist,dz/dist);
    // Never shut like a hose: a hand off the floor that would come nearer to the shoulder than a folded arm stays before it.
    if(dist<near){dx=b.x*near;dy=b.y*near;dz=b.z*near;}
    swing(l.reachDir,b,q);c.copyFrom(l.pole).applyRotationQuaternionInPlace(q);
    if(w.px||w.py||w.pz)d.copyFromFloats(w.px,w.py,w.pz);else d.copyFromFloats(l.homeElbow.x-foe.actor.position.x,2.6,l.homeElbow.z-foe.actor.position.z);
    c.normalize();d.normalize();Vector3.LerpToRef(c,d,w.bend,c);
    let k=c.x*b.x+c.y*b.y+c.z*b.z;c.x-=b.x*k;c.y-=b.y*k;c.z-=b.z*k;if(c.lengthSquared()<1e-5)c.copyFromFloats(-b.z,0,b.x);c.normalize();
    // The elbow goes round her side, it does not change sides from one picture to the next.
    if(l.told&&dt<.12&&w.packed<1){
     d.copyFrom(l.elbowSide);k=d.x*b.x+d.y*b.y+d.z*b.z;d.x-=b.x*k;d.y-=b.y*k;d.z-=b.z*k;
     if(d.lengthSquared()>1e-4){d.normalize();Vector3.CrossToRef(d,c,d2);const apart=Math.atan2(Vector3.Dot(d2,b),Vector3.Dot(d,c));Quaternion.RotationAxisToRef(b,apart*(1-Math.exp(-REACH_OF_A_JOINT.elbow*dt)),q);c.copyFrom(d).applyRotationQuaternionInPlace(q);}
    }
    l.elbowSide.copyFrom(c);
    const along=clamp((l1*l1-l2*l2+D*D)/(2*D),-l1,l1),high=Math.sqrt(Math.max(0,l1*l1-along*along));
    l.elbow.copyFromFloats(l.shoulder.x+b.x*along+c.x*high,l.shoulder.y+b.y*along+c.y*high,l.shoulder.z+b.z*along+c.z*high);
    // An elbow is a hinge: both bones keep the line it turns about square to the new bend, so the joint opens and closes in the
    // plane it was modelled in and in no other (2026-12-24, user: an arm bent "like a pipe": the bend went across the
    // modelled one, and the skin took it up all along the limb). What twist is left is the shoulder's.
    l.wrist.copyFromFloats(l.shoulder.x+dx,l.shoulder.y+dy,l.shoulder.z+dz);
    keepQ.copyFrom(l.foreQ);a.copyFrom(l.elbow).subtractInPlace(l.shoulder);fore.copyFrom(l.wrist).subtractInPlace(l.elbow);Vector3.CrossToRef(a,fore,axisN);axisN.normalize();a.normalize();fore.normalize();
    d2.copyFrom(l.homeElbow).subtractInPlace(l.idleShoulder).normalize();hinged(d2,l.hinge,a,axisN,q);q.multiplyToRef(l.upperQ,q2);l.upperQ.copyFrom(q2);local(l.upper,bq,l.upperQ);
    d2.copyFrom(l.home).subtractInPlace(l.homeElbow).normalize();hinged(d2,l.hinge,fore,axisN,q);q.multiplyToRef(l.foreQ,q2);l.foreQ.copyFrom(q2);local(l.fore,l.upperQ,l.foreQ);
    if(l.volume)l.volume.rotationQuaternion.copyFrom(l.fore.rotationQuaternion);
    // The hand: planted as the idle has it, or carried by the forearm (the wrist straightened by `reach`).
    if(w.reach>0){
     const k1=clamp(w.reach);keepQ.conjugateInPlace();l.foreQ.multiplyToRef(keepQ,q);q.multiplyToRef(l.homeQ,handQ);
     d2.copyFrom(l.line).applyRotationQuaternionInPlace(handQ);swing(d2,fore,q);Quaternion.SlerpToRef(rest0,q,.75*k1,q);q.multiplyToRef(handQ,q2);keepQ.copyFrom(l.homeQ);Quaternion.SlerpToRef(keepQ,q2,k1,l.homeQ);
    }
    // Off the floor the hand goes no farther from the line of its forearm than a wrist lets it.
    d2.copyFrom(l.knuckles).applyRotationQuaternionInPlace(l.homeQ);const lean=Math.acos(clamp(Vector3.Dot(d2,fore),-1,1));
    // As much of what is too much is taken back as the hand is off the floor: nothing at the floor itself, and no step between the two.
    const over=(lean-REACH_OF_A_JOINT.wrist)*free;if(over>0){swing(d2,fore,q);Quaternion.SlerpToRef(rest0,q,over/lean,q);q.multiplyToRef(l.homeQ,q2);l.homeQ.copyFrom(q2);}
    // And it comes to that turn as a hand does, not from one picture to the next. Followed in the world: one that is planted lies still there.
    if(l.told&&dt<.12&&w.packed<1){Quaternion.SlerpToRef(l.handWas,l.homeQ,1-Math.exp(-REACH_OF_A_JOINT.hand*dt),q);l.homeQ.copyFrom(q);}
    d2.copyFrom(l.knuckles).applyRotationQuaternionInPlace(l.homeQ);const after=Math.acos(clamp(Vector3.Dot(d2,fore),-1,1)),still=(after-1.05*REACH_OF_A_JOINT.wrist)*free;if(still>0){swing(d2,fore,q);Quaternion.SlerpToRef(rest0,q,still/after,q);q.multiplyToRef(l.homeQ,q2);l.homeQ.copyFrom(q2);}
    l.handWas.copyFrom(l.homeQ);l.told=true;
    local(l.palm,l.foreQ,l.homeQ);
    d.copyFrom(up).applyRotationQuaternionInPlace(l.homeQ);l.tip.copyFromFloats(l.wrist.x+d.x*l.spec.hand*s,l.wrist.y+d.y*l.spec.hand*s,l.wrist.z+d.z*l.spec.hand*s);
    if(w.claw)for(let f=0;f<l.fingers.length;f++){const g=l.fingers[f];Quaternion.RotationAxisToRef(axisUnit,w.claw*(g.k===1?.55:.9),q);g.node.rotationQuaternion.multiplyToRef(q,g.node.rotationQuaternion);}
   }
   animator.refreshPose();animator.applyCloth?.(Math.max(dt,1e-4));
   if(head)headAt.copyFrom(head.getAbsolutePosition());b.copyFrom(abdomen.getAbsolutePosition());
   return true;
  },
  // The whole pose back to the idle's own.
  rest(){
   body.scale=body.torso=body.strands=1;body.x=body.y=body.z=body.pitch=body.roll=body.turn=0;bow.spine=bow.chest=bow.neck=bow.head=bow.side=0;arms.open=0;haloSize=1;
   for(let i=0;i<limbs.length;i++){const w=limbs[i].want;w.own=1;w.reach=w.claw=w.bend=w.px=w.py=w.pz=w.packed=0;w.size=1;}
  },
  release(){
   if(foe){restore();if(!foe.actor?.isDisposed?.()&&animator&&!animator.disposed){animator.sample(0);}}
   kept.length=0;hair.length=cloth.length=mane.length=0;for(const l of limbs){l.upper=l.fore=l.palm=l.volume=null;l.fingers.length=0;}for(const j of back)j.node=null;
   arms.node[0]=arms.node[1]=null;foe=animator=abdomen=halo=head=clasp=null;this.rest();
  },
 };
}
const axisUnit=new Vector3(1,0,0);
