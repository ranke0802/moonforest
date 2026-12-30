// The row of the settings dialog that chooses which Rika is shown (flag.js), beside the other rows for making the game. It counts from the next start on.
import {chooseRikaLook,readRikaLook,wantsNewRika} from './flag.js';
export function mountRikaLookSetting({host,t}){
 if(!host||host.querySelector('#v03-rika-look-select'))return null;
 const doc=host.ownerDocument,shown=wantsNewRika(),make=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
 const row=make('label','v03-rika-look-row mf-a11y-row'),select=make('select','quality-select'),note=make('small','v03-rika-look-note mf-a11y-note',t('settings.rikaLookNote'));select.id='v03-rika-look-select';note.setAttribute('role','status');
 for(const look of ['old','new']){const option=make('option','',t(look==='new'?'settings.rikaLookNew':'settings.rikaLookOld'));option.value=look;option.selected=look===readRikaLook({search:''});select.append(option);}
 const change=()=>{chooseRikaLook(select.value);note.textContent=t((select.value==='new')===shown?'settings.rikaLookNote':'settings.rikaLookNext');};
 select.addEventListener('change',change);row.append(make('span','',t('settings.rikaLook')),select);
 const anchor=host.querySelector('#draw-cpu-diagnostics-help')??host.querySelector('label');if(anchor)anchor.after(row,note);else host.append(row,note);
 return {element:row,select,note,dispose(){select.removeEventListener('change',change);row.remove();note.remove();}};
}
