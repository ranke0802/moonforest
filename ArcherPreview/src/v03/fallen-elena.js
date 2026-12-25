// The Fallen Saint of 0.4 (user 2026-12-25: "내가 생각하는 타락한 성녀 엘레나는 새로만든 엘레나에 보라색 로브를 쓰고있는 형태임", "사람이 바뀌는 건 아니니까"): the
// apprentice of chapter 2 herself, her face, hair and body, in a hooded violet robe over the dress that has old blood on it, her emblem broken, her eyes dead,
// her hair gone white with the shock and her skin pale
// (scripts/cast-rig/fallen/; Docs/0.4). One model for chapter 1's boss (fallen-boss.js) and chapter 2's cast (cast-direct.js 'fallen-elena'). 0.3 and the witch
// she becomes are as they were. ?fallen=old (or globalThis.moonforestNewFallen=false before she is loaded) shows the one before her; whichever is off is not loaded.
// Another colour of her clothes is another picture in the same places: only the model file changes.
export const newFallen=()=>globalThis.moonforestNewFallen??!/[?&]fallen=old\b/.test(globalThis.location?.search??'');
// Her files into the browser's own store on the way to the cave, behind everything else that is loading (next-map-prefetch.js). Once a session.
let asked=false;
export function fetchFallen({get=globalThis.fetch}={}){if(asked||!get)return;asked=true;for(const url of [FALLEN_ELENA.url,FALLEN_ELENA.faces.url])try{void Promise.resolve(get(url,{priority:'low'})).then(response=>response?.arrayBuffer?.()).catch(()=>{asked=false;});}catch{asked=false;}}
export const FALLEN_ELENA=Object.freeze({
 url:new URL('./models/fallen-elena.glb',import.meta.url),height:1.65,
 // Only what she is seen to wear: sad, pain, tears, closed and lowered eyes, their lids, and the vowels.
 faces:Object.freeze({id:'fallen-elena',url:new URL('./models/fallen-elena-faces.ktx2',import.meta.url).href,data:()=>import('./data/faces-fallen-elena.json',{with:{type:'json'}})}),
 // Knees together, sat back on them, the robe closed round them (the turn's kneel); and how she lies at the end of the last fall.
 poses:Object.freeze({kneel:Object.freeze({clip:'Pull_Radish',time:2.2}),down:'Fallen_Still',rest:Object.freeze({LeftArm:[-.35,.67,.66],LeftForeArm:[-.1,.99,.13]})}),
});
