// The apprentice's short cape lies over her sleeves (user 2026-12-25: "엘레나의 팔(상완)이 비정상적으로 얇음. 복장 고려하여 자연스럽게 개선"). Her upper arm had been a rod of 2 to
// 6 cm, thin enough to go through a cape that did not move with it; with an arm's breadth of sleeve the cape has to give way. The cloth has joints of its own
// (drape_*: seven down from the neck to the hem on each side, three to each), and where they lie was worked out beforehand for each way the arm may point
// (data/elena-cape-drape.js), so here they are only looked up: between the four ways next to this one, some 300 multiplications a side. The sleeve's own four joints
// (sleeve_u0..3) share out the arm's turn about itself, from none at the shoulder.
//
// Lifetime: one per body, with its nodes. No allocation per frame; one table for every body, unpacked when the first is made.
import TABLE from './data/elena-cape-drape.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {length2} from './plain-length.js';

const SHARES=Object.freeze([0,.15,.4,.7]),UNIT=10,MORE=1.45;   // the table's places are in decimetres, so that they weigh as much as the turns beside them
const chestTurn=new Quaternion(),armTurn=new Quaternion(),inverse=new Quaternion(),part=new Quaternion(),swing=new Quaternion(),twist=new Quaternion(),turn=new Quaternion(),trail=new Quaternion(),mix=new Quaternion();
const way=new Vector3(),place=new Vector3(),shoulder=new Vector3(),v=new Vector3();
const numbers=(text,most)=>{const raw=atob(text),out=new Float32Array(raw.length/2);for(let i=0;i<out.length;i++){const n=raw.charCodeAt(i*2)|raw.charCodeAt(i*2+1)<<8;out[i]=(n>32767?n-65536:n)/32767*most;}return out;};
let tables=null;
function unpack(){
 if(tables)return tables;const {lifts,bearings,parts}=TABLE,out={};
 for(const side of ['L','R']){const t=TABLE[side],grid=numbers(t.grid,t.gridMost),ways=numbers(t.ways,t.waysMost),wide=t.mean.length,all=new Float32Array(lifts*bearings*wide);
  for(let i=0;i<lifts*bearings;i++)for(let k=0;k<wide;k++){let n=t.mean[k];for(let p=0;p<parts;p++)n+=grid[i*parts+p]*ways[p*wide+k];all[i*wide+k]=n;}
  out[side]={all,wide,trail:t.trail,share:t.share};}
 return tables=out;
}

export function createCapeDrape(nodes){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),chest=named.get('Spine2'),upright=named.get('cloth_cape');if(!chest||!upright||!named.has('drape_L00'))return null;
 const {columns,rows,lifts,bearings,step}=TABLE,count=columns*rows,stand=(upright.rotationQuaternion??=upright.rotation.toQuaternion()).clone().normalize(),freed=Quaternion.Inverse(stand),arms=[],data=unpack();
 const made=node=>{node.rotationQuaternion??=node.rotation.toQuaternion();return {node,turn:node.rotationQuaternion.clone(),place:node.position.clone()};};
 // What the cloth has under it before and behind: one place on her body for each joint there, as her back and waist carry it (MORE: between two joints the cloth is straight and her back is round).
 const bones=TABLE.bones.map(name=>named.get(name)),worlds=bones.map(node=>node?.getWorldMatrix().m);
 // The cape's own pivot, from which its trail turns it (cloth-trail.js), in the chest's frame.
 const pivot=upright.position.clone();
 for(const [side,letter,sign] of [['Left','L',1],['Right','R',-1]]){
  const arm=named.get(side+'Arm'),fore=named.get(side+'ForeArm'),sleeve=SHARES.map((_,i)=>named.get('sleeve_u'+i+letter)).map(made),cloth=[];
  for(let c=0;c<columns;c++)for(let r=0;r<rows;r++){const joint=made(named.get(`drape_${letter}${c}${r}`));joint.up=joint.place.clone().rotateByQuaternionToRef(freed,new Vector3());cloth.push(joint);}
  const held=sleeve[0].turn,upper=fore.position.clone().rotateByQuaternionToRef(Quaternion.Inverse(held),new Vector3()).normalize();
  const line=[];for(let node=fore;node?.computeWorldMatrix;node=node.parent)line.unshift(node);
  arms.push({arm,sleeve,cloth,held,upper,line,sign,...data[letter],home:new Vector3(...TABLE[letter].shoulder),body:cloth.map((_,j)=>TABLE[letter].body.filter(row=>row[0]===j)),now:new Float32Array(data[letter].wide),turned:0});
 }
 function rest(){for(const o of arms){for(const j of o.sleeve)j.node.rotationQuaternion.copyFrom(j.turn);for(const j of o.cloth){j.node.rotationQuaternion.copyFrom(j.turn);j.node.position.copyFrom(j.place);}o.turned=0;}}
 return {arms,rest,update(){
  for(let at=0;at<arms.length;at++){const o=arms[at];
   o.line[0].computeWorldMatrix(true);for(let i=1;i<o.line.length;i++){o.line[i].markAsDirty();o.line[i].computeWorldMatrix();}
   chest.absoluteRotationQuaternion.multiplyToRef(stand,chestTurn);chestTurn.normalize();o.arm.absoluteRotationQuaternion.multiplyToRef(o.held,armTurn);armTurn.normalize();
   // the way the arm has swung out of hanging, and its turn about itself on top of that
   Quaternion.InverseToRef(chestTurn,inverse);inverse.multiplyToRef(armTurn,part);o.upper.rotateByQuaternionToRef(part,way);Quaternion.FromUnitVectorsToRef(o.upper,way,swing);swing.normalize();
   Quaternion.InverseToRef(swing,inverse);inverse.multiplyToRef(part,twist);let t=2*Math.atan2(twist._x*o.upper._x+twist._y*o.upper._y+twist._z*o.upper._z,twist._w);t=Math.atan2(Math.sin(t),Math.cos(t));
   while(t-o.turned>Math.PI)t-=2*Math.PI;while(t-o.turned<-Math.PI)t+=2*Math.PI;if(Math.abs(t)>3.8)t-=Math.sign(t)*2*Math.PI;o.turned=t;
   chestTurn.multiplyToRef(swing,mix);Quaternion.InverseToRef(o.arm.absoluteRotationQuaternion,inverse);
   for(let i=0;i<4;i++){const {node}=o.sleeve[i];Quaternion.RotationAxisToRef(o.upper,t*SHARES[i],turn);mix.multiplyToRef(turn,part);inverse.multiplyToRef(part,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();}
   // the four ways of the table round this one
   const lift=Math.min(lifts-1.001,Math.acos(Math.max(-1,Math.min(1,-way._y)))*180/Math.PI/step),round=(Math.atan2(way._z,way._x*o.sign)*180/Math.PI+180)/step,a=Math.floor(lift),f=lift-a,b0=Math.floor(round)%bearings,b1=(b0+1)%bearings,g=round-Math.floor(round),{wide,all,now}=o;
   const i00=(a*bearings+b0)*wide,i01=(a*bearings+b1)*wide,i10=i00+bearings*wide,i11=i01+bearings*wide,w00=(1-f)*(1-g),w01=(1-f)*g,w10=f*(1-g),w11=f*g;
   for(let k=0;k<wide;k++)now[k]=all[i00+k]*w00+all[i01+k]*w01+all[i10+k]*w10+all[i11+k]*w11;
   // how far the shoulder stands from where the table had it (a shrug), in the chest's upright frame
   o.arm.getAbsolutePosition().subtractToRef(chest.getAbsolutePosition(),shoulder);Quaternion.InverseToRef(chestTurn,inverse);shoulder.rotateByQuaternionToRef(inverse,shoulder);const size=Math.abs(chest.absoluteScaling._y)||1;shoulder.scaleInPlace(1/size);
   const n=count*7,sx=shoulder._x-o.home._x-now[n]/UNIT,sy=shoulder._y-o.home._y-now[n+1]/UNIT,far=shoulder._z-o.home._z-now[n+2]/UNIT,back=Math.max(0,Math.min(1,(lift*step-20)/40)),sz=far<0?far*back:far;
   // (a shoulder that comes forward takes the cloth over it along by a little more: what is sewn to the neck does not go; one that is drawn back from a hanging arm leaves it where it hangs)
   // how the cape trails (cloth-trail.js has turned it by now): the cloth that hung on it goes with it
   freed.multiplyToRef(upright.rotationQuaternion,trail);if(trail._w<0)trail.scaleInPlace(-1);
   for(let i=0;i<bones.length;i++)if(bones[i]!==chest)bones[i].computeWorldMatrix(true);
   for(let j=0;j<count;j++){
    const k=j*7,{node,up}=o.cloth[j],body=o.body[j],s=sz>0?o.share[j]:Math.min(1,o.share[j]),c=o.trail[j];
    turn.copyFromFloats(now[k+3],now[k+4],now[k+5],now[k+6]+1);place.copyFromFloats(now[k]/UNIT+sx*s,now[k+1]/UNIT+sy*s,now[k+2]/UNIT+sz*s);
    place.addInPlace(up);
    place.rotateByQuaternionToRef(stand,node.position);
    if(c>0){part.copyFromFloats(trail._x*c,trail._y*c,trail._z*c,1-c+trail._w*c);part.normalize();part.multiplyToRef(turn,turn);
     v.copyFrom(node.position).subtractInPlace(pivot);stand.multiplyToRef(part,mix);mix.multiplyToRef(freed,mix);v.rotateByQuaternionToRef(mix,v);node.position.copyFrom(pivot).addInPlace(v);}
    // last of all: what is under it, as she bends, holds it off
    if(body.length){
     node.position.rotateByQuaternionToRef(freed,place);let most=0,nx=0,nz=0;
     for(let b=0;b<body.length;b++){const under=body[b];let x=0,y=0,z=0;
      for(let i=5;i<under.length;i+=5){const m=worlds[under[i]],w=under[i+1],p=under[i+2],q=under[i+3],r=under[i+4];x+=w*(p*m[0]+q*m[4]+r*m[8]+m[12]);y+=w*(p*m[1]+q*m[5]+r*m[9]+m[13]);z+=w*(p*m[2]+q*m[6]+r*m[10]+m[14]);}
      v.copyFromFloats(x,y,z).subtractInPlace(chest.getAbsolutePosition()).rotateByQuaternionToRef(inverse,v);v.scaleInPlace(1/size).subtractInPlace(place);
      const past=length2(v._x*under[4]-v._z*under[2],v._y),push=Math.min((under[1]+v._x*under[2]+v._z*under[4])*MORE,.09)*Math.max(0,Math.min(1,(.16-past)/.06));if(push>most){most=push;nx=under[2];nz=under[4];}}
     if(most>0){place._x+=nx*most;place._z+=nz*most;place.rotateByQuaternionToRef(stand,node.position);}
    }
    stand.multiplyToRef(turn,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();
   }
  }
 }};
}
