// moves.mjs rika-moves.json OUT.json : of all her recorded clips the four the game shows, their numbers packed: ten thousandths (of a metre, of a turn's four numbers) as whole numbers, base64. page/src/moves.js reads both.
import {readFileSync,writeFileSync} from 'node:fs';
const [,,from,to]=process.argv,d=JSON.parse(readFileSync(from,'utf8')),WANT=['ease','walk','run','back'],list=Array.isArray(d.clips)?d.clips:Object.entries(d.clips).map(([name,c])=>({name,...c}));
const pack=rows=>{const flat=rows.flat(),n=Int16Array.from(flat,v=>Math.round(v*1e4));flat.forEach((v,i)=>{if(!(Math.abs(n[i]/1e4-v)<=.6e-4))throw new Error('a number that does not fit: '+v);});return Buffer.from(n.buffer).toString('base64');};
d.clips=list.filter(c=>WANT.includes(c.name)).map(c=>({...c,hips:pack(c.hips),q:Object.fromEntries(Object.entries(c.q).map(([k,v])=>[k,pack(v)]))}));if(d.clips.length!==WANT.length)throw new Error('clips: '+d.clips.map(c=>c.name));
const text=JSON.stringify(d,(k,v)=>typeof v==='number'?+v.toFixed(4):v);writeFileSync(to,text);console.log('moves',list.length,'clips, of them',d.clips.length,'bytes',text.length);
