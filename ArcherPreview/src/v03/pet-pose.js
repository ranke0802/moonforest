// What an animal of the village does with its body besides its two clips (Idle, Walk): it sits, bows its head to what it is given, leans its head into a hand, wags, leaps along when it has to keep
// up, and the bird flies. A few joints turned over the clip's own pose; the clip is laid by hand for as long as this goes on, so whoever touches it (pet-touch.js) finds it where it is drawn.
//
// The four models have their joints square to the body (every joint's rest turn is none), so an angle is an angle about the body's own side, up or length. Nothing is made per frame.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1),turn=new Quaternion(),mix=new Quaternion();
/** What is asked of it, written anew by whoever moves it. clip: 'Idle'|'Walk'; rate; and 0..1 or radians: */
export const petState=()=>({x:0,y:0,z:0,yaw:0,visible:false,clip:'Idle',rate:1,sit:0,bow:0,lean:0,press:0,wag:0,hop:0,fly:0});

// How a four-legged one sits, out of its own joints: the body tipped back by `tip`, its forelegs straight where they stand, the hind ones folded under it.
export function sitting(at,tip=.56){
 const p=at('pelvis'),f=at('fore.R.upper'),h=at('hind.R.upper'),k=at('hind.R.lower'),m=at('hind.R.metatarsal'),w=at('hind.R.paw');if(!p||!f||!h||!k||!m||!w)return null;
 const s=Math.sin(tip),c=Math.cos(tip),y=f.y-p.y,z=f.z-p.z,up=f.y-(y*c+z*s),ahead=f.z-(z*c-y*s);
 const link=(a,b)=>{const dy=b.y-a.y,dz=b.z-a.z;return {l:Math.hypot(dy,dz),a:Math.atan2(dz,-dy)};},thigh=link(h,k),shin=link(k,m),foot=link(m,w);
 // The hip after it, how far each link then goes down, and from that the way it points (from straight down, ahead +).
 const hy=h.y-p.y,hz=h.z-p.z,hip=up+hy*c+hz*s,hock=w.y+.42*foot.l,knee=Math.max(hock+.2*shin.l,hip-.1*thigh.l),angle=(drop,l)=>Math.acos(Math.max(-1,Math.min(1,drop/l)));
 const a=thigh.a-angle(hip-knee,thigh.l),b=shin.a+angle(knee-hock,shin.l),d=foot.a-angle(hock-w.y,foot.l);
 return {tip,down:up-p.y,ahead:ahead-p.z,thigh:a+tip,shin:b-a,hock:d-b,paw:-d};
}

export function createPetPose({root,nodes,clips}){
 const named=new Map(nodes.map(node=>[node.name,node])),find=name=>named.get(name)??null,inverse=new Matrix();
 for(const node of nodes)node.computeWorldMatrix?.(true);root.computeWorldMatrix(true);root.getWorldMatrix().invertToRef(inverse);
 const at=name=>{const node=find(name);return node?Vector3.TransformCoordinates(node.absolutePosition,inverse):null;};
 const pelvis=find('pelvis'),head=find('head'),neck=find('neck'),chest=find('chest')??find('spine'),tail=[1,2,3].map(i=>find('tail_'+i)).filter(Boolean),wings=[find('wing.L'),find('wing.R')],hands=[find('hand.L'),find('hand.R')],bird=!!wings[0],sit=sitting(at);
 const folds=[find('fold.L'),find('fold.R')],flank=find('flank'),feet=bird?['L','R'].map(s=>[find('thigh.'+s),find('shin.'+s)]):[],sized=[...wings,...folds,flank].filter(Boolean),size=sized.map(node=>node.scaling.clone());
 const legs=sit?['L','R'].map(s=>({fore:find(`fore.${s}.upper`),thigh:find(`hind.${s}.upper`),shin:find(`hind.${s}.lower`),hock:find(`hind.${s}.metatarsal`),paw:find(`hind.${s}.paw`)})):[];
 const turned=[...new Set([pelvis,chest,neck,head,...tail,...wings,...hands,...feet.flat(),...legs.flatMap(l=>Object.values(l))])].filter(Boolean);for(const node of turned)node.rotationQuaternion??=node.rotation.toQuaternion();
 const base=turned.map(node=>node.rotationQuaternion.clone()),seat=pelvis?.position.clone()??null;
 // Where a point of its body goes with its head: from the model's own metres as it stands.
 const headIn=head?Matrix.Invert(head.getWorldMatrix()).clone():null,still=root.getWorldMatrix().clone(),carried=new Matrix(),spot=new Vector3();
 const about=(node,axis,angle)=>{if(!node||!angle)return;Quaternion.RotationAxisToRef(axis,angle,turn);turn.multiplyToRef(node.rotationQuaternion,mix);node.rotationQuaternion.copyFrom(mix);};
 let driven=null,time=0,phase=0;
 const undo=()=>{for(let i=0;i<turned.length;i++)turned[i].rotationQuaternion.copyFrom(base[i]);if(seat)pelvis.position.copyFrom(seat);for(let i=0;i<sized.length;i++)sized[i].scaling.copyFrom(size[i]);};
 // The bird in the air. Its wings are two of their own with a wrist (scripts/cast-rig/courier-bird), not there while it stands: the folded ones are painted on its sides, and are drawn in under a
 // plain flank as the real ones open. A beat: down spread and flat; up with the wrist bent, the hand hanging and swept back. Until 2026-12-29 the folded wings themselves were turned, and its back
 // and tail with them (the user, of the film: "새 날개짓도 이상하고").
 const BEAT=5.2*2*Math.PI;
 function spread(fly){
  const open=Math.min(1,fly/.35),o=open*open*(3-2*open),a=phase*BEAT,up=Math.cos(a),down=Math.max(0,Math.sin(a)),rise=Math.max(0,-Math.sin(a));
  for(let i=0;i<2;i++){const s=i?-1:1;wings[i].scaling.setAll(Math.max(.001,o));about(wings[i],Y,s*(.18*rise+.9*(1-o)));about(wings[i],Z,s*(.22+.72*up)*o);about(hands[i],Y,s*(.55*rise+1.1*(1-o)));about(hands[i],Z,s*(.22*down-.38*rise));folds[i]?.scaling.setAll(1-.36*o);}
  flank?.scaling.setAll(size.at(-1).x+(1.008-size.at(-1).x)*o);for(const [thigh,shin] of feet){about(thigh,X,.9*fly);about(shin,X,.35*fly);}about(tail[0],X,(.10-.08*up)*fly);
  return up;
 }
 return {
  bird,get sits(){return sit!==null;},get active(){return driven!==null;},find,
  release(){if(!driven)return;driven.stop();driven=null;undo();},
  // One frame of it: the clip, then what is asked, then where it is.
  apply(o,dt){
   root.setEnabled(o.visible);if(!o.visible){this.release();return;}
   const clip=clips.get(o.clip)??clips.get('Idle');if(driven!==clip){driven?.stop();driven=clip;if(clip){clip.start(true,1);clip.pause();}time=0;}
   phase+=dt;time+=dt*o.rate;undo();
   if(clip){const fps=clip.targetedAnimations[0]?.animation.framePerSecond??60,span=clip.to-clip.from;clip.goToFrame(clip.from+(span>0?time*fps%span:0));}
   const s=o.sit;
   if(sit&&s>0){
    pelvis.position.y+=sit.down*s;pelvis.position.z+=sit.ahead*s;about(pelvis,X,-sit.tip*s);about(neck,X,sit.tip*.45*s);about(head,X,sit.tip*.45*s);
    for(const l of legs){about(l.fore,X,sit.tip*s);about(l.thigh,X,sit.thigh*s);about(l.shin,X,sit.shin*s);about(l.hock,X,sit.hock*s);about(l.paw,X,sit.paw*s);}
   }
   // bow: down to what it eats (it nibbles); press: up and back into the hand, its head to one side; lean: the whole of it.
   const nibble=o.bow>.4?Math.sin(phase*13)*.05*o.bow:0;about(neck,X,o.bow*.5+nibble);about(head,X,o.bow*.5-o.press*.10);about(head,Z,o.lean*.08);about(chest,Z,o.lean*.04);
   if(o.wag)for(let i=0;i<tail.length;i++)about(tail[i],Y,Math.sin(phase*(bird?9:sit?11:7)-i*.7)*.34*o.wag);
   const lift=bird&&o.fly>0?spread(o.fly):0;
   const leap=o.hop>0?Math.abs(Math.sin(phase*7.5)):0;
   root.position.set(o.x,o.y+leap*o.hop+(o.fly>0?(.42+Math.sin(phase*5)*.03-lift*.012)*o.fly:0),o.z);root.rotation.set(o.fly*.38-(o.hop>0?Math.cos(phase*15)*Math.min(.16,o.hop*1.6):0),o.yaw,0);
   root.computeWorldMatrix(true);
  },
  /** A point of it as it stands ([up, ahead] in its own metres, aside to its left), where it is now: carried by the head when `rides`. */
  pointToRef(up,ahead,rides,out,aside=0){
   if(rides&&head&&headIn){head.computeWorldMatrix(true);still.multiplyToRef(headIn,carried);carried.multiplyToRef(head.getWorldMatrix(),carried);spot.set(aside,up,ahead);return Vector3.TransformCoordinatesToRef(spot,carried,out);}
   spot.set(aside,up,ahead);return Vector3.TransformCoordinatesToRef(spot,root.getWorldMatrix(),out);
  },
 };
}
