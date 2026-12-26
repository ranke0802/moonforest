// How each of them stands (posture.js; what is not named here is STANCE there). By the model's id. Directions are [up, ahead, out to that side], left arm first;
// makes: a clip the body has not got, made of its idle, so many seconds long; wrist: where it is, in the model's own metres [up, ahead, out], pole: where the elbow goes, palm: the way the hand's inside faces.
// Everybody has a rest of their own (user 2026-12-26). The arms were laid beside each one's own skirt, bag and tools until nothing of them stood in the body while they wait,
// listen and speak (rays outward from the middle through every second corner of forearm and hand, five moments a clip: 14 cm in Jena's skirt before).
import {MILITIA_GRIPS} from './militia-grips.js';
const f=Object.freeze,arm=(arm,fore,hand)=>f({arm:f(arm),fore:f(fore),hand:f(hand)}),at=(wrist,pole,hand,palm)=>f({wrist:f(wrist),pole:f(pole),hand:f(hand),palm:f(palm)});
// Who speaks lifts one hand to the belt, no higher, and slowly (posture.js said), in either of the two clips they talk with; what those did with both arms is not taken (user 2026-12-26: Jena).
const BOTH=f(['Listening_Gesture','Talk_with_Hands_Open']),STILL=f({Listening_Gesture:0,Talk_with_Hands_Open:0});
// Forearm and hand go a little outward, the hand open: straight ahead with bent fingers it was a hook, seen from before (user 2026-12-26).
const OPEN=f([6,10,6]),says=(side,own={})=>f({clip:BOTH,side,arm:[-1,.08,.30],fore:[-.72,.78,.34],hand:[-.60,.78,.46],palm:[.45,.30,-.80],beat:4,...own});
// Halian's left hand round the hilt at his hip: the wrist from the joint of the hips [up, ahead, out], where the elbow goes, the hand's turn from the hand as it was made, which way the blade
// runs, and his fingers as they close on it (data/militia-grips.js). Worked out on his skin with the sword in its seat: change both or neither.
const HILT=f({side:0,wrist:f([.0399,-.0164,.2980]),pole:f([-1.29,-1.592,.03]),turn:f([.3087,.388,.6411,-.5858]),along:f([.0523,-.8649,-.4993]),fingers:MILITIA_GRIPS.halian.left.fingers});
const CORD=f({...HILT,wrist:f([.1062,.0162,.2834]),pole:f([-1.688,-1.683,-.527]),turn:f([.3293,.3702,.6089,-.6195])}); // as he stands, the elbow a little further back
// Back, neck and head as the model has them, whatever the clip does with them.
const PLAIN=f({tip:3,turn:1,lean:f([0,0,0,0,0,0]),back:.12,aside:f([.1,.1,.1,.1,.2,.3]),lift:f({...STILL,Stand_and_Chat:0,Agree_Gesture:0}),upright:f(['Casual_Walk'])});
const DOWN=f([arm([-1,-.05,.40],[-1,.30,.20],[-1,.28,.16]),arm([-1,-.03,.40],[-1,.25,.22],[-1,.23,.18])]),LIFTS=f({clip:BOTH,side:0,arm:f([-1,.08,.26]),fore:f([-.55,.90,-.02]),hand:f([-.26,.95,-.22]),palm:f([.35,.25,-.9]),beat:3});
export const POSTURES=f({
 // The three women stand as their models were made: the arms down beside the wide skirt, a gap between them and the waist, wrists straight, nothing laid on the apron (user 2026-12-26 of
 // Jena with her hands before her: "목도 이상하고 팔도 이상하고 기괴해", "원래모델 멀쩡하고 이쁜데"). Who speaks lifts one forearm to the waist for a moment, the upper arm stays by the side.
 'moonforest-tripo-herbalist':f({...PLAIN,feet:.12,arms:DOWN,gesture:LIFTS}),
 'moonforest-tripo-elder-woman':f({...PLAIN,feet:.12,weight:-1,arms:DOWN,
  // no higher than her shawl goes along with: beyond it its fringe and its tail are pulled out into points
  gesture:f({...LIFTS,arm:f([-1,.06,.30]),fore:f([-.80,.72,.10]),hand:f([-.62,.78,.06])})}),
 'moonforest-tripo-farmer':f({...PLAIN,feet:.13,weight:-1,arms:f([arm([-1,-.03,.46],[-1,.25,.30],[-1,.38,.72]),arm([-1,-.03,.46],[-1,.25,.30],[-1,.38,.72])]),gesture:f({...LIFTS,arm:f([-1,.08,.40]),fore:f([-.55,.88,.06]),hand:f([-.12,.95,.20])})}),
 'moonforest-resident2-blacksmith':f({idle:'Idle_02',feet:.165,arms:f([arm([-1,-.10,.46],[-1,.52,.14],[-1,.46,.0]),arm([-1,-.02,.56],[-1,.30,.22],[-1,.30,.08])]),curl:f([26,34,20]),lift:STILL,gesture:says(0)}),
 'moonforest-tripo-youth':f({curl:OPEN,feet:.14,weight:-1,arms:f([arm([-1,-.08,.30],[-1,.44,.10],[-1,.46,-.06]),arm([-1,.0,.29],[-1,.24,.15],[-1,.28,.01])]),lift:STILL,gesture:says(0)}),
 'moonforest-tripo-merchant':f({feet:.15,lean:f([1,5,9,12,6,1]),over:.02,tip:2.5,turn:2,gesture:null}),
 'moonforest-coachman':f({keep:f(['Idle_Stand']),feet:.135,aside:f([.15,.2,.25,.3,.3,.35]),open:f([0,0]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([.3,1]),Stand_and_Chat:.6}),makes:f({Listening_Gesture:6}),gesture:says(1,{clip:f(['Listening_Gesture']),arm:[-1,.10,.30],fore:[-.22,1,.16],hand:[-.12,1,.08]}),arms:f([arm([-1,-.08,.30],[-1,.46,.14],[-1,.46,-.02]),arm([-1,.0,.29],[-1,.28,.16],[-1,.32,.02])])}),
 'moonforest-halian':f({curl:OPEN,feet:.135,weight:-1,arms:f([arm([-1,.0,.24],[-1,.30,.08],[-1,.34,-.06]),arm([-1,-.12,.25],[-1,.60,.06],[-1,.52,-.10])]),gesture:says(1,{clip:f(['Talk_with_Hands_Open'])}),makes:f({Talk_with_Hands_Open:5,Touch_Cord:12}),clips:f(['Talk_with_Hands_Open','Touch_Cord','Stand_and_Chat']),
  // His left hand on the red cord of his sword (data/militia.js HIP): all the while he walks, so that the arm does not swing through the hilt, and now and then as he stands (cast-models.js habit).
  holds:f([f({clip:'Casual_Walk',...HILT}),f({clip:'Touch_Cord',...CORD,while:f([.3,1.3,10.3,11.6]),rub:f([.007,.45])})])}),
 'moonforest-village-guard':f({curl:OPEN,feet:.155,lean:f([1,2,2,1,5,9]),arms:f([arm([-1,-.10,.26],[-1,.48,.08],[-1,.46,-.08]),arm([-1,.0,.25],[-1,.28,.10],[-1,.32,-.04])]),lift:STILL,gesture:says(1)}),
 'moonforest-trainee-boy':f({curl:OPEN,tip:3.5,arms:f([arm([-1,-.08,.36],[-1,.46,.18],[-1,.46,.02]),arm([-1,.0,.34],[-1,.26,.20],[-1,.30,.07])]),lift:STILL,gesture:says(0)}),
 'moonforest-trainee-girl':f({curl:OPEN,tip:3.5,weight:-1,arms:f([arm([-1,.0,.34],[-1,.26,.19],[-1,.30,.04]),arm([-1,-.08,.30],[-1,.46,.17],[-1,.44,.03])]),lift:STILL,gesture:says(1)}),
});
