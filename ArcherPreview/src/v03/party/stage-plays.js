// What stands, moves or shines in a told picture besides its people (user 2026-12-30: "2장에서 사이사이에 원화 들어가는거 다 빼자 … 모델 퀄리티가 충분히 올라왔기 때문에"): torches that come nearer, a broken
// emblem on the boards, a hand that stirs. A set names it (data/chapter2/stage*.js `play`), its module is fetched as the set is made ready.
//
// A module's default export is make(stage, set) → {prepare?, open, update?, look?, draw?, act?, shot?, close}:
//   stage     {api, scene, set, cam, age (seconds of the shot), people (Map role → {x,y,z,yaw,head,body,npc,rig}), spot([right,ahead,turn,up]) → {x,y,z,yaw} in the set's frame, height(x,z), sound(name), cue(cue) (what happens later in the same line, as a cue of its own: she is up)}
//   set       the set's own row: what is made in prepare() is made before the set is up (stage.set and stage.spot belong to the one that is still in the picture).
//   prepare() a promise: whatever it has to load. The picture stays dark until it is done or the time for it is over; it is asked again for nothing.
//   open()    the set is up; close() it is gone: everything made is disposed. One per time the set goes up.
//   shot(name) a new shot begins; look(name,age,eye,aim) → true when it has set the lens for this shot itself (both are Vector3 of the world).
//   update(dt) every frame before the bodies are posed; draw(dt) after them (hands and heads are where they are drawn).
//   act(name) a cue's `act`: something happens now.
//   reach(one) → {left?, right?}: where the hands of a pose with reach 'play' go (wrists, points of the world); sees(one, out) → true: where somebody whose look is 'play' looks.
// Nothing new is made in update(), draw() and look(); at most three draws and 8,000 triangles, or a word why more.
export const STAGE_PLAYS=(import.meta.env?.DEV||/[?&]qa\b/.test(globalThis.location?.search??'')?x=>x:Object.freeze)({
 'act4a-cave':()=>import('./plays/act4a-cave.js'),
 'act4a-woods':()=>import('./plays/act4a-woods.js'),
 'act4a-door':()=>import('./plays/act4a-door.js'),
 'act12-cots':()=>import('./plays/act12-cots.js'),
 'stream-along':()=>import('./plays/stream-along.js'),
 'act12-days':()=>import('./plays/act12-days.js'),
 'act12-vigil':()=>import('./plays/act12-vigil.js'),
 'act12-moon':()=>import('./plays/act12-moon.js'),
 'sky-only':()=>import('./plays/sky-only.js'),
 'act12-ward':()=>import('./plays/act12-ward.js'),
 'act3-hands':()=>import('./plays/act3-hands.js'),
 'act4b-hall':()=>import('./plays/act4b-hall.js'),'act4b-road':()=>import('./plays/act4b-road.js'),'act4b-wolves':()=>import('./plays/act4b-wolves.js'),
 'act4b-held':()=>import('./plays/act4b-held.js'),'act4b-vigil':()=>import('./plays/act4b-vigil.js'),'act4b-hand':()=>import('./plays/act4b-hand.js'),
 'act3-reach':()=>import('./plays/act3-reach.js'),
 'act3-dart':()=>import('./plays/act3-dart.js'),
 'act3-torches':()=>import('./plays/act3-torches.js'),
 'act3-farewell':()=>import('./plays/act3-farewell.js'),
 'act3-eve':()=>import('./plays/act3-eve.js'),
 'act3-forge':()=>import('./plays/act3-forge.js'),
 'letter-night':()=>import('./plays/letter-night.js'),
});
