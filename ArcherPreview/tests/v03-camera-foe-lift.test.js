import assert from 'node:assert/strict';
import test from 'node:test';
import {createFoeLift,FOE_LIFT} from '../src/v03/camera-foe-lift.js';

// 2026-11-29 (user, checklist U06): a foe between the camera and the hero lifts the
// camera a little; the player's own orbit is kept; it settles back once clear.
const camera=()=>({beta:1.1,lowerBetaLimit:.3,upperBetaLimit:1.5,globalPosition:{x:0,y:2.5,z:-8}});
const hero={x:0,y:.85,z:0};
const wolf=(z,hp=10)=>({active:true,brain:{hp},radius:.7,actor:{position:{x:0,y:0,z}}});
const run=(lift,c,foes,seconds,dt=1/60)=>{for(let t=0;t<seconds;t+=dt)lift.update(c,hero,foes,dt,true);};

test('a wolf on the line to the hero lifts the camera, then it settles back',()=>{
 const lift=createFoeLift(),c=camera();
 run(lift,c,[wolf(-1.2)],.5);
 assert.ok(Math.abs(c.beta-(1.1-FOE_LIFT.lift))<1e-9,`risen by the lift (${c.beta})`);
 run(lift,c,[wolf(6)],.3);assert.ok(c.beta<1.1,'holds a moment after it is clear');
 run(lift,c,[wolf(6)],1.5);assert.ok(Math.abs(c.beta-1.1)<1e-9,'back where it was');
});

test('the player\'s own orbit during a lift is kept',()=>{
 const lift=createFoeLift(),c=camera();
 run(lift,c,[wolf(-1.2)],.5);
 c.beta+=.1;   // the player drags the camera down a little
 run(lift,c,[],1.5);
 assert.ok(Math.abs(c.beta-1.2)<1e-9,`the drag stays (${c.beta})`);
});

test('wolves beside the line, behind the camera, dead or inactive do nothing',()=>{
 const lift=createFoeLift(),c=camera(),aside={...wolf(-1.2),actor:{position:{x:3,y:0,z:-1.2}}};
 run(lift,c,[aside,wolf(-12),wolf(-1.2,0),{...wolf(-1.2),active:false},null],.5);
 assert.equal(c.beta,1.1);
});

test('the lower limit is respected, and a cutscene camera is left alone',()=>{
 const lift=createFoeLift(),c={...camera(),beta:.35};
 run(lift,c,[wolf(-1.2)],.5);assert.equal(c.beta,.3);assert.ok(Math.abs(lift.applied-.05)<1e-9);
 lift.update(c,hero,[wolf(-1.2)],1/60,false);assert.equal(lift.applied,0);assert.equal(c.beta,.3,'not undone over a scripted camera');
});

test('an orbit camera is judged from where it would be without the lift, so it does not bob',()=>{
 const lift=createFoeLift(),c={alpha:-Math.PI/2,beta:1.3,radius:8,target:{x:0,y:.85,z:0},lowerBetaLimit:.3,upperBetaLimit:1.5};
 Object.defineProperty(c,'globalPosition',{get(){const s=Math.sin(this.beta);return {x:this.target.x+this.radius*Math.cos(this.alpha)*s,y:this.target.y+this.radius*Math.cos(this.beta),z:this.target.z+this.radius*Math.sin(this.alpha)*s};}});
 const foes=[wolf(-1.2)];let lowest=Infinity,highest=-Infinity;
 run(lift,c,foes,.5);
 for(let t=0;t<3;t+=1/60){lift.update(c,hero,foes,1/60,true);lowest=Math.min(lowest,c.beta);highest=Math.max(highest,c.beta);}
 assert.ok(Math.abs(lowest-(1.3-FOE_LIFT.lift))<1e-9&&Math.abs(highest-lowest)<1e-9,`steady while the foe is there (${lowest}..${highest})`);
});
