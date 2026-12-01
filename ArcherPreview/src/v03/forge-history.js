import {FORGE_RULES,gradeLabel} from './town-items.js';
import {t} from './i18n.js';

const grades={P:'Perfect',S:'Success',N:'Near miss',F:'Failed'};
export function forgeHistory(doc,level,history=''){
 const track=doc.createElement('div'),labels=[];
 track.className='mf-forge-history';track.setAttribute('role','img');
 for(let i=0;i<FORGE_RULES.maxLevel;i++){
  const code=i<level?(history?.[i]??'?'):'empty';
  const label=grades[code]?gradeLabel(grades[code]):t(code==='empty'?'forge.untried':'forge.unrecorded');
  const cell=doc.createElement('i');
  cell.dataset.grade=code;cell.title=(i+1)+' · '+label;cell.setAttribute('aria-hidden','true');
  track.append(cell);if(i<level)labels.push(cell.title);
 }
 track.setAttribute('aria-label',t('shop.forgeCount')+' '+level+' / '+FORGE_RULES.maxLevel+(labels.length?' · '+labels.join(', '):''));
 return track;
}
