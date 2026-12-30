// Where the told scenes of this act stand that used to be paintings (stage.js says what a set is).
import {BELL_TOWER,CLINIC,TOWER_FLOOR} from '../../village-works.js';
const deg=v=>v*Math.PI/180;
// A place up in the bell tower and one in the clinic, in the frame of a set that stands in the clinic with its heading at the gate (yaw 0): the two are fifty metres apart and in one set, so that the
// lens can go from one to the other without the dark between.
const up=(x,z,turn=0)=>Object.freeze([BELL_TOWER.x+x-CLINIC.x,BELL_TOWER.z+z-CLINIC.z,turn,TOWER_FLOOR+.02]),over=(x,z,y)=>Object.freeze([BELL_TOWER.x+x-CLINIC.x,BELL_TOWER.z+z-CLINIC.z,TOWER_FLOOR+y]);
export const ACT12_SETS=Object.freeze({
 // Her first morning in the ward (E22/thanks): the two guards on the feet of their cots (data/militia.js restPlaces), she before the nearer one, Jena come over from the other side.
 // Everybody sits or stands toward the open front, and the lens is out there with the daylight; the clinic's wall stands close by on Jena's side, so the near pictures of her side are taken past it.
 cots:Object.freeze({at:{x:-6.96,z:-10.1},yaw:deg(0),out:deg(8),side:-1,needs:'ward',clear:7,play:'act12-cots',people:{a:[.64,-.84,0],b:[-.64,-.84,0],e:[1.56,-.38,-68],n:[-1.70,-.46,68]},pose:{a:'cotSit',b:'cotSit'},look:{a:'e',b:'e',e:'a',n:'e'},cams:{
  // Whoever is in a picture is whole in it, or out of it (main, 2026-12-30).
  wide:{eye:[.06,3.30,1.40],aim:[.10,-.70,.92],drift:.02},
  a:{eye:[.16,2.00,1.28],aim:[.50,-.84,1.12],drift:.02},ea:{eye:[1.02,2.30,1.36],aim:[1.36,-.60,1.16],drift:.02,fov:.52},b:{eye:[-.42,1.62,1.24],aim:[-.05,-.84,1.17],drift:.02,fov:.56},ab:{eye:[0,1.18,1.20],aim:[0,-.84,1.20],drift:.02,fov:.56},
  e:{eye:[1.16,1.38,1.46],aim:[1.56,-.38,1.34],drift:.02},e2:{eye:[.42,.86,1.42],aim:[1.54,-.38,1.32],drift:.02},n:{eye:[-.11,1.16,1.46],aim:[-1.19,-.55,1.26],drift:.02}}}),
 // The days after (E23/excuse): he up in the tower at the bell's rope, his face to the village, behind him the road of blossoms far off (act1.js c2-coal-home: "목책에서도 보입니다. 저 멀리가 분홍색이라");
 // she on a stool in the clinic with her bandages, its open front the door she looks at. play: the bell, the hours that run, the trees that turn. stool, lamp: what the play puts there; rope: where it
 // hangs in the tower.
 days:Object.freeze({at:{x:CLINIC.x,z:CLINIC.z},yaw:deg(0),out:deg(97),side:1,needs:'clinic',clear:7,hide:Object.freeze(['v04-bell-rope']),play:'act12-days',/* its play lets whole days go by before one's eyes */runs:true,people:{e:[1.18,.62,90],j:up(.24,-.17,205)},pose:{e:'windLinen',j:'ropeHold'},look:{e:'down',j:'e'},
  stool:Object.freeze([1.13,.62,20]),lamp:Object.freeze([-.40,-.62,35,.80]),rope:up(0,-.59),cams:{
  tower:{eye:over(.86,-3.70,2.06),aim:over(-.20,.30,1.30),drift:.01},tower2:{eye:over(.86,-3.70,2.06),aim:over(-.20,.30,1.30),drift:.01},
  door:{eye:[3.05,.10,1.22],aim:[1.02,.52,.98],drift:.02},/* she and the open front, and through it, at the far end of the village, the tower and the gate with the trees behind it */empty:{eye:[1.35,-2.15,1.24],aim:[1.87,.80,1.06],drift:.012}}}),
 // The night over the miller's child (E25/wake) and the morning after it, in the clinic, whose open front looks east: the child in the bed by the free wall, she between the two beds, a lamp on
 // the table between them; later she on the stool, and he at the wall by the opening. m: one of Baltan's pupils lies there for the miller's youngest, whom nobody has seen: his hair and the quilt.
 vigil:Object.freeze({at:{x:CLINIC.x,z:CLINIC.z},yaw:deg(0),out:deg(97),side:1,needs:'clinic',clear:7,play:'act12-vigil',people:{e:[.22,-.42,-62,.045],j:[1.98,1.02,-126,.045],m:[-.42,.33,90,.66],/* whose child he is to look after; in the night's picture she is beside it */i:[-1.55,1.95,150,.045]},pose:{e:'nightBend',j:'stand',m:'abed'},look:{e:'down',j:'e',m:'down'},
  stool:Object.freeze([1.13,.62,20]),lamp:Object.freeze([-.42,-.62,35,.80]),/* the quilts: over the child, and over somebody in the other bed who has drawn his up over his head */quilts:Object.freeze([Object.freeze([-.42,.33,90,.66]),Object.freeze([-1.12,-1.25,90,.66])]),/* where he sleeps on his feet */sleeps:Object.freeze([1.40,2.51,184,.045]),cams:{
  lamp:{eye:[-2.10,-.44,1.26],aim:[1.97,.02,1.14],drift:0},/* from over the child's head up to her face, the open front behind her */e:{eye:[-.78,.42,1.22],aim:[.20,-.40,1.33],drift:.02},
  woke:{eye:[2.05,.46,1.50],aim:[-.2,.42,1.36],drift:.02},chair:{eye:[2.34,1.42,1.06],aim:[1.03,.67,1.00],drift:.02},eface:{eye:[1.66,2.02,1.20],aim:[1.10,.74,1.14],drift:.02},
  wall:{eye:[1.62,-1.35,1.40],aim:[1.64,2.3,1.10],drift:.015},/* past her: she is out of it */knees:{eye:[2.35,.45,1.26],aim:[1.46,2.45,1.13],drift:.02}}}),
});
