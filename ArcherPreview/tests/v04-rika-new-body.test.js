// The new Rika (white shirt, leather skirt, bracers, brown bob) drawn over the old one, who goes on doing all the game's work: src/v03/rika-new/, behind ?rika=new or the developer setting.
// PREPARATION ("아직 교체는 하지마"): off unless somebody asks for her, and then the game must not notice whom it shows: not one number of a blow, a step or a joint may differ.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Matrix,Vector3} from '@babylonjs/core';
import {RIKA_LOOK_KEY,chooseRikaLook,forgetRikaLook,readRikaLook,wantsNewRika} from '../src/v03/rika-new/flag.js';
import {mountRikaLookSetting} from '../src/v03/rika-new/setting.js';
import {QUICK} from '../src/v03/rika-new/quick.js';
import {OWN} from '../src/v03/skirt-legs.js';
import {readPose} from '../src/v03/party/party-rig.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';
import {createMeter,over} from './helpers/joint-angles.js';

const SRC=new URL('../src/',import.meta.url),read=name=>readFileSync(new URL(name,SRC),'utf8');
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
// everything a pair of players is put through: [name, seconds, begin(p), each(p,second)]
const MOVES=[
 ['stand',1],['run',1.6,p=>{p.move.y=1;}],['sprint',1.1,p=>p.controller.setSprintHeld(true,1)],['turn',1,null,(p,t)=>{p.move.x=Math.sin(t*5);}],['stop',.8,p=>{p.controller.setSprintHeld(false);p.move.x=p.move.y=0;}],
 ['slow walk',1.2,p=>{p.move.y=.3;}],['roll',1.4,p=>{p.move.y=1;p.dodge();}],['jump',1.2,p=>p.jump()],['double jump',1.6,p=>{p.jump();p.twice=false;},(p,t)=>{if(t>.35&&!p.twice){p.twice=true;p.jump();}}],['stop again',.6,p=>{p.move.y=0;}],
 ['draw and cut',1.8,p=>p.attack()],['cut',1.2,p=>p.attack()],['cut again',1.2,p=>p.attack()],
 ...['ochs_left','vom_tag','pflug_right','alber','ochs_right','zwerch_hub'].map(g=>['guard '+g,.8,p=>p.guard(g)]),
 ['let go',.8,p=>p.loose()],['sheathe',4],['backwards',1.2,p=>{p.backs=true;p.move.y=-1;}],['stop the third',.6,p=>{p.move.y=0;p.backs=false;}],['hit',.8,p=>p.controller.hit(.4)],['knocked down',3.4,p=>p.controller.knockdown({})],
];
function play(st,players,each,moves=MOVES){for(const [name,seconds,begin,during] of moves){for(const p of players)begin?.(p);for(let i=0,n=Math.round(seconds*60);i<n;i++){for(const p of players)during?.(p,i/60);newRikaStep(st,players,1/60,()=>each?.(name,i));}}}

test('she is shown unless somebody asks for the old Rika: the address, then the row in the settings (the author, 2026-12-30)',()=>{
 const kept=store();assert.equal(readRikaLook({search:'',storage:kept}),'new');assert.equal(readRikaLook({search:'?rika=old',storage:kept}),'old');
 chooseRikaLook('old',{storage:kept});assert.equal(kept.getItem(RIKA_LOOK_KEY),'old');assert.equal(readRikaLook({search:'',storage:kept}),'old');assert.equal(readRikaLook({search:'?rika=new',storage:kept}),'new','the address goes first');
 kept.setItem(RIKA_LOOK_KEY,'something else');assert.equal(readRikaLook({search:'',storage:kept}),'new');
 assert.equal(readRikaLook({search:'?rika=alt',storage:{getItem(){throw new Error('blocked');}}}),'new','a browser that keeps nothing');
 forgetRikaLook();assert.equal(wantsNewRika(),true);
});

test('while she is off nothing of hers is loaded: only the switch and its row are part of the game',()=>{
 // (later.js: when she is put on; it knows nothing of her body and brings only what every start has)
 const small=new Set(['flag.js','setting.js','later.js']),own=new Set(['./flag.js','../chapter-progress.js','../save-slots.js']),walk=dir=>readdirSync(new URL(dir,SRC),{withFileTypes:true}).flatMap(e=>e.isDirectory()?(dir+e.name==='v03/rika-new'?[]:walk(dir+e.name+'/')):/\.js$/.test(e.name)?[dir+e.name]:[]);
 let asked=0;
 for(const file of walk('')){const s=read(file);if(!s.includes('rika-new/'))continue;
  for(const [,name] of s.matchAll(/(?:^|[\s;}])(?:import|export)\s[^'"()]*?from\s*['"][^'"]*rika-new\/([^'"]+)['"]/g)){assert.ok(small.has(name),file+' imports '+name+' for everybody');asked++;}
  // what is fetched later stands behind the switch, or behind the body that is only there when she is on
  for(const m of s.matchAll(/import\(\s*['"][^'"]*rika-new\/([^'"]+)['"]\s*\)/g)){const before=s.slice(Math.max(0,m.index-900),m.index);assert.match(before,/wantsNewRika\(\)|newRika\b|rikaNew\b|unseenAway\(\)/,file+' fetches '+m[1]+' without asking whether she is on');asked++;}
 }
 assert.ok(asked>=4,'the hooks are where this test looks for them');
 assert.match(read('main.js'),/const unseenAway=\(\)=>[^;]*?wantsNewRika\(\)/,'unseenAway asks whether she is on');
 for(const name of small)for(const [,from] of read('v03/rika-new/'+name).matchAll(/from\s*['"]([^'"]+)['"]/g))assert.ok(own.has(from),name+' brings '+from+' along');
 // the two words her skirt puts into the game's own cloth are empty
 assert.equal(OWN.skirt,null);assert.equal(OWN.noRoom,null);
});

test('the developer row: both looks, the choice is kept and said to count from the next start',async()=>{
 const {parseHTML}=await import('linkedom'),{document}=parseHTML('<html><body><div id="frame-diagnostics-options"><label>…</label></div></body></html>'),host=document.getElementById('frame-diagnostics-options');
 const before=globalThis.window;globalThis.window={localStorage:store(),location:{search:''}};forgetRikaLook();
 try{
  const row=mountRikaLookSetting({host,t:key=>key});assert.equal(row.select.value,'new');assert.equal(mountRikaLookSetting({host,t:key=>key}),null,'once');
  Object.defineProperty(row.select,'value',{value:'old',configurable:true});row.select.dispatchEvent(new document.defaultView.Event('change'));assert.equal(globalThis.window.localStorage.getItem(RIKA_LOOK_KEY),'old');assert.equal(row.note.textContent,'settings.rikaLookNext');assert.equal(wantsNewRika(),true,'not in the middle of a game');row.dispose();assert.equal(host.children.length,1);
 }finally{globalThis.window=before;forgetRikaLook();}
 for(const lang of ['ko','en','ja','vi','zh']){const s=read('v03/locales/'+lang+'.js');for(const key of ['rikaLook','rikaLookOld','rikaLookNew','rikaLookNote','rikaLookNext'])assert.ok(s.includes("'settings."+key+"'")||s.includes('"settings.'+key+'"')||new RegExp('\\b'+key+'\\b').test(s),lang+' '+key);}
});

test('the game does not notice whom it shows: travel, blows, the blade and every joint of the old skeleton are the same to the last digit',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const old=await newRikaPlayer(st),neu=await newRikaPlayer(st,{newRika:true});assert.ok(neu.played,'she is there');
 const joints=[old,neu].map(p=>p.container.transformNodes.filter(n=>/mixamorig:/.test(n.name)));assert.equal(joints[0].length,joints[1].length);let blows=0,drawn=0,frames=0,seated=0,since=9;
 // right after the layers: what a blow, the camera and the enemies read in this frame
 const after=neu.after.bind(neu);neu.after=dt=>{after(dt);frames++;
  // (her sheath hangs on her own hip: the arms that reach for it, and the sword on its way, are elsewhere, up to the last frame of drawing; no blow falls there)
  since=old.scabbard.transitioning||old.scabbard.swordInScabbard?0:since+1;assert.equal(neu.scabbard.transitioning,old.scabbard.transitioning);assert.equal(neu.scabbard.swordInScabbard,old.scabbard.swordInScabbard);const reaches=since<2;
  assert.deepEqual(neu.actor.position.asArray(),old.actor.position.asArray(),'travel');assert.equal(neu.actor.rotation.y,old.actor.rotation.y);assert.equal(neu.result.state,old.result.state);
  for(let i=0;i<joints[0].length;i++){const a=joints[0][i],b=joints[1][i];if(!a.rotationQuaternion.equals(b.rotationQuaternion)||!a.position.equals(b.position)){seated++;assert.ok(reaches,a.name+' in frame '+frames);assert.match(a.name,/(Left|Right)(Shoulder|Arm|ForeArm|Hand)|Spine|Neck|Head/,'only what reaches for the sheath, which hangs on the other hip');}}
  if(!reaches){drawn++;assert.deepEqual([...neu.sword.computeWorldMatrix(true).m],[...old.sword.computeWorldMatrix(true).m],'the blade');}
  assert.equal(!!neu.sample,!!old.sample,'a blow is struck in both or in neither');if(old.sample){blows++;assert.ok(!reaches||old.scabbard.swordInScabbard,'a blow while she draws');assert.deepEqual(JSON.parse(JSON.stringify(neu.sample)),JSON.parse(JSON.stringify(old.sample)),'the blow');}
 };
 play(st,[old,neu]);t.diagnostic(`${frames} frames, ${drawn} with the blade out, ${blows} with a blow, ${seated} joints on their way to or from the sheath`);assert.ok(drawn>400&&blows>20);
 // the nodes she wears for a picture are back where the game has them
 for(const name of ['sword','shield'])assert.equal(neu[name].parent.name,old[name].parent.name);assert.equal(neu.scabbard.scabbardAnchor.parent.name,old.scabbard.scabbardAnchor.parent.name);
 neu.dispose();old.dispose();
});

// Share of all frames in which a joint may be beyond what a joint does (tests/helpers/joint-angles.js), over everything in MOVES. Measured 2026-12-30, beside the old Rika's (elbowSide 33 and 60 %, twistAtWrist
// 17 and 70 %, ankle 7 %, wrists up to 41 degrees over). What is left of the arms' twist is the sword's: a hand that has the hilt goes where the hilt is.
const LIMIT={wristFlex:.005,wristSide:.005,twistAtElbow:.18,twistAtWrist:.18,foreTwist:.18,elbow:.01,elbowSide:.03,clavicle:.005,knee:.01,kneeSide:.07,ankle:.04,headPitch:.02,headYaw:.005};
test('her own joints stay what a body can do, whatever the old one does',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rig,rika}=p.played.rika,rows=rig.joints.filter(j=>j.restQ&&!/cloth|puff|half_|bust|fold|scapula|trap|delt|sleeve|^pit|axfront|axrear|^elbow[LR]$/i.test(j.name)),index=new Map(rows.map((j,i)=>[j,i]));
 const nodes=rows.map(j=>{let up=j;do up=up.parent<0?null:rig.joints[up.parent];while(up&&!index.has(up));return {name:j.name,parent:up?index.get(up):-1,bind:[...Matrix.Compose(j.node.scaling,j.restQ,j.restP).m]};}),[l,r]=rika.hinge??[],meter=createMeter(nodes,l?{flexTo:{L:l,R:r}}:{});
 const bad={};let frames=0;
 play(st,[p],(name,i)=>{const a=meter.measure(k=>rows[k].node.getWorldMatrix().m);frames++;for(const key in a){if(typeof a[key]!=='number'||/armLift|finger/.test(key))continue;const o=over(key,a[key],a),row=bad[key]??={frames:0,most:0,at:''};if(o>0)row.frames++;if(o>row.most){row.most=o;row.at=name+' '+(i/60).toFixed(2)+' s: '+a[key].toFixed(0);}}});
 const said=Object.entries(bad).filter(([,b])=>b.frames).map(([k,b])=>`${k} ${(b.frames/frames*100).toFixed(1)}% most ${b.most.toFixed(0)} (${b.at})`);t.diagnostic(frames+' frames; '+said.join('; '));
 for(const [key,b] of Object.entries(bad)){const limit=LIMIT[key.replace(/^[LR]\./,'')];if(limit!==undefined)assert.ok(b.frames/frames<=limit,`${key}: ${(b.frames/frames*100).toFixed(1)}% of the frames, most ${b.most.toFixed(0)} degrees, ${b.at}`);}
 p.dispose();
});

// The lowest corner of her boots over the ground that is under it (metres), as the picture has it.
function soles(p,height){const {rig,root,footing}=p.played.rika,v=new Vector3();return ()=>{readPose(rig);let low=1;for(const part of ['Left','Right'])for(const o of footing.hull.rows[part]){o.p.rotateByQuaternionToRef(o.joint.q,v);v.addInPlace(o.joint.p).scaleInPlace(root.scaling.y).rotateByQuaternionToRef(root.rotationQuaternion,v);v.addInPlace(root.position);low=Math.min(low,v.y-height(v.x,v.z));}return low;};}
test('her soles stand on the ground and not in it, also where the pose is only borrowed, and on a slope',async t=>{
 // (hers are other legs than the old one's: with the same angles they ended up to five centimetres in the ground)
 const some=MOVES.filter(m=>!/^(roll|jump|double jump|knocked down|sheathe)$/.test(m[0]));
 for(const [what,height,most] of [['flat ground',()=>0,.016],['a slope of eleven degrees',(x,z)=>.2*x+.03*Math.sin(z*1.3),.024]]){
  const st=newRikaStage(),p=await newRikaPlayer(st,{newRika:true,height,world:{scene:st.scene,terrain:{heightAt:height},shadows:{addShadowCaster(){},removeShadowCaster(){}},lighting:{registerMeshes(){}}}}),low=soles(p,height);let deep=0,at='',stands=0,n=0;p.actor.position.y=height(p.actor.position.x,p.actor.position.z);play(st,[p],null,[['stand',.8]]);
  play(st,[p],(name,i)=>{const y=low();if(y<deep){deep=y;at=name+' '+(i/60).toFixed(2)+' s';}if(/^(stand|guard|let go)/.test(name)&&i>40){n++;if(y<.006)stands++;}},some);
  t.diagnostic(`${what}: ${(-deep*100).toFixed(1)} cm in the ground at most (${at}); standing and in a guard on it in ${stands} of ${n} frames`);assert.ok(-deep<most,`${what}: ${(-deep*100).toFixed(1)} cm, ${at}`);assert.ok(stands/n>.9,what+': she hangs in the air');p.dispose();st.release();
 }
});

test('a joint asked for by force gives the same place as Babylon’s own answer, number for number',async t=>{
 const random=Math.random,seed=()=>{let s=1;Math.random=()=>{s=s*16807%2147483647;return s/2147483647;};},some=MOVES.filter(m=>/^(stand|run|roll|jump|stop again|draw and cut|guard ochs_left|let go)$/.test(m[0]));t.after(()=>{Math.random=random;QUICK.on=true;});
 const film=async on=>{seed();QUICK.on=on;const st=newRikaStage(),p=await newRikaPlayer(st,{newRika:true}),rows=[],joints=p.played.rika.rig.joints;seed();play(st,[p],()=>{const r=new Float64Array(joints.length*16);joints.forEach((j,k)=>r.set(j.node.getWorldMatrix().m,k*16));rows.push(r);},some);p.dispose();st.release();return rows;};
 const plain=await film(false),quick=await film(true);assert.equal(plain.length,quick.length);let worst=0;plain.forEach((r,f)=>r.forEach((v,i)=>{worst=Math.max(worst,Math.abs(v-quick[f][i]));}));assert.equal(worst,0);
});

test('taken off she leaves the scene as it was, and the old Rika is there again',async t=>{
 const st=newRikaStage(),{scene}=st;t.after(()=>st.release());const p=await newRikaPlayer(st),count=()=>({meshes:scene.meshes.length,nodes:scene.transformNodes.length,materials:scene.materials.length,textures:scene.textures.length,skeletons:scene.skeletons.length,groups:scene.animationGroups.length,geometries:scene.geometries.length,
  observers:['onBeforeRenderObservable','onAfterRenderObservable','onBeforeAnimationsObservable','onAfterAnimationsObservable','onDisposeObservable','onBeforeRenderTargetsRenderObservable'].map(k=>scene[k].observers.length).join()}),
  // (an observer goes a moment after it has been taken off; the ink of painted people is one material for the whole scene)
  settled=async()=>{await new Promise(done=>setTimeout(done,20));newRikaStep(st,[p]);await new Promise(done=>setTimeout(done,20));return count();};
 const seen=()=>p.container.meshes.filter(m=>m.isVisible).map(m=>m.name).sort(),shown=seen(),short=[['stand',.5],['run',.6,q=>{q.move.y=1;}],['guard',.6,q=>{q.move.y=0;q.guard('ochs_left');}],['let go',.5,q=>q.loose()]];
 play(st,[p],null,short);let first=null;for(let i=0;i<4;i++){await p.wear();assert.equal(p.container.rikaNew,p.played.rika);assert.ok(p.container.meshes.filter(m=>m.skeleton&&m.getTotalVertices()>0).every(m=>!m.isVisible),'the old skin is not drawn');play(st,[p],null,short);p.takeOff();assert.equal(p.container.rikaNew,undefined);const now=await settled();if(first)assert.deepEqual(now,first,'round '+(i+1));first??=now;assert.deepEqual(seen(),shown);}
 play(st,[p],null,short);p.dispose();
});

test('nothing is made while she is drawn: no node, no mesh, no observer from one frame to the next',async t=>{
 const st=newRikaStage(),{scene}=st;t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true});play(st,[p],null,MOVES.slice(0,3));const all=()=>[scene.meshes.length,scene.transformNodes.length,scene.geometries.length,scene.onBeforeRenderObservable.observers.length,scene.onAfterRenderObservable.observers.length,p.played.rika.root.getDescendants(false).length].join(),first=all();
 play(st,[p]);assert.equal(all(),first);
 // what is written in every picture goes into the buffers that are there: a mesh that is told its buffers could have changed loses its vertex arrays (five were thrown away and made again in every picture)
 const thrown=new Set();for(const g of scene.geometries)g.onGeometryUpdated=(g,kind)=>{if(kind!=='color')thrown.add(g.id+' '+kind);};play(st,[p],null,MOVES.slice(0,5));assert.deepEqual([...thrown],[],'made anew in a picture');for(const g of scene.geometries)g.onGeometryUpdated=null;
 // a picture drawn once more while no time goes by (the menu, a paused game) shows the very same pose
 // also while her arms are on their way out of a guard and her hips are led by her own clip: sword and sheath stay where they were drawn, in her hand and at her hip (a paused game, the portrait)
 const joints=p.played.rika.rig.joints,at=()=>joints.map(j=>j.node.getWorldMatrix().m.join()).join('|'),things=()=>[p.sword,p.scabbard.scabbardAnchor].map(n=>[...n.computeWorldMatrix(true).m]);
 for(const [what,begin,frames] of [['stands',()=>{},20],['a guard',()=>{p.attack();},100],['ochs',()=>p.guard('ochs_left'),40],['let go',()=>p.loose(),6],['hit',()=>p.controller.hit(.4),8],['runs',()=>{p.move.y=1;},25],['stops',()=>{p.move.y=0;},6]]){
  begin();let one='',held=null;for(let i=0;i<frames;i++)newRikaStep(st,[p],1/60,()=>{one=at();held=things();});
  scene._renderId++;scene.onBeforeRenderObservable.notifyObservers(scene);assert.equal(at(),one,what);things().forEach((m,k)=>m.forEach((v,i)=>assert.ok(Math.abs(v-held[k][i])<1e-4,`${what}: ${k?'the sheath':'the sword'} is ${(Math.abs(v-held[k][i])*100).toFixed(1)} cm off when the picture is drawn once more`)));scene.onAfterRenderObservable.notifyObservers(scene);
 }
 p.dispose();
});
