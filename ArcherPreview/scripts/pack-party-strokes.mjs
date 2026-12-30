// The companion's cuts (0.4, chapter 2): packs a recording of the warrior's swordsmanship on Joachim's skeleton into
// src/v03/data/party-strokes.json (30 frames a second, 16-bit quaternions, fingers once).
//   node scripts/pack-party-strokes.mjs recording.json
// The recording: {names:[joint], out:{id:{t0,rows:[{t,b,q:[[x,y,z,w]],h:[x,y,z]}]}}}: the joints' local rotations at each
// rendered frame while the played Joachim cuts (b: the blade is live), made in a browser with the game itself.
import {readFileSync,writeFileSync} from 'node:fs';
const FPS=30,HOLD=.2,SECONDS=.95,LOOP=.35,POWER={'oberhau-right':1,'oberhau-left':1,scheitelhau:1.25,zwerchhau:1.05,unterhau:.9,thrust:1.1};
// When each cut lands, in seconds of its clip: the companions' blows and the militia's are timed by it, so it stays what it was in the recording made in a
// browser (2026-12-22, up to 0.16 s behind the bare 60 Hz of record-party-strokes.mjs); half of that is a longer guard, half a slower cut.
// The two falling cuts draw the blade back before they fall: that tells of them already, so the guard before them is held for less.
const HOLDS={'oberhau-right':.07,'oberhau-left':.07};
const HITS={'oberhau-right':.435,'oberhau-left':.434,scheitelhau:.582,zwerchhau:.512,unterhau:.388,thrust:.538};
const {names,out,hilt}=JSON.parse(readFileSync(process.argv[2],'utf8')),file=new URL('../src/v03/data/party-strokes.json',import.meta.url),kept=JSON.parse(readFileSync(file,'utf8'));
const finger=/Hand(Thumb|Index|Middle|Ring|Pinky)\d/,body=names.map((name,i)=>[name,i]).filter(([name])=>!finger.test(name)),still=names.map((name,i)=>[name,i]).filter(([name])=>finger.test(name));
const slerp=(a,b,f)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],s=1;if(d<0){d=-d;s=-1;}let u=1-f,v=f;if(d<.9995){const o=Math.acos(d),k=Math.sin(o);u=Math.sin((1-f)*o)/k;v=Math.sin(f*o)/k;}const q=a.map((x,i)=>x*u+b[i]*s*v),n=Math.hypot(...q);return q.map(x=>x/n);};
const mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
function sample(rows,t0,t){let i=0;while(i<rows.length-2&&rows[i+1].t-t0<=t)i++;const a=rows[i],b=rows[Math.min(i+1,rows.length-1)],f=Math.max(0,Math.min(1,(t-(a.t-t0))/Math.max(1e-4,b.t-a.t)));return {q:body.map(([,k])=>slerp(a.q[k],b.q[k],f)),h:mix(a.h,b.h,f)};}
function pack(frames){
 const q=new Int16Array(frames.length*body.length*4);let last=null,o=0;
 for(const frame of frames){frame.q.forEach((row,k)=>{let r=row;if(last){const p=last.q[k];if(r[0]*p[0]+r[1]*p[1]+r[2]*p[2]+r[3]*p[3]<0)r=frame.q[k]=r.map(x=>-x);}for(const x of r)q[o++]=Math.round(Math.max(-1,Math.min(1,x))*32767);});last=frame;}
 return {frames:frames.length,q:Buffer.from(q.buffer).toString('base64'),hips:frames.flatMap(f=>f.h.map(x=>+x.toFixed(4)))};
}
const clips={};
for(const [id,{t0,rows}] of Object.entries(out)){
 if(id==='guard'){
  // A loop: the end runs into the beginning.
  const seconds=rows.at(-1).t-t0-LOOP,n=Math.round(seconds*FPS)+1,frames=[];
  for(let i=0;i<n;i++){const t=i/FPS,at=sample(rows,t0,t),from=t-(seconds-LOOP);if(from>0){const head=sample(rows,t0,Math.max(0,t-seconds+LOOP-LOOP)),f=from/LOOP,k=f*f*(3-2*f);at.q=at.q.map((q,j)=>slerp(q,head.q[j],k));at.h=mix(at.h,head.h,k);}frames.push(at);}
  clips[id]={...pack(frames),loop:true};continue;
 }
 // The guard before the cut is held for a moment: that is what makes the cut readable.
 const before=HOLDS[id]??HOLD,hold=Math.round(before*FPS),n=Math.round((SECONDS+HOLD-before)*FPS)+1,first=sample(rows,t0,0),frames=[];
 for(let i=0;i<hold;i++)frames.push({q:first.q.map(q=>[...q]),h:[...first.h]});
 const live=rows.filter(r=>r.b).map(r=>r.t-t0),lands=live.length?live[0]*.3+live.at(-1)*.7:.25,hit=HITS[id]??before+lands,to=hit-hold/FPS,wait=Math.max(0,(to-lands)/2);
 for(let i=0;i<n;i++){const t=i/FPS;frames.push(sample(rows,t0,t<to?Math.max(0,t-wait)*lands/(to-wait):lands+t-to));}
 clips[id]={...pack(frames),hit:+hit.toFixed(3),power:POWER[id]??1};
}
// (a recording of some of them: the others, the fingers and the hilt's place in the fist stay)
const whole=!!out.guard,guard=out.guard?.rows[0],data=whole?{fps:FPS,joints:body.map(([name])=>name),still:Object.fromEntries(still.map(([name,k])=>[name,guard.q[k].map(x=>+x.toFixed(4))])),...(hilt?{hilt:{along:hilt.along.map(x=>+x.toFixed(5)),at:hilt.at.map(x=>+x.toFixed(5))}}:{}),clips}:{...kept,clips:{...kept.clips,...clips}};
if(!whole&&body.map(([name])=>name).join()!==kept.joints.join())throw new Error('other joints than in '+file.pathname);
writeFileSync(file,JSON.stringify(data));
console.log(Object.entries(clips).map(([id,c])=>`${id} ${c.frames}f hit ${c.hit??'-'}`).join('\n'),'\n',JSON.stringify(data).length,'bytes');
