// Which shader programs a place needs, known before anybody asks (2026-12-30). With program-queue.js.
//
// A list is the texts themselves, in the order they are asked for. It is used only by comparing whole texts, so a list from another version
// of the game can cost a little of the graphics process' time and nothing else: what does not fit is not taken, and is built as usual.
//
// Every device writes its own list while the game runs and keeps it for the next time (Cache Storage, one entry a place: about a hundred
// programs are 3.6 million characters, packed about a fortieth of that). The first visit has the lists that came with the game, if any.
//
// A list that no longer fits is noticed at once: of STALE programs asked for one after the other no more than FITTING are in it, and the rest is let go.
// A list from another release of the game (`release`) may have lost most of its programs: nothing of it is built before the game has asked for one that is in it.
// The list that came with the game was written on one kind of phone (scripts/record-programs.mjs). Another device writes other texts; so nothing of it
// is built before the game itself has asked for one that is in it.
// Unless it was written for this very kind of device from this very release (`trusted`; scripts/start-programs/run.mjs writes one for phones and one for computers, with every build that is published): then it is offered at once, while the files come,
// and it goes before what the device has written with another release. Should it be wrong all the same, it goes like any other (STALE).
// What is asked for before a list is there is held against it afterwards, not at once: until 2026-12-30, 20:30 a list that came late was thrown away for eight questions it had never heard.
// A program of a list may be marked `later`: nobody has seen it before the menu stood (the game's own lists: written down as they are made; the device's: what it asked for after the menu came). It is not built ahead, and who can do without it does not
// wait for it (program-queue.js withoutWaiting, isLater).
// Lifetime: texts are held from the question until settle(); a list goes when the next one begins. Off with ?fast-programs=0.
export const PROGRAM_CACHE='moonforest-programs-v1';
export const STALE=8,FITTING=2,AGE_LIMIT=4;
const FORMAT=1,MOST=400;

/** 53 bits of both texts: whether a program is already there. Texts that are handed to the driver are compared whole. */
export function programHash(v,f){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(const text of [v,f])for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return (4294967296*(2097151&b)+(a>>>0)).toString(36);
}

/** Texts of one engine are the same lines over and over: each is kept as runs of lines that stood somewhere before. A generator, one text a step. */
export function* packPrograms(rows,tag=null){
 const lines=[],places=new Map(),runs=[],known=new Map(),programs=[],keys=[],ages=[],later=[];
 const add=text=>{
  const own=text.split('\n'),run=[];
  for(let i=0;i<own.length;){
   let at=-1,most=0;
   for(const p of places.get(own[i])??[]){let n=1;while(i+n<own.length&&p+n<lines.length&&lines[p+n]===own[i+n])n++;if(n>most){most=n;at=p;}}
   if(!most){at=lines.length;most=1;lines.push(own[i]);const list=places.get(own[i]);if(list){list.push(at);if(list.length>24)list.shift();}else places.set(own[i],[at]);}
   const k=run.length;if(k&&run[k-2]+run[k-1]===at)run[k-1]+=most;else run.push(at,most);
   i+=most;
  }
  return runs.push(run)-1;
 };
 for(const [v,f,key,age=0,late=0] of rows){
  const pair=[];for(const text of [v,f]){let i=known.get(text);if(i===undefined){i=add(text);known.set(text,i);yield;}pair.push(i);}
  programs.push(...pair);keys.push(key);ages.push(age);later.push(late?1:0);
 }
 return {format:FORMAT,tag,lines:lines.join('\n'),runs,programs,keys,ages,...(later.includes(1)?{later}:{})};
}
export function readPrograms(data){
 if(data?.format!==FORMAT||typeof data.lines!=='string'||!Array.isArray(data.runs)||!Array.isArray(data.programs)||!Array.isArray(data.keys)||data.programs.length!==data.keys.length*2||data.keys.length>MOST)return null;
 const lines=data.lines.split('\n'),texts=[];
 const text=i=>{if(texts[i]!==undefined)return texts[i];const run=data.runs[i],out=[];for(let k=0;k<run.length;k+=2)for(let n=0;n<run[k+1];n++)out.push(lines[run[k]+n]);return texts[i]=out.join('\n');};
 return {tag:data.tag??null,length:data.keys.length,key:i=>data.keys[i],age:i=>data.ages?.[i]??0,later:i=>data.later?.[i]===1,pair:i=>[text(data.programs[i*2]),text(data.programs[i*2+1])]};
}
const base64=buffer=>{const bytes=new Uint8Array(buffer);let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);};
const squeeze=data=>new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
const unsqueeze=async body=>JSON.parse(await new Response(body.pipeThrough(new DecompressionStream('gzip'))).text());

/**
 * queue: installProgramQueue(engine). shipped(place): the list that came with the game: a Response with the packed file, or {list} if somebody has unpacked it already (files-ahead.js startPrograms), or null.
 * carry: the lists this device writes are kept in stats.packed as well (?programlist=1), so that a record of a phone can bring them home (scripts/ship-program-lists.mjs).
 * trusted(place): whether the game's list for this place was written for this kind of device from this release. kept(place): the device has written its own list of this place.
 * menu(): the start is over, the menu stands.
 * begin(place): build ahead what this place needed the last time; slice: how many ms at a time the texts may take the script. settle(): a quiet moment, keep what was new.
 */
export function createProgramLists({queue,trusted=()=>false,storage=(()=>{try{return globalThis.caches??null;}catch{return null;}})(),shipped=async()=>null,kept=()=>{},carry=false,release=null,pause=()=>new Promise(resolve=>setTimeout(resolve,0)),now=()=>performance.now(),sliceMs=4,base=globalThis.location?.href??'https://moonforest.invalid/'}={}){
 const stats={place:null,from:null,known:0,later:0,offered:0,asked:0,hits:0,stale:false,kept:0,bytes:0,readMs:0,failed:null};
 const idle={stats,begin:async()=>0,menu(){},settle:async()=>0,dispose(){}};
 if(!queue||queue.stats.mode==='off')return idle;
 const alive=new Set(),spare=new Set();let list=null,turn=0,working=Promise.resolve();
 const address=place=>new URL('__programs__/'+encodeURIComponent(place),base).href;
 async function read(place){
  let own=null;
  try{const stored=await(await storage?.open(PROGRAM_CACHE))?.match(address(place));if(stored?.body)own=readPrograms(await unsqueeze(stored.body));}catch(error){stats.failed=String(error?.message||error).slice(0,120);}
  // After an update the texts may be others: then the list that came with this release is the right one, if there is one for this kind of device.
  if(own&&(own.tag===release||!trusted(place)))return [own,'device'];
  try{const came=await shipped(place),found=readPrograms(came?.list??(came?.ok&&came.body?await unsqueeze(came.body):null));if(found)return [found,'game'];}catch(error){stats.failed=String(error?.message||error).slice(0,120);}
  return own?[own,'device']:[null,null];
 }
 queue.onAsk=(v,f)=>{
  const key=programHash(v,f);alive.add(key);spare.delete(key);if(!list)return key;
  stats.asked++;const known=list.known.has(key);
  if(known){stats.hits++;list.missStreak=0;list.fits?.();}else{list.missStreak=(list.missStreak??0)+1;if(!list.asked.has(key)&&list.fresh.length<MOST)list.fresh.push([v,f,key,0,list.menu?1:0]);}
  list.asked.add(key);list.last.push(known);if(list.last.length>STALE)list.last.shift();
  // Once a list has already achieved healthy hits (e.g. >= STALE hits and >= 1/3 hit rate), do not discard
  // dozens of remaining valid pre-built shaders over a brief localized mismatch burst; drop only on a sustained
  // miss streak (2 * STALE consecutive misses).
  // Likewise, a large cross-release device list that has not offered any GPU compiles yet (offered===0, spare===0)
  // costs zero GPU work while waiting for its first hit; tolerate up to 3 * STALE early misses (e.g. updated
  // sky/ground shaders at map start) so dozens of unchanged monster/cutscene PBR shaders still hit and warm ahead.
  const proven=stats.hits>=STALE&&stats.hits*3>=stats.asked;
  const provenMapDevice=stats.from==='device'&&list.place.startsWith('map:')&&stats.hits>=STALE*3&&stats.hits*3>=stats.asked;
  const waitingLargeDevice=stats.from==='device'&&stats.offered===0&&spare.size===0&&list.known.size>=40;
  const staleNow=list.last.length>=STALE&&list.last.filter(Boolean).length<=FITTING&&(!proven||list.missStreak>=STALE*2)&&(!waitingLargeDevice||list.missStreak>=STALE*3)&&(!provenMapDevice||list.missStreak>=STALE*5);
  if(!stats.stale&&list.known.size&&staleNow&&spare.size+(stats.offered?0:1)>0){stats.stale=true;queue.drop();spare.clear();list.end?.();}
  return key;
 };
 queue.isLater=key=>list?.late.has(key)===true;
 // A program that is gone is wanted again the next time.
 queue.onGone=key=>{alive.delete(key);};
 return {
  stats,
  begin(place,{slice:most=sliceMs}={}){
   list?.end?.();
   const mine=++turn,own=list={place,known:new Map(),fresh:[],asked:new Set(),late:new Set(),menu:false,book:null,fits:null,last:[],missStreak:0};queue.light=false;
   Object.assign(stats,{place,from:null,known:0,later:0,offered:0,asked:0,hits:0,stale:false});
   return (async()=>{
    const started=now(),[book,from]=await read(place);if(mine!==turn)return 0;
    // What the last place's list had and nobody asked for goes, but for what this place knows, too: its programs and texts would lie there for good.
    if(spare.size){const known=new Set(book?Array.from({length:book.length},(_,i)=>book.key(i)):[]);queue.drop((v,f)=>known.has(programHash(v,f)));for(const key of [...spare])if(!known.has(key))spare.delete(key);}
    if(!book)return 0;
    own.book=book;stats.from=from;stats.known=book.length;let slice=now(),n=0;
    for(let i=0;i<book.length;i++){own.known.set(book.key(i),i);if(book.later(i))own.late.add(book.key(i));}
    // Only a start has a menu to come to; a list that has yet to prove itself says nothing about what may wait.
    const fits=from==='game'?trusted(place):book.tag===release;if(place.startsWith('start')&&fits&&!own.menu){queue.light=own.late.size>0;stats.later=own.late.size;}else own.late.clear();
    // What was asked for while it was on its way: does it know that?
    const before=[...own.asked].map(key=>own.known.has(key));stats.hits=before.filter(Boolean).length;own.last=before.slice(-STALE);
    const offer=async()=>{
     for(let i=0;i<book.length;i++){
      const key=book.key(i);if(alive.has(key)||spare.has(key)||own.late.has(key))continue;
      if(stats.stale||mine!==turn)break;
      if(queue.offer([book.pair(i)])){n++;spare.add(key);}
      if(now()-slice>=most){await pause();slice=now();}
     }
     if(mine===turn){stats.offered=n;stats.readMs=now()-started;}
     return n;
    };
    // Nobody waits for the moment in which a list of another device proves right.
    if(!fits&&![...own.asked].some(key=>own.known.has(key))){
     void new Promise(resolve=>{own.fits=resolve;own.end=resolve;}).then(()=>{own.fits=null;if(mine!==turn||stats.stale)return 0;slice=now();return offer();}).catch(error=>{stats.failed=String(error?.message||error).slice(0,120);});return 0;
    }
    return offer();
   })();
  },
  /** The menu stands: what is asked for from here on is for later, and so it is written down for the next start. */
  menu(){if(list)list.menu=true;queue.release?.();},
  // What was new is put before what was known and not wanted this time; that ages, and goes after a few times, or at once if most of the list no longer fits.
  settle(){
   const own=list;if(!own?.fresh.length)return working;
   const fresh=own.fresh;own.fresh=[];
   return working=working.catch(()=>{}).then(async()=>{
    if(!storage)return 0;const {book}=own,byKey=new Map(fresh.map(row=>[row[2],row])),rows=[];
    for(const key of own.asked){const row=byKey.get(key);if(row)rows.push(row);else if(own.known.has(key)){const i=own.known.get(key);rows.push(i<0?null:[...book.pair(i),key,0,book.later(i)?1:0]);}}
    const used=rows.length,old=[];if(book)for(let i=0;i<book.length;i++)if(!own.asked.has(book.key(i))&&book.age(i)+1<AGE_LIMIT)old.push([...book.pair(i),book.key(i),book.age(i)+1,book.later(i)?1:0]);
    if(old.length<used)rows.push(...old);
    const packing=packPrograms(rows.filter(Boolean).slice(0,MOST),release);let step=packing.next(),slice=now();
    while(!step.done){if(now()-slice>=sliceMs){await pause();slice=now();}step=packing.next();}
    const bytes=await squeeze(step.value);
    try{await(await storage.open(PROGRAM_CACHE)).put(address(own.place),new Response(bytes,{headers:{'Content-Type':'application/gzip'}}));stats.kept=step.value.keys.length;stats.bytes=bytes.byteLength;if(carry)(stats.packed??={})[own.place]=base64(bytes);kept(own.place);}
    catch(error){stats.failed=String(error?.message||error).slice(0,120);return 0;}
    // From here on this is the list of the place: what is new next is added to it.
    own.book=readPrograms(step.value);own.known=new Map(step.value.keys.map((key,i)=>[key,i]));
    return stats.kept;
   });
  },
  dispose(){turn++;list?.end?.();list=null;alive.clear();spare.clear();queue.onAsk=queue.onGone=queue.isLater=null;},
 };
}
