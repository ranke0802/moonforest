// How each of them stands (posture.js; what is not named here is STANCE there). By the model's id. Directions are [up, ahead, out to that side], left arm first;
// makes: a clip the body has not got, made of its idle, so many seconds long; wrist: where it is, in the model's own metres [up, ahead, out], pole: where the elbow goes, palm: the way the hand's inside faces.
// Everybody has a rest of their own (user 2026-12-26). The arms were laid beside each one's own skirt, bag and tools until nothing of them stood in the body while they wait,
// listen and speak (rays outward from the middle through every second corner of forearm and hand, five moments a clip: 14 cm in Jena's skirt before).
const f=Object.freeze,arm=(arm,fore,hand)=>f({arm:f(arm),fore:f(fore),hand:f(hand)}),at=(wrist,pole,hand,palm)=>f({wrist:f(wrist),pole:f(pole),hand:f(hand),palm:f(palm)});
const says=(side,own={})=>f({clip:f(['Listening_Gesture']),side,arm:[-1,.10,.30],fore:[-.22,1,.16],hand:[-.12,1,.08],palm:[.55,-.1,-.8],beat:7,...own});
export const POSTURES=f({
 // Hands laid together before the apron.
 'moonforest-tripo-herbalist':f({feet:.12,aside:f([.3,.3,.3,.3,.6,.85]),arms:f([at([1.10,.28,.165],[-.35,-.5,1],[.02,.42,-1],[0,-1,-.45]),at([1.06,.27,.165],[-.35,-.5,1],[.02,.42,-1],[0,-1,-.45])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:0}),gesture:says(1,{clip:f(['Listening_Gesture','Talk_with_Hands_Open']),fore:[-.30,1,.18],hand:[-.26,1,.14],palm:[.6,0,-.8]})}),
 'moonforest-tripo-elder-woman':f({feet:.12,weight:-1,tip:3,lean:f([1,3,6,8,5,1]),aside:f([.3,.3,.3,.3,.6,.85]),arms:f([at([1.06,.30,.16],[-.35,-.5,1],[.02,.42,-1],[0,-1,-.45]),at([1.10,.295,.16],[-.35,-.5,1],[.02,.42,-1],[0,-1,-.45])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:0}),gesture:says(0,{clip:f(['Listening_Gesture','Talk_with_Hands_Open']),arm:[-1,.30,.20],fore:[-.42,1,-.16],hand:[-.05,1,-.1],palm:[.8,0,-.6],beat:6})}),
 // A hand on her hip.
 'moonforest-tripo-farmer':f({feet:.13,weight:-1,arms:f([at([1.01,.07,.29],[-.3,-.7,1],[-.60,.9,-.40],[0,-.3,-1]),arm([-1,-.06,.50],[-1,.40,.22],[-1,.40,.06])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([0,1])}),gesture:says(1)}),
 'moonforest-resident2-blacksmith':f({idle:'Idle_02',feet:.165,arms:f([arm([-1,-.10,.46],[-1,.52,.14],[-1,.46,.0]),arm([-1,-.02,.56],[-1,.30,.22],[-1,.30,.08])]),curl:f([26,34,20]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([1,0])}),gesture:says(0)}),
 'moonforest-tripo-youth':f({feet:.14,weight:-1,arms:f([arm([-1,-.08,.30],[-1,.44,.10],[-1,.46,-.06]),arm([-1,.0,.29],[-1,.24,.15],[-1,.28,.01])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([1,0])}),gesture:says(0,{beat:9})}),
 'moonforest-tripo-merchant':f({feet:.15,lean:f([1,5,9,12,6,1]),over:.02,tip:2.5,turn:2,gesture:null}),
 'moonforest-coachman':f({keep:f(['Idle_Stand']),feet:.135,aside:f([.15,.2,.25,.3,.3,.35]),open:f([0,0]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([.3,1]),Stand_and_Chat:.6}),makes:f({Listening_Gesture:6}),gesture:says(1,{beat:6}),arms:f([arm([-1,-.08,.30],[-1,.46,.14],[-1,.46,-.02]),arm([-1,.0,.29],[-1,.28,.16],[-1,.32,.02])])}),
 'moonforest-halian':f({feet:.135,weight:-1,arms:f([arm([-1,.0,.24],[-1,.30,.08],[-1,.34,-.06]),arm([-1,-.12,.25],[-1,.60,.06],[-1,.52,-.10])]),gesture:says(1,{clip:f(['Talk_with_Hands_Open']),beat:5}),makes:f({Talk_with_Hands_Open:5})}),
 'moonforest-village-guard':f({feet:.155,lean:f([1,2,2,1,5,9]),arms:f([arm([-1,-.10,.26],[-1,.48,.08],[-1,.46,-.08]),arm([-1,.0,.25],[-1,.28,.10],[-1,.32,-.04])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([.4,1])}),gesture:says(1)}),
 'moonforest-trainee-boy':f({tip:3.5,arms:f([arm([-1,-.08,.36],[-1,.46,.18],[-1,.46,.02]),arm([-1,.0,.29],[-1,.26,.16],[-1,.30,.02])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([1,.2])}),gesture:says(0,{beat:10})}),
 'moonforest-trainee-girl':f({tip:3.5,weight:-1,arms:f([arm([-1,.0,.30],[-1,.26,.14],[-1,.30,-.02]),arm([-1,-.08,.30],[-1,.46,.17],[-1,.44,.03])]),lift:f({Listening_Gesture:0,Talk_with_Hands_Open:f([.2,1])}),gesture:says(1,{beat:8})}),
});
