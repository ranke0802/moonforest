// The controls, in one window (settings > controls). Its words are those of the first lessons and tips, so the guide and
// the lesson never say two things. 0.4: the longsword without a shield is how Rika fights; what a shield adds is named
// so, and the two of chapter 2 have their keys here too.
import {t} from './i18n.js';

// [name, {keys, touch}] in the order they stand. hint(id)/tip(id): a lesson or tip of chapter 1, in the player's language.
export function guideRows({hint,tip}){
 const own=name=>[t('guide.'+name),{keys:t('guide.'+name+'Keys'),touch:t('guide.'+name+'Touch')}],from=row=>[row?.title??row?.text,row];
 const shield=(name,row)=>[t('guide.withShield',{name}),row],both=key=>({keys:t(key),touch:t(key)});
 return [
  from(hint('move')),from(hint('camera')),[t('guide.dodge'),hint('dodge')],from(tip('sprint')),own('jump'),own('air'),
  [t('guide.combo'),hint('attack')],from(hint('cut')),own('thrust'),from(tip('lines')),own('answer'),from(tip('heavy-hunt')),from(tip('grapple')),
  from(tip('stamina')),from(tip('potion')),from(tip('talk')),own('menus'),
  own('swap'),own('light'),
  shield(t('guide.guard'),hint('guard')),shield(t('guide.justGuard'),both('guide.justGuardText')),shield(t('guide.airGuard'),{keys:t('guide.airGuardKeys'),touch:t('guide.airGuardTouch')}),shield(hint('push')?.text,hint('push')),shield(hint('heavy')?.text,hint('heavy')),
 ].filter(([name,row])=>name&&row?.keys&&row.touch);
}
export function mountControlsGuide(doc,content){
 const dialog=doc.getElementById('help-dialog');if(!dialog||dialog.querySelector('.v03-guide'))return;
 const rows=guideRows({hint:id=>content.COMBAT_HINTS?.find(row=>row.id===id),tip:id=>content.TIPS?.find(row=>row.id===id)});
 const make=(tag,className,text)=>{const node=doc.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const guide=make('section','v03-guide'),list=make('dl','v03-guide-list');
 guide.append(make('h2','v03-guide-title',t('settings.controls')),make('p','v03-guide-mode is-touch',t('guide.touch')),make('p','v03-guide-mode is-keys',t('guide.keys')));
 for(const [name,row] of rows){const item=make('div','v03-guide-row');item.append(make('dt','',name),make('dd','is-touch',row.touch),make('dd','is-keys',row.keys));list.append(item);}
 guide.append(list);dialog.append(guide);
}
