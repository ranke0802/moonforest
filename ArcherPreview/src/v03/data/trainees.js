// Baltan's pupils (0.4, user 2026-12-24: "마을에 꼬마 훈련병을 발탄이 교육하는 형태로"): two children of the village before the posts of his
// training ground, with wooden swords. Numbers and words only; v03/village-trainees.js plays them. They never fight: when the bell
// rings they are behind a door before the gate is shut, and at night and on the last evenings they are at home.
import {traineePlaces} from '../village-works.js';

const [first,second]=traineePlaces;
// near: metres from the player from which on they are there (story.js: made when he comes, gone when he is far).
const child=(id,visual,at,idle,absent)=>Object.freeze({id,name:'꼬마 훈련병',visual,map:'village',x:at.x,z:at.z,yaw:at.yaw,roam:false,near:34,idle,...(absent?{absent}:{})});
export const TRAINEES_1=Object.freeze([child('trainee-boy','trainee-boy',first,'trainee-boy-idle'),child('trainee-girl','trainee-girl',second,'trainee-girl-idle')]);
// ill: the first day of chapter 2, when he lies in the ward (chapter2.js sick-boy) and she practises alone.
export const trainees2=(absent,ill=[])=>[child('trainee-boy','trainee-boy',first,'trainee-boy-idle',[...absent,...ill]),child('trainee-girl','trainee-girl',second,'trainee-girl-idle',absent)];

// How each of them practises. cuts: of the recorded strokes (party-strokes.json); rate: a child's arm, slower than the swordsman's;
// wait: seconds in the guard between two; row: cuts before a rest; rest: seconds with the sword down, looking at Baltan.
export const DRILL=Object.freeze({
 'trainee-boy':Object.freeze({cuts:['scheitelhau','oberhau-right','scheitelhau'],rate:.80,wait:[.5,1.1],row:[4,7],rest:[4,7]}),
 'trainee-girl':Object.freeze({cuts:['oberhau-right','oberhau-left'],rate:.62,wait:[1.0,1.9],row:[3,5],rest:[5,8]}),
});
// The wooden sword: metres; grip at the origin, the point up.
export const WASTER=Object.freeze({axis:[0,1,0],edge:[1,0,0],grip:[0,0,0],size:.86,reach:.6,foot:.1});
// The door they run to when the bell rings: the house beside the ground (village-layout-base.js home-19).
export const SHELTER_DOOR=Object.freeze({x:10.95,z:14.3});
