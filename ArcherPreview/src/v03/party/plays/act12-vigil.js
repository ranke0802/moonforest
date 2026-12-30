// The night over the miller's child and the morning after it (stage-act12.js `vigil`, act2.js c2-wake). One lamp on the table between two beds; the lens stands at the back wall and does not move, and
// behind her, in the open front, the night goes by: she turns from the one bed to the other and back, he is there with her, is gone when the bell rings, and is back again. Then her face over the child, near, while the first grey of the morning comes up behind
// her: the fever is down, and what was on her face goes. Then the sun comes in.
// Later she wakes on her stool, his scarf over her shoulders; and he at the wall, asleep on his feet: his knees give, he is awake, sees her, and sleeps on.
//
// Made here, gone with the picture: stool, clay lamp and its light, two quilts, the scarf (act12-things.js). Six draws.
import {POSES} from '../party-poses.js';
import {ease,softLights} from './act4a-parts.js';
import {clayLamp,coverlet,scarf,stool as makeStool} from './act12-things.js';

// The night: seconds of the shot in which the hours run, from which to which, and what happens at which share of them. turn: which way she stands (degrees, as in the set).
export const NIGHT=Object.freeze({seconds:9.5,from:21.4,to:28.9,step:.12,child:-58,other:-124,marks:Object.freeze([Object.freeze([0,'child']),Object.freeze([.24,'other']),Object.freeze([.50,'child']),Object.freeze([.70,'other']),Object.freeze([.86,'child'])]),away:Object.freeze([.30,.62]),bell:.40});
// Her face (cam 'e'): seconds in which the morning comes, from which hour to which, when it eases; how much of the lamp is left by then.
export const DAWN=Object.freeze({seconds:7,from:4.9,to:5.85,eased:1.9,lamp:.45});
// How he sleeps on his feet: every so many seconds his knees give; how long he stays awake.
export const NODS=Object.freeze({first:1.7,every:5.4,awake:1.55});
const LAMP=Object.freeze([1,.70,.36]),WARM=Object.freeze([1,.58,.26]);
export default function make(stage){
 const scene=stage.scene,own=[];let stool=null,lamp=null,glow=null,cloth=null,quilts=null,time=0,ran=-1,rang=false,mark=null,want=0,woke=0,awake=false,eased=false,here=true,flame={x:0,y:0,z:0};
 const her=()=>stage.people.get('e')??null,his=()=>stage.people.get('j')??null,pose=(one,name)=>{if(!one||one.pose===name)return;one.pose=name;if(one.body){one.rig.set(POSES[name]);one.clip=null;}else one.figure?.set(name);};
 const night=()=>stage.cam==='lamp',near=()=>stage.cam==='e',lit=()=>night()?1:near()?1-(1-DAWN.lamp)*ease(time/DAWN.seconds):0,clock=hour=>stage.api.world?.v03Remaster?.setHour?.(hour%24);
 // At the wall by the opening, on his feet: from the second half of the night on. cut: he stands so already.
 function asleep(cut){const one=his();if(!one||one.slept)return;const p=stage.spot(stage.set.sleeps);one.x=p.x;one.y=p.y;one.z=p.z;one.yaw=p.yaw;one.slept=true;one.look='e';if(cut&&one.body){one.pose='wallDoze';one.rig.set(POSES.wallDoze,{cut:true});one.clip=null;}else pose(one,'wallDoze');}
 function put(){const c=cloth?.mesh,node=her()?.rig?.find('mixamorig:Spine2')??null;if(!c)return;const on=!!node&&/^doze/.test(her().pose);if(on&&c.parent!==node){c.parent=node;c.position.setAll(0);}if(c.isEnabled(false)!==on)c.setEnabled(on);}
 return {
  async prepare(){
   stool=makeStool(scene,'v04-vigil-stool');lamp=clayLamp(scene,'v04-vigil-lamp');cloth=scarf(scene,'v04-vigil-scarf');glow=softLights(scene,'v04-vigil-light',6);quilts=[coverlet(scene,'v04-vigil-quilt'),coverlet(scene,'v04-vigil-quilt-2',{wool:'#4d5a55',hem:'#7d8a82'})];own.push(stool,lamp,cloth,...quilts);await Promise.all([...own.map(one=>one.settled),glow.settled]);
  },
  open(){
   const p=stage.spot(stage.set.stool),q=stage.spot(stage.set.lamp);stool.mesh.position.set(p.x,p.y,p.z);stool.mesh.rotation.y=p.yaw;lamp.mesh.position.set(q.x,q.y,q.z);lamp.mesh.rotation.y=q.yaw;flame={x:q.x,y:q.y+.075,z:q.z};
   stool.mesh.setEnabled(true);lamp.mesh.setEnabled(true);glow.show(true);
   quilts.forEach((one,i)=>{const at=stage.spot(stage.set.quilts[i]);one.mesh.position.set(at.x,at.y,at.z);one.mesh.rotation.y=at.yaw;one.mesh.setEnabled(true);});
  },
  shot(name){time=0;ran=-1;awake=eased=false;mark=null;if(name==='lamp')rang=false;else asleep(true);},
  update(dt){
   time+=dt;const one=his(),she=her(),t=stage.age;
   if(night()){
    const k=Math.min(1,t/NIGHT.seconds),step=Math.floor(t/NIGHT.step);if(step!==ran&&k<1){ran=step;clock(NIGHT.from+(NIGHT.to-NIGHT.from)*k);}
    if(!rang&&k>=NIGHT.bell){rang=true;stage.sound('bellsoft');}
    let name='child';for(const [from,to] of NIGHT.marks)if(k>=from)name=to;if(name!==mark){mark=name;want=NIGHT[name]*Math.PI/180;}
    if(she)she.yaw+=(want-she.yaw)*Math.min(1,dt*3.2);
    here=!(k>NIGHT.away[0]&&k<NIGHT.away[1]);if(k>=NIGHT.away[1])asleep(true);
   }else here=true;
   if(near()){
    const step=Math.floor(t/NIGHT.step);if(step!==ran&&t<DAWN.seconds){ran=step;clock(DAWN.from+(DAWN.to-DAWN.from)*t/DAWN.seconds);}
    if(!eased&&t>=DAWN.eased){eased=true;stage.cue({e:{face:'warm'}});}
   }
   // Asleep on his feet.
   if(one&&(stage.cam==='wall'||stage.cam==='knees'||stage.cam==='doze')){
    const s=t-NODS.first,at=s<0?-1:s%NODS.every;if(at>=0&&at<NODS.awake){if(!awake){awake=true;one.look='e';pose(one,'wallSlip');}}else if(awake){awake=false;pose(one,'wallDoze');}
   }
   // Awake: first the green on her shoulder, then up, to where he is.
   if(she&&stage.cam==='chair'&&she.pose==='dozeWake'){woke+=dt;if(woke>1.7&&she.look==='down')she.look='j';}else woke=0;
  },
  draw(){
   const one=his();if(one?.body?.ready&&!here)one.body.show(false);put();
   const k=lit(),flick=1+.045*Math.sin(time*11)+.03*Math.sin(time*17.3+1),{x,y,z}=flame,w=k*flick;
   glow.spot(0,x,y+.012,z,.016,.030,[1,.90,.62],w);glow.spot(1,x,y+.02,z,.17,.17,LAMP,.42*w);glow.spot(2,x,y+.10,z,1.05,.90,WARM,.20*w);glow.pool(3,x+.75,stage.height(x,z)+.70,z+.05,Math.PI/2,1.0,.9,WARM,.13*w);glow.pool(4,x+.55,stage.height(x,z)+.705,z+.95,Math.PI/2,.42,.8,WARM,.20*w);glow.pool(5,x+.55,stage.height(x,z)+.705,z-.62,Math.PI/2,.42,.8,WARM,.20*w);glow.send();
  },
  close(){for(const one of own)one.dispose();own.length=0;glow?.dispose();quilts=null;stool=lamp=glow=cloth=null;},
 };
}
