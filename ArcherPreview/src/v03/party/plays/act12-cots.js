// The ward on her first morning (stage-act12.js `cots`): the guard who could not lift a spoon last night has his arm up before he knows it, turns the hand before his eyes, lets it up over his
// head, and it sinks as his comrade says who will stand alone at the gate tonight (camera b, the third line; until 2026-12-30 it stayed up through three more of them). Poses only, of
// party/poses/act12.js; nothing is made here.
const LIFT=Object.freeze({hand:.25,high:2.1,/* the elbow first, then the hand: straight from up there to his knee it swung out to the side like a sail */elbow:.45,down:1.05}),STILL_UP=Object.freeze(['wide','a','ea']);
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
   if(step===2&&stage.cam==='b'&&t>LIFT.elbow){step=3;one.look='b';pose(one,'cotLift');}
   if((step===2||step===3)&&!STILL_UP.includes(stage.cam)&&(stage.cam!=='b'||t>LIFT.down)){step=4;one.look='b';pose(one,'cotSit');}
  },
  close(){step=0;},
 };
}
