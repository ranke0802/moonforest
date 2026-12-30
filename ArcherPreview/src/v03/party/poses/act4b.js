import {L,arms,back,feet,foot,legs,limb} from '../pose-parts.js';
const both=v=>Object.freeze({left:Object.freeze(v),right:Object.freeze([v[0],v[1],-v[2]])});
// On both knees on bare stone, the skirt over them.
const KNEES=()=>[...legs([-.62,1,.14],[-.11,-1,-.02]),...feet([-.3,-1,0])];
// The ball lies in the bowl of her two hands, raised under her chin, elbows down: the play says where (act4b-hall.js reach).
const ROUND_IT={reach:'play',points:both([.62,.78,-.34]),thumbs:both([.72,-.50,.48]),grip:Object.freeze([.34,.46,.22])},RAISED=()=>arms([-1,.16,.14],[.80,.42,-.44]);
// Vivian's arms before her king: the left hand on the knee that is up, the right one on her breast.
const VOW=[limb('Left','arm',[-.86,.60,.12],[-.62,.92,-.14]),limb('Right','arm',[-1,.12,-.30],[.02,.62,.98])];
export const ACT4B_POSES=Object.freeze({
 // ---- the hall (c2-table) ----
 // Upright, her hands in her lap: she looks up at him.
 kneelHall:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.07,0],[1,.09,0],[1,.08,0],[1,.04,0]),KNEES(),arms([-.96,.26,.10],[-.34,1,-.40])),points:both([-.45,1,-.35])}),
 // The same with what he has given her in both hands, before her breast.
 holdOrb:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.8,chains:L(back([1,.08,0],[1,.12,0],[1,.16,0],[1,.16,0]),KNEES(),RAISED()),...ROUND_IT}),
 // Bowed over it, and she cannot get her head up again.
 bowOrb:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:1.1,back:.42,chains:L(back([1,.50,0],[1,.78,0],[1,.98,0],[1,1.15,0]),KNEES(),RAISED()),...ROUND_IT}),
 // Vivian before her king: on one knee, the head bowed, a hand on her breast, the other on the knee that is up; and lower, as he dismisses them.
 vassal:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.22,0],[1,.32,0],[1,.40,0],[1,.80,0]),limb('Left','leg',[.02,1,.16],[-1,-.04,-.02]),limb('Right','leg',[-1,.10,-.10],[-.10,-1,0]),[foot('Left',[-.22,1,.04]),foot('Right',[-.30,-1,0])],
  ...VOW)}),
 vassalLow:Object.freeze({clip:'Idle_Stand',rest:'all',seconds:.9,chains:L(back([1,.46,0],[1,.70,0],[1,.85,0],[1,1.30,0]),limb('Left','leg',[.02,1,.16],[-1,-.04,-.02]),limb('Right','leg',[-1,.10,-.10],[-.10,-1,0]),[foot('Left',[-.22,1,.04]),foot('Right',[-.30,-1,0])],
  ...VOW)}),
});
