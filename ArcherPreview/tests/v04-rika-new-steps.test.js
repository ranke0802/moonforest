// The new Rika between two movements (page/src/motions: roll.js, run.js, draw.js). Where one movement gives her to the next, the next one wants feet, hips and trunk somewhere else: both feet went over the ground with her out of a
// roll (20 and 37 cm), her hips had the run's whole speed from one picture to the next, .45 s after a roll the whole of her was back from 5 cm aside in one picture, and putting the sword away threw her head 5 cm.
// Asked here at 60 and at 144 pictures a second: a foot that stands stays where it stands, her body goes on without a jump.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCloak} from '../src/v03/rika-new/cloak.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('out of a roll into a run one foot stands and the other steps, her body goes on without a jump; the sword is put away without a jerk of her head',async t=>{
 chooseCloak('none');const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true});p.taps=true;const {rika}=p.played;
 const at=n=>{const l=[];for(let x=n?rika.joint(n):rika.root;x;x=x.parent)l.unshift(x);for(const x of l)x.computeWorldMatrix(true);return (n?rika.joint(n):rika.root).getAbsolutePosition().clone();};
 const go=(s,hz,each)=>{for(let i=0,k=Math.round(s*hz);i<k;i++)newRikaStep(st,[p],1/hz,()=>each?.(i));},told=()=>p.played.told,said=[];
 go(1,60);
 for(const hz of [60,144]){
  p.move.y=1;go(.6,hz);p.dodge();let after=null;const rows=[];
  go(2.2,hz,()=>{const rolls=told().state==='dodge'&&told().rollT!=null;if(!rolls&&(after===null||after>.62))return;after=rolls?0:after+1/hz;if(rolls&&rows.length>1)rows.shift();/* (the last two pictures of the roll belong to it: the change from one to the other is what is asked) */const a=p.actor.rotation.y,put=v=>[(v.x*Math.sin(a)+v.z*Math.cos(a))*100,(v.x*Math.cos(a)-v.z*Math.sin(a))*100,(v.y-p.actor.position.y)*100];rows.push(['LeftToeBase','RightToeBase','Hips'].map(n=>put(at(n))));});
  assert.ok(rows.length>.5*hz,'she ran on');const k=60/hz;let slid=0,all=0,aside=0,jerk=0,before=null;
  for(let i=1;i<rows.length;i++){let on=0;
   // (the joint of the toes stands 3.7 cm over the ground when the sole is flat)
   for(const f of [0,1]){const x=rows[i-1][f],y=rows[i][f];if(x[2]<4.8&&y[2]<4.8){const d=Math.hypot(y[0]-x[0],y[1]-x[1]);slid=Math.max(slid,d);all+=d;on++;}}void on;
   const v=[rows[i][2][0]-rows[i-1][2][0],rows[i][2][1]-rows[i-1][2][1],rows[i][2][2]-rows[i-1][2][2]];aside=Math.max(aside,Math.abs(v[1])/k);if(before)jerk=Math.max(jerk,Math.abs(v[0]-before[0])/k);before=v;}
  const dip=rows[0][2][2]-Math.min(...rows.map(r=>r[2][2]));said.push(`${hz} a second: a standing foot goes ${slid.toFixed(1)} cm in a picture at most, ${all.toFixed(1)} in all; hips ${aside.toFixed(1)} cm aside, her speed changes by ${jerk.toFixed(1)} cm in 1/60 s from one picture to the next, ${dip.toFixed(1)} cm lower`);
  assert.ok(slid<1.8*Math.max(k,.6),said.at(-1));assert.ok(all<7,said.at(-1));assert.ok(aside<1,said.at(-1));assert.ok(jerk<3.5,said.at(-1));assert.ok(dip<6,said.at(-1));p.move.y=0;go(1,hz);}
 // the sword: drawn, and after a while put away again
 p.attack();go(1.8,60);let head=null,most=0,seen=0;go(6,60,()=>{const x=told(),r=at(null),h=at('Head').subtract(r);if(x.drawing==='sheathe'){seen++;if(head)most=Math.max(most,h.subtract(head).length()*100);}head=h;});
 said.push(`sword put away in ${seen} pictures, her head goes ${most.toFixed(1)} cm in one at most`);assert.ok(seen>40,said.at(-1));assert.ok(most<2.4,said.at(-1));for(const s of said)t.diagnostic(s);p.dispose();
});
