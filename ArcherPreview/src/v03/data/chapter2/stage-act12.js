// Where the told scenes of this act stand that used to be paintings (stage.js says what a set is).
import {BELL_TOWER,CLINIC,TOWER_FLOOR,WARD} from '../../village-works.js';
const deg=v=>v*Math.PI/180;
// A place up in the bell tower and one in the clinic, in the frame of a set that stands in the clinic with its heading at the gate (yaw 0): the two are fifty metres apart and in one set, so that the
// lens can go from one to the other without the dark between.
const up=(x,z,turn=0)=>Object.freeze([BELL_TOWER.x+x-CLINIC.x,BELL_TOWER.z+z-CLINIC.z,turn,TOWER_FLOOR+.02]),over=(x,z,y)=>Object.freeze([BELL_TOWER.x+x-CLINIC.x,BELL_TOWER.z+z-CLINIC.z,TOWER_FLOOR+y]);
export const ACT12_SETS=Object.freeze({
 // Her first morning in the ward (E22/thanks): the two guards on the feet of their cots (data/militia.js restPlaces), she before the nearer one, Jena come over from the other side.
 // Everybody sits or stands toward the open front, and the lens is out there with the daylight; the clinic's wall stands close by on Jena's side, so the near pictures of her side are taken past it.
 cots:Object.freeze({at:{x:-6.96,z:-10.1},yaw:deg(0),out:deg(8),side:-1,needs:'ward',clear:7,play:'act12-cots',people:{a:[.64,-.84,0],b:[-.64,-.84,0],e:[1.56,-.38,-68],n:[-1.70,-.46,68]},pose:{a:'cotSit',b:'cotSit'},look:{a:'e',b:'e',e:'a',n:'e'},cams:{
  // Whoever is in a picture is whole in it, or out of it (main, 2026-12-30).
  /* past the clinic's corner post, all four of them free */wide:{eye:[1.45,2.10,1.42],aim:[.21,-.56,.94],fov:.68,drift:.02},
  a:{eye:[.16,2.00,1.28],aim:[.50,-.84,1.12],drift:.02},ea:{eye:[-.20,1.70,1.36],aim:[1.10,-.60,1.16],drift:.02,fov:.56},b:{eye:[-.42,1.62,1.24],aim:[-.05,-.84,1.17],drift:.02,fov:.56},ab:{eye:[0,1.18,1.20],aim:[0,-.84,1.20],drift:.02,fov:.56},
  e:{eye:[1.16,1.38,1.46],aim:[1.56,-.38,1.34],drift:.02},e2:{eye:[.42,.86,1.42],aim:[1.54,-.38,1.32],drift:.02},n:{eye:[-.11,1.16,1.46],aim:[-1.19,-.55,1.26],drift:.02}}}),
 // The afternoon of her first day there (E22/eased): the boy sleeps in his bed (as in stage.js cot), three more in theirs, under their quilts. row: all of it from outside, she at the foot of the second bed; sun: from the back of the
 // room over the beds to where she stands in the open front, and the sun low over the palisade (sun: plays/sky-hung.js). sunlit: where it falls in.
 evening:Object.freeze({at:{x:WARD.x,z:WARD.z},yaw:deg(0),out:deg(60),side:1,needs:'ward',clear:7,play:'act12-ward',people:{e:[-.86,1.22,157,.05],g:[-1.59,-.38,0]},pose:{e:'nightBend',g:'abed'},look:{e:'down'},
  quilts:Object.freeze([Object.freeze([-.22,-.90,0,.585]),Object.freeze([.97,-.90,0,.585]),Object.freeze([2.19,-.90,0,.58])]),sunlit:Object.freeze([Object.freeze([[-2.45,1.62,.082],[2.5,1.62,.082],[1.95,.86,.082],[-3.0,.86,.082]].map(Object.freeze))]),cams:{
  row:{eye:[1.62,4.25,1.58],aim:[-.32,.35,1.00],drift:.03},sun:{eye:[-2.42,-.72,1.55],aim:[.02,1.02,1.13],drift:.02,sun:Object.freeze([66,6.5])}}}),
 // The days after (E23/excuse): he up in the tower at the bell's rope, his face to the village, behind him the road of blossoms far off (act1.js c2-coal-home: "목책에서도 보입니다. 저 멀리가 분홍색이라");
 // she on a stool in the clinic with her bandages, its open front the door she looks at. play: the bell, the hours that run, the trees that turn. stool, lamp: what the play puts there; rope: where it
 // hangs in the tower.
 days:Object.freeze({at:{x:CLINIC.x,z:CLINIC.z},yaw:deg(0),out:deg(97),side:1,needs:'clinic',clear:7,hide:Object.freeze(['v04-bell-rope']),play:'act12-days',/* its play lets whole days go by before one's eyes */runs:true,people:{e:[1.18,.62,90],j:up(.24,-.17,205)},pose:{e:'windLinen',j:'ropeHold'},look:{e:'down',j:'e'},
  stool:Object.freeze([1.13,.62,20]),lamp:Object.freeze([-.40,-.62,35,.80]),rope:up(0,-.59),cams:{
  tower:{eye:over(.86,-3.70,2.06),aim:over(-.20,.30,1.30),drift:.01},tower2:{eye:over(.86,-3.70,2.06),aim:over(-.20,.30,1.30),drift:.01},
  door:{eye:[3.05,.10,1.22],aim:[1.02,.52,.98],drift:.02},/* she and the open front, and through it, at the far end of the village, the tower and the gate with the trees behind it */empty:{eye:[1.35,-2.15,1.24],aim:[1.87,.80,1.06],drift:.012}}}),
 // Her first night there (E22/bell): on that stool with her linen as the bell sounds once for the first time; she is on her feet at once, and Jena, come in at the open front, has her sit down again.
 // Until 2026-12-30 she stood before the house through all of it, and was told to sit.
 firstBell:Object.freeze({at:{x:CLINIC.x,z:CLINIC.z},yaw:deg(0),out:deg(97),side:1,needs:'clinic',clear:7,play:'act12-days',first:true,people:{e:[1.18,.62,90],n:[2.05,-.62,-37]},pose:{e:'windLinen'},look:{e:'down',n:'e'},
  stool:Object.freeze([1.13,.62,20]),lamp:Object.freeze([-.40,-.62,35,.80]),cams:{
  wide:{eye:[3.70,1.60,1.42],aim:[1.54,0,.86],fov:.84,drift:.03},up:{eye:[2.92,.70,1.50],aim:[1.52,.60,1.42],drift:.02},n:{eye:[.95,.35,1.46],aim:[1.98,-.58,1.36],drift:.02},e:{eye:[2.42,.14,1.16],aim:[1.22,.60,1.08],drift:.02}}}),
 // The night over the miller's child (E25/wake) and the morning after it, in the clinic, whose open front looks east: the child in the bed by the free wall, she between the two beds, a lamp on
 // the table between them; later she on the stool, and he at the wall by the opening. m: one of Baltan's pupils lies there for the miller's youngest, whom nobody has seen: his hair and the quilt.
 fever:Object.freeze({at:{x:CLINIC.x,z:CLINIC.z},yaw:deg(0),out:deg(97),side:1,needs:'clinic',clear:7,play:'act12-vigil',people:{e:[.22,-.42,-62,.045],j:[1.98,1.02,-126,.045],m:[-.42,.33,90,.66],/* whose child he is to look after; in the night's picture she is beside it */i:[-1.55,1.95,150,.045]},pose:{e:'nightBend',j:'stand',m:'abed'},look:{e:'down',j:'e',m:'down'},
  stool:Object.freeze([1.13,.62,20]),lamp:Object.freeze([-.42,-.62,35,.80]),/* the quilts: over the child, and over somebody in the other bed who has drawn his up over his head */quilts:Object.freeze([Object.freeze([-.42,.33,90,.669]),Object.freeze([-1.12,-1.25,90,.66])]),/* where he sleeps on his feet */sleeps:Object.freeze([1.40,2.51,184,.045]),cams:{
  lamp:{eye:[-2.10,-.44,1.26],aim:[1.97,.02,1.14],drift:0},/* from over the child's head up to her face, the open front behind her */e:{eye:[-.78,.42,1.22],aim:[.20,-.40,1.33],drift:.02},
  woke:{eye:[2.05,.46,1.50],aim:[-.2,.42,1.36],drift:.02},chair:{eye:[2.34,1.42,1.06],aim:[1.03,.67,1.00],drift:.02},eface:{eye:[1.66,2.02,1.20],aim:[1.10,.74,1.14],drift:.02},
  wall:{eye:[1.62,-1.35,1.40],aim:[1.64,2.3,1.10],drift:.015},/* past her: she is out of it */knees:{eye:[2.35,.45,1.26],aim:[1.46,2.45,1.13],drift:.02}}}),
 // The end of that night up in the bell tower (E27/moon), where he has fought his sleep long enough (stage.js tower: the same boards). From before the two, near; and past them over the rail: the roofs of the gate, and the moon
 // over them (plays/act12-moon.js hangs it, for the land's own stands where its light comes from). They sit a little farther from the rail than in `tower`: no post grows out of a head. sword: at his right side.
 moonlit:Object.freeze({at:{x:BELL_TOWER.x,z:BELL_TOWER.z},y:TOWER_FLOOR+.02,hide:Object.freeze(['v04-bell-rope']),yaw:deg(0),out:deg(-59),side:-1,wait:[-2.2,-2.2,0],sword:[-.94,-.12,4],play:'act12-moon',people:{e:[.07,-.21,-6],j:[-.442,-.53,0]},pose:{e:'sitLean',j:'nodSit'},look:{e:'play',j:'down'},cams:{
  lean:{eye:[-.64,.70,.92],aim:[-.165,-.315,.80],drift:.02},moon:{eye:[.95,-.75,.85],aim:[.10,-.25,.90],fov:.78,drift:.02,moon:Object.freeze([-59,16.6,.10,2.2])}}}),
});
