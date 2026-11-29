// U58 (2026-11-29, player review): the plains view distance was fifteen steps (100~240%),
// which tells a player nothing. 0.3 offers three named steps; a saved step between them
// moves to the nearest one and is saved through the control's own change handler
// (plains-view-distance.js). The values are among PLAINS_VIEW_DISTANCE_STEPS; 240% stays
// the default. Runs once per select, after the shared control has set its value.
export const PLAINS_VIEW_CHOICES=Object.freeze([[1.6,'settings.viewNear'],[2,'settings.viewMid'],[2.4,'settings.viewFar']]);

export function simplifyPlainsDistance(select,t){
 if(!select||select.dataset.v03Steps!==undefined)return;
 select.dataset.v03Steps='';
 const doc=select.ownerDocument,saved=Number(select.value)||PLAINS_VIEW_CHOICES[PLAINS_VIEW_CHOICES.length-1][0];
 let near=PLAINS_VIEW_CHOICES[0][0];
 for(const [value] of PLAINS_VIEW_CHOICES)if(Math.abs(value-saved)<Math.abs(near-saved))near=value;
 select.replaceChildren();
 for(const [value,key] of PLAINS_VIEW_CHOICES){const option=doc.createElement('option');option.setAttribute('value',String(value));option.textContent=t(key);select.append(option);}
 select.value=String(near);
 if(near!==saved)select.dispatchEvent(new doc.defaultView.Event('change'));
}
