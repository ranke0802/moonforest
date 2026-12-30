// The ward on her first morning (stage-act12.js `cots`): the guard who could not lift a spoon last night has his arm up before he knows it, turns the hand before his eyes, lets it up over his
// head, and forgets to take it down again while the others talk. Poses only, of party/poses/act12.js; nothing is made here.
const LIFT=Object.freeze({hand:.25,high:2.1,down:1.5});
export default function make(stage){
 let step=0;const his=()=>stage.people.get('a')??null;
 function pose(one,name){if(!one||one.pose===name)return;one.pose=name;one.figure?.set(name);}
 return {
  open(){step=0;},
  update(){
   const one=his(),t=stage.age;if(!one)return;
   if(stage.cam==='a'){if(step<1&&t>LIFT.hand){step=1;one.look='hand';pose(one,'cotLift');}else if(step===1&&t>LIFT.high){step=2;pose(one,'cotLiftHigh');}return;}
   // Whoever reads quickly finds it up all the same.
   if(step<2&&stage.cam!=='wide'){step=2;pose(one,'cotLiftHigh');}
   if(step===2&&(stage.cam==='ab'&&t>LIFT.down||stage.cam==='e')){step=3;one.look='b';pose(one,'cotSit');}
  },
  close(){step=0;},
 };
}
