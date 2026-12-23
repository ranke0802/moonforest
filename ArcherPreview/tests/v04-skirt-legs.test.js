import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createSkirtLegs,giveWay,SKIRT,TASSET} from '../src/v03/skirt-legs.js';

const N=8;
// Hips, two legs of three joints and the eight strips, set up as the model has them (scripts/cast-rig/skirtw.py).
function lady(scale=1){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[];
 const add=(name,parent,x,y,z)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=add('elena',null,0,0,0);root.scaling.setAll(scale);const hips=add('mixamorig:Hips',root,.003,SKIRT.hips,.016),legs={};
 for(const [s,x] of [['Left',.071],['Right',-.077]])legs[s]={hip:add('mixamorig:'+s+'UpLeg',hips,x,-.083,-.016),knee:null,foot:null};
 for(const s of ['Left','Right']){const o=s==='Left'?1:-1;legs[s].knee=add('mixamorig:'+s+'Leg',legs[s].hip,.021*o,-.369,-.007);legs[s].foot=add('mixamorig:'+s+'Foot',legs[s].knee,.013*o,-.388,-.023);}
 const [y0,y1,y2]=SKIRT.heights;for(let i=0;i<N;i++){const f=i*2*Math.PI/N,dx=Math.sin(f),dz=Math.cos(f),a=SKIRT.at[i],k=SKIRT.knee[i]-a,h=SKIRT.hem[i]-SKIRT.knee[i];
  const A=add('cloth_sk'+i+'A',hips,SKIRT.middle[0]+dx*a,y0-SKIRT.hips,SKIRT.middle[1]+dz*a),B=add('cloth_sk'+i+'B',A,dx*k,y1-y0,dz*k);add('hem'+i,B,dx*h,y2-y1,dz*h);}
 const by=new Map(nodes.map(n=>[n.name,n])),skirt=createSkirtLegs(nodes,root),at=name=>{const n=by.get(name);n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
 const swing=(s,thigh,shin=0)=>{legs[s].hip.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),-thigh);legs[s].knee.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),shin);};
 // how far out, from the middle of the hips, a joint is in the direction of strip i
 const out=(name,i)=>{const p=at(name),h=at('mixamorig:Hips'),f=i*2*Math.PI/N;return ((p.x-h.x)*Math.sin(f)+(p.z-h.z)*Math.cos(f))/scale;};
 return {engine,scene,root,by,skirt,legs,swing,at,out,run(n,fps=60){for(let i=0;i<n;i++)skirt.update(1/fps);}};
}

test('a body without the strips gets no skirt of its own',()=>{const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('r',scene);assert.equal(createSkirtLegs([root],root),null);engine.dispose();});

test('standing, the skirt hangs as it was cut',()=>{
 const l=lady(),was=Array.from({length:N},(_,i)=>[l.at('cloth_sk'+i+'B'),l.at('hem'+i)]);l.run(120);
 for(let i=0;i<N;i++){assert.ok(Vector3.Distance(was[i][0],l.at('cloth_sk'+i+'B'))<.012,'knee '+i);assert.ok(Vector3.Distance(was[i][1],l.at('hem'+i))<.02,'hem '+i);}l.engine.dispose();
});

test('a knee brought forward is never in front of the cloth, at any pace and size',()=>{
 for(const [scale,fps] of [[1,30],[1.1,60],[.97,144]]){const l=lady(scale);l.run(fps);
  for(const a of [.3,.6,.9,1.2]){l.swing('Left',a,a*.9);l.run(fps,fps);const knee=l.out('mixamorig:LeftLeg',0),cloth=Math.max(l.out('cloth_sk0B',0),l.out('hem0',0));assert.ok(cloth>knee+.035,scale+'× '+a+' rad: knee '+knee.toFixed(3)+' cloth '+cloth.toFixed(3));}
  l.engine.dispose();}
});

test('the leg moves the cloth ahead of it and leaves the back hanging',()=>{
 const l=lady();l.run(60);const front=l.out('cloth_sk0B',0),back=l.out('cloth_sk4B',4);l.swing('Left',.7,.3);l.run(60);
 assert.ok(l.out('cloth_sk0B',0)>front+.08);assert.ok(l.out('cloth_sk4B',4)<back+.01,'the back does not follow the thigh');assert.ok(l.out('cloth_sk4B',4)>.10,'nor is it drawn into the legs');l.engine.dispose();
});

test('the cloth goes out with the leg and comes back after it',()=>{
 const l=lady();l.run(60);const rest=l.out('cloth_sk0B',0);l.swing('Right',.8,.4);l.run(6);const quick=l.out('cloth_sk0B',0)-rest;l.run(60);const full=l.out('cloth_sk0B',0)-rest;assert.ok(quick>full*.75,'out at once');
 l.swing('Right',0,0);l.run(6);const later=l.out('cloth_sk0B',0)-rest;assert.ok(later>full*.2,'still falling');l.run(90);assert.ok(Math.abs(l.out('cloth_sk0B',0)-rest)<.012,'and home');l.engine.dispose();
});

test('running it trails; a cut to another place does not throw it',()=>{
 const l=lady();l.run(60);const back=l.out('hem4',4);for(let i=0;i<90;i++){l.root.position.z+=5/60;l.skirt.update(1/60);}assert.ok(l.out('hem4',4)>back+.02);
 l.root.position.set(60,0,-20);l.skirt.update(1/60);l.run(60);assert.ok(Math.abs(l.out('hem4',4)-back)<.02);
 l.root.position.x+=.4;l.skirt.update(.5);l.skirt.update(0);for(const s of l.skirt.strips)for(const k of ['x','y','z','w'])assert.ok(Number.isFinite(s.a.rotationQuaternion[k])&&Number.isFinite(s.b.rotationQuaternion[k]));
 l.skirt.rest();assert.ok(Math.abs(l.out('hem4',4)-back)<.02);l.engine.dispose();
});

test('sitting, both knees up, the lap stays over the thighs',()=>{
 const l=lady();for(const s of ['Left','Right'])l.swing(s,1.45,1.45);l.run(90);
 const knee=l.at('mixamorig:LeftLeg'),cloth=l.at('cloth_sk0B');assert.ok(cloth.y>knee.y-.02||cloth.z>knee.z,'cloth '+cloth+' knee '+knee);l.engine.dispose();
});

// Kneeling, her boots stand on their toes behind her: the heel is what reaches furthest (user 2026-12-23).
test('kneeling, the heels stay under the cloth; in a stride they are not felt',()=>{
 const l=lady();for(const s of ['Left','Right']){const f=l.legs[s].foot,t=new TransformNode('mixamorig:'+s+'ToeBase',l.scene);t.parent=f;t.position.set(0,.128,0);
  // the foot's own frame as the model has it: y to the toes, z to the sole
  f.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),2.25);l.by.set(t.name,t);}
 const nodes=[...l.by.values()],skirt=createSkirtLegs(nodes,l.root),plain=createSkirtLegs(nodes,l.root,{spec:{...SKIRT,sole:[]}}),run=(s,n)=>{s.rest();for(let i=0;i<n;i++)s.update(1/60);return s.strips.map(q=>[q.x,q.y]);};
 l.swing('Left',.35,.9);l.swing('Right',-.3,.5);assert.deepEqual(run(skirt,60),run(plain,60),'a stride: as if there were no heel');
 for(const s of ['Left','Right'])l.swing(s,.05,1.62);run(skirt,90);
 const foot=l.at('mixamorig:LeftFoot'),sole=new Vector3(0,.04,.105).rotateByQuaternionToRef(l.by.get('mixamorig:LeftFoot').absoluteRotationQuaternion,new Vector3()).add(foot),back=['cloth_sk4A','cloth_sk4B','hem4'].map(l.at);
 assert.ok(sole.z<foot.z&&sole.y>foot.y-.02,'the heel stands up behind '+sole);
 // over the heel the cloth: it is on the inner side of the line it falls in
 const i=sole.z<back[1].z?1:0,a=back[i],b=back[i+1],len=Math.hypot(b.z-a.z,b.y-a.y),out=(-(sole.z-a.z)*-(b.y-a.y)+(sole.y-a.y)*-(b.z-a.z))/len;assert.ok(out<-.005,'heel '+(out*100).toFixed(1)+' cm outside');
 l.engine.dispose();
});

test('a stiff strip gives way over what stands in its way, and only then',()=>{
 assert.equal(giveWay(.1,.3,.1,.05,.12),.1,'out of its reach');assert.equal(giveWay(.1,-.2,.1,.05,.3),.1,'behind it');
 const a=giveWay(0,.02,.15,.08,.24);assert.ok(Math.abs(a-(Math.atan2(.02,.15)+Math.asin(.08/Math.hypot(.02,.15))))<1e-9,'it lies on it');
 const b=giveWay(0,.02,.28,.08,.24),end=[.24*Math.sin(b),.24*Math.cos(b)];assert.ok(Math.abs(Math.hypot(end[0]-.02,end[1]-.28)-.08)<1e-9,'too short to lie on it, its end touches');
});

test('the leather skirt of the swordsman: his thigh lifts it, and it stays one board',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,x,y,z)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=add('joachim',null,0,0,0),hips=add('mixamorig:Hips',root,0,TASSET.hips,.037),legs={};for(const [s,o] of [['Left',1],['Right',-1]]){const hip=add('mixamorig:'+s+'UpLeg',hips,.08*o,-.099,-.006),knee=add('mixamorig:'+s+'Leg',hip,.037*o,-.37,-.011);add('mixamorig:'+s+'Foot',knee,.023*o,-.371,-.024);legs[s]=hip;}
 const [y0,y1,y2]=TASSET.heights;for(let i=0;i<N;i++){const f=i*2*Math.PI/N,dx=Math.sin(f),dz=Math.cos(f),a=TASSET.at[i],k=TASSET.knee[i]-a,h=TASSET.hem[i]-TASSET.knee[i],A=add('cloth_ts'+i+'A',hips,dx*a,y0-TASSET.hips,TASSET.middle[1]+dz*a),B=add('cloth_ts'+i+'B',A,dx*k,y1-y0,dz*k);add('hem'+i,B,dx*h,y2-y1,dz*h);}
 const by=new Map(nodes.map(n=>[n.name,n])),skirt=createSkirtLegs(nodes,root),at=name=>{const n=by.get(name);n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};assert.ok(skirt);
 for(let i=0;i<60;i++)skirt.update(1/60);const rest=at('hem0'),back=at('hem4');
 for(const lift of [.4,.8,1.3]){legs.Left.rotationQuaternion=Quaternion.RotationAxis(Vector3.Right(),-lift);for(let i=0;i<60;i++)skirt.update(1/60);
  // the top of the thigh, a hand's breadth down from the hip, is under the leather
  const hip=at('mixamorig:LeftUpLeg'),knee=at('mixamorig:LeftLeg'),along=knee.subtract(hip).normalize(),mid=hip.add(along.scale(.15)),A=at('cloth_ts0A'),H=at('hem0'),board=H.subtract(A).normalize(),d=mid.subtract(A);d.x=0;const off=Math.abs(d.y*board.z-d.z*board.y);assert.ok(off>.085,lift+': '+off);
  const B=at('cloth_ts0B'),b1=B.subtract(A).normalize(),b2=H.subtract(B).normalize();assert.ok(Vector3.Dot(b1,b2)>.97,'one board '+Vector3.Dot(b1,b2));}
 assert.ok(at('hem0').y>rest.y+.05);assert.ok(Vector3.Distance(at('hem4'),back)<.04,'the back hangs');engine.dispose();
});

// User 2026-12-23: running, seen from behind, the boots came straight up through the skirt.
test('a heel thrown up behind goes under the cloth, not through it',()=>{
 for(const [scale,fps] of [[1,60],[1.1,30]]){const l=lady(scale);l.run(fps);let seen=0;
  for(const thigh of [-.45,-.25,0,.25])for(const shin of [.5,.94]){l.swing('Left',thigh,shin);l.run(Math.round(fps*.8),fps);
   const knee=l.at('mixamorig:LeftLeg'),foot=l.at('mixamorig:LeftFoot'),line=['cloth_sk4B','hem4'].map(l.at),side=(p,i)=>p.z*-1,up=p=>p.y;
   const a=[side(line[0]),up(line[0])],b=[side(line[1]),up(line[1])],d=[b[0]-a[0],b[1]-a[1]],len=Math.hypot(...d);
   for(const u of [.35,.6,.85,1]){const p=Vector3.Lerp(knee,foot,u),q=[side(p)-a[0],up(p)-a[1]],along=(q[0]*d[0]+q[1]*d[1])/len;if(along<0||along>len)continue;seen++;
    const outside=(q[0]*-d[1]+q[1]*d[0])/len;assert.ok(outside<-.035*scale,`${scale}x thigh ${thigh} shin ${shin} at ${u}: ${(outside*100).toFixed(1)} cm`);}}
  assert.ok(seen>=8,'the calf was behind the cloth in '+seen+' places');l.engine.dispose();}
});

// On the horse the cloth itself has the shape (ride-cloth.js): the strips stand as they were cut, and only ever stir away from horse and thigh.
test('on the horse the strips stand still under the laid cloth, lift behind in a gallop and never press inward; on her feet they hang again',()=>{
 const l=lady();l.run(60);const home=[l.at('cloth_sk4B'),l.at('hem4')],rel=n=>l.at(n).subtract(l.at('mixamorig:Hips')),cut=Array.from({length:N},(_,i)=>rel('hem'+i));
 for(const s of ['Left','Right'])l.swing(s,1.1,1.2);for(let i=0;i<=20;i++){l.skirt.astride(i/20);l.skirt.update(1/30);}l.run(40);
 for(let i=0;i<N;i++)assert.ok(Vector3.Distance(rel('hem'+i),cut[i])<.02,'strip '+i+' '+Vector3.Distance(rel('hem'+i),cut[i]).toFixed(3));
 const most=new Float64Array(N);for(let i=0;i<120;i++){l.root.position.z+=6/60;l.root.position.y=.06*Math.sin(i*.35);l.skirt.update(1/60);for(let k=0;k<N;k++){const [dx,dz]=[Math.sin(k*Math.PI/4),Math.cos(k*Math.PI/4)],p=rel('hem'+k),out=(p.x-cut[k].x)*dx+(p.z-cut[k].z)*dz;assert.ok(out>-.012,'strip '+k+' inward '+out.toFixed(3));most[k]=Math.max(most[k],out);}}
 assert.ok(most[4]>.03&&most[4]<.14,'behind '+most[4]);assert.ok(most[0]<.012,'before her it lies between two people');
 l.root.position.set(0,0,0);l.skirt.astride(0);for(const s of ['Left','Right'])l.swing(s,0,0);l.run(150);assert.ok(Vector3.Distance(l.at('cloth_sk4B'),home[0])<.012);assert.ok(Vector3.Distance(l.at('hem4'),home[1])<.02);l.engine.dispose();
});
