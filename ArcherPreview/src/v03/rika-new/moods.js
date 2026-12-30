// What her face says with her own lines of chapter 1 (data/chapter1.js): until now nobody could see it, the old Rika has a mouth and lids and no expressions. She is twenty-eight and used to keeping her
// face: most lines have none; and what is only thought is thought with the lips shut (face.js heroFace). By dialogue and line; a line that has a mood of its own keeps it.
// Loaded with the new Rika alone; written into the chapter's copy of its lines (i18n.js cloneChapter), the words themselves are never touched.
export const HERO_MOODS=Object.freeze({
 'forest-home':{0:'smile'},'ambush-scene':{1:'surprised',4:'angry'},'driver-wagon':{2:'smile'},'inn-arrive':{0:'worried'},'chief-greet':{1:'smile'},'chief-report':{6:'sad',7:'worried'},
 'village-return':{0:'smile'},'inn-greet':{2:'smile'},'jeffrey-gate':{1:'smile'},'elder-greet':{1:'warm'},'herbalist-greet':{2:'smile'},'youth-greet':{1:'warm'},
 'instructor-greet':{1:'smile',3:'worried'},'instructor-call':{5:'warm'},'instructor-joachim':{0:'worried'},
 'raid-start':{1:'angry'},'alpha-start':{0:'angry'},'bear-start':{0:'angry'},'hobgoblin-start':{0:'angry'},
 'youth-errand':{2:'smile'},'youth-errand-done':{3:'sad'},'elder-errand':{2:'smile'},'jeffrey-waves-done':{2:'warm'},'driver-fang':{2:'smile'},'driver-alpha-done':{2:'smile'},
 'jeffrey-truth':{5:'worried'},'herbalist-poison':{0:'worried'},'chief-halian':{1:'worried',8:'worried'},
 'clue-sword':{0:'sad',1:'sad',2:'worried'},'clue-armor':{0:'sad',1:'worried',2:'sad'},'clue-cave':{0:'sad',1:'worried'},'jeffrey-witch':{1:'worried',7:'smile'},
 'elena-start':{2:'worried',4:'surprised'},'elena-plea-prayer-book':{0:'worried'},'elena-plea-chalice':{0:'worried'},'elena-plea-alchemy-journal':{0:'worried'},'elena-omen':{0:'sad',3:'worried'},'elena-fall':{0:'sad'},
 'elena-shroud':{0:'angry',1:'worried'},'elena-seal':{1:'worried'},'elena-gone':{0:'worried'},
 'home-again':{5:'sad'},'home-father':{1:'smile',3:'worried'},'chief-ghoul':{1:'sad',2:'worried',4:'sad',14:'worried'},'inn-ending':{1:'sad',2:'sad'},'father-depths':{1:'worried'},'father-depths-done':{1:'tired'},
});
// Hers alone, whoever else speaks in the same talk. -> how many lines have one now.
export function giveMoods(dialogues,who='나'){
 let given=0;for(const [id,moods] of Object.entries(HERO_MOODS)){const lines=dialogues?.[id];if(!lines)continue;for(const [index,mood] of Object.entries(moods)){const line=lines[index];if(line?.who!==who)continue;if(!line.mood)try{line.mood=mood;}catch{/* a frozen line stays as it is */}if(line.mood)given++;}}return given;
}
