// What a mouth does with a line (user 2026-12-26, the coachman: "클로즈업 되는 만큼 좀 디테일 챙겨주고 싶음"): its own vowels in their order, the lips shut where the words have them
// shut and where a sentence breathes, in the time that the line takes (typewriter.js speakingMs). Every language of the game: hangul and kana by their letters, Latin letters
// by their vowels, hanzi by a fixed turn, since their sound is not in them. A row is made when somebody begins a line; nothing is made while he speaks.
const SENTENCE=new Set([...'.!?…。！？‥\n']),COMMA=new Set([...',、，;；:：—']);
// hangul: which mouth each middle letter has, ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ; final letters that shut the lips: ㅁ ㅂ ㅄ ㅍ ㄻ ㄿ
const MIDDLE='AEAEAEAEOAEEOOAEOOEEE',SHUT=new Set([10,14,16,17,18,26]);
// kana: a i u e o by the row of the table; small ones like the great.
const KANA=[...'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをん'],
 SOUND='AAIIUUEEOOAAIIUUEEOOAAIIUUEEOOAAII-UUEEOOAIUEOAAAIIIUUUEEEOOOAIUEOAAUUOOAIUEOAAIEO-';
const LATIN={a:'A',e:'E',i:'E',o:'O',u:'O',y:'E'};
/** One step of a line: the mouth ('A','E','O', null: lips together), how long it stands against the others, and whether a phrase begins with it. */
export function mouthsIn(text){
 const rows=[];let fresh=true,last=null;const put=(mouth,time,opens=true)=>{rows.push({mouth,time,start:fresh&&opens&&mouth!==null});if(mouth!==null&&opens)fresh=false;last=mouth;};
 for(const ch of String(text??'').normalize('NFC')){
  if(SENTENCE.has(ch)){if(rows.length&&last!==null)put(null,1.8);else if(rows.length)rows[rows.length-1].time=1.8;fresh=true;continue;}
  if(COMMA.has(ch)){if(rows.length&&last!==null)put(null,.9);fresh=true;continue;}
  const code=ch.codePointAt(0);
  if(code>=0xac00&&code<=0xd7a3){const n=code-0xac00,end=n%28;put(MIDDLE[Math.floor(n/28)%21],SHUT.has(end)?.72:1);if(SHUT.has(end))put(null,.32);continue;}
  const kana=KANA.indexOf(code>=0x30a1&&code<=0x30f6?String.fromCodePoint(code-0x60):ch);
  if(kana>=0){const sound=SOUND[kana];if(sound==='-')put(null,.7);else put(sound==='I'?'E':sound==='U'?'O':sound,1);continue;}
  if(code>=0x3400&&code<=0x9fff){put('AEOAE'[code%5],1.1);continue;}
  const letter=ch.normalize('NFD')[0].toLowerCase(),vowel=LATIN[letter];
  // two vowels together are one sound; m, b and p shut the lips
  if(vowel){if(rows.length&&last!==null&&rows.near)rows[rows.length-1].time+=.25;else put(vowel,1);rows.near=true;}else{rows.near=false;if('mbp'.includes(letter)&&last!==null)put(null,.3);}
 }
 delete rows.near;while(rows.length&&rows[rows.length-1].mouth===null)rows.pop();return rows;
}
/** The same against the clock: ends[i], seconds at which step i is over, for a line of so many seconds. Null for a line without a sound. */
export function mouthPlan(text,seconds){
 const rows=mouthsIn(text);if(!rows.length||!(seconds>0))return null;let sum=0;for(const row of rows)sum+=row.time;const ends=new Float32Array(rows.length);let at=0;rows.forEach((row,i)=>{at+=row.time/sum*seconds;ends[i]=at;});
 return {mouths:rows.map(row=>row.mouth),starts:rows.map(row=>row.start),ends,asks:/[?？]\s*["'”’」』)]*\s*$/.test(String(text))};
}
