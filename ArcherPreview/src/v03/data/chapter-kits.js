// What the people of a chapter set out with (0.4, user 2026-12-22: "1장이랑 2장 장비 분리해야해"). Every chapter keeps a
// bag, gold, growth, horse and broken scenery of its own (save-slots.js CHAPTER_OWN): what Rika earned stays hers, and
// chapter 2 begins the same way for everyone. Chapter 1 begins with the new game's own bag (town-economy.js).
//
// Chapter 2: Baltan's pupil and the church's saint are trained already (level), carry plain things (gear) and came on a
// horse the church lent them.
export const CHAPTER_KITS=Object.freeze({
 2:Object.freeze({source:'v04-chapter-2-start',gold:200,level:8,horse:true,
  bag:Object.freeze({'field-sword':1,'leather-coat':1,potion:5,'stamina-tonic':2}),
  equipped:Object.freeze({sword:'field-sword',shield:null,armor:'leather-coat'}),quickSlots:Object.freeze(['potion','stamina-tonic'])}),
});
