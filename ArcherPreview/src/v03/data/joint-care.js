// What joint-care.js has to know of each body. holds: whose hands have something in them, so that they stay exactly as the clip has them (true: in every
// clip). hinge: where the elbows fold to in the bind pose [left, right] (learned from her sword arm; her shield arm's own clips do not agree). clips: the ones the game plays (nobody waits for the others). turn: how far a free hand may be turned from the elbow's hinge, degrees, where it is
// less than a wrist's 76: on some of the villagers the flesh of the forearm lies beside the bone it hangs on (5 cm on Jeffrey, the innkeeper and the
// grandmother, 13 cm on the herbalist, measured by joints/axis.mjs), and a turn about the bone carries it off sideways.
const REST=['Idle_Stand','Casual_Walk'],TALK=[...REST,'Listening_Gesture','Talk_with_Hands_Open'],ALL=[...TALK,'Stand_and_Chat','Agree_Gesture','Big_Wave_Hello'],list=rows=>Object.freeze(rows);
export const CARE_FOR=Object.freeze({
 // Rika: her shield is on the left hand and strapped to the forearm, her sword in the right hand.
 'warrior-v3':Object.freeze({hinge:Object.freeze([[0,.121,.993],[0,.121,.993]]),holds:Object.freeze({Left:'strapped',Right:true}),
  // How far the shield arm gives way where the board stood in the thigh (12 cm in the roll, 5 in the low cut that begins from the idle) or in her side: [second, degrees about the chest's axes] (joints/aside.mjs).
  aside:Object.freeze({Idle_02:Object.freeze({Left:list([[0,9.5,0,0],[1,9.5,0,0]])}),Dodge_Roll:Object.freeze({Left:list([[0,6,0,0],[.15,10.5,0,0],[.3,9,0,0],[.45,4.5,0,0],[.6,1.5,0,0],[.75,0,0,0],[.9,-3,0,0],[1.05,-6,0,0],[1.2,-3,0,0],[1.35,-1.5,0,0],[1.5,0,0,0]])}),
   Thrust_Slash:Object.freeze({Left:list([[1.95,0,0,0],[2.1,1.5,0,0],[2.25,3,0,0],[2.4,3,0,0],[2.55,1.5,0,0],[2.7,0,0,0]])}),Run_03:Object.freeze({Left:list([[.1,0,0,0],[.2,0,1.5,0],[.3,0,1.5,0],[.4,0,0,0]])})})}),
 // Vivian's hands lie on her hips.
 'moonforest-vivian':Object.freeze({holds:Object.freeze({Left:list(['Hand_on_Hip_Gesture']),Right:list(['Hand_on_Hip_Gesture'])})}),
 'moonforest-apprentice-elena':Object.freeze({clips:list([...REST,'Running','mage_soell_cast','mage_soell_cast_3','mage_soell_cast_6','Pull_Radish','falling_down'])}),
 // (his own file calls the way he stands Listening_Gesture; it is renamed when he is loaded)
 'moonforest-joachim':Object.freeze({clips:list([...REST,'Listening_Gesture','Running','falling_down'])}),
 // Her arms have joints of their own that share a turn out (arm-anatomy.js).
 'moonforest-fallen-elena':Object.freeze({clips:list([])}),
 'moonforest-halian':Object.freeze({clips:list(REST)}),
 'moonforest-tripo-merchant':Object.freeze({clips:list(REST),turn:55}),
 'moonforest-resident2-blacksmith':Object.freeze({clips:list(['Idle_02','Casual_Walk','Stand_and_Chat','Listening_Gesture','Talk_with_Hands_Open'])}),
 'moonforest-tripo-herbalist':Object.freeze({clips:list(TALK),turn:24}),
 'moonforest-tripo-elder-woman':Object.freeze({clips:list(TALK),turn:48}),
 'moonforest-tripo-farmer':Object.freeze({clips:list(TALK),turn:52}),
 'moonforest-tripo-youth':Object.freeze({clips:list(ALL),turn:56}),
 'moonforest-village-guard':Object.freeze({clips:list(TALK)}),
 'moonforest-trainee-boy':Object.freeze({clips:list(ALL)}),
 'moonforest-trainee-girl':Object.freeze({clips:list(ALL)}),
});
