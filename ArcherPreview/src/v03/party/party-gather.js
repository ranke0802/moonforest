// Elena takes a herb out of the ground (chapter 2, user 2026-12-28: "말탄상태에서 꽃 획득시 모션 없이 획득됨. 이때 내려서 꽃 채집하게 해줘"). She walks up to
// it, goes down on her knees, her right hand takes it by the stalk and draws it out; she looks at it and puts it into the bag at her left hip. Only then is it hers.
//
// The plant is the story's own (placeholder-actor.js clue-herb): nothing is made here but the pose, which goes with her body.
// chapter-stage.js steps it (update) and party.js draws it over her standing clip (draw). One at a time; no allocation while it runs.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {HINGES} from '../joint-settle.js';
import {POSES,createActorPose} from './party-poses.js';

const m=name=>'mixamorig:'+name;
// reach: metres from where she stands to the plant; aside: radians she stands turned away from it, so that it lies before her right hand and clear of her knees. walk, turn: metres and radians a second.
// Seconds from the moment she stands before it: bow (from the crouch down to her knees), down (her hand is at the stalk), pull (it gives way), up (it is before her), stow (over her bag),
// gone (in it), rise (into the crouch again), stand.
export const GATHER=Object.freeze({reach:.50,aside:.24,walk:1.7,turn:7,near:.05,patience:4,
 bow:.50,down:1.36,pull:1.62,up:2.46,stow:2.98,gone:3.14,rise:3.24,stand:3.64,over:4.08});
const back=(low,mid,high,neck)=>[[m('Spine'),m('Spine1'),low],[m('Spine1'),m('Spine2'),mid],[m('Spine2'),m('Neck'),high],[m('Neck'),m('Head'),neck]];
const legs=POSES.kneel.chains.filter(row=>/Leg|Foot/.test(row[0])),
 // Her left hand on her knee, over the bag and clear of the right one that goes into it.
 lap=[[m('LeftArm'),m('LeftForeArm'),[-.90,.42,.30]],[m('LeftForeArm'),m('LeftHand'),[-.42,1,-.10]]];
// The collar bone goes forward and up with an arm that reaches out.
const collar=way=>[m('RightShoulder'),m('RightArm'),way],easy=collar([.08,.10,-1]);
const arm=(upper,lower)=>[[m('RightArm'),m('RightForeArm'),upper],[m('RightForeArm'),m('RightHand'),lower]];
// Where the fingers of the right hand point and where its thumb lies ([up, front, left] in her own frame), written as she goes on.
const right={point:[-.85,.55,.12],thumb:[.35,.2,1]},hand=Object.freeze({points:Object.freeze({left:Object.freeze([-.45,1,-.12]),right:right.point}),thumbs:Object.freeze({left:Object.freeze([.1,.12,-1]),right:right.thumb}),grip:Object.freeze([.75,.6,.45])});
// crouch: on the way down and up again; straight from her feet to her knees the feet would turn over in one frame. low: bowed over it. high: up again with it in her hand.
const crouched=[...['Left','Right'].flatMap(side=>{const l=side==='Left'?1:-1;return [[m(side+'UpLeg'),m(side+'Leg'),[-.62,1,.10*l]],[m(side+'Leg'),m(side+'Foot'),[-1,-.62,0]],[m(side+'Foot'),m(side+'ToeBase'),[-1,.12,0]]];})];
const rest=arm([-.94,.12,-.16],[-.72,1,.54]);
export const GATHER_POSES=Object.freeze({
 crouch:Object.freeze({clip:'Idle_Stand',rest:'all',reach:'plant',...hand,chains:[easy,...back([1,.30,0],[1,.42,0],[1,.46,0],[1,.40,0]),...crouched,...lap,...rest]}),
 low:Object.freeze({clip:'Idle_Stand',rest:'all',reach:'plant',...hand,chains:[collar([.24,.34,-1]),...back([1,1.25,0],[1,1.85,-.03],[1,2.05,-.05],[1,1.15,0]),...legs,...lap,/* her elbow a little out and back, so that it stays on that side of her arm all the way */...arm([-.80,-.05,-.48],[-.60,.90,.20])]}),
 high:Object.freeze({clip:'Idle_Stand',rest:'all',reach:'plant',...hand,chains:[easy,...back([1,.12,0],[1,.18,0],[1,.24,0],[1,.34,0]),...legs,...lap,...rest]}),
});
const WAYS=Object.freeze({take:Object.freeze([[-.85,.55,.12],[.35,.2,1]]),show:Object.freeze([[.35,1,.45],[1,-.2,.3]]),stow:Object.freeze([[-.95,-.10,.45],[.15,1,.15]])});
const SOFT=.80;   // of the arm's length: from here on it gives way
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=(from,to,t)=>{const k=Math.max(0,Math.min(1,(t-from)/(to-from)));return k*k*(3-2*k);};

export function createPartyGather({api,party,sound=()=>{}}){
 let now=null;const hold=new Vector3(),goal=new Vector3(),low=new Vector3(),front=new Vector3(),bag=new Vector3(),finger=new Vector3(),held=new Vector3(),spin=new Quaternion(),reach={left:null,right:goal};
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0,rigs=new WeakMap();
 const rigOf=body=>{let rig=rigs.get(body);if(!rig)rigs.set(body,rig=createActorPose(body.root,{nodes:body.rig.joints.map(joint=>joint.node),height:body.height,bones:body.rig.joints,hinge:HINGES[body.spec?.id],eyes:body.record?.living?.eyes??null}));return rig;};
 function way(a,b,k){for(let i=0;i<3;i++){right.point[i]=a[0][i]+(b[0][i]-a[0][i])*k;right.thumb[i]=a[1][i]+(b[1][i]-a[1][i])*k;}}
 function over(whole){const one=now;now=null;party.act(null);if(one.root&&!whole&&!one.root.isDisposed?.())one.root.setEnabled?.(true);one.end(whole);}
 // Where she kneels: on the side she comes from, or the nearest one round it that is free.
 function place(at,from){
  const start=Math.atan2(from.x-at.x,from.z-at.z);
  for(const turn of [0,.5,-.5,1,-1,1.6,-1.6,2.3,-2.3,Math.PI]){const a=start+turn,p={x:at.x+Math.sin(a)*GATHER.reach,z:at.z+Math.cos(a)*GATHER.reach};if(api.world?.navigation?.free?.(p,.3)!==false&&api.world?.ridingBlockers?.(p,.3)!==true)return p;}
  return {x:at.x+Math.sin(start)*GATHER.reach,z:at.z+Math.cos(start)*GATHER.reach};
 }
 return {
  get active(){return now!==null;},get at(){return now?.t??-1;},
  // plant: {x, z}, its visual. Resolves with whether it has gone into her bag; null: she is not here to do it.
  begin(plant,visual){
   const actor=api.getPlayer?.(),body=party.body?.('elena');if(now||!actor||party.active!=='elena'||!body?.ready||!body.root)return null;
   const spot=place(plant,actor.position);let end;const done=new Promise(resolve=>{end=resolve;});
   now={actor,body,rig:rigOf(body),x:plant.x,z:plant.z,y:ground(plant.x,plant.z),spot,root:visual?.root??null,turnY:visual?.root?.rotation?.y??0,t:-1,still:0,waited:0,raise:0,said:false,took:false,pose:null,end};
   party.act(this);return done;
  },
  // Once a frame, before the bodies are drawn: she goes there by herself, then the clock of her hands runs.
  update(dt){
   const one=now;if(!one)return;if(api.getPlayer?.()!==one.actor||!one.body.ready||party.active!=='elena'){over(false);return;}
   const p=one.actor.position,off=api.forwardYaw?.()??0;
   // Nothing of the meadow stands through her lap and her hands.
   api.world?.lookClear?.((one.spot.x+one.x)/2,(one.spot.z+one.z)/2,.75,.5);
   if(one.t<0){
    one.waited+=dt;const dx=one.spot.x-p.x,dz=one.spot.z-p.z,d=Math.hypot(dx,dz),far=d>GATHER.near&&one.waited<GATHER.patience,to=far&&d>.25?Math.atan2(dx,dz):Math.atan2(one.x-p.x,one.z-p.z)+GATHER.aside;
    if(far){const step=Math.min(d,GATHER.walk*dt);p.x+=dx/d*step;p.z+=dz/d*step;api.world?.terrain?.place?.(p);}
    const turn=wrap(to+off-one.actor.rotation.y);one.actor.rotation.y+=Math.max(-GATHER.turn*dt,Math.min(GATHER.turn*dt,turn));
    if(far||Math.abs(turn)>.06){one.still=0;return;}if((one.still+=dt)>=.2)one.t=0;return;
   }
   one.t+=dt;
   if(!one.said&&one.t>=GATHER.down){one.said=true;sound('herb',{});}
   if(one.t>=GATHER.over)over(true);
  },
  // Her body stands where she is played; her standing clip has just been laid on it.
  draw(dt,body){
   const one=now;if(!one||body!==one.body||one.t<0)return;const t=one.t,rig=one.rig,yaw=one.actor.rotation.y-(api.forwardYaw?.()??0),s=Math.sin(yaw),c=Math.cos(yaw),l=rig.left,p=one.actor.position;
   const pose=t<GATHER.bow||t>=GATHER.rise&&t<GATHER.stand?GATHER_POSES.crouch:t<GATHER.pull?GATHER_POSES.low:t<GATHER.stand?GATHER_POSES.high:POSES.stand;if(pose!==one.pose){if(!one.pose)rig.reset();one.pose=pose;rig.set(pose);}
   // The hand: at the stalk (its wrist a hand's length over the fingers, which close round the stalk), before her breast, over her bag.
   low.set(one.x-s*.03-c*l*.02,one.y+.205,one.z-c*.03+s*l*.02);
   const chest=rig.find(m('Spine2')),pouch=rig.find('cloth_bag');chest?.computeWorldMatrix?.(true);const up=chest?.absolutePosition??p;
   front.set(up.x+s*.36-c*l*.05,up.y-.04,up.z+c*.36+s*l*.05);
   if(pouch){pouch.computeWorldMatrix(true);bag.copyFrom(pouch.absolutePosition);bag.x+=s*.13+c*l*.06;bag.z+=c*.13-s*l*.06;bag.y+=.10;}else bag.set(p.x+c*l*.2,up.y-.3,p.z-s*l*.2);
   if(t<GATHER.pull){goal.copyFrom(low);goal.y+=.09*ease(GATHER.down,GATHER.pull,t);way(WAYS.take,WAYS.take,0);}
   else if(t<GATHER.up+.15){
    // Up first and then to her: straight there her forearm went through her skirt and was held up by it.
    const rise=ease(GATHER.pull,GATHER.up,t),home=ease(GATHER.pull+.18,GATHER.up,t),out=.20*Math.sin(rise*Math.PI);goal.set(low.x+(front.x-low.x)*home+s*out,low.y+.09*(1-rise)+(front.y-low.y)*rise,low.z+(front.z-low.z)*home+c*out);way(WAYS.take,WAYS.show,ease(GATHER.pull,GATHER.up,t));}
   else{const k=ease(GATHER.up+.15,GATHER.stow,t);Vector3.LerpToRef(front,bag,k,goal);goal.x+=s*.08*Math.sin(k*Math.PI);goal.z+=c*.08*Math.sin(k*Math.PI);way(WAYS.show,WAYS.stow,k);}
   // Near its full length the arm gives way softly: else the elbow springs open and shut as the hand comes to the end of its reach.
   const joint=rig.find(m('RightArm')),fore=rig.find(m('RightForeArm')),end=rig.find(m('RightHand'));
   if(joint&&fore&&end){const S=joint.absolutePosition,length=Vector3.Distance(S,fore.absolutePosition)+Vector3.Distance(fore.absolutePosition,end.absolutePosition),d=Vector3.Distance(S,goal),soft=length*SOFT;if(length>1e-3&&d>soft){const room=length*.99-soft,to=soft+room*(1-Math.exp(-(d-soft)/room));goal.subtractInPlace(S).scaleInPlace(to/d).addInPlace(S);}}
   finger.copyFrom(t<GATHER.pull?low:goal);
   const was=one.raise;one.raise=rig.apply(dt,{look:t<GATHER.rise?finger:null,facing:yaw,firm:ease(GATHER.bow-.15,GATHER.down-.05,t)*(1-ease(GATHER.gone,GATHER.stand,t)),seconds:t<GATHER.bow?.52:t<GATHER.pull?.92:t<GATHER.rise?.62:.46,reach:t<GATHER.stand?reach:null});if(!Number.isFinite(one.raise))one.raise=was;
   body.root.position.y+=one.raise;body.root.computeWorldMatrix(true);
  },
  // After her sleeves and skirt have had their say (arm-room.js moves an arm out of the cloth): the plant is where her hand is seen.
  after(){
   const one=now;if(!one||one.t<0)return;const t=one.t,rig=one.rig,root=one.root;if(!root||t<GATHER.down||root.isDisposed?.())return;
   if(t>=GATHER.gone){if(root.isEnabled?.()!==false)root.setEnabled?.(false);return;}
   // Out of the ground it hangs from her fist, its root a little below her hand, and turns with it; over the bag it goes down into it.
   const wrist=rig.find(m('RightHand')),tip=rig.find(m('RightHandMiddle1'));if(!wrist||!tip)return;wrist.computeWorldMatrix(true);tip.computeWorldMatrix(true);Vector3.LerpToRef(wrist.absolutePosition,tip.absolutePosition,.9,hold);
   // From where she took it: the same place of the stalk stays in her hand, and it settles there as it gives way.
   if(!one.took){one.took=true;held.set(one.x-hold.x,one.y-hold.y,one.z-hold.z);}
   const k=ease(GATHER.down,GATHER.pull+.2,t),drop=ease(GATHER.stow,GATHER.gone,t),lean=.42*ease(GATHER.pull,GATHER.up,t)*(1-drop);
   root.position.set(hold.x+held.x*(1-k),hold.y+held.y*(1-k)-.10*k-.16*drop,hold.z+held.z*(1-k));
   Quaternion.RotationYawPitchRollToRef(one.turnY,0,lean,spin);(root.rotationQuaternion??=new Quaternion()).copyFrom(spin);root.scaling?.setAll?.(1-.35*ease(GATHER.pull,GATHER.up,t)-.45*drop);
  },
  leave(){if(now)over(false);},
 };
}
