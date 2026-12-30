// "화면 효과" in the settings: a group of its own after the display group, with twelve switches, all on, all off. Works at once (options.js); nothing is built anew. Goes with the settings dialog.
import {LOOK_IDS,SEASONS,change,changeAll,chooseSeason,chosen,landSeason,listen,lookOn} from './options.js';
import {LOOK_INK,LOOK_SEASON,LOOK_TITLE,LOOK_WORDS} from './look-words.js';
import {inkStrength,setInkStrength} from '../../ink-tone.js';
export function mountLookSettings({doc,host,language=()=>'ko'}){
 if(!host||host.querySelector('.mf-look')||!lookOn())return null;
 const id=language(),words=LOOK_WORDS[id]??LOOK_WORDS.ko,[title,allOn,allOff,hint]=LOOK_TITLE[id]??LOOK_TITLE.ko,make=(tag,name,text)=>{const node=doc.createElement(tag);if(name)node.className=name;if(text!==undefined)node.textContent=text;return node;};
 const section=make('details','settings-section mf-look'),body=make('div','settings-section-body'),boxes=new Map();section.id='v04-look-settings';section.append(make('summary','',title),body);body.append(make('small','mf-a11y-note',hint));
 // which season the land wears, first: as the story tells it
 const [called,names,winter]=LOOK_SEASON[id]??LOOK_SEASON.ko,row=make('label','mf-a11y-row mf-look-season'),pick=make('select','quality-select');SEASONS.forEach((key,i)=>{const o=make('option','',names[i]);o.value=key;pick.append(o);});pick.setAttribute('data-look-season','');pick.value=landSeason();pick.addEventListener('change',()=>{chooseSeason(pick.value);});row.append(make('span','',called),pick);body.append(row,make('small','mf-a11y-note',winter));
 const both=make('div','mf-a11y-row mf-look-all');for(const [text,value] of [[allOn,true],[allOff,false]]){const button=make('button','motion-speed-toggle',text);button.type='button';button.addEventListener('click',()=>changeAll(value));both.append(button);}body.append(both);
 // how dark the line round the figures is
 {const [name,tells]=LOOK_INK[id]??LOOK_INK.ko,line=make('label','mf-a11y-row mf-look-ink'),slide=make('input'),out=make('output'),show=()=>{out.textContent=Math.round(inkStrength()*100)+'%';};slide.type='range';slide.min='0';slide.max='100';slide.step='5';slide.value=String(Math.round(inkStrength()*100));slide.setAttribute('aria-label',name);slide.addEventListener('input',()=>{setInkStrength(+slide.value/100);show();});show();const word=make('span','',name);line.title=tells;line.append(word,slide,out);body.append(line);}
 for(const key of LOOK_IDS){const row=make('label','v03-slowfx-row mf-a11y-row'),box=make('input');box.type='checkbox';box.setAttribute('data-look',key);box.checked=chosen(key);box.addEventListener('change',()=>{change(key,box.checked);});row.append(box,make('span','',words[key][0]));body.append(row,make('small','mf-a11y-note',words[key][1]));boxes.set(key,box);}
 const stop=listen(()=>{for(const [key,box] of boxes)box.checked=chosen(key);if(pick.value!==landSeason())pick.value=landSeason();});
 const display=host.querySelector('.settings-display-options')?.closest('.settings-section');if(display?.parentElement===host)display.after(section);else host.append(section);
 return {element:section,dispose(){stop();section.remove();}};
}
