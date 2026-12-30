// What people do in the pictures of acts 1 and 2 that no clip has (party-poses.js says what a pose is; stage-act12.js where they do it).
import {L,arms,back,feet,foot,legs,limb,m,mirror,seated} from '../pose-parts.js';
import {wrists} from '../../joint-settle.js';
// On the foot of a cot, both feet on the boards: the legs the wounded sit with there (militia/militia-body.js hurtSit), whose seat was measured on the bedding.
const onCot=()=>[...limb('Left','leg',[-.12,1,.16],[-1,.08,.02]),...limb('Right','leg',[-.12,1,-.16],[-1,.02,-.02])];
const pair=(left,right)=>Object.freeze({left:Object.freeze(left),right:Object.freeze(right)});
export const ACT12_POSES=Object.freeze({
 // Up in the tower with the bowl of soup she did not spill on the ladder (plays/act12-moon.js): in both hands before her, the elbows at her sides.
 carriesBowl:Object.freeze({clip:'Idle_Stand',rest:null,seconds:.6,chains:L(limb('Left','arm',[-.96,.26,-.08],[.04,1,-.16]),limb('Right','arm',[-.96,.26,.08],[.04,1,.16])),reach:'play',points:pair([.05,1,.06],[.05,1,-.06]),thumbs:pair([1,0,-.50],[1,0,.50]),grip:Object.freeze([.22,.28,.05])}),
 // A guard at ease there, his hands on his thighs.
 cotSit:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.8,chains:L(back([1,.03,0],[1,.09,0],[1,.13,0],[1,.12,0]),onCot(),arms([-.96,.20,.24],[-.50,1,-.12])),hands:wrists([40,14,0])}),
 // The arm that hung is up before his eyes, and he looks at his own hand.
 cotLift:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.0,chains:L(back([1,.0,0],[1,.02,0],[1,.05,0],[1,.10,.04]),onCot(),limb('Left','arm',[-.28,1,.34],[1,.52,-.10]),limb('Right','arm',[-.96,.20,-.24],[-.50,1,.12])),hands:wrists([-8,0,0],[40,14,0])}),
 // And over his head.
 cotLiftHigh:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,-.04,-.04],[1,-.04,-.06],[1,-.02,-.06],[1,-.10,.06]),onCot(),limb('Left','arm',[.72,.62,.52],[1,.22,.06]),limb('Right','arm',[-.96,.20,-.24],[-.50,1,.12])),hands:wrists([-8,0,0],[40,14,0])}),
 // Bent forward over his knees, forearms on them, hands between: something is on his mind.
 cotLean:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.34,0],[1,.52,0],[1,.58,0],[1,.30,0]),onCot(),arms([-.92,.58,.20],[-.40,1,-.52])),hands:wrists([10,4,0])}),
 // On her stool, her skirt over it, a bandage between her hands: she winds it, and stops.
 windLinen:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.05,0],[1,.10,0],[1,.13,0],[1,.12,0]),legs([-.15,1,.07],[-1,.10,.02]),feet([-.18,1,.05]),arms([-.94,.26,.18],[.02,1,-.48])),hands:wrists([24,-6,0])}),
 // Up in the tower, one hand at the bell's rope before him (the set's play says where: it goes down with the pull), the other at his side.
 ropeHold:Object.freeze({clip:'Idle_Stand',rest:null,seconds:.5,chains:L(back([1,.02,0],[1,.03,0],[1,.05,0],[1,.08,0]),limb('Right','arm',[-.62,.74,-.20],[.62,.80,.14])),reach:'play',points:Object.freeze({right:Object.freeze([.16,1,.06])}),thumbs:Object.freeze({right:Object.freeze([1,-.1,0])})}),
 // The night among the beds: upright between two of them, turned to whoever lies there, a hand let down to him.
 nightBend:Object.freeze({clip:'Idle_Stand',rest:null,seconds:.8,chains:L(back([1,.14,0],[1,.22,0],[1,.25,0],[1,.20,0]),limb('Left','arm',[-.80,.60,.16],[-.55,1,-.10]),limb('Right','arm',[-.93,.30,-.16],[-.30,1,.30])),hands:wrists([14,0,0],[18,0,0])}),
 // Fallen asleep on the stool, upright, her head sunk to one side, her hands where they had come to lie; and awake, the rest of her as she was (the scarf over her shoulders was laid to this shape:
 // plays/act12-scarf.js).
 dozeSit:Object.freeze({clip:'Idle_Stand',rest:'all',asleep:true,seconds:1.1,chains:L(back([1,.08,.01],[1,.14,.02],[1,.17,.03],[.90,.50,.24]),legs([-.15,1,.07],[-1,.10,.02]),feet([-.18,1,.05]),limb('Left','arm',[-.93,.20,.12],[-.45,1,-.60]),limb('Right','arm',[-.93,.15,-.13],[-.55,1,.55])),hands:wrists([72,-8,0],[74,-24,2])}),
 dozeWake:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.3,chains:L(back([1,.08,.01],[1,.14,.02],[1,.17,.03],[1,.16,.04]),legs([-.15,1,.07],[-1,.10,.02]),feet([-.18,1,.05]),limb('Left','arm',[-.93,.20,.12],[-.45,1,-.60]),limb('Right','arm',[-.93,.15,-.13],[-.55,1,.55])),hands:wrists([72,-8,0],[74,-24,2])}),
 // On his feet, his back to the wall, his arms crossed, asleep; and the moment his knees give: a hand's breadth lower, his head up.
 wallDoze:Object.freeze({clip:'Idle_Stand',rest:'all',asleep:true,seconds:1.5,chains:L(back([1,-.20,0],[1,-.13,0],[1,.02,0],[.86,.52,.06]),legs([-1,.22,.10],[-1,.16,.01]),feet([-.16,1,.10]),limb('Left','arm',[-.92,.36,.30],[.16,.62,-.88]),limb('Right','arm',[-.90,.44,-.30],[.06,.72,.86])),hands:wrists([10,4,0])}),
 wallSlip:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.26,chains:L(back([1,-.17,0],[1,-.09,0],[1,.05,0],[1,.20,.02]),legs([-1,.52,.12],[-1,-.14,.01]),feet([-.16,1,.10]),limb('Left','arm',[-.92,.38,.32],[.12,.64,-.84]),limb('Right','arm',[-.90,.46,-.32],[.02,.74,.82])),hands:wrists([10,4,0])}),
 // Up in the tower, fighting his sleep: as he sleeps there on her shoulder (party-poses.js sleep), legs and feet the same, but upright still, his hands on his knees and his head sinking; and then down on her shoulder,
 // slowly: the same pose as `sleep`. The standing clip under them stands still (at): its hips sway, and his feet went with them, 25 mm to and fro on the boards.
 nodSit:Object.freeze({sits:true,clip:'Idle_Stand',at:.2,rest:'all',asleep:true,eyes:.74,seconds:.9,chains:L(back([1,.10,.03],[1,.20,.05],[1,.30,.06],[1,.64,.08]),seated(.6,-.05),feet([-.18,1,.14]),limb('Left','arm',[-.92,.50,-.12],[-.04,.72,-.80]),limb('Right','arm',[-1,.92,-.50],[-.30,1,.02])),hands:wrists([10,6,0])}),
 // Where his head comes to lie: on her shoulder by the neck, he a little behind her (stage-act12.js moonlit); measured on both skins: they touch, hair in the hood by 3 mm, nothing else of him in her. (Until 18:45 on 2026-12-30 it
 // hung 45 mm beside her.) His left arm lies across his lap, or its elbow would be in her.
 sleepLean:Object.freeze({sits:true,clip:'Idle_Stand',at:.2,rest:'all',asleep:true,seconds:1.8,chains:L(back([1,.12,.405],[1,.20,.773],[1,.26,.994],[.85,.24,1.05]),seated(.6,-.05),feet([-.18,1,.14]),limb('Left','arm',[-.92,.50,-.12],[-.04,.72,-.80]),limb('Right','arm',[-1,.51,-.26],[-.18,1,-.06])),hands:wrists([10,6,0])}),
});
