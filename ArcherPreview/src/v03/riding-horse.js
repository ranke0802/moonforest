import { createWagonHorse } from './wagon-horse.js';
import { horseRate, HORSE_WALK_MAX } from './horse-gait.js';
import { planHorseApproach, planHorseCall, planHorseDeparture, findHorseDismount, startHorseTravel } from './riding-horse-path.js';
import { createRidingWardrobe, RIDING_STATS } from './riding-wardrobe.js';
import { createRidingAudio } from './riding-audio.js';
import { createRiderTransferPose } from './riding-transfer-pose.js';
import { createBonePose } from './bone-pose.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ridingLabels } from './riding-locale.js';
import { createRidingControls } from './riding-controls.js';
import { createRidingSaddle, placeRidingSaddle, SADDLE_PAD_HEIGHT } from './riding-saddle.js';
import { createRidingReins } from './riding-reins.js';
import { createRiderContact } from './riding-seat-contact.js';
import { createRidingGallopTrail } from './riding-gallop-trail.js';
import { createRidingRam } from './riding-charge.js';
import { createRidingChargeFx } from './riding-charge-fx.js';
import { createPreparedEffectLease } from '../prepared-effect-lifetime.js';
import { cameraRenderPass } from '../render-variant-state.js';
import { createBossPreparation } from '../boss-preparation.js';
import { prepareModelShaders } from '../boss-shader-warmup.js';

function keepRenderedMountPrograms(saddle,horseRoot){
  const scene=saddle.getScene();
  if(scene.isDisposed||scene.getEngine().isDisposed)return;
  const pass=cameraRenderPass(scene),lease=createPreparedEffectLease();
  const body=horseRoot.getChildMeshes(false,mesh=>mesh.name==='wagon_horse')[0];
  for(const mesh of [saddle,body]){
    if(!mesh||!scene.isActiveMesh(mesh)||mesh._internalMeshDataInfo._effectiveMaterial!==mesh.material)continue;
    // Read the last main-camera draw. A readiness query here would start work
    // for a mount that was cancelled before its first visible frame.
    for(const sub of mesh.subMeshes){
      const wrapper=sub._getDrawWrapper(pass,false);
      if(wrapper?._wasPreviouslyReady)lease.retain(mesh,wrapper.effect);
    }
  }
  lease.commit({keep:true});
}

const OWNED = 'v03:stable:horse';
// Pre-decode the riding HUD strips once the riding module loads so lazy CSS
// background fetches never fail silently on mobile or drop after a GPU reset.
const RIDE_SPRITE_URLS = Object.freeze({
  toggle: new URL('./art/menu-press-ride-1x4.webp', import.meta.url).href,
  combat: new URL('./art/combat-press-ride-2x4.webp', import.meta.url).href,
});
function warmRideSpriteArt(doc, onBlob) {
  const Img = doc?.defaultView?.Image;
  if (typeof Img !== 'function') return;
  for (const [kind, url] of Object.entries(RIDE_SPRITE_URLS)) {
    const img = new Img();
    img.decoding = 'async';
    img.onload = () => { img.decode?.().catch(() => {}); };
    img.onerror = () => {
      if (typeof globalThis.fetch !== 'function' || typeof URL?.createObjectURL !== 'function') return;
      void globalThis.fetch(url, { cache: 'reload' }).then(r => (r.ok ? r.blob() : null)).then(blob => {
        if (!blob) return;
        const objectUrl = URL.createObjectURL(blob);
        onBlob(kind, objectUrl);
        const retry = new Img();
        retry.src = objectUrl;
        retry.decode?.().catch(() => {});
      }).catch(() => {});
    };
    img.src = url;
  }
}
// The first mount teaches the controls once per record (2026-11-30, user: every mount repeated it,
// joined in one line). Later mounts and every dismount say nothing: the screen shows them.
const TAUGHT = 'v03:stable:taught';
// The lesson in lines: "Mounted." then the two controls, broken at the first clause break.
// One line (2026-12-08, user: the three-line mount notice cluttered the screen; just say you mounted).
// The run and charge controls are on the dodge and attack buttons while riding.
export const ridingLesson=words=>words.mounted;
const OUTDOORS = new Set(['village', 'great-plains', 'monster-forest']);
const {gallopSeconds:GALLOP_SECONDS,gallopSpeed:GALLOP_SPEED,speedMultiplier,runMultiplier:RUN_MULTIPLIER,gallopOverRun:GALLOP_OVER_RUN}=RIDING_STATS;
// Mounted run (2026-11-27): the held run input eases in/out over this time.
const RUN_EASE_SECONDS=.25;
const RAM_MAX=4;
const MOUNT_SECONDS = 1.45, DISMOUNT_SECONDS = 1.30;
const FALL_SECONDS = 52/30, FALL_FADE_SECONDS = 1;
// 2026-12-08 (user): the charge waits 15 s; a hit throws the rider and the horse lies where it fell until
// the fight is over (Horse_Down, the opening's fallen horse), then gets up (Horse_GetUp) when called and the
// rider is back on.
export const CHARGE_COOLDOWN=15;
const GETUP_SECONDS=2.6, DOWNED_REACH=4, COMBAT_CHECK=.5, COMBAT_TAUGHT='v03-riding-combat-taught';
const clockSeconds=()=>(globalThis.performance?.now?.()??Date.now())/1000;
const WHISTLE_ARM = [
  ['mixamorig:RightArm', 'mixamorig:RightForeArm', [-.62,.72,-.20]],
  ['mixamorig:RightForeArm','mixamorig:RightHand',[.86,-.32,.41]]
];
const REINS = [
  {twist:'mixamorig:Hips', a:'mixamorig:RightUpLeg', b:'mixamorig:LeftUpLeg'},
  ['mixamorig:Spine', 'mixamorig:Spine1', [1,.08,0]],
  ['mixamorig:Spine1', 'mixamorig:Spine2', [1,.1,0]]
];
for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
  const limb = name => 'mixamorig:' + side + name;
  REINS.push(
    [limb('UpLeg'), limb('Leg'), [-.88, .42, .77 * sign]],
    [limb('Leg'), limb('Foot'), [-1, -.12, .38 * sign]],
    [limb('Foot'), limb('ToeBase'), [-.24, 1, .03 * sign]],
    [limb('Arm'), limb('ForeArm'), [-.82, .45, .16 * sign]],
    [limb('ForeArm'), limb('Hand'), [.14, 1, -.25 * sign]]
  );
}
for(const [strand,spread] of [['L',.12],['C',0],['R',-.12]]){
  const bone = n => 'DEF-Cape.0'+n+'.'+strand;
  REINS.push([bone(1),bone(2),[-.89,-.46,spread]], [bone(2),bone(3),[-.43,-.90,spread]],
    [bone(3),bone(4),[-.15,-1,spread]]);
}

// Hair soaked by rain is darker: the coat's own colour, up to 45 % down (0..1: how hard it rains).
export function wetCoat(coat,rain){
  if(!/^#[0-9a-f]{6}$/i.test(coat??'')||!(rain>0))return coat;
  const keep=1-.45*Math.min(1,rain);return '#'+[1,3,5].map(i=>Math.round(parseInt(coat.slice(i,i+2),16)*keep).toString(16).padStart(2,'0')).join('');
}
export function createRidingHorse({ world, root, storage, player, ridingAllowed, riderAlive=()=>true, tell, guide=tell, forwardYaw, diagnostics, audio, makeHorse = createWagonHorse, pose = createBonePose,
  // Who gets on besides the warrior, or in her place (0.4, party/party-mount.js): its steps are asked for here. Null: she alone.
  partner=()=>null,
  battle=()=>null, canRam=()=>true, random=Math.random, makeChargeFx=createRidingChargeFx, now:clock=clockSeconds, scabbard=()=>world?.warriorScabbard??null,
  enabled = new URLSearchParams(globalThis.location?.search).get('riding') !== '0' }) {
  // A URL-only comparison: no horse load, listeners or reads/writes to the player's save.
  if(!enabled){
    const noop=()=>{};
    return {owned:false,root:null,crew:null,offer:()=>false,grant:noop,withhold:noop,keep:noop,reload:noop,leave:noop,beginTravel:noop,finishTravel:noop,updateAvailability:noop,afterMove:noop,active:false,phase:'on-foot',
      inspect:()=>({state:'disabled',mounts:0,gait:null}),dispose:noop};
  }
  const doc = root.ownerDocument;
  const controls = createRidingControls(root, toggle);
  const spriteBlobs = new Map();
  let spriteFallbackStyle = null, disposed = false;
  const applySpriteFallback = (kind, objectUrl) => {
    if (disposed) { URL.revokeObjectURL(objectUrl); return; }
    const prev = spriteBlobs.get(kind);
    if (prev) URL.revokeObjectURL(prev);
    spriteBlobs.set(kind, objectUrl);
    if (!spriteFallbackStyle && doc?.head) {
      spriteFallbackStyle = doc.createElement('style');
      spriteFallbackStyle.dataset.v03RideFallback = '1';
      doc.head.append(spriteFallbackStyle);
    }
    if (spriteFallbackStyle) {
      const toggleUrl = spriteBlobs.get('toggle');
      const combatUrl = spriteBlobs.get('combat');
      spriteFallbackStyle.textContent =
        (toggleUrl ? `#app[data-raster-hud] .top-actions .v03-ride-toggle>.hud-v1-ride{background-image:url("${toggleUrl}");}\n` : '') +
        (combatUrl ? `#app[data-v03-riding=mounted] :is(#attack-button,#guard-button)>.hud-v1-sprite{background-image:url("${combatUrl}");}\n` : '');
    }
  };
  warmRideSpriteArt(doc, applySpriteFallback);
  const spriteEngine = world?.scene?.getEngine?.();
  const spriteRestoreObserver = spriteEngine?.onContextRestoredObservable?.add(() => {
    if (!disposed) warmRideSpriteArt(doc, applySpriteFallback);
  }) ?? null;
  const sounds=audio?createRidingAudio(audio):null;
  let owned = false, horse = null, active = false, generation = 0, rig = null, lift = null, rider = null;
  const wardrobe=createRidingWardrobe({world,storage,owned:()=>owned,fieldHorse:()=>horse,canBorrow:()=>active&&!travellingTo,makeHorse});
  let hiddenArms = [], clip = '', available = false, mountMap = '', poseObserver = null, saddle = null;
  const contact = new Vector3(), correction = new Vector3(), local = new Vector3(), inverse = new Matrix();
  let labels = ridingLabels(doc), riderContact = null;
  let seatedBones=[],updateReins=null;
  let checkedMap=null, nextOfferCheck=0, mounts=0;
  let travellingTo=null, parked=false;
  let phase='on-foot', travel=null, standing=null, transfer=null, transferTime=0, preMountSheathing=false, callSoundPlayed=false;
  let crew=null;const focus=new Vector3();
  // Where it waits for them, or null: {actor, x, z, yaw, reins}. far: metres they may go before it leaves.
  // They are done and walk on, or stay about: it goes its own way (user 2026-12-29: "그렇게 내린 말은 안사라짐"; until then it stood within 13 m for as long as they liked).
  // kept: the story has it wait (keep): not so soon.
  let stays=null,stood=0;const WAIT_FAR=6.5,WAIT_LONG=14,KEPT_FAR=55;
  let whistleRig=null, whistleTime=0, route=null, departRoute=null, savedPrograms=false, turning=null;
  const transferring=()=>phase==='mounting'||phase==='dismounting';
  const locksRider=()=>phase==='approaching'||transferring();
  let gallopRemaining=0, gallopStrength=0, trail=null, chargeFx=null;
  // Run: the held run input (dodge button / Shift in 0.3), a sustained faster gait with
  // no charge effects or contact. Charge: the attack input only (2026-11-27).
  let runHeld=false, runStrength=0, launchPending=false, endPending=false, rams=0;
  // stayDown: the fall that keeps the horse lying (a hit), not the fade of a capture. downedAt: where it lies.
  let chargeUntil=0, waitSaidAt=-9, stayDown=false, downedYaw=0, combatCheck=0;
  const downedAt={x:0,y:0,z:0};
  const inCombat=()=>(battle?.()?.combatCount??0)>0;
  const ram=createRidingRam({random});
  const struckAt=Array.from({length:RAM_MAX},()=>({x:0,z:0,boss:false}));
  function stopGallop() {
    gallopRemaining=0;
    gallopStrength=0;launchPending=false;endPending=false;
    trail?.update(0,0);chargeFx?.reset();
  }
  function startGallop() {
    if (!active || travellingTo || !available || !ridingAllowed()) return false;
    if (!gallopRemaining) {
      const now=clock();
      if(now<chargeUntil){if(now-waitSaidAt>1.5){waitSaidAt=now;tell(labels.chargeWait.replace('{s}',String(Math.ceil(chargeUntil-now))));}return false;}
      chargeUntil=now+CHARGE_COOLDOWN;
      gallopRemaining=GALLOP_SECONDS;ram.begin();launchPending=true;endPending=false;try{audio?.play?.('v03_ride_gallop_start');}catch{/* sound is optional */}}
    return true;
  }
  function setRunHeld(held) {
    runHeld=!!held&&active&&!travellingTo;
    return runHeld;
  }
  function steerGallop(movement,cameraYaw,dt) {
    if (!gallopRemaining) return;
    gallopRemaining=Math.max(0,gallopRemaining-dt);
    if(!gallopRemaining)endPending=true;
    gallopStrength=Math.min(1,(GALLOP_SECONDS-gallopRemaining)/.22,gallopRemaining/.30);
    if (gallopRemaining && Math.hypot(movement.x,movement.y)<.08) {
      // Project the horse's forward direction onto the active camera's controls.
      const angle=rider.rotation.y-forwardYaw()+cameraYaw;
      movement.x=-Math.cos(angle);
      movement.y=-Math.sin(angle);
    }
  }
  function travelSpeed(base) {
    if(base<=0)return 0;
    const usual=base*speedMultiplier,running=usual*(1+(RUN_MULTIPLIER-1)*runStrength);
    // The charge always outruns the full run, also at raised movement-speed settings.
    const charge=Math.max(GALLOP_SPEED,usual*RUN_MULTIPLIER*GALLOP_OVER_RUN);
    return running+gallopStrength*Math.max(0,charge-running);
  }
  const chargeRatio = () => (phase === 'mounted' && active && !travellingTo ? Math.min(1, Math.max(0, (chargeUntil - clock()) / CHARGE_COOLDOWN)) : 0);
  const display = () => {
    labels = ridingLabels(doc);
    controls.show(travellingTo ? 'on-foot' : phase, owned && available && !travellingTo && (!withheld || active), labels);
    controls.setCooldown?.(chargeRatio());
  };
  // The unseen warrior stands where the one who is played stands; while the seat is drawn from her pose, in the horse's line.
  function carry(actor,ownYaw){
    const at=crew.played;actor.position.x=at.x;actor.position.z=at.z;actor.position.y=world.terrain.heightAt(at.x,at.z);
    actor.rotation.y=(ownYaw?at.yaw:crew.heading)+forwardYaw();
  }
  function leaveCrew(){
    if(!crew)return;const actor=player(),stayed=!!actor&&!crew.strayed(actor);crew.end();if(stayed)carry(actor,true);crew=null;
  }
  function leave(keepPrograms=true) {
    sounds?.stop();wardrobe.closePreview();
    leaveCrew();
    ++generation;travellingTo=null;parked=false;
    if(keepPrograms&&active&&saddle&&!savedPrograms)keepRenderedMountPrograms(saddle,horse.root);
    stopGallop();runHeld=false;runStrength=0;
    trail?.dispose();trail=null;chargeFx?.dispose();chargeFx=null;
    checkedMap=null;stays=null;lands(false);
    if(poseObserver)world.scene.onBeforeRenderObservable.remove(poseObserver);
    poseObserver=null;
    transfer?.reset();
    phase='on-foot';transfer=null;transferTime=0;preMountSheathing=false;callSoundPlayed=false;scabbard()?.clearPreMount?.();whistleRig=null;travel=null;route=null;departRoute=null;standing=null;savedPrograms=false;turning=null;
    if (lift && !lift.isDisposed()) {lift.position.set(0,0,0);lift.rotation.z=0;}
    for (const mesh of hiddenArms) if (!mesh.isDisposed()) mesh.setEnabled(true);
    hiddenArms = []; seatedBones=[]; rig = lift = rider = riderContact = null;updateReins=null;
    const old = horse; horse = null; saddle = null; active = false; clip = '';
    old?.dispose(); display();
  }
  // The horse alone, saddled, standing where a told scene has it (party/stage-director.js): no rider, no call, gone with the picture.
  let still=null;const stillAt=new Vector3(),stillInverse=new Matrix();
  function unstand(){const one=still;still=null;one?.horse.dispose();}
  function stand(at){
    unstand();if(!owned||disposed||!at)return;if(phase!=='on-foot')leave();
    const one=still={horse:makeHorse({scene:world.scene,shadows:world.shadows,wagon:{x:at.x,z:at.z,yaw:at.yaw,exact:true},heightAt:(x,z)=>world.terrain.heightAt(x,z),mounted:true,initialOpacity:1})};
    void Promise.resolve(one.horse.ready).then(ready=>{
      if(!ready||still!==one)return;one.horse.setCoat?.(wetCoat(wardrobe.coat,world.scene.metadata?.v03Remaster?.rainIntensity??0));if(!one.horse.root)return;
      // It has no face to be read by: all of the hour and the rain on its coat, or a red one glows under a dark sky (character-air.js).
      for(const mesh of one.horse.root.getChildMeshes(false))mesh.metadata={...mesh.metadata,scenery:true};
      const seat=createRidingSaddle(one.horse.root);placeRidingSaddle(one.horse,seat,stillAt,stillInverse);
      const chest=one.horse.root.getChildTransformNodes(false,node=>node.name==='chest')[0];if(chest){chest.computeWorldMatrix(true);seat.computeWorldMatrix(true);seat.setParent(chest);}
      one.at={x:at.x,z:at.z,yaw:at.yaw};one.seat=seat;one.horse.graze?.(at.drinks===true);if(one.kept)hitch(one);
    }).catch(error=>console.warn('[MoonForest 0.4] standing horse unavailable',error));
  }
  // The horse of a told picture does not go with it (chapter 2, by the stream: they wade over, it stands on the near bank with its nose in the water): from now on it waits for them as one does that they
  // have got off (stays), however long, until they get on (board), go out of sight of it or somebody strikes at them. at: put one there (a record that is opened in the middle of it).
  function keep(at=null){
    if(at){if(phase!=='on-foot')return;stand(at);}
    const one=still;if(!one)return;one.kept=true;if(one.seat)hitch(one);
  }
  function hitch(one){
    const actor=player();if(still!==one)return;if(!actor||phase!=='on-foot'||travellingTo||!partner()){unstand();return;}
    still=null;++generation;horse=one.horse;saddle=one.seat;saddle.setParent(horse.root);mountMap=world.mapId;clip='Horse_Idle';available=true;
    updateReins=createRidingReins(horse.root,actor,saddle.material);trail=createRidingGallopTrail(horse.root);if(world.scene)chargeFx=makeChargeFx({scene:world.scene,camera:()=>world.camera??world.scene.activeCamera,root});
    if(world.scene&&!poseObserver)poseObserver=world.scene.onBeforeRenderObservable.add(drawMountedPose);
    departRoute=planHorseDeparture(world,one.at,one.at.yaw)??{stationary:true,start:{x:one.at.x,z:one.at.z},heading:one.at.yaw};
    stays={actor,...one.at,reins:updateReins,kept:true};updateReins=null;stood=0;phase='waiting';display();
  }
  function reload() {
    leave();
    wardrobe.reload();
    try { owned = storage.getItem(OWNED) === '1'; } catch { owned = false; }
    display();
  }
  function offer() {
    if (!owned) {
      try { storage.setItem(OWNED, '1'); } catch { tell(ridingLabels(doc).saveError); return false; }
      owned = true;
      tell(ridingLabels(doc).acquired);
    } else tell(ridingLabels(doc).ready);
    display();
    return true;
  }
  // A chapter whose people came on a horse (data/chapter-kits.js): theirs from the start, without the stable's words.
  function grant(){if(owned)return;try{storage.setItem(OWNED,'1');}catch{return;}owned=true;display();}
  // The story has no horse for them yet (data/chapter2.js HORSE): the button and the key are away until it does. Whoever sits on one stays up.
  let withheld=false;
  function withhold(on){on=!!on;if(on===withheld)return;withheld=on;display();}
  function teach(){
    let taught=false;try{taught=storage.getItem(TAUGHT)==='1';}catch{/* say it */}
    if(taught)return;
    try{storage.setItem(TAUGHT,'1');}catch{/* shown this time; may show again */}
    guide(ridingLesson(labels));
  }
  // wait: the horse stays where they get off until they are back or go away (chapter 2's two only: party-mount.js board). Returns whether they get off.
  function dismount({wait=false}={}) {
    if (travellingTo || phase!=='mounted' || !riderAlive() || !ridingAllowed()) return false;
    const heading=rider.rotation.y-forwardYaw();
    crew=partner()??null;
    const down=crew?.leaveSaddle(world,rider.position,heading);
    const landing=crew?down?.landing:findHorseDismount(world,rider.position,heading);
    if(!landing){crew=null;guide(labels.space);return false;}
    departRoute=crew?down.route:planHorseDeparture(world,rider.position,heading);
    if(!departRoute){guide(labels.space);return false;}
    stays=wait===true&&!!crew?{actor:rider,x:rider.position.x,z:rider.position.z,yaw:heading,reins:updateReins}:null;
    standing=landing;transferTime=DISMOUNT_SECONDS;phase='dismounting';active=false;
    // Retain the opaque draw before the rider leaves and the horse fades.
    if(saddle){keepRenderedMountPrograms(saddle,horse.root);savedPrograms=true;}
    sounds?.run(0);
    stopGallop();horse.play('Horse_Idle');clip='Horse_Idle';horse.speed(1);
    display();
    return true;
  }
  // Off the horse, for something that is done on foot (story.js: a herb, a chest). Resolves with whether whoever is played stands on the ground.
  let landed=null;
  function getDown(options){
    if(!horse||phase==='on-foot'||phase==='waiting'||phase==='departing')return Promise.resolve(true);
    if(phase!=='dismounting'&&!dismount(options))return Promise.resolve(false);
    return new Promise(resolve=>{const before=landed;landed=on=>{before?.(on);resolve(on);};});
  }
  function lands(on){const done=landed;landed=null;done?.(on);}
  // It has stood there long enough, or somebody strikes at them: it goes its way.
  function sendOff(){
    if(phase!=='waiting')return;stays=null;horse.graze?.(false);phase='departing';travel=startHorseTravel(horse,departRoute,{departing:true,saddle});
    clip=departRoute.stationary?'Horse_Idle':'Horse_Gallop';display();
  }
  // Back on the horse that waits: they walk to it, nobody whistles.
  function board(){
    if(!ridingAllowed()||withheld)return;const actor=player(),one=stays;crew=partner()??null;
    if(!crew||actor!==one.actor||!crew.board(world,actor,actor.rotation.y-forwardYaw(),one,one.yaw)){crew=null;stays=null;leave();void mount(false);return;}
    stays=null;horse.graze?.(false);++generation;world.firstPerson?.exit();rider=actor;
    if(!seat(actor)){leave();tell(ridingLabels(doc).poseError);return;}
    updateReins=one.reins;horse.root?.getChildMeshes?.(false,m=>m.name==='v03-riding-reins')[0]?.setEnabled(true);hideEquipment(actor);
    route={end:{x:one.x,z:one.z},points:[]};whistleTime=1;callSoundPlayed=true;preMountSheathing=false;standing=null;savedPrograms=false;
    travel={speed:0,progress:1,update:()=>true};phase='approaching';clip='Horse_Idle';display();
  }
  // The rider's own part in the saddle: the pose, where the pelvis is, the bones the horse carries.
  function seat(actor){
    lift=actor.metadata?.saddleOffset;if(!lift)return false;
    rig=pose(actor,REINS,{reuseHierarchy:true});if(!rig.ready||!rig.hips)return false;
    riderContact=createRiderContact(actor);
    // The ground gait twists the pelvis and ankles differently on each
    // stride. The horse carries the pelvis; the rider balances with the torso.
    const body=actor.getChildMeshes(false).find(mesh=>mesh.name==='Warrior_Body_primitive0');
    for(const bone of body?.skeleton?.bones??[]){
      if(!/^mixamorig:(Hips|(Right|Left)(UpLeg|Leg|Foot))$/.test(bone.name))continue;
      const node=bone.getTransformNode(), rotation=node?.rotationQuaternion?.clone();
      if(rotation){bone.getRestMatrix().decompose(undefined,rotation);seatedBones.push({node,rotation});}
    }
    return true;
  }
  // Hit in the saddle: the horse goes down with the rider (who is knocked down, boss-encounter.js hitPlayer)
  // and stays down until the fight is over. Hit while getting on or off: the horse goes, as before.
  function playerDamaged(options) {
    if(options?.dot)return;
    if(!horse||travellingTo||phase==='departing'||phase==='falling'||phase==='downed'||phase==='rising')return;
    if(phase==='waiting'){sendOff();return;}
    if(phase==='mounted'&&active){throwRider(true);return;}
    leave();
  }
  function playerCaptured() {
    if(phase==='waiting'){sendOff();return;}
    if (!horse || travellingTo || phase==='departing' || phase==='falling' || phase==='downed' || phase==='rising') return;
    throwRider(false);
  }
  function throwRider(keep) {
    if (!active && !transferring()) { leave(); return; }
    if (active && saddle && !savedPrograms) keepRenderedMountPrograms(saddle,horse.root);
    sounds?.stop();stopGallop();
    try{audio?.play?.('v03_horse_whinny',{volume:.85});audio?.play?.('land',{volume:.75});}catch{/* sound is optional */}
    if(poseObserver)world.scene.onBeforeRenderObservable.remove(poseObserver);
    poseObserver=null;
    leaveCrew();releaseRider(true);
    // The saddle normally follows the moving pelvis each frame. Attach it
    // at its current world pose so it tips onto its side with this horse.
    if(saddle){
      const chest=horse.root.getChildTransformNodes(false,node=>node.name==='chest')[0];
      if(chest){chest.computeWorldMatrix(true);saddle.setParent(chest);}
    }
    active=false;phase='falling';transferTime=0;stayDown=keep;
    if(keep){const r=horse.root?.position;downedYaw=player()?.rotation?.y??0;if(r){downedAt.x=r.x;downedAt.y=r.y;downedAt.z=r.z;}}
    clip='Horse_Fall';horse.play(clip);horse.speed(1);
    display();
  }
  async function toggle() {
    if (travellingTo) return;
    if (phase==='mounted') return dismount();
    if(phase==='downed')return raiseHorse();
    if(phase==='waiting')return board();
    if(transferring()||phase==='departing'||phase==='falling'||phase==='rising')return;
    if(horse){leave();return;}
    return mount(false);
  }
  function raiseHorse(){
    if(!ridingAllowed())return;
    if(inCombat()){guide(labels.downedFight);return;}
    const actor=player();
    const away=actor?Math.hypot(actor.position.x-downedAt.x,actor.position.z-downedAt.z):Infinity;
    if(!actor){guide(labels.downedFar);return;}
    if(away>25){leave();return mount(false);}
    if(away>DOWNED_REACH){guide(labels.downedFar);return;}
    phase='rising';transferTime=0;clip='Horse_GetUp';horse.play(clip);horse.speed(1);display();
  }
  // Back on where it got up: the rider is seated on a horse standing in its place and facing.
  function remount(){
    const actor=player(),spot={x:downedAt.x,y:downedAt.y,z:downedAt.z};
    const away=actor?Math.hypot(actor.position.x-downedAt.x,actor.position.z-downedAt.z):Infinity;
    leave();
    if(!actor||!riderAlive()||away>DOWNED_REACH+1.5)return;
    actor.rotation.y=downedYaw;
    void mount(true,()=>spot);
  }
  async function mount(onArrival,findLanding) {
    const actor = player();
    if (!owned || !actor || !riderAlive() || (!onArrival&&(withheld||!available||!ridingAllowed()))) return;
    const token = ++generation;
    mountMap = world.mapId;
    let timer;
    phase='loading';
    try {
      if(!onArrival){
        // Keep the original ground anchor until the pelvis has reached the saddle.
        world.firstPerson?.exit();
        // The horse may need another facing than the caller's (a tree at that flank): the
        // caller turns to it while whistling (2026-11-26, user: calls were refused on open ground).
        crew=partner()??null;
        const call=crew?crew.call(world,actor,actor.rotation.y-forwardYaw()):planHorseCall(world,actor,actor.rotation.y-forwardYaw());
        if(!call){crew=null;leave();guide(labels.space);return;}
        route=call.route;turning=call.turn?{actor,from:actor.rotation.y,by:call.turn}:null;
        standing={x:actor.position.x,y:actor.position.y??world.terrain.heightAt(actor.position.x,actor.position.z),z:actor.position.z};
        const scab=crew&&!crew.armed?null:scabbard();
        preMountSheathing=!!(scab&&!scab.swordInScabbard&&scab.beginPreMountSheathe?.());
        callSoundPlayed=!preMountSheathing;
        if(!preMountSheathing)sounds?.call();
        whistleTime=0;
        if(actor.getDescendants&&!crew)whistleRig=pose(actor,WHISTLE_ARM,{reuseHierarchy:true});
        hideEquipment(actor);
        if(world.scene)poseObserver=world.scene.onBeforeRenderObservable.add(drawMountedPose);
      }
      const startHeading=!onArrival&&route
        ?(route.initialHeading??(route.points?.[1]?Math.atan2(route.points[1].x-route.start.x,route.points[1].z-route.start.z):route.heading??0))
        :(actor.rotation?.y??0)-forwardYaw();
      const spawn=!onArrival&&route
        ?{x:route.start.x,z:route.start.z,yaw:startHeading,exact:true}
        :{x:actor.position.x,z:actor.position.z,yaw:startHeading,exact:true};
      const instance = makeHorse({scene:world.scene,shadows:world.shadows,wagon:spawn,heightAt:(x,z)=>world.terrain.heightAt(x,z),mounted:true,initialOpacity:onArrival?1:0});
      horse=instance;display();
      // If a cave return cannot load the horse, release the travel curtain on foot.
      const model=onArrival?await Promise.race([instance.ready,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),4000);})]):await instance.ready;
      if (token !== generation) return;
      if(!model){leave();tell(ridingLabels(doc).loadError);return;}
      if(actor!==player()||world.mapId!==mountMap||!riderAlive()||(onArrival&&(!ridingAllowed(true)||!placeAtArrival(actor,findLanding)))){leave();return;}
      if(onArrival){instance.place?.(actor.position.x,actor.position.z,(actor.rotation?.y??0)-forwardYaw());instance.root?.computeWorldMatrix?.(true);}
      instance.setCoat?.(wardrobe.coat);
      rider = actor;
      if(!actor.metadata?.saddleOffset){leave();return;}
      if(!seat(actor)){leave();tell(ridingLabels(doc).poseError);return;}
      travellingTo=null;parked=false;available=true;
      if(actor.getDescendants&&!crew)transfer=createRiderTransferPose(actor);
      if(instance.root){
        saddle=createRidingSaddle(instance.root);
        if(!onArrival){saddle.visibility=0;saddle.isVisible=false;}
        placeSaddle();
        updateReins=createRidingReins(instance.root,actor,saddle.material);
        // Warm both opaque and ALPHABLEND saddle/reins programs once (kept for the session)
        // so first mount fade-in or mounted-hit fade-out never compiles mid-combat (S23 12-10: 211 ms).
        const tackMeshes=[saddle,...instance.root.getChildMeshes(false,m=>m.name==='v03-riding-reins')];
        for(const m of tackMeshes)m.metadata={...m.metadata,moonforestAlphaWarm:true};
        if(world.scene&&!world.scene.isDisposed&&world.scene.getEngine?.()){
          const restoreSaddle=saddle.isVisible;
          saddle.isVisible=false;
          const job=createBossPreparation({label:'riding-tack',scene:world.scene,isCurrent:()=>token===generation&&!disposed&&!world.scene.isDisposed});
          try{await prepareModelShaders({meshes:tackMeshes},{preparation:job,includeInstanceVariants:false,keepPrograms:true});}catch{/* optional warmup */}
          finally{if(saddle&&!saddle.isDisposed?.())saddle.isVisible=restoreSaddle;}
          if(token!==generation)return;
        }
        // Charge effects are prepared while the horse approaches and the rider climbs on.
        trail=createRidingGallopTrail(instance.root);
        if(world.scene)chargeFx=makeChargeFx({scene:world.scene,camera:()=>world.camera??world.scene.activeCamera,root});
      }
      hideEquipment(actor);
      if(world.scene&&!poseObserver)poseObserver=world.scene.onBeforeRenderObservable.add(drawMountedPose);
      if(onArrival){
        phase='mounted';active=true;++mounts;afterMove({state:'idle'},0);
      }else{
        phase='approaching';travel=startHorseTravel(horse,route,{departing:false,saddle});clip='Horse_Gallop';
      }
      display();
      return true;
    } catch { if (token === generation) { leave(); tell(ridingLabels(doc).loadError); } }
    finally{if(timer!==undefined)clearTimeout(timer);}
  }
  function hideEquipment(actor){
    // When 0.3 warrior scabbard is active, keep Golden_Oathblade visible so the player watches it
    // sheathe into the left-hip scabbard before mounting and ride with it sheathed on the hip.
    const keepSheathedSword=!!scabbard();
    const pattern=keepSheathedSword
      ?/^(Bunnyguard_Shield|Shield_(Forearm_Strap|MountPad|Rivet|Rear_Leather_Pad))/
      :/^(Golden_Oathblade|Bunnyguard_Shield|Shield_(Forearm_Strap|MountPad|Rivet|Rear_Leather_Pad))/;
    for(const mesh of actor.getChildMeshes(false)){
      if(pattern.test(mesh.name)&&mesh.isEnabled(false)){
        mesh.setEnabled(false);hiddenArms.push(mesh);
      }
    }
  }
  function releaseRider(restorePose=false){
    transfer?.reset(restorePose);transfer=null;
    if(lift&&!lift.isDisposed()){lift.position.set(0,0,0);lift.rotation.z=0;}
    for(const mesh of hiddenArms)if(!mesh.isDisposed())mesh.setEnabled(true);
    hiddenArms=[];seatedBones=[];rig=lift=rider=riderContact=null;whistleRig=null;
    if(saddle&&updateReins)horse.root.getChildMeshes(false,m=>m.name==='v03-riding-reins')[0]?.setEnabled(false);
    updateReins=null;
  }
  function advanceSequence(result,dt){
    const delta=Math.max(0,Math.min(dt,.1));
    if(phase==='downed')return;
    if(phase==='rising'){transferTime+=delta;if(transferTime>=GETUP_SECONDS)remount();return;}
    if(phase==='falling'){
      transferTime+=delta;
      if(transferTime<FALL_SECONDS)return;
      if(stayDown){clip='Horse_Down';horse.play(clip);phase='downed';stayDown=false;display();return;}
      if(clip!=='Horse_Down'){clip='Horse_Down';horse.play(clip);}
      const opacity=Math.max(0,1-(transferTime-FALL_SECONDS)/FALL_FADE_SECONDS);
      horse.setOpacity?.(opacity);
      if(saddle){saddle.visibility=opacity;saddle.isVisible=opacity>0;}
      if(!opacity)leave();
      return;
    }
    if(phase==='waiting'){const p=player()?.position,far=p?Math.hypot(p.x-stays.x,p.z-stays.z):Infinity;if(stays.kept?far>KEPT_FAR:(stood+=dt)>WAIT_LONG||far>WAIT_FAR)sendOff();return;}
    if(phase==='departing'){
      if(travel.update(delta)){leave();return;}
      sounds?.run(travel.speed,1-travel.progress);return;
    }
    const state=result.state??'idle';
    if(state!=='idle'&&state!=='walk'&&state!=='run'){leave();return;}
    if(phase==='loading'||phase==='approaching'){
      if(preMountSheathing){
        const scab=scabbard();
        if(!scab||!scab.isPreMountSheathing?.()){
          preMountSheathing=false;
          if(!callSoundPlayed){callSoundPlayed=true;sounds?.call();}
        }
      }
      if(!preMountSheathing)whistleTime+=delta;
      if(turning){
        const k=Math.min(1,whistleTime/.28);
        if(!turning.actor.isDisposed?.())turning.actor.rotation.y=turning.from+turning.by*k*k*(3-2*k);
        if(k>=1)turning=null;
      }
      const actor=player();
      if(crew?crew.strayed(actor):standing&&(!actor||Math.hypot(actor.position.x-standing.x,actor.position.z-standing.z)>.15)){
        leave();return;
      }
      if(crew){crew.approach(delta,whistleTime,actor.rotation.y-forwardYaw());carry(actor,true);}
      if(phase==='approaching'){
        // Out of sight until nobody crosses its way any more.
        if(crew&&travel.progress===0&&crew.hold(delta,route))return;
        const arrived=travel.update(delta);
        sounds?.run(travel.speed,.15+.85*travel.progress);
        if(!arrived||preMountSheathing||crew&&!crew.arrived(delta))return;
        sounds?.arrive();
        phase='mounting';transferTime=0;travel=null;clip='Horse_Idle';horse.speed(1);display();
        if(crew)carry(actor,false);
      }
      return;
    }
    if(phase==='mounting'){
      if(crew){transferTime=crew.up(delta)?MOUNT_SECONDS:0;carry(rider,false);}else transferTime+=delta;
      if(transferTime>=MOUNT_SECONDS){
        if(crew){crew.end(true);crew=null;}
        rider.position.x=route.end.x;rider.position.z=route.end.z;
        rider.position.y=world.terrain.heightAt(route.end.x,route.end.z);
        phase='mounted';active=true;++mounts;display();teach();
        afterMove({state:'idle'},0);
      }
    }else if(phase==='dismounting'){
      if(crew){transferTime=crew.down(delta)?0:DISMOUNT_SECONDS;carry(rider,false);}else transferTime-=delta;
      if(transferTime<=0){
        if(crew){carry(rider,true);crew.end();crew=null;}else Object.assign(rider.position,standing);
        releaseRider();
        if(stays){phase='waiting';stood=0;display();lands(true);return;}
        lands(true);
        phase='departing';travel=startHorseTravel(horse,departRoute,{departing:true,saddle});
        clip=departRoute.stationary?'Horse_Idle':'Horse_Gallop';display();
      }
    }
  }
  // Map changes retain the scene and player. Hide the existing outdoor mount
  // until the destination has walkable terrain; the cave keeps only the intent.
  function beginTravel(destination) {
    if(travellingTo===destination)return; // retry of the same covered transition
    if(!(active||parked)||(!OUTDOORS.has(destination)&&destination!=='witch-cave')){leave();return;}
    if(destination==='witch-cave'){
      leave();parked=true;
    }else if(active){
      sounds?.stop();stopGallop();horse.root?.setEnabled(false);
    }
    available=false;travellingTo=destination;display();
  }
  function placeAtArrival(actor,findLanding){
    let landing;
    try{landing=findLanding(actor.position);}catch{/* No horse-sized space at the arrival. */}
    if(!landing||![landing.x,landing.y,landing.z].every(Number.isFinite))return false;
    Object.assign(actor.position,landing);
    return true;
  }
  async function finishTravel(findLanding) {
    if(!travellingTo)return false;
    if(world.mapId!==travellingTo||!owned){leave();return false;}
    if(travellingTo==='witch-cave'){
      travellingTo=null;guide(ridingLabels(doc).parked);return false;
    }
    const actor=player();
    if(!actor||(active&&actor!==rider)||!riderAlive()||!ridingAllowed(true)){leave();return false;}
    if(!active)return mount(true,findLanding);
    if(!placeAtArrival(actor,findLanding)){leave();return false;}
    mountMap=travellingTo;travellingTo=null;parked=false;available=true;
    afterMove({state:'idle'},0);horse.root?.setEnabled(true);display();
    return true;
  }
  function updateAvailability(now) {
    if (!owned || travellingTo) return;
    now??=performance.now();
    if (horse && (world.mapId !== mountMap || (!riderAlive()&&phase!=='falling') || (rider && rider!==player()))) leave();
    // A horse lying in a field it was ridden in, offered to get up once the fight is over.
    if (horse && (phase==='downed'||phase==='rising')) { if(!available){available=true;display();} return; }
    // The toolbar samples availability periodically on foot. The call itself
    // rechecks input and player state immediately, including a fresh capture.
    if(!horse && checkedMap===world.mapId && now<nextOfferCheck){
      if(labels!==ridingLabels(doc))display();
      return;
    }
    checkedMap=world.mapId;nextOfferCheck=now+150;
    const value = OUTDOORS.has(world.mapId) && riderAlive() && ridingAllowed();
    if (value !== available) { available = value; display(); }
    else if (labels !== ridingLabels(doc)) display();
  }
  function afterMove(result, speed, dt=0) {
    if(travellingTo||!horse)return;
    if(!active){advanceSequence(result,dt);return;}
    if (player() !== rider || !riderAlive()) { leave(); return; }
    // The first fight met in the saddle: say to get down, once (2026-12-08, user).
    if((combatCheck-=dt)<=0){combatCheck=COMBAT_CHECK;if(inCombat()){let taught=false;try{taught=storage.getItem(COMBAT_TAUGHT)==='1';}catch{/* say it */}if(!taught){try{storage.setItem(COMBAT_TAUGHT,'1');}catch{/* once this visit */}guide(labels.combatWarn);}}}
    const yaw = rider.rotation.y - forwardYaw();
    horse.place(rider.position.x,rider.position.z,yaw);
    sounds?.run(speed);
    if(speed<.04)sounds?.idle(dt);
    // The hooves keep pace with the ground (horse-gait.js; the walk played at a third of its pace).
    const next = speed < .04 ? 'Horse_Idle' : speed > HORSE_WALK_MAX ? 'Horse_Gallop' : 'Horse_Walk';
    if (clip !== next) { horse.play(next); clip = next; }
    horse.speed(clip === 'Horse_Idle' ? 1 : horseRate(clip, speed));
    const strength=gallopStrength*Math.min(1,speed/6);
    const hoofDust=speed>2.4?Math.min(.88,.32+(speed-2.4)/10.5):0;
    trail?.update(dt,strength,hoofDust);
    runStrength=Math.max(0,Math.min(1,runStrength+(runHeld?1:-1)*Math.max(0,dt)/RUN_EASE_SECONDS));
    controls.setCooldown?.(chargeRatio());
    charge(yaw,speed,dt,strength);
    if(!poseObserver)fitSaddle();
  }
  // Charge contact and effects; contact runs every simulated frame.
  function charge(yaw,speed,dt,strength){
    const launch=launchPending&&gallopRemaining>0,end=endPending,checkRam=gallopRemaining>0&&gallopStrength>.25&&speed>4&&canRam();
    if(launch||end||checkRam){
      const fx=Math.sin(yaw),fz=Math.cos(yaw),p=rider.position;
      const y=chargeFx&&(launch||end&&speed>2)?world.terrain?.heightAt?.(p.x,p.z)??p.y??0:p.y??0;
      if(launch){launchPending=false;chargeFx?.launch(p.x,y,p.z,fx,fz);}
      if(end){endPending=false;if(speed>2)chargeFx?.finish(p.x-fx*1.1,y,p.z-fz*1.1);}
      if(checkRam)ramContacts(p,fx,fz);
    }
    chargeFx?.update(dt,strength);
  }
  function ramContacts(p,fx,fz){
    const measuring=diagnostics?.collecting,started=measuring?diagnostics.mark():0;
    const hits=ram.sweep(battle()?.encounters,p,fx,fz,struckAt);
    // One thud per sweep that meets a foe (approved candidate, 2026-11-29); the hit sounds stay the encounter's.
    if(hits>0)try{audio?.play?.('v03_ride_ram_impact',{position:struckAt[0]});}catch{/* sound is optional */}
    for(let i=0;i<hits;i++){
      rams++;
      if(i>=RAM_MAX||!chargeFx)continue;
      const {x,z}=struckAt[i];
      const y=world.terrain?.heightAt?.(x,z)??world.terrain?.heightAt?.(p.x,p.z)??p.y??0;
      chargeFx.impact(x,y,z,fx,fz);
    }
    if(measuring)diagnostics.measure('ridingRamMs',started);
  }
  function placeSaddle(){return placeRidingSaddle(horse,saddle,contact,inverse);}
  function fitSaddle() {
    lift.rotation.z=0;
    for(const {node,rotation} of seatedBones)node.rotationQuaternion.copyFrom(rotation);
    rig.apply(1);
    if(!placeSaddle())return;
    // The run clip translates the hips forward and sideways. Place the actual
    // pelvis in the moving three-dimensional seat after the locomotion blend.
    if(riderContact){
      // Neutralise the alternating hip roll from the biped run. Both seat
      // bones then carry weight on their pads, including the gait changeover.
      lift.rotation.z=Math.max(-.15,Math.min(.15,riderContact(local,false)));
      lift.markAsDirty();
      riderContact(local,false);
      contact.y+=SADDLE_PAD_HEIGHT;
      contact.subtractToRef(local,correction);
    }else{
      rig.hips.computeWorldMatrix(true);
      contact.y+=.28;
      contact.subtractToRef(rig.hips.absolutePosition,correction);
    }
    lift.parent.computeWorldMatrix().invertToRef(inverse);
    Vector3.TransformNormalToRef(correction,inverse,local);
    lift.position.addInPlace(local);
    lift.markAsDirty?.();
  }
  function drawRider(){
    if(phase==='mounted'){fitSaddle();updateReins?.();return;}
    // The bodies of the crew are drawn after this, from the seat she shows them (party/party.js).
    if(crew){if(transferring())fitSaddle();else if(saddle)placeSaddle();return;}
    if(transferring()){
      const t=phase==='mounting'?transferTime/MOUNT_SECONDS:transferTime/DISMOUNT_SECONDS;
      if(transfer&&saddle)transfer.apply(t,saddle,standing,fitSaddle,phase==='dismounting');
      else if(t>.5)fitSaddle();
      if(t>.18)updateReins?.();
      return;
    }
    if(saddle)placeSaddle();
    if(!preMountSheathing&&whistleRig&&whistleTime<.85)
      whistleRig.apply(Math.max(0,Math.min(1,whistleTime/.12,(.85-whistleTime)/.18)));
  }
  function drawMountedPose() {
    if(travellingTo)return;
    if(!diagnostics?.collecting){drawRider();return;}
    const start=diagnostics.mark();
    try{drawRider();}finally{diagnostics.measure('ridingPoseMs',start);}
  }
  function hotkey(e) {
    if (e.code !== 'KeyH' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || controls.button.hidden || doc.querySelector('dialog[open]')) return;
    e.preventDefault(); void toggle();
  }
  doc.addEventListener('keydown',hotkey);
  reload();
  return { get owned(){return owned;}, get root(){return horse?.root??null;}, wardrobe, getDown, getOn:toggle,
    // Where the horse stands and waits for them ({x, z, yaw}, no copy), or null: a body nobody walks through (story.js blockBodies).
    get waitingAt(){return phase==='waiting'?stays:null;},
    // The held run is on (chapter 2's lesson counts it).
    get running(){return runHeld&&active&&!travellingTo;}, offer, grant, withhold, get withheld(){return withheld;}, reload, leave, stand, unstand, keep, dismount, playerDamaged, playerCaptured, beginTravel, finishTravel, updateAvailability, afterMove, startGallop, stopGallop, steerGallop, travelSpeed, setRunHeld, get active(){return active&&!travellingTo;},
    // The gallop charge is under way (story.js blockBodies: it rams monsters instead of stopping at them).
    get galloping(){return gallopRemaining>0;},get locksRider(){return locksRider()&&!travellingTo;},
    // While a crew gets on or off: its steps, the saddle, the whistle (0..1) and the reins between two hands (0.4, party/party.js).
    get crew(){return crew;},get saddle(){return saddle;},
    // For another body over this one (rika-new/ride.js): how far up (0 on the ground .. 1 in the saddle), where on the ground the way begins or ends, the reins to other hands.
    get climbing(){return transferring()?Math.max(0,Math.min(1,transferTime/(phase==='mounting'?MOUNT_SECONDS:DISMOUNT_SECONDS))):phase==='mounted'?1:0;},get standing(){return standing;},reins(left,right){updateReins?.(left,right);},
    get whistling(){return preMountSheathing||phase!=='loading'&&phase!=='approaching'||whistleTime>=.85?0:Math.max(0,Math.min(1,whistleTime/.12,(.85-whistleTime)/.18));},
    holdReins(left,right){if(crew&&transferring())updateReins?.(left,right);},
    // The camera goes up and down with the one who is played (main.js syncCameraFocus). Written over `target`, on which it stood.
    easeFocus(target,head,radius,height,lowered=0){
      if(!crew||!transferring()||!rider||!horse?.root)return;
      const k=crew.raised,at=rider.position,h=horse.root.position;target.copyFromFloats(at.x,at.y+height-lowered,at.z);if(!(k>0))return;
      focus.copyFromFloats(h.x,h.y+height,h.z);
      if(head&&radius<8.5){const w=Math.min(1,(8.5-radius)/5);head.computeWorldMatrix(true);Vector3.LerpToRef(focus,head.absolutePosition,w*w*(3-2*w),focus);}
      focus.y-=lowered;Vector3.LerpToRef(target,focus,k,target);
    },
    // How far up whoever is played is: 1 in the saddle.
    get raised(){return active&&!travellingTo?1:crew&&transferring()?crew.raised:0;},
    // A bound rider may have no visible weapons. Null means the field pose is already on foot.
    get riderEquipment(){return rider?hiddenArms:null;},
    get blocksFirstPerson(){return phase!=='on-foot'&&phase!=='waiting'&&phase!=='departing'&&phase!=='falling'&&phase!=='downed'&&phase!=='rising';},
    // In the saddle now: a hit throws the rider (boss-encounter.js hitPlayer knocks them down).
    get mounted(){return phase==='mounted'&&active&&!travellingTo;},
    get phase(){return preMountSheathing?'sheathing':(travellingTo?'travelling':phase);},
    get chargeWait(){return Math.max(0,chargeUntil-clock());},
    inspect:()=>({state:travellingTo?'travelling':phase,mounts,gait:clip||null,...(gallopRemaining>0?{galloping:true}:{}),...(runHeld?{running:true}:{}),...(rams?{rams}:{})}),
    dispose(){disposed=true;unstand();if(spriteRestoreObserver)spriteEngine?.onContextRestoredObservable?.remove(spriteRestoreObserver);spriteFallbackStyle?.remove();spriteFallbackStyle=null;for(const u of spriteBlobs.values())URL.revokeObjectURL(u);spriteBlobs.clear();leave(false);sounds?.dispose();doc.removeEventListener('keydown',hotkey);controls.dispose();}
  };
}
