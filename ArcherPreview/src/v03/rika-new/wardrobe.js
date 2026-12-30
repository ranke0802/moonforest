// "망토": what the new Rika wears over her shoulders (cloak.js), chosen in the character window under her numbers (character-menu.js, page of worn things): three buttons in one row, like the names of two people
// over it. Everybody of hers changes at once; the picture beside it is drawn anew when the cloth hangs.
//  mountWardrobe({host,changed,hung})   host: the card; changed(): draw the picture again; hung(): a promise, kept when what was chosen can be seen
// Lifetime: the page's; it holds nothing that outlives its three buttons.
import {t} from '../i18n.js';
import {CLOAKS,chooseCloak,cloakChoice} from './cloak.js';

export function mountWardrobe({host,changed=()=>{},hung=()=>Promise.resolve()}){
 if(!host)return null;
 const doc=host.ownerDocument,make=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;};
 const row=make('div','mf-menu-people mf-menu-cloak'),name=make('small','mf-menu-cloak-name',t('char.cloak')),buttons=[];name.id='mf-menu-cloak-name';row.setAttribute('role','group');row.setAttribute('aria-labelledby',name.id);
 const mark=()=>{const now=cloakChoice();for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.cloak===now));};
 for(const id of CLOAKS){
  const button=make('button');button.type='button';button.dataset.cloak=id;button.append(make('span','',t('char.cloak.'+id)));buttons.push(button);row.append(button);
  button.addEventListener('click',()=>{if(!chooseCloak(id))return;mark();changed();void hung().then(changed);});
 }
 mark();host.append(name,row);return {element:row,buttons};
}
