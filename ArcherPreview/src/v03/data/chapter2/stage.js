// Where the told scenes of chapter 2 stand (party/stage-director.js). A set: at (its middle), yaw (its heading), people
// [metres to the right, metres ahead, turn from the heading in degrees], side (which side of them the camera keeps: 1
// behind the heading, -1 ahead of it), out (the way "out" looks), y (a floor above the ground), bell (a bell of scenery-items.js: what it hangs from
// and how high over the floor her hands take its rope), wait (where the warrior's
// actor stands meanwhile, when the floor is not hers to walk on), pose/look (what they start with), cams (shots of its own:
// eye and aim as [right, ahead, up] in the set's frame), play (party/stage-plays.js: what else moves in it), horse (theirs stands there, saddled: right, ahead, turn), drinks (its nose is in the water), tether (it stays there, waiting for them, when the picture comes down), stay (who of the village is not sent out of the picture), sword (where his lies when he has taken it off to sit, else at his left; swords: by his pose).
import {APOTHECARY,restPlaces} from '../../village-works.js';
import {ACT12_SETS} from './stage-act12.js';
import {ACT3_SETS} from './stage-act3.js';
import {ACT4A_SETS} from './stage-act4a.js';
import {ACT4B_SETS} from './stage-act4b.js';
import {STREAM_SETS} from './stage-stream.js';
const deg=v=>v*Math.PI/180;
const COT=restPlaces[2];
const TOWER=Object.freeze({x:8.6,z:50.1});   // village-works.js BELL_TOWER
export const STAGE_SETS=Object.freeze({
 // The first road, in the wagon. film: shots of the prologue on the same road (party/spring-film.js), the wagon still far up it. ride: metres to go when it starts, when a
 // reader has let it come too near its place, and where it is as a shot begins. She sits beside the driver, on his right, as in the
 // painting (user 2026-12-23): the bench is 1.2 m wide, its top at 1.36, the footboard at .92 (wagon-model.js). aside: the room he makes.
 ride:Object.freeze({at:{x:0,z:0},yaw:0,people:{e:[-.345,1.27,0,.955]},pose:{e:'bench'},look:{e:'driver'},film:Object.freeze(['road','faces','hand','bloom']),ride:Object.freeze({from:17.9,again:15,aside:.33,at:Object.freeze({road:33,faces:33,hand:33,bloom:33,lap:17.9,pass:16,trees:9.2,limp:1.05})})}),
 // She has healed his horse and they go on (E21, party/chapter-stage.js away): from its place the wagon moves off, both on the bench. off: how fast
 // it gets, metres a second, and how quickly.
 leave:Object.freeze({at:{x:0,z:0},yaw:0,people:{e:[-.345,1.27,0,.955]},pose:{e:'bench'},look:{e:'out'},cam:'away',ride:Object.freeze({from:0,again:0,aside:.33,off:Object.freeze({speed:1.15,rate:.75})})}),
 // A year later at the edge of the trees by the same road: she stands where the warrior's driver sees her (story.js omenSpot).
 watch:Object.freeze({at:{x:0,z:0},yaw:0,play:'act4b-wolves',/* the stack of wood right before the horse as it goes up */hide:Object.freeze(['grove-gate-wood']),people:{e:[0,0,0]},look:{e:'out'},ride:Object.freeze({from:17.9,again:12,edge:true,at:Object.freeze({over:15.5,far:10.5,near:8.3})})}),
 // Inside the gate, on the road, clear of its open leaves (the gatehouse of 2026-12-24 stands at z 55.2 and they swing in to 52: until then a
 // leaf stood between the two of them, and the next scene was filmed from inside it): the evening of the first fight. His hurt arm is the left, on the far side from the
 // camera: she kneels there (act1.js), and both faces are seen over it.
 /* out: where the sun of her first evening goes down (hung there for `dusk`: plays/sky-hung.js) */gate:Object.freeze({at:{x:-1.5,z:45.8},yaw:deg(0),out:deg(-121),side:1,/* two of the watch stood by the palisade, one like the other, right over her head in the picture of the sunset */clear:15,play:'sky-only',people:{e:[-.42,-.1,90],j:[.42,0,-90]},pose:{e:'stand',j:'lean'},look:{e:'j',j:'e'},/* his sword, off as he sits: on the side of his free hand. Beside his hurt arm, where it is laid by itself, it lay under her knees, and past his leg only the grip and the pommel were seen: a rod with a round head (main, 2026-12-30) */sword:[.42,-.62,-90],cams:{/* past him to her, nothing of him before her (until 2026-12-30 his shoulder lay over a third of her breast) */ej:{eye:[-.62,-1.50,1.25],aim:[.10,.45,.80],drift:.03},
  // The ribbon on his left arm: over her shoulder with his face, then past the arm to hers.
  ribbon:{eye:[-.92,-.46,.74],aim:[.30,.40,.62],drift:.02},ribbon2:{eye:[-.72,-.80,.86],aim:[.30,.38,.66],drift:.02},
  // Her hands on the wound: past her, both of them whole. The common one stood behind his shoulder plate here.
  hands:{eye:[-.62,-.86,1.12],aim:[.14,.30,.64],drift:.02},
  // Both of them against the low sun (c2-meet).
  /* the sun itself, in the gap between the trees over the palisade, left of the two (where the light comes from, 33 degrees farther right, it would stand behind the roof) */dusk:{eye:[3.72,1.44,1.02],aim:[-.2,.32,1.00],drift:.01,sun:Object.freeze([-88,9.8])}}}),
 gateHalian:Object.freeze({at:{x:-1.5,z:45.8},yaw:deg(180),side:1,people:{j:[1.2,.2,-70],e:[.1,.5,-60],h:[-1.3,-.2,75]},look:{e:'h',j:'h',h:'j'},cams:{/* her face as she asks Halian, from beside him; the common one stood behind her */e:{eye:[-1.19,.39,1.46],aim:[.10,.50,1.38],drift:.02},/* his boots, and Joachim's behind them; Elena stood behind his legs */boots:{eye:[-1.70,-1.50,.46],aim:[-1.00,-.05,.20],drift:.02}}}),
 // The palisade at night: before the gate, looking out.
 gateNight:Object.freeze({at:{x:-1.0,z:60.2},yaw:deg(0),out:deg(0),side:1,clear:16,people:{e:[.55,0,-70],j:[-.55,.1,70]},look:{e:'j',j:'e'},cams:{
  // Both of them in profile, neither turned away, the night before them; and from out there, both faces, the palisade behind them.
  wide:{eye:[-.10,-3.60,1.70],aim:[0,.05,1.06],drift:.03},two:{eye:[0,3.10,1.55],aim:[0,.05,1.20],drift:.03}}}),
 // The same place: she ties the ribbon on his arm, both on their feet (summer.js TYING). Where they stand and the lens are those of ward2 as she
 // ties it there (act3.js c2-water), measured on their bodies: change both or neither.
 gateTie:Object.freeze({at:{x:-1.0,z:60.2},yaw:deg(0),side:1,clear:16,people:{e:[.54,.74,184],j:[.5,.05,-85]},pose:{e:'tieStand',j:'giveArm'},look:{e:'arm',j:'e'},cam:'hands',cams:{hands:{eye:[-.86,-.24,1.48],aim:[.34,.40,1.32],drift:.03}}}),
 // In the ward: the boy on the cot at its end (village-works.js restPlaces 2), she on her knees at his right, Jena beyond its foot. breast, rise: how her hands lie on him.
 cot:Object.freeze({at:{x:COT.x,z:COT.z},yaw:COT.yaw,side:-1,needs:'ward',people:{g:[-.09,-.36,0],e:[-.75,-.32,90],n:[.66,1.15,202]},pose:{e:'tendBed',g:'abed'},look:{e:'g',n:'g'},breast:.03,rise:.064,clear:7,cams:{
  // Until 2026-12-28 Jena stood between the lens and the two of them. Now she is at the foot of it, to their side: past her the bed and who kneels there.
  // (2026-12-30: from the other side of the bed: she who speaks here showed her back, a third of the picture high.)
  wide:{eye:[1.80,-.35,1.55],aim:[.08,.35,1.04],fov:.80,drift:.02},boy:{eye:[.50,.14,1.04],aim:[-.14,-.44,.66],drift:.03},/* as high as the rule for near faces lets it stand: over him who lies before her */e:{eye:[.72,-.23,1.01],aim:[-.42,-.40,.76],drift:.02},hands:{eye:[.74,-.22,1.20],aim:[-.18,-.40,.68],drift:.02},/* She has turned from the bed, not to be seen crying: a little above her eyes, the two of them behind her. From below with her head bowed to the bed her chin lay on the collar and she had no neck (user 2026-12-29, twice) */n:{eye:[.23,2.80,1.47],aim:[.66,1.10,1.29],drift:.02}}}),
 // Late that afternoon at the apothecary's counter, the pot over its fire beside her: the water she cannot get right.
 kettle:Object.freeze({at:{x:-4.92,z:-2.36},yaw:APOTHECARY.yaw,side:1,people:{e:[-.52,0,46],n:[.50,.05,-66]},look:{e:'n',n:'e'},cams:{
  two:{eye:[-.02,2.60,1.62],aim:[.02,0,1.18],drift:.03},e:{eye:[.06,1.22,1.50],aim:[-.58,-.05,1.32],drift:.02},n:{eye:[-.46,1.30,1.56],aim:[.48,.02,1.34],drift:.02}}}),
 // The sickroom's front, a few steps before it.
 ward2:Object.freeze({at:{x:-3.2,z:-1.2},yaw:deg(180),side:1,people:{e:[-.5,0,85],j:[.5,.05,-85]},look:{e:'j',j:'e'},cams:{hands:{eye:[-.86,-.24,1.48],aim:[.34,.40,1.32],drift:.03},palms:{eye:[.74,-.74,1.64],aim:[-.10,.03,1.28],drift:.03}}}),
 // The plains, a few steps from where the road from the village comes in: they stand beside it as he speaks of the horse (E23).
 roadside:Object.freeze({at:{x:-84.2,z:-31.6},yaw:deg(63),out:deg(63),side:-1,people:{e:[.52,0,-68],j:[-.52,.08,72]},look:{e:'j',j:'e'}}),
 // Up in the bell tower: its boards are 5.82 m up, a rail on every side.
 // hide: the rope that is let down to the ground for the guards (militia-arms.js) went right through the picture, between the two (seen 2026-12-25).
 tower:Object.freeze({at:TOWER,y:5.84,hide:Object.freeze(['v04-bell-rope']),/* hangs the moon */play:'act12-moon',/* the soup, before the two as they sit */bowls:Object.freeze([Object.freeze([.07,.62,25]),Object.freeze([.24,.74,-50])]),bell:Object.freeze({node:'v03-scenery-watch-bell',at:[0,-.59,2.04],/* its rope ends at 1.11 */hands:[1.27,1.15]}),yaw:deg(0),out:deg(0),side:-1,wait:[-2.2,-2.2,0],sword:[-.12,-.62,96],/* asleep at the wall (c2-ring) his boots were on it */swords:Object.freeze({sleepWall:Object.freeze([-.88,.44,5])}),people:{e:[.32,-.08,-35],j:[-.42,.06,10]},look:{e:'j',j:'out'},
  // From outside, over the points of the palisade, the moon beside the roof (cams {moon}: plays/act12-moon.js hangs it there).
  // Every other picture up here is taken from inside or over the rails: none of them may cut the two in half.
  cams:{moonwide:{eye:[-3.55,6.1,-1.35],aim:[1.05,1.12,1.95],drift:.01,moon:Object.freeze([113,30])},jface:{eye:[-.02,.92,1.60],aim:[-.32,.04,1.54],drift:.02},/* over the rail, which is under the picture */two:{eye:[.10,2.30,2.20],aim:[0,0,.84],fov:.55,drift:.02},/* from his side: she who ties it, her face, his */hands:{eye:[-.55,2.25,2.15],aim:[-.04,.08,.84],fov:.55,drift:.02},back:{eye:[.40,-1.55,1.30],aim:[-.02,1.0,.52],drift:.02},back2:{eye:[-.35,-1.55,1.28],aim:[.05,.9,.50],drift:.02},
   // As they talk on their feet: from the air before the tower, over the rail, the village behind them; nothing stands before either (the author 2026-12-30: "컷씬 중에 물체에 가리는건 최대한 지양해줘"). moonwide is for a moment without words.
   stand:{eye:[.45,2.85,1.75],aim:[-.03,0,1.40],fov:.5,drift:.02},
   // Seated, both faces near, neither looking at the other (c2-moon "평생이면요?").
   both:{eye:[-.06,1.16,.87],aim:[-.06,.03,.76],drift:.02},
   // Seated: past her to him, his face, hers.
   eside:{eye:[1.05,.62,.98],aim:[-.02,-.02,.70],drift:.02},jsit:{eye:[.10,1.0,.98],aim:[-.42,.04,.76],drift:.02},esit:{eye:[.02,.98,.94],aim:[.32,-.06,.70],drift:.02},
   // She rings and looks down at him, who sleeps on: from over him, inside the rail: the bell, the rope, both her hands, her face, his head, the village below (tried on the author's PC by the photographer, 19:14 on 2026-12-30).
   // From where he sits, low, a beam and a post of the tower stood before the lens; from beside her, her own sleeve before her face.
   bell:{eye:[-.30,1.35,1.20],aim:[-.06,-.20,1.15],fov:.90,drift:.01}}}),
 council:Object.freeze({at:{x:.4,z:45.0},yaw:deg(180),side:1,people:{j:[.85,-.55,-14],e:[-.85,-.10,24],c:[.1,1.25,180],h:[2.45,.35,-118]},look:{e:'c',j:'c',c:'j',h:'j'},cams:{j:{eye:[.60,.80,1.62],aim:[.88,-.55,1.50]},wide:{eye:[-1.1,-4.3,2.35],aim:[.35,.2,.95],drift:.02},
  // The chief and Joachim apart from the rest, and Halian behind them, nearer than they think.
  aside:{eye:[-.55,-1.55,1.62],aim:[1.0,.55,1.36],drift:.02}}}),
 backs:Object.freeze({at:{x:-.4,z:47.6},yaw:deg(0),out:deg(0),side:1,people:{j:[.35,.9,0],h:[-.75,-.6,15]},look:{j:'h',h:'out'},/* he speaks over his shoulder: from before him, Halian behind him, both faces */cams:{wide:{eye:[-1.60,2.00,1.60],aim:[-.15,.25,1.32],drift:.03}}}),
 // The shaman's camp in the rain: Halian over the jars, the two of them behind him.
 camp:Object.freeze({at:{x:3.0,z:3.7},yaw:deg(35),out:deg(35),side:-1,people:{h:[.95,.85,-20],j:[-.62,-.35,12],e:[.15,-.62,10]},look:{e:'h',j:'h',h:'down'},reach:1.1}),
 // The last evening (road), the dart, her run to him, the torches, farewell: stage-act3.js.
 // Where he fell. Nobody stands about and watches (clear: who of the village is sent out of the picture, in metres; 4.2 unless said).
 fallen:Object.freeze({at:{x:.6,z:59.2},yaw:deg(0),side:1,sword:[.62,.95,-64],people:{j:[0,.5,90],e:[-.12,-.28,0]},pose:{e:'kneelLow',j:'lying'},look:{e:'j'},clear:40,cams:{near:{eye:[-1.75,1.9,1.05],aim:[.12,.12,.22],drift:.03},over:{eye:[-.35,2.05,.92],aim:[-.06,.05,.46],drift:.03},high:{eye:[0,-.7,3.4],aim:[0,.2,.1],drift:.03}}}),
 // He lies where he fell (fallen), between the reader and the two of them.
 // The people with the torches have come up to the gate (plays/act3-torches.js, arrived); beyond them, apart, Jeffrey (y).
 rage:Object.freeze({at:{x:-.1,z:57},yaw:deg(180),side:1,sword:[-1.32,-3.15,116],play:'act3-torches',arrived:true,people:{e:[-1.0,-.4,70],h:[1.0,.2,-80],j:[-.7,-2.7,-90],y:[-2.35,10.6,180]},pose:{j:'lying'},look:{e:'h',h:'e',y:'j'},clear:40,cams:{beyond:{eye:[.85,-2.2,1.55],aim:[-2.1,10.6,.98],fov:.30,drift:.02},e:{eye:[.26,-.80,1.47],aim:[-1.0,-.4,1.30]},wide:{eye:[-1.1,-6.0,1.35],aim:[.05,-.6,.14],drift:.02}}}),
 // Seen from right above, her face the right way up and over the words, her length away into the leaves.
 woods:Object.freeze({at:{x:2.2,z:5.4},yaw:deg(30),side:1,people:{e:[0,0,152]},pose:{e:'lyingWake'},cams:{high:{eye:[.10,-1.05,4.3],aim:[.10,-.42,0],drift:.02},high2:{eye:[-.10,-.32,1.95],aim:[-.10,.06,.1],drift:.02}}}),
 // The heart of the cave: the way in is ahead, the stone bed behind her, and he on it: it is him she stands before.
 altar:Object.freeze({at:{x:29,z:-26},needs:'cave-15-resurrection-altar',yaw:deg(0),side:-1,people:{e:[0,-1.4,0],r:[0,2.6,180],j:[0,-13.55,270,2.12]},pose:{j:'lying'},look:{e:'r'},cams:{wide:{eye:[1.3,7.1,1.92],aim:[0,.6,.92],drift:.03},him:{eye:[1.0,.75,1.58],aim:[.42,-6,1.5],drift:.03},e:{eye:[.75,-.31,1.50],aim:[0,-1.4,1.30],drift:.03},/* down to her belt, where she puts the sword away */r:{eye:[-.62,1.12,1.50],aim:[.02,2.6,1.30],fov:.64,drift:.03},stance:{eye:[-1.15,-.75,.62],aim:[.12,2.5,.92],drift:.03,hem:1.02},
  // Nearer to her as it goes on (c2-fear: until 2026-12-30 five lines were one and the same picture of her): her face, from the other side; and with her hand held out, the stone behind her.
  enear:{eye:[.47,-.50,1.47],aim:[0,-1.4,1.36],fov:.52,drift:.03},eside:{eye:[-.60,-.44,1.46],aim:[.02,-1.4,1.34],fov:.56,drift:.03},begs:{eye:[.85,.95,1.50],aim:[-.04,-1.45,1.24],fov:.50,drift:.03},
  // Her face as she looks at him on the stone, before anybody has come (the first two lines of c2-rika were said to her back).
  eface:{eye:[.42,-2.80,1.46],aim:[0,-1.4,1.36],fov:.56,drift:.03},
  // His hand on the stone (act4.js c2-fear): no change of set in the middle of the fight.
  still:{eye:[.26,-12.10,2.64],aim:[-.30,-13.16,2.19],fov:.36,drift:.02}}}),
 // The same stone in the winter before anyone comes: she and he.
 altarAlone:Object.freeze({at:{x:29,z:-26},needs:'cave-15-resurrection-altar',yaw:deg(0),side:-1,people:{e:[0,-1.4,0],j:[0,-13.55,270,2.12]},pose:{j:'lying'},look:{e:'j'},cams:{wide:{eye:[1.3,7.1,1.92],aim:[0,.6,.92],drift:.03},him:{eye:[1.0,.75,1.58],aim:[.42,-6,1.5],drift:.03},e:{eye:[.75,-.31,1.50],aim:[0,-1.4,1.30],drift:.03}}}),
 // Both of them in one picture: her on the floor, him on the slab (until 2026-12-24 the cave's camera guard had lifted the lens and she lay under
 // the caption). floor: the lens may look below a standing man's chin (witch-cave-camera.js lowSubject).
 // She falls reaching for the altar, where he lies (the slab of cave-15-resurrection-altar is 2.12 m above the floor).
 altarFall:Object.freeze({at:{x:29,z:-34.2},needs:'cave-15-resurrection-altar',floor:true,yaw:deg(180),side:-1,people:{e:[0,1.02,180],r:[1.1,-.35,-39],j:[0,5.35,90,2.12]},pose:{j:'lying'},cams:{low:{eye:[-3.3,-.75,.81],aim:[-.05,2.05,.74],fov:.74,drift:.02},
  // Her face and the hand that does not reach the step, from right above; the same nearer, as she calls (until 2026-12-30 from beside her, where the hood hid her face).
  high:{eye:[-.10,.84,1.62],aim:[.02,1.42,.15],fov:.62,drift:.02},
  // She who has watched it, from beside her pillar (where the next set has her too: stage-act4b.js laidBeside).
  vface:{eye:[-3.20,.92,1.55],aim:[-4.42,1.86,1.36],fov:.50,drift:.02},vnear:{eye:[-3.36,1.02,1.53],aim:[-4.42,1.87,1.42],fov:.46,drift:.02},
  // Vivian's suppressor to the right of the altar (suppressor.js).
  device:{eye:[-2.6,-.9,1.7],aim:[-8.7,4.4,1.55],drift:.03},
  // Tried in the game on phone and PC (2026-12-25): Rika whole with her on the floor; her face and the hand; him on the stone.
  rikaLow:{eye:[-4.0,.2,1.3],aim:[.5,.5,.5],drift:.02},/* she who speaks down to her, seen from where Elena's head lies */rikaUp:{eye:[.35,1.85,1.26],aim:[1.03,-.35,1.31],fov:.52,drift:.02},pleaLow:{eye:[-.22,1.00,1.34],aim:[-.06,1.48,.15],fov:.62,drift:.02},stoneLow:{eye:[-2.4,1.8,2.9],aim:[.1,5.35,1.95],drift:.02}}}),
 // The stone bed in the inner room: she has climbed up beside him (the Fallen Saint's body, whose skirt is the wider one).
 room:Object.freeze({at:{x:29,z:-39.52},y:8.12,needs:'cave-15-resurrection-altar',yaw:deg(180),side:1,people:{j:[0,.45,90],e:[-.06,-.37,0]},breast:.20,rise:.14,pose:{e:'kneelLow',j:'lying'},look:{e:'j'},cams:{near:{eye:[-1.75,1.9,1.05],aim:[.12,.12,.22],drift:.03},/* her profile and his face (from behind her, until 2026-12-30, her back hid him) */over:{eye:[-1.70,-1.10,1.70],aim:[.05,.25,.35],drift:.02}}}),
 // Chapter 1 closing scene (home-letter, plays/letter-night.js): upstairs in Elena's room at the inn, Rika writing by candlelight while Milona looks on from the doorway.
 // alone: plays in chapter 1 without the chapter 2 party (stage-director.js).
 // hide: the hollow exterior shell of the inn guest wing & adjoining workshop roof so their outer beams/walls never poke through the enclosed upstairs room (neighbouring houses and trees outside the window stay visible).
 letter:Object.freeze({alone:true,at:{x:-6.85,z:11.45},y:.12,yaw:Math.PI/2,side:-1,floor:true,needs:'house-02-tall-home',hide:['v03-moonlight-inn-guest-wing','home-18'],people:{i:[-.62,-1.25,110,3.06]},pose:{i:'stand'},look:{i:'play'},clear:40,play:'letter-night',cams:{
  milona:{eye:[.22,-2.76,4.16],aim:[-.08,-1.18,4.08],fov:.64,drift:.02},
  desk:{eye:[.14,-2.24,4.28],aim:[.54,-1.64,3.87],fov:.46,drift:.02},
  rika:{eye:[.82,-2.54,4.08],aim:[.46,-1.18,4.06],fov:.52,drift:.02},
  window:{eye:[1.34,-2.62,4.10],aim:[.16,-1.12,4.04],fov:.60,drift:.02},
  journal:{eye:[.76,-2.28,4.28],aim:[.72,-1.65,3.85],fov:.50,drift:.02},
 }}),
 ...ACT12_SETS,...STREAM_SETS,...ACT3_SETS,...ACT4A_SETS,...ACT4B_SETS,
});
