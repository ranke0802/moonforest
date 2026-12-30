// node scripts/start-content.mjs --desktop <diary.json> --touch <diary.json>
// Writes src/generated/start-content.json: which packs and files of assets/ a first visit asks for before the title stands, on a computer and on a phone. The page asks for them itself then (scripts/preload-start-chunks.mjs, src/files-ahead.js).
// A diary is what a FIRST visit left behind (nothing in any store): {marks:[[name,ms],…], files:[[address,start,…]|{url,at},…]}, taken at the title with the lines below or by a run of the start in Node.
//   JSON.stringify({marks:__moonforestLoadMarks,files:performance.getEntriesByType('resource').map(e=>[e.name,Math.round(e.startTime),e.initiatorType])})
// Old names do no harm: a file that is no longer in the release is left out by the build, and one that nobody asks for is let go of. New ones are missed (a second or two of the first visit): anew when the first map or the heroine gets other files.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {BONES_OF,GEAR_FILES,UNSEEN_FILES} from '../src/v03/rika-new/old-skin.js';
const root=resolve(import.meta.dirname,'..'),OUT=resolve(root,'src/generated/start-content.json'),index=JSON.parse(readFileSync(resolve(root,'public/assets/resource-index.json'),'utf8'));
const nobody=new Set([...UNSEEN_FILES,...BONES_OF,...Object.values(GEAR_FILES).flat()]),known=[...index.bundles.map(pack=>pack.url),...Object.keys(index.files).filter(name=>!nobody.has(name)).map(name=>'content/'+name)];
export function listOf(diary){
 // (from load:files on the line brings what comes after the menu: src/first-picture.js)
 const end=(diary.marks.find(mark=>mark[0]==='load:files')??diary.marks.find(mark=>mark[0]==='load:complete'))?.[1]??Infinity,out=[];
 for(const row of diary.files){
  // (kind: who asked. In a browser without the game's worker the models are read past the store once more, by XMLHttpRequest: only what the downloads asked for counts)
  const [url,at,kind]=Array.isArray(row)?[row[0],row[1],row.length>3?row.at(-1):row[2]]:[row.url,row.at];if(at>end||kind&&!/^(?:fetch|img)$/.test(kind))continue;const name=String(url).split('?')[0].split('/').at(-1);if(name.length<40)continue;
  // (a diary may have only the last letters of a long name)
  const path=known.find(path=>path.endsWith('/'+name))??known.find(path=>path.endsWith(name.slice(-40)));if(path&&!out.includes(path))out.push(path);
 }
 // A run in Node has no store, so nothing comes in packs there: they are put together here as the game does it (src/resource-index.js planResourceTransfers): a pack is fetched when every file in it is wanted.
 if(out.some(path=>path.startsWith('bundles/')))return out;
 // Decoders, sky and the loading picture are not asked for there either; every start wants them.
 const list=name=>JSON.parse(readFileSync(resolve(root,'public/assets/'+name+'.json'),'utf8')),first=[...Object.values(list('ktx2-decoder').urls),list('meshopt-decoder').url,list('sky').texture,list('map-loading-art').artworks['great-plains'].url].map(path=>'content/'+path.split('/').at(-1));
 out.unshift(...first.filter(path=>known.includes(path)&&!out.includes(path)));
 const wanted=new Set(out.map(path=>path.slice(8))),packs=[];for(const pack of index.bundles)if(pack.files.every(name=>wanted.has(name))&&pack.bytes<pack.unpackedBytes+1024){packs.push(pack.url);for(const name of pack.files)wanted.delete(name);}
 return [...packs,...out.filter(path=>wanted.has(path.slice(8)))];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=flag=>{const i=process.argv.indexOf(flag);if(i<0)throw new Error('Which diary for '+flag+'?');return listOf(JSON.parse(readFileSync(process.argv[i+1],'utf8')));},desktop=read('--desktop'),touch=read('--touch');
 const lists={all:desktop.filter(path=>touch.includes(path)),desktop:desktop.filter(path=>!touch.includes(path)),touch:touch.filter(path=>!desktop.includes(path))};
 const size=path=>path.startsWith('bundles/')?index.bundles.find(pack=>pack.url===path).bytes:index.files[path.slice(8)],MB=list=>(list.reduce((sum,path)=>sum+size(path),0)/1e6).toFixed(1);
 writeFileSync(OUT,JSON.stringify(lists,null,1)+'\n');for(const name in lists)console.log(name,lists[name].length,'files',MB(lists[name]),'MB');
}
