// Cloth that hangs from a character: cape, braid, hem, scarf. The models carry
// joints named cloth_*, children of the bone that holds the cloth and at rest
// in every clip, so without this module the cloth simply follows the body.
// Here each joint trails: a point at the cloth's end is pulled to where the
// body holds it, late, and with the air against it. It never leans into the
// body further than `front`, and a jump of the body (a cut, a teleport) starts
// it at rest.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createCapeArms} from './cape-arms.js';
import {createCapeDrape} from './cape-drape.js';
import {createSkirtLegs,SKIRT,TASSET} from './skirt-legs.js';
import {BRAID,createBraid} from './braid.js';
import {createArmAnatomy,createGownFall,createLeash,createPlaitSeat} from './arm-anatomy.js';
import {createSleeves} from './sleeves.js';
import {createPlates} from './plates.js';
import {createArmRoom} from './arm-room.js';
import {rikaClothOn,rikaClothStats} from './rika-cloth-fast.js';

// length: joint to end. front/back/side: how far the end may leave its place,
// in metres, seen from the body. pull: spring; air: share of the body's speed
// that the end loses; sway: idle breath of wind; held: how far the end is
// pressed to the back while somebody sits behind (hold).
export const CLOTH=Object.freeze({
 cloth_cape:  Object.freeze({length:.24,front:.012,back:.17,side:.05,pull:95, air:.030,damp:9, sway:.006}),
 cloth_braid: Object.freeze({length:.26,front:.020,back:.02,side:.05,pull:110,air:.016,damp:9, sway:.005}),
 cloth_skirtL:Object.freeze({length:.24,front:.030,back:.05,side:.03,pull:130,air:.012,damp:11,sway:.004}),
 cloth_skirtR:Object.freeze({length:.24,front:.030,back:.05,side:.03,pull:130,air:.012,damp:11,sway:.004}),
 // loose locks beside the ears: the mass of the hair keeps still, their ends follow
 cloth_lockL: Object.freeze({length:.10,front:.012,back:.034,side:.016,pull:150,air:.011,damp:7, sway:.0022}),
 cloth_lockR: Object.freeze({length:.10,front:.012,back:.030,side:.016,pull:135,air:.011,damp:7, sway:.0022}),
 // what hangs on them, each as its stuff would (scripts/cast-rig/trinketw.py). Leather with something in it: slow, heavy, stopped by the hip;
 // metal on a chain: small and quick; ribbons: light; thick cloth sewn on: hardly at all.
 cloth_bag:   Object.freeze({length:.20,front:.022,back:.006,side:.030,pull:50, air:.004,damp:3.4,sway:0}),
 cloth_pouch: Object.freeze({length:.13,front:.012,back:.012,side:.012,pull:72, air:.004,damp:4.2,sway:0}),
 cloth_roll:  Object.freeze({length:.13,front:.012,back:.006,side:.012,pull:84, air:.004,damp:4.6,sway:0}),
 cloth_cross: Object.freeze({length:.05,front:.005,back:.001,side:.007,pull:250,air:.006,damp:3.2,sway:.0006}),
 cloth_tieL:  Object.freeze({length:.18,front:.014,back:.001,side:.012,pull:115,air:.012,damp:6,  sway:.0035}),
 cloth_tieR:  Object.freeze({length:.17,front:.014,back:.001,side:.012,pull:125,air:.012,damp:6,  sway:.0035}),
 cloth_band:  Object.freeze({length:.06,front:.010,back:.012,side:.010,pull:150,air:.012,damp:7,  sway:.0025}),
 cloth_hood:  Object.freeze({length:.09,front:.002,back:.014,side:.008,pull:150,air:.006,damp:9,  sway:.001}),
 cloth_waist: Object.freeze({length:.09,front:.006,back:.006,side:.007,pull:170,air:.004,damp:9,  sway:.0008}),
 cloth_scarf1:Object.freeze({length:.20,front:.010,back:.15,side:.07,pull:80, air:.034,damp:8, sway:.007,held:.06}),
 cloth_scarf2:Object.freeze({length:.26,front:.030,back:.19,side:.09,pull:58, air:.040,damp:6, sway:.010,held:.11}),
});
const AHEAD=new Vector3(0,0,1);   // the characters face +z
const STEP=1/60,MAX_STEPS=4,JUMP=1.2,FAR=45;

const down=new Vector3(),pivot=new Vector3(),home=new Vector3(),forward=new Vector3(),right=new Vector3(),off=new Vector3(),from=new Vector3(),to=new Vector3();
const turn=new Quaternion(),parentTurn=new Quaternion(),inverse=new Quaternion(),mix=new Quaternion();
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

export function createClothTrail(scene,nodes,root,{specs=CLOTH,random=Math.random}={}){
 const joints=[],drape=createCapeDrape(nodes),arms=drape?null:createCapeArms(nodes),strips=/(^|:)cloth_(sk|ts)0A$/,kind=nodes.find(node=>strips.test(node.name))?.name,fall=kind?{...(/ts0A$/.test(kind)?TASSET:SKIRT)}:null,plait={...BRAID,air:[...BRAID.air]},skirt=createSkirtLegs(nodes,root,{spec:fall}),braid=createBraid(nodes,root,{random,spec:plait}),sleeves=createSleeves(nodes,root,{skirt}),plates=createPlates(nodes),room=createArmRoom(nodes,root,skirt),anatomy=createArmAnatomy(nodes,root),gown=createGownFall(nodes,skirt),leash=createLeash(nodes,root),seat=createPlaitSeat(nodes,root);
 for(const node of nodes){const spec=specs[node.name];if(!spec||!node.parent||skirt&&/^cloth_skirt/.test(node.name)||braid&&node.name==='cloth_braid')continue;
  node.rotationQuaternion=node.rotationQuaternion??node.rotation.toQuaternion();
  joints.push({node,spec,late:/^cloth_(sk|ts)/.test(node.parent.name),rest:node.rotationQuaternion.clone(),end:new Vector3(),speed:new Vector3(),last:new Vector3(),live:false,phase:random()*6.28});}
 if(!joints.length&&!arms&&!skirt&&!braid&&!sleeves&&!plates)return null;
 // a chain is worked from the body outward
 const depth=n=>{let d=0;for(let p=n.parent;p;p=p.parent)d++;return d;};joints.sort((a,b)=>depth(a.node)-depth(b.node));
 let clock=0,idle=true,held=0,wanted=0;
 // Wet cloth and hair are heavy (0.4, 2026-12-30; look/wet-figures.js swingOf, by way of scene.metadata.wetSwing): what wind and pace take along is up to a third less. Dry, or without it, every number is as above.
 const own=nodes.find(node=>/(^|:)Hips$/.test(node.name))??nodes[0],dry=skirt&&fall?(/ts$/.test(fall.name)?TASSET:SKIRT):null,straight=new Quaternion();let heavy=1;
 function weigh(){
  const h=scene.metadata?.wetSwing?.(own)??1;if(h===heavy)return;heavy=h;
  plait.sway=BRAID.sway*h;for(let i=0;i<plait.air.length;i++)plait.air[i]=BRAID.air[i]*h;if(dry){fall.blow=dry.blow*h;fall.blowMost=dry.blowMost*h;}
 }
 function rest(){anatomy?.rest();leash?.rest();for(const j of joints){j.node.rotationQuaternion.copyFrom(j.rest);j.live=false;}drape?.rest();arms?.rest();skirt?.rest();braid?.rest();sleeves?.rest();plates?.rest();room?.rest();idle=true;}
 function update(seconds){
  if(!(seconds>0)||!root.isEnabled())return;
  weigh();const eye=scene.activeCamera?.globalPosition;
  if(eye&&Vector3.DistanceSquared(eye,root.getAbsolutePosition())>FAR*FAR){if(!idle)rest();return;}
  idle=false;clock+=seconds;held+=(wanted-held)*(1-Math.exp(-seconds*6));const steps=clamp(Math.round(seconds/STEP),1,MAX_STEPS),dt=Math.min(seconds,STEP*MAX_STEPS)/steps;
  root.computeWorldMatrix(true);root.getDirectionToRef(AHEAD,forward);forward.normalize();Vector3.CrossToRef(Vector3.UpReadOnly,forward,right);right.normalize();
  const size=Math.abs(root.absoluteScaling._y)||1;
  // what hangs on a skirt (a bag, a ribbon) goes where the skirt has gone, so after it
  const swing=late=>{for(let at=0;at<joints.length;at++){const j=joints[at];if(j.late!==late)continue;
   const {node,spec}=j;if(late)node.parent.computeWorldMatrix(true);node.rotationQuaternion.copyFrom(j.rest);node.computeWorldMatrix(true);
   pivot.copyFrom(node.getAbsolutePosition());
   // the joints were made upright, so the cloth's end at rest is straight down from them
   Vector3.DownReadOnly.rotateByQuaternionToRef(node.absoluteRotationQuaternion,down);
   const length=spec.length*size,press=(spec.held??0)*held*size;home.copyFrom(pivot).addInPlaceFromFloats(down._x*length+forward._x*press,down._y*length,down._z*length+forward._z*press);
   if(!j.live||Vector3.DistanceSquared(home,j.last)>JUMP*JUMP){j.end.copyFrom(home);j.speed.setAll(0);j.live=true;j.last.copyFrom(home);}
   const vx=(home._x-j.last._x)/seconds,vy=(home._y-j.last._y)/seconds,vz=(home._z-j.last._z)/seconds;
   const sx=Math.sin(clock*1.7+j.phase)*spec.sway*size,sz=Math.sin(clock*1.1+j.phase*2)*spec.sway*size;
   for(let s=1;s<=steps;s++){
    const k=s/steps,hx=j.last._x+(home._x-j.last._x)*k+right._x*sx-forward._x*Math.abs(sz)-vx*spec.air,hy=j.last._y+(home._y-j.last._y)*k-vy*spec.air*.5,hz=j.last._z+(home._z-j.last._z)*k+right._z*sx-forward._z*Math.abs(sz)-vz*spec.air;
    j.speed._x+=((hx-j.end._x)*spec.pull+(vx-j.speed._x)*spec.damp)*dt;j.speed._y+=((hy-j.end._y)*spec.pull+(vy-j.speed._y)*spec.damp)*dt;j.speed._z+=((hz-j.end._z)*spec.pull+(vz-j.speed._z)*spec.damp)*dt;
    j.end._x+=j.speed._x*dt;j.end._y+=j.speed._y*dt;j.end._z+=j.speed._z*dt;
   }
   j.last.copyFrom(home);
   // within its room, measured from the body; a cord of a few centimetres (a cross on its chain) rises by its own measure, or its end goes over its own knot
   off.copyFrom(j.end).subtractInPlace(home);
   const short=spec.length<.08,free=1-(spec.held?held*.85:0),f=clamp(Vector3.Dot(off,forward),-spec.back*free*size,spec.front*size),r=clamp(Vector3.Dot(off,right),-spec.side*free*size,spec.side*free*size),u=clamp(off._y,-(short?spec.length*.35:.02)*size,(short?spec.length*.35:.08)*size);
   off.set(forward._x*f+right._x*r,u,forward._z*f+right._z*r);j.end.copyFrom(home).addInPlace(off);
   from.copyFrom(down).normalize();to.copyFrom(j.end).subtractInPlace(pivot).normalize();
   Quaternion.FromUnitVectorsToRef(from,to,turn);
   if(heavy!==1)Quaternion.SlerpToRef(straight,turn,heavy,turn);   // wet: it swings less far
   parentTurn.copyFrom(node.parent.absoluteRotationQuaternion);Quaternion.InverseToRef(parentTurn,inverse);
   inverse.multiplyToRef(turn,mix);mix.multiplyToRef(parentTurn,mix);mix.multiplyToRef(j.rest,node.rotationQuaternion);node.rotationQuaternion.normalize();
   node.markAsDirty();node.computeWorldMatrix();
  }};
  // legs move the skirt, the skirt gives the arms their way, and only then what hangs on the arms
  if(skirt){if(rikaClothOn()&&skirt.overriddenByFit)rikaClothStats.deadSkirtSkips++;else skirt.update(seconds);}gown?.update();spread?.(seconds);room?.update(seconds);swing(false);anatomy?.update();drape?.update();arms?.update(seconds);
  // The bag swings from where it hangs, not from where the robe pushed it a frame ago: that made it swing, the swing pushed it again, and kneeling it shook without end
  // (user 2026-12-28, watching the film: up to 7 cm, three times a second).
  leash?.rest();swing(true);leash?.update();braid?.update(seconds);seat?.update();sleeves?.update(seconds);plates?.update();
 }
 // laid(fn): somebody lies on a floor, which the strips of a skirt know nothing of: fn puts them where it lets them (elena-fall-pose.js); null: they hang again.
 let spread=null;
 let observer=scene.onBeforeRenderObservable?.add(()=>update((scene.getEngine?.().getDeltaTime?.()??16)/1000));
 return {anatomy,gown,leash,seat,joints,drape,arms,skirt,braid,sleeves,plates,room,update,rest,laid(fn=null){spread=fn;},hold(on){wanted=on?1:0;braid?.hold(on);},
  // Whoever draws this body late in the frame calls update() itself, after the pose and its breath (party-body.js live): by its own observer
  // the skirt came before that and made room for the legs of the frame before.
  lead(){if(observer)scene.onBeforeRenderObservable.remove(observer);observer=null;},
  dispose(){if(observer)scene.onBeforeRenderObservable.remove(observer);}};
}
