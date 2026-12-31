// low: whoever is down there is not grown through by the meadow; unarmed: his sword lies on the ground (the set's `sword`), not at his hip (stage-director.js).
import {GRASP,L,arms,back,feet,foot,grasp,legs,limb,m} from '../pose-parts.js';
import {wrists} from '../../joint-settle.js';
const both=(left,right)=>Object.freeze({...(left?{left:Object.freeze(left)}:{}),...(right?{right:Object.freeze(right)}:{})});
// On both knees, upright: the thighs under the hips, the shins behind.
const onKnees=()=>[...legs([-1,.20,.14],[-.10,-1,-.02]),...feet([-.22,-1,0])];
// Both knees down beside someone who lies there, bowed over him: party-poses.js kneelLow, less deep.
const beside=(low,mid,high,neck)=>[...back([1,low,0],[1,mid,0],[1,high,0],[1,neck,0]),...legs([-.5,1,.14],[-.12,-1,-.02]),...feet([-.32,-1,0])];
// The needle between thumb and forefinger of her right hand, the fingers down to his neck.
// (The way of her forearm as the needle comes out: until 18:30 on 2026-12-30 the wrist was bent 34 degrees sideways.)
const NEEDLE=grasp({left:[-.55,1,-.2],right:[-.66,.60,.46]},{left:[.3,0,-1],right:[.40,-.20,.82]});
// The same before her eyes: the hand up, its back away from her.
const HELD_UP=grasp({left:[-.55,1,-.2],right:[.86,.50,.17]},{left:[.3,0,-1],right:[.10,.02,.99]});
export const NEEDLE_GRASP=NEEDLE,HELD_UP_GRASP=HELD_UP;
// He lies as he fell (party-poses.js lying), but for what is said here: his head turned to her, who kneels at his left.
const laid=(neck,head,left,right=[[-.86,-.05,-.55],[-.35,.62,.85]])=>[[m('Spine'),m('Spine1'),[1,.02,.02]],[m('Spine1'),m('Spine2'),[1,.03,.03]],[m('Spine2'),m('Neck'),neck],[m('Neck'),m('Head'),head],
 ...left,...limb('Right','arm',...right),...limb('Left','leg',[-1,-.03,.24],[-1,-.05,.05]),...limb('Right','leg',[-1,.2,-.2],[-1,-.22,.02]),foot('Left',[-.5,.9,.4]),foot('Right',[-.5,.9,-.4])];
// Her fingers stretched, as far as they go, for a hand that is just out of reach.
const OPEN=Object.freeze({left:Object.freeze([-1,-.8,-.35])});
const LIES={clip:'Idle_Stand',at:.2,lay:true,rest:'all',asleep:true};
export const ACT3_POSES=Object.freeze({
 // Side by side before the road (c2-promise): the arm between the two hangs at ease, its hand where the play has it (plays/act3-hands.js), fingers down, thumb ahead. The rest is their own standing.
 besideHim:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-1,-.02,-.17],[-1,.14,-.05])),reach:'play',points:both(null,[-1,.10,-.26]),thumbs:both(null,[0,1,0])}),
 besideHer:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Left','arm',[-1,-.03,.20],[-1,.15,.02])),reach:'play',points:both([-1,.12,.34],null),thumbs:both([0,1,0],null)}),
 // The same without the sword at his hip: seen from close behind, its sheath lay slanting before the two hands (author's PC, 2026-12-30).
 besideHerBare:Object.freeze({unarmed:true,clip:'Idle_Stand',rest:null,chains:L(limb('Left','arm',[-1,-.03,.20],[-1,.15,.02])),reach:'play',points:both([-1,.12,.34],null),thumbs:both([0,1,0],null)}),
 // The inside of her left wrist held up before her: that is where she tries the water now (c2-water).
 wristUp:Object.freeze({clip:'Idle_Stand',rest:null,seconds:.7,chains:L(limb('Left','arm',[-.90,.44,.12],[.42,1,-.34])),hands:wrists([-58,-12,0],null)}),
 // Halian behind Joachim's back (c2-dart): the short pipe in his fist at his thigh; then the fist before his mouth, the forearm upright, the thumb's side to his face (plays/act3-dart.js); the arm's own lines are those it ends in there, so that nothing jumps when the hand is let go again.
 pipeLow:Object.freeze({clip:'Idle_Stand',rest:null,chains:L(limb('Right','arm',[-1,.04,-.20],[-1,.22,-.02])),seconds:.8}),
 pipeUp:Object.freeze({clip:'Idle_Stand',rest:null,seconds:1.5,chains:L(limb('Right','arm',[-.501,.865,-.003],[.83,.07,.554])),reach:'play',points:both(null,[.86,.16,.48]),thumbs:both(null,[.10,-1,.12]),grip:Object.freeze({right:Object.freeze([1.05,1.25,.7])})}),
 // Joachim before the gate that night, when all is over: on his knees and upright, his back to the village (E30/run); eyes: how far they are shut.
 lastStand:Object.freeze({low:true,clip:'Idle_Stand',rest:'all',eyes:.6,bowed:.30,chains:L(back([1,.10,0],[1,.17,.02],[1,.22,.03],[1,.34,.04]),onKnees(),limb('Left','arm',[-1,.10,.24],[-1,.34,-.06]),limb('Right','arm',[-1,.06,-.26],[-1,.26,.06]))}),
 // He has turned to her and holds his left hand out (c2-reach): it sinks by itself.
 reachesBack:Object.freeze({unarmed:true,low:true,clip:'Idle_Stand',rest:'all',eyes:.25,chains:L(back([1,.16,.02],[1,.24,.05],[1,.28,.08],[1,.12,0]),onKnees(),limb('Left','arm',[-.22,.80,.62],[.04,.86,.50]),limb('Right','arm',[-1,.10,-.30],[-1,.34,.10])),reach:'play',points:both([.06,.86,.50],null),thumbs:both([.62,.36,-.70],null)}),
 // All strength gone: down over his own knees; from there he sinks onto his left side (plays/act3-reach.js turns the whole of him over), the hand on the earth toward her.
 givesWay:Object.freeze({unarmed:true,low:true,sinks:true,clip:'Idle_Stand',rest:'all',seconds:.60,eyes:1,chains:L(back([.62,1,.10],[.34,1,.14],[.10,1,.16],[.05,1,.34]),limb('Left','leg',[-.62,1,.16],[-.10,-1,-.06]),limb('Right','leg',[-.62,1,-.10],[-.10,-1,.02]),feet([-.22,-1,0]),limb('Left','arm',[-.10,1,.10],[.02,1,.02]),limb('Right','arm',[-.80,.62,.26],[-.12,.42,1]))}),
 // She runs to him, her whole body before her feet: the hips lean with the back, one arm held out to him, the hand open (c2-reach); how near she comes and how fast is the play's (plays/act3-reach.js), and where the hand is.
 runsReaching:Object.freeze({clip:'Running',rest:'all',back:.40,chains:L([[m('Hips'),m('Spine'),[1,.30,0]]],back([1,.42,0],[1,.52,0],[1,.56,0],[1,.10,0]),limb('Left','arm',[-.22,.86,.52],[.32,.90,.30])),reach:'play',points:both([.62,.74,.34],null),thumbs:both([.50,.10,-1],null),grip:OPEN}),
 // Her legs give way under her and she falls the way she ran: thighs upright, the shins behind, the back far forward, the other hand going down before her (then fallsShort). Until 17:58 on 2026-12-30 her knees went
 // forward under an upright back: seen from the side she stood there and bowed.
 legsGo:Object.freeze({low:true,sinks:true,back:.60,clip:'Idle_Stand',rest:'all',seconds:.30,chains:L(back([1,.80,0],[1,1.0,0],[1,1.05,0],[1,.16,0]),legs([-1,.06,.10],[-.34,-1,-.01]),feet([-1,-.35,0]),limb('Left','arm',[-.52,.92,.30],[-.06,.98,.12]),limb('Right','arm',[-1,.62,-.40],[-.80,.80,-.10]))}),
 // Two steps short of him her legs give way: on her knees, bowed far forward, one hand on the earth, the other as far toward his as it goes (plays/act3-reach.js): a hand's breadth stays between them.
 fallsShort:Object.freeze({low:true,sinks:true,back:.60,clip:'Idle_Stand',rest:'all',seconds:.46,chains:L(back([1,1.6,0],[1,2.6,0],[1,2.8,0],[1,.10,0]),legs([-.56,1,.14],[-.12,-1,-.02]),feet([-.32,-1,0]),limb('Left','arm',[-1.7,1,.14],[-.42,1,-.06]),limb('Right','arm',[-1,-.06,-.50],[-1,.02,-.10])),reach:'play',points:both([-.34,1,-.04],null),thumbs:both([.34,.10,-1],null),grip:OPEN}),
// He lies and looks at her (c2-farewell). lyingHeld: the elbow on the ground, the forearm up, his hand between hers. lyingLets: the arm on the earth beside him, the hand open.
 lyingSees:Object.freeze({...LIES,eyes:.42,chains:L(laid([1,.10,.08],[1,.26,.40],limb('Left','arm',[-1,-.13,.04],[-.99,.05,.03]))),hands:wrists([10,4,0],[62,4,0])}),
 // As she kneels at his right (the needle): that arm close to his side, her knees beside it.
 lyingDrawn:Object.freeze({...LIES,eyes:1,chains:L(laid([1,.10,.08],[1,.26,.40],limb('Left','arm',[-1,-.13,.04],[-.99,.05,.03]),[[-.98,-.04,-.16],[-.52,.62,.62]])),hands:wrists([10,4,0],[62,4,0])}),
 lyingHeld:Object.freeze({...LIES,eyes:.42,chains:L(laid([1,.10,.08],[1,.26,.40],limb('Left','arm',[-.92,-.18,.20],[.42,.72,.52]))),hands:wrists([16,-10,36],[62,4,0])}),
 lyingLets:Object.freeze({...LIES,eyes:1,chains:L(laid([1,.10,.08],[1,.26,.40],limb('Left','arm',[-.92,-.18,.30],[-.93,-.03,.36]))),hands:wrists([-22,-8,-18],[62,4,0])}),
 // Over him, not so low: her face is to be seen from where he lies; her hands on his breast.
 leansOver:Object.freeze({low:true,clip:'Idle_Stand',rest:'all',chains:L(beside(.66,.92,1.02,.55),arms([-.82,.62,.12],[-.5,1,-.22])),reach:'chest',points:both([-.55,1,-.35],[-.55,1,.35]),thumbs:both([.35,0,-1],[.35,0,1])}),
 // At his other side: her left hand on his temple, in her right what was stuck in his neck, between thumb and finger. Then she sits up and holds it before her eyes, the left hand on her own knee.
 drawsNeedle:Object.freeze({low:true,clip:'Idle_Stand',rest:'all',chains:L(beside(1.45,2.0,2.2,.75),arms([-.86,.50,.30],[-.62,1,-.10])),reach:'play',points:both([-1.0,.72,-.10],NEEDLE.points.right),thumbs:both([.10,-.10,-1],NEEDLE.thumbs.right),grip:Object.freeze({right:GRASP})}),
 seesNeedle:Object.freeze({low:true,keeps:true,clip:'Idle_Stand',rest:'all',seconds:1.45,chains:L(beside(.16,.24,.28,.42),limb('Left','arm',[-.94,.30,.14],[-.42,1,-.30]),limb('Right','arm',[-.84,.50,-.22],[.66,.70,.34])),reach:'play',points:both([-1.8,1,-.20],HELD_UP.points.right),thumbs:both([.20,0,-1],HELD_UP.thumbs.right),grip:Object.freeze({right:GRASP})}),
 // His left hand between both of hers. coversHand: it lies on the earth; hers stay as they were for a moment, then one goes down to the ribbon on his arm and the other to his breast.
 // at: the standing clip under her stands still, or her hands went to and fro in his by a centimetre and a half with its hips.
 holdsHim:Object.freeze({low:true,clip:'Idle_Stand',at:.2,rest:'all',chains:L(beside(1.12,1.55,1.72,.62),arms([-.86,.42,.26],[-.30,1,-.36])),reach:'play',points:both([-.38,1,-.18],[-.36,.84,.60]),thumbs:both([.96,.52,-.24],[.96,.34,.20])}),
 coversHand:Object.freeze({low:true,keeps:true,clip:'Idle_Stand',at:.2,rest:'all',seconds:1.5,chains:L(beside(1.7,2.5,2.7,.72),limb('Left','arm',[-.80,.60,.30],[-.56,1,.12]),limb('Right','arm',[-.92,.34,-.16],[-.46,1,.34])),reach:'play',points:both([-1.2,1,-.10],[-.80,1,.30]),thumbs:both([.24,.10,-1],[.35,0,1])}),
});
