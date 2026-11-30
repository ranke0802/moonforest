// The Chain of Light (빛의 사슬): an off-hand item worn in the shield slot (2026-11-30, user).
// While it is worn the shield button throws the chain instead of guarding or pushing.
// Numbers only: v03/light-chain.js runs them, tests/v03-light-chain.test.js checks them.
export const LIGHT_CHAIN_ID='light-chain';

export const CHAIN_RULES=Object.freeze({
 range:30,            // metres from the hand (2026-11-30 user: "30m까지")
 coneDegrees:40,      // a tap's forward cone (20 degrees either side)
 cooldown:3.5,        // seconds; only a throw from the ground starts it
 stamina:15,          // each throw, the ground's and the air's (like a dodge 10, a shield push 20)
 // A press held this long is an aim (crosshair at the screen centre); a shorter one is a tap.
 // A finger that travels dragAim pixels on the button aims at once (the drag turns the camera).
 holdSeconds:.2,dragAim:10,
 // The throw reuses the shield push clip (Shield_Push_Left): from the raised arm to just past the
 // push, where the arm is out; the chain leaves the hand at `release`. A throw from the air starts at
 // `againFrom` (it leaves almost at once). maxSeconds: the controller's safety cap on one throw.
 clip:Object.freeze({from:.55,againFrom:.97,release:1.05,hold:1.3,rate:1.65,maxSeconds:9}),
 flySpeed:60,         // m/s, the head of the chain going out (30 m in half a second)
 returnSpeed:40,      // m/s, coming back
 wrap:.16,            // the chain takes hold of a foe before anything moves
 bite:.06,            // ... of a tree, a rock, a wall or the ground
 // Weight comparison: foe weight / player weight.
 lighter:.8,heavier:1.25,
 pullTo:1.6,          // a lighter foe stops this far in front of the player
 zipTo:1.4,           // the player stops this far from a heavier foe
 meetGap:1.5,         // close weights: both move and stop this far apart
 pullSpeed:15,zipSpeed:20,minMove:.12,maxMove:1.6,
 hookStop:.8,         // a hooked point: the warrior stops this far before it
 hookArc:.45,         // metres of lift at the middle of a flight along the ground
 hangDrop:1.15,       // a high point: the feet end this far below it (the hand is at the point)
 hangSeconds:4,       // the press kept after arriving hangs there at most this long
 airChains:3,         // throws from the air before the feet touch the ground again
 breakfallHeight:.6,  // a fall from a chain flight higher than this lands in a roll
 missFall:.5,         // a miss: seconds its head falls before the chain comes back
 aimHz:10,aimTurn:12, // crosshair check rate; the warrior turns to the aim at this rate (1/s)
 aimAssist:.25,       // a foe counts this far outside its body for the crosshair
 beat:.4,bossBeat:.25,// the foe stays bound this long after the pull (a follow-up hit)
 // Drawing: links per line (two lines: the one held and a new one going out), on the hand, and
 // the rings wrapped around a bound foe (rings x ringLinks at most).
 links:150,coilLinks:12,rings:3,ringLinks:24,
});

// Bind seconds per kind (0: the root does not take; the chain only anchors).
// Bosses are bound for a shorter time; Elena (both phases) is not bound at all: the chain holds
// on her, the player is pulled to her, and her spells go on.
export const CHAIN_BIND=Object.freeze({
 default:1.2,
 wolf:.7,'alpha-wolf':.7,'hobgoblin-boss':.6,hobgoblin:.6,'ghoul-warrior':.6,
 bear:.8,'guardian-bear':.8,'black-bear':.8,'corrupted-bear':.8,
 elena:0,'mourning-elena':0,
});
const BOSSES=new Set(['wolf','alpha-wolf','hobgoblin-boss','hobgoblin','ghoul-warrior','elena','mourning-elena']);

// Weight (kg) and where the chain holds (metres above the feet) per kind.
const row=(weight,height)=>Object.freeze({weight,height});
export const CHAIN_WEIGHTS=Object.freeze({
 fox:row(12,.3),
 'gray-wolf':row(45,.55),'stylized-wolf':row(45,.55),'wolf-2':row(45,.55),'wolf-3':row(45,.55),
 'black-wolf':row(60,.6),'corrupted-wolf':row(60,.6),
 wolf:row(95,.7),'alpha-wolf':row(95,.7),
 boar:row(110,.55),'wild-boar':row(110,.55),
 goblin:row(40,.8),'hooded-goblin':row(40,.8),'goblin-warrior':row(45,.8),'goblin-archer':row(38,.8),'goblin-shaman':row(35,.8),
 hobgoblin:row(190,1.3),'hobgoblin-boss':row(190,1.3),
 zombie:row(70,1.1),'ghoul-warrior':row(140,1.2),
 bear:row(320,1.1),'guardian-bear':row(320,1.1),'black-bear':row(360,1.1),'corrupted-bear':row(360,1.1),
 // Elena is held up by her own power: whatever the player wears, the player goes to her.
 elena:row(999,1.2),'mourning-elena':row(999,1.3),
});
// A kind with no row: the body decides. A body radius of 0.34 m (a goblin) is about 40 kg, 0.7 m
// (a bear) about 350 kg (40 x (r/0.34)^3), so a big unknown beast pulls the warrior and a small one
// is pulled in; it holds at its middle. Each such kind is reported once.
const unknownKinds=new Set(),estimated=new WeakMap();
function unknownRow(foe){
 if(foe&&typeof foe==='object'){const known=estimated.get(foe);if(known)return known;}
 const kind=chainKind(foe)??'?';
 if(!unknownKinds.has(kind)){unknownKinds.add(kind);try{console.warn('[MoonForest 0.3] light chain: no weight for '+kind+', estimated from its body');}catch{}}
 const r=Math.max(.2,Math.min(2,Number.isFinite(foe?.radius)?foe.radius:.5));
 const value=Object.freeze({weight:Math.round(40*(r/.34)**3),height:Math.max(.4,Math.min(1.6,r*1.8))});
 if(foe&&typeof foe==='object')estimated.set(foe,value);
 return value;
}

// The warrior: a base weight and what the worn armour adds (the chain itself weighs nothing).
export const CHAIN_PLAYER=Object.freeze({base:78,armor:Object.freeze({'leather-coat':4,'hunter-coat':6,'guard-armor':12})});
export function playerWeight(armor=null){return CHAIN_PLAYER.base+(CHAIN_PLAYER.armor[armor]??0);}

// The kind a foe goes by here: the story's own name first (the cave's black beasts are tinted
// plains models), then a regular wolf variant, an actor definition ('fox.r1' -> 'fox'), the
// encounter's own kind (Elena's second phase is 'mourning-elena').
const definitionKinds=new Map();
function definitionKind(id){let kind=definitionKinds.get(id);if(kind===undefined){kind=id.split('.')[0];definitionKinds.set(id,kind);}return kind;}
export function chainKind(foe){
 if(!foe)return null;
 if(foe.chainKind)return foe.chainKind;
 if(foe.summonKind)return foe.summonKind;
 const definition=typeof foe.actorDefinitionId==='string'?definitionKind(foe.actorDefinitionId):null;
 if(definition&&CHAIN_WEIGHTS[definition])return definition;
 if(foe.kind==='elena'&&foe.phase===2)return 'mourning-elena';
 return foe.kind??null;
}
export const chainRow=foe=>CHAIN_WEIGHTS[chainKind(foe)]??unknownRow(foe);
export const knownChainKind=foe=>Object.hasOwn(CHAIN_WEIGHTS,chainKind(foe)??'');
export const foeWeight=foe=>chainRow(foe).weight;
export const foeHoldHeight=foe=>chainRow(foe).height;
export function foeBind(foe){const kind=chainKind(foe);return Object.hasOwn(CHAIN_BIND,kind)?CHAIN_BIND[kind]:CHAIN_BIND.default;}
export const foeBeat=foe=>BOSSES.has(chainKind(foe))?CHAIN_RULES.bossBeat:CHAIN_RULES.beat;

// Who moves: 'foe' (it is yanked to the player), 'player' (the player is pulled to it) or
// 'meet' (both, to the middle).
export function pullMover(player,foe,rules=CHAIN_RULES){
 const ratio=foe/Math.max(1e-6,player);
 return ratio<rules.lighter?'foe':ratio>rules.heavier?'player':'meet';
}
