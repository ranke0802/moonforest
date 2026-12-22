// Each pose key pairs encounter seconds with a normalized position in that rig's
// fitted Attack clip. The club has a high wind-up and a broad forehand late in
// its clip. The cleaver crosses in front at .38 and returns across the body at .63.
// A pass has its own contact, like the warrior's thrust and follow-cut.
// line: the side the blow comes from, as the warrior sees it (attack-lines.js): lit from its first moment, and held
// against the weapon's real path by v04-foe-strikes.test.js.
// push (metres): the player is driven back this far by a landed hit (2026-12-08,
// user: goblins and the ghoul should knock the warrior back). Heavy hits knock down.
export const CHAPTER_BOSS_ATTACKS={
 // One Attack clip, the hobgoblin's motion on a smaller body: a leaping smash (contact .24), a kneel (.28-.42), up again
 // (.54), then a cut across (drawn back .66-.72, contact .79). Three patterns from it (2026-12-08, user: varied goblin
 // attacks): a plain cut, a leap from further out, and a quick pair whose second blow drives the warrior back.
 // Until 2026-12-23 every contact was at .5, where the goblin is getting up from its knee.
 'goblin-warrior':[
  {id:'goblin-cut',reach:1,facing:.5,
   poses:[[0,.64],[.34,.71],[.52,.79],[1.04,1]],
   hits:[{at:.52,power:1,push:.85,line:'high_left'}]},
  {id:'goblin-lunge',reach:1.05,startReach:1.75,facing:.6,step:{from:.16,to:.42,metres:1.1},
   poses:[[0,.06],[.2,.15],[.42,.24],[.55,.28],[.98,.30]],
   hits:[{at:.42,power:1.1,push:1.2,line:'high_right'}]},
  {id:'goblin-double',reach:1,facing:.45,
   poses:[[0,.64],[.28,.71],[.44,.79],[.52,.80],[.70,.71],[.88,.79],[1.4,1]],
   hits:[{at:.44,power:.6,push:.35,line:'high_left'},{at:.88,power:.75,push:1.05,line:'high_left'}]},
 ],
 'hobgoblin-boss':[
  {id:'club-crush',reach:1,facing:.65,
   poses:[[0,.06],[.42,.18],[.68,.19],[.88,.25],[1.13,.26],[1.76,.30]],
   hits:[{at:.88,power:1.15,heavy:true,line:'high_right'}]},
  {id:'club-sweep',reach:1.13,facing:.25,
   poses:[[0,.56],[.37,.65],[.69,.74],[.93,.82],[1.52,.94]],
   hits:[{at:.93,power:.95,push:1.1,line:'high_left'}]},
  {id:'club-double',reach:1.05,facing:.48,
   // The smash, up from the knee, and the wide swing (its first contact was at .50, the club still on his shoulder).
   poses:[[0,.06],[.42,.18],[.60,.19],[.79,.25],[.95,.30],[1.02,.42],[1.34,.69],[1.45,.71],[1.57,.80],[2.42,1]],
   hits:[{at:.79,power:.82,push:.7,line:'high_right'},{at:1.57,power:1.1,heavy:true,line:'high_left'}]},
 ],
 'ghoul-warrior':[
  {id:'cleaver-cut',reach:1,facing:.48,
   poses:[[0,0],[.29,.25],[.48,.38],[.67,.45],[1.06,.50]],
   hits:[{at:.48,power:1,push:.9,line:'high_left'}]},
  {id:'cleaver-lunge',reach:1.03,startReach:1.48,facing:.68,step:{from:.30,to:.57,metres:.72},
   poses:[[0,.04],[.29,.22],[.43,.30],[.57,.38],[.83,.44],[1.04,.55],[1.30,.63],[1.94,1]],
   hits:[{at:.57,power:.86,push:.4,line:'high_left'},{at:1.30,power:1,push:1.15,line:'high_right'}]},
  {id:'cleaver-counter',reach:1.07,facing:.52,guard:{from:.21,to:.68},
   poses:[[0,.42],[.21,.52],[.68,.55],[.82,.57],[1.02,.64],[1.70,1]],
   hits:[{at:1.02,power:1.18,heavy:true,line:'high_right'}]},
 ],
};
