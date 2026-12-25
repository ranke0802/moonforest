import {probe,done,shots} from './probe.mjs';
import {makeStage,told} from '/home/claude/joints/s2/stagekit.mjs';import fs from 'node:fs';
const names=['Spine2','Spine1','LeftArm','LeftForeArm','RightArm','RightForeArm','cloth_cape','Head','Neck'],out=[],seen=new Set();
const g=await makeStage({fallen:false});
for(const s of told().filter(s=>!/^E3[234]/.test(s.step))){await g.open(s.lines[0].cue);
 for(const l of s.lines){if(!l.cue&&l.i)continue;if(l.i)g.director.line(l);await g.frames(1);const P=g.director.inspect().people.filter(p=>p.role==='e'),key=P.map(p=>p.role+p.pose).join();if(!P.length||seen.has(key))continue;seen.add(key);for(let q=0;q<14;q++){const e=g.director.person('e')?.body;if(e)probe(e.record.encounter.asset,P.map(p=>p.pose).join());await g.frames(q<7?1:6);}
  }
 g.director.end();await g.frames(3);}
done();await shots("snap-stage.jpg");process.exit(0);
