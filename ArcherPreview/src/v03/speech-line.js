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

// ----- everybody but Elena (user 2026-12-28: "엘레나 이외 캐릭터들 말할 때 입이 너무 작위적인데", "입모양은 d안으로 가자") -----
// A mouth that went from shut to wide open at every syllable was open nine tenths of the time. Here a word is said, not each of its syllables: half open ('a' never, 'e', 'o') on the way to
// wide open ('A', 'E', 'O') and between two shapes, the lips together at m, b and p, at commas and full stops, wide where a phrase begins and less and less towards its end.
// Whose sheet speaks like this: face-sheet.js `phrased`. Worked out once, when a line begins.
// Seconds: how long a mouth stands at least, how long the lips meet, how long the half open one stands on the way; still: whoever has not moved for so long lets the lips meet before the next word. wide: from how loud on a mouth is wide open; fall: what a phrase has lost
// at its end; loud, soft: a phrase that ends in ! or in dots.
export const PHRASE=Object.freeze({least:.19,meet:.055,half:.05,close:.075,still:.3,wide:.6,fall:.45,loud:1.15,soft:.8});
// The shape of each middle letter of hangul (MIDDLE above has the same order), and how far it opens.
const SHAPE='AEAEEEEEOAEOOOEEEOEEE',SIZE=[1,.8,1,.8,.85,.75,.85,.75,.85,1,.8,.8,.85,.4,.85,.75,.4,.4,.3,.35,.35],LIPS=new Set([6,7,8,17]);   // LIPS: ㅁ ㅂ ㅃ ㅍ before the vowel
const OPEN={a:['A',1],e:['E',.75],i:['E',.35],o:['O',.85],u:['O',.4],y:['E',.35]},LIP_KANA=new Set([...'まみむめもばびぶべぼぱぴぷぺぽ']),HANZI=[['A',1],['E',.75],['O',.8],['A',.9],['E',.4]];
const SMALL_KANA=new Set([...'ゃゅょぁぃぅぇぉっ']),isHan=code=>code>=0x3400&&code<=0x9fff,isWord=ch=>/[\p{L}\p{N}]/u.test(ch);
/** The syllables of a line, whatever its language: {at, time, shape, size, lips (they meet before it), shut (and after it), word, phrase, first (of its word)}; and the phrases: how loud each is. */
export function syllablesOf(text){
 const rows=[],phrases=[1],chars=[...String(text??'').normalize('NFC')],japanese=chars.some(ch=>ch>='ぁ'&&ch<='ヿ');let at=0,word=0,first=true,near=false,lips=false,run=0,before='';
 const put=(shape,size,o={})=>{rows.push({at,time:o.time??1,shape,size,lips:!!(o.lips||lips),shut:!!o.shut,word,phrase:phrases.length-1,first});at+=o.time??1;first=false;lips=false;};
 const cut=()=>{if(!first)word++;first=true;near=lips=false;run=0;};
 // Latin letters: a vowel, or several together, is one syllable; m, b and p before it bring the lips together, at the end of a word they stay so.
 const letters=(from)=>{let end=from;while(end<chars.length&&(/\p{Script=Latin}|\p{M}/u.test(chars[end])||chars[end]==="'"||chars[end]==='’'))end++;
  const word=chars.slice(from,end).map(ch=>ch.normalize('NFD')[0].toLowerCase()),vowels=word.filter(ch=>OPEN[ch]).length;
  for(let i=0;i<word.length;i++){const of=OPEN[word[i]],mute=word[i]==='e'&&i===word.length-1&&vowels>1&&i>1&&!OPEN[word[i-1]]&&chars[from+i]==='e'||word[i]==='y'&&i===0&&vowels>1;
   if(of&&!mute){if(near&&rows.length){const last=rows[rows.length-1];last.time+=.25;at+=.25;if(of[1]>last.size)[last.shape,last.size]=of;}else put(...of);near=true;}
   else{near=false;if('mbp'.includes(word[i])){let more=false;for(let j=i+1;j<word.length;j++)more||=!!OPEN[word[j]]&&!(word[j]==='e'&&j===word.length-1&&vowels>1&&chars[from+j]==='e');if(more)lips=true;else if(rows.length&&!first)rows[rows.length-1].shut=true;}}}
  near=false;return end-1;};
 for(let i=0;i<chars.length;i++){
  const ch=chars[i],code=ch.codePointAt(0);
  if(SENTENCE.has(ch)||COMMA.has(ch)){
   if(rows.length&&rows[rows.length-1].phrase===phrases.length-1){phrases[phrases.length-1]=/[!！]/.test(ch)?PHRASE.loud:/[…‥]/.test(ch)||ch==='.'&&chars[i+1]==='.'?PHRASE.soft:1;at+=SENTENCE.has(ch)?1.8:.9;phrases.push(1);}else if(/[!！]/.test(ch)&&phrases.length>1)phrases[phrases.length-2]=PHRASE.loud;
   cut();before='';continue;
  }
  if(!isWord(ch)){if(/\s/.test(ch))cut();before='';continue;}
  if(code>=0xac00&&code<=0xd7a3){const n=code-0xac00,v=Math.floor(n/28)%21;put(SHAPE[v],SIZE[v],{lips:LIPS.has(Math.floor(n/588)),shut:SHUT.has(n%28)});continue;}
  const plain=code>=0x30a1&&code<=0x30f6?String.fromCodePoint(code-0x60):ch,kana=KANA.indexOf(plain),kind=isHan(code)?'han':code>=0x30a1&&code<=0x30fc?'kata':kana>=0?'hira':'';
  // Nothing parts the words of Japanese and Chinese: a new one begins where a picture letter follows a kana, and after two picture letters.
  if(kind&&(kind!=='hira'&&before&&before!==kind||kind==='han'&&!japanese&&run>=2))cut();
  if(kind)before=kind;
  if(kana>=0){
   if(plain==='ん'){if(rows.length&&!first){rows[rows.length-1].time+=.7;at+=.7;}continue;}
   if(SMALL_KANA.has(plain)&&rows.length&&!first){const last=rows[rows.length-1];if(plain!=='っ')[last.shape,last.size]=plain==='ゅ'||plain==='ぅ'?['O',.4]:plain==='ょ'||plain==='ぉ'?['O',.85]:plain==='ぃ'?['E',.35]:plain==='ぇ'?['E',.75]:['A',1];else{last.time+=.6;at+=.6;}continue;}
   const sound=SOUND[kana];put(...OPEN[sound.toLowerCase()]??OPEN.u,{lips:LIP_KANA.has(plain)});continue;
  }
  if(ch==='ー'){if(rows.length){rows[rows.length-1].time++;at++;}continue;}
  if(kind==='han'){run++;put(...HANZI[code%5],{time:1.1});continue;}
  if(/\p{Script=Latin}/u.test(ch)){i=letters(i);continue;}
  put('E',.5);   // a number, or a letter of another writing
 }
 return {rows,phrases,length:at};
}
/** As mouthPlan: ends[i], seconds at which step i is over; mouths: 'A','E','O' wide, 'e','o' half open, null: lips together; starts: a phrase begins with it. Null for a line without a sound. */
export function phrasePlan(text,seconds){
 const {rows,phrases,length}=syllablesOf(text);if(!rows.length||!(seconds>0))return null;
 const k=seconds/length,steps=[],half=mouth=>mouth==='O'||mouth==='o'?'o':'e',count=new Array(phrases.length).fill(0),P=PHRASE;for(const row of rows)count[row.phrase]++;
 // Said faster than a syllable in .12 seconds, everything in it is as much shorter.
 const quick=Math.min(1,k/.12),least=P.least*quick,meet=P.meet*quick,way=P.half*quick;
 const put=(t,mouth,start=false)=>{const last=steps[steps.length-1];if(last&&t<=last.t+1e-4){last.mouth=mouth;last.start||=start;return;}if(last&&last.mouth===mouth){last.start||=start;return;}steps.push({t,mouth,start});};
 put(0,null);let now=null,since=-9,done=0;
 rows.forEach((row,i)=>{
  const before=rows[i-1],after=rows[i+1],begins=!before||before.phrase!==row.phrase,ends=!after||after.phrase!==row.phrase,from=row.at*k,till=(row.at+row.time)*k;done=begins?0:done+1;
  const loud=row.size*phrases[row.phrase]*(1-P.fall*done/count[row.phrase])*(row.first?1.08:.92),mouth=loud>=P.wide?row.shape:half(row.shape);let t=from;
  const last=steps[steps.length-1],meets=!begins&&(row.lips||last.mouth===half(mouth)&&mouth===half(mouth)&&from-last.t>(row.first?P.still:P.still*1.5)),fresh=begins||t-since>=least*(row.first?.7:1);
  if(meets){put(t-meet*.35,null);t+=meet*.65;}
  if(fresh||now===null){if(now!==mouth||meets)since=from;if(mouth!==half(mouth)){put(t,half(mouth),begins);put(t+way,mouth);}else put(t,mouth,begins);now=mouth;}
  else if(meets)put(t,half(now));
  if(ends){if(now!==half(now))put(Math.max(t+way*1.5,till-P.close*quick),half(now));put(till,null);now=null;since=-9;}
  else if(row.shut&&!after.lips){put(Math.max(t+way*1.5,till-meet),null);now=null;}
 });
 // What would stand for less than a frame of a slow phone (.034 seconds) is left out: the mouth before it stays; and nothing begins after the line is over.
 const kept=[];steps.forEach((step,i)=>{
  if(step.t>=seconds-1e-3)return;const last=kept[kept.length-1],end=Math.min(seconds,steps[i+1]?.t??seconds);
  if(last&&(last.mouth===step.mouth||end-step.t<P.least*.18*quick&&i+1<steps.length)){last.start||=step.start;return;}kept.push(step);
 });
 return {mouths:kept.map(s=>s.mouth),starts:kept.map(s=>s.start),ends:Float32Array.from(kept,(_,i)=>i+1<kept.length?kept[i+1].t:seconds),asks:/[?？]\s*["'”’」』)]*\s*$/.test(String(text)),phrased:true};
}
