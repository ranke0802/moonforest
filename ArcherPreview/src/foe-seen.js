// Whether a foe is there to be seen: one rule for whom the player's side may aim at, walk to and hurt.
//
// User 2026-12-29, at the edge of the forest: "허공에 스킬을 타격함. 모델이 안나오는거 같음". Two goblins of a camp had been put away for the story
// (v03/party/chapter-stage.js, HUSH): not drawn, not moving, but alive on the ground they stood on, and every choice of a target took them.
//
// - putAway: held by the story and not drawn at all. It stands in nobody's way, has no bar and is in no fight.
// - drawn: nothing keeps it out of the picture (a told scene, the fog of the cave, the far end of the view). A foe behind the camera is drawn.
// - canStrike: alive, on the field and drawn. Every target choice and every blow of the player's side asks this.
// No allocation. A stand-in without the engine's own fields counts as drawn.
export const putAway=foe=>!!foe?.storyHold&&foe.actor?.isEnabled?.(false)===false;
export const drawn=foe=>foe.renderVisible!==false&&foe.fogVisible!==false&&foe.actor?.isEnabled?.(false)!==false;
export const canStrike=foe=>!!foe&&!!foe.active&&!foe.corpseGone&&foe.brain?.hp>0&&!!foe.actor&&drawn(foe);

// The two ways the story puts a foe away (chapter-stage.js): STILL while a picture is told, GONE for as long as the chapter wants the place empty.
// Called by BossBattle as the foe's own method. told: the lessons of chapter 1 leave it alone (story-coach-drill.js). away: its body is somebody
// else's again once it is summoned anew (boss-encounter.js); without that a pooled beast came back alive and unseen.
export const STILL=Object.assign(function(){},{told:true,away:true});
export const GONE=Object.assign(function(){this?.actor?.setEnabled?.(false);},{told:true,away:true});
