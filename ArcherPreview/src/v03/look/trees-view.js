// What is to be seen of every tree: whole, a veil because it stands before the eye, or nothing because the game has taken it away.
// Which tree gives way, and how far, is decided for the whole look in sky-veil.js (ctx.veil, by the list that spotsOf() gives); how it is drawn, trees-draw.js. fade() here does the same for whoever asks by a tree's name.
// While the new trees are worn the game's own rule for its old ones (tree-occlusion.js, which leaves a stub) rests: nobody sees what it would hide. rest(false) and dispose() give it its models back.
const HOLD=Object.freeze({away:.25,back:.40});
// Whether the game has taken a tree away is asked in every picture of those within NEAR metres of her (only there can one be struck, trees-fall.js) and of the others by turns, each within TURNS pictures.
// Every tree in every picture (700 in the plains) cost 0.16 ms of 10. Off: ?fast-treeask=0.
const NEAR=20,TURNS=12,few=!/[?&]fast(-treeask)?=0/.test(globalThis.location?.search??'');
export function createTreeView({map,veil=()=>null,falls=null}){
 const asked=new Map(),resting=new Set();let rows=[],records=null,spots=[],stamp=-1,wait=0,worn=true,disposed=false,turn=0,cx=NaN,cz=NaN,was=false;const close=[];
 const gone=record=>record&&(record.destructionHidden===true||record.authoredSuppressed===true||record.fogVisible===false||record.backdropReplaced===true);
 // An entry of the game's list that nothing can meet: far away, without parts. The game makes it anew by refreshRoots().
 function lull(){
  const o=map?.treeOcclusion;if(!o?.byRoot||!records)return;
  for(const row of rows){const root=records[row.place].record?.root,tree=root&&o.byRoot.get(root);if(!tree||tree.look)continue;const b=tree.index*4;
   const still={...tree,meshes:[],parts:[],crown:null,near:false,nearOnly:false,trunk:false,atLens:false,whole:false,linger:0,coverage:1,target:1,look:row};o.byRoot.set(root,still);o.trees[tree.index]=still;o.treeBounds[b]=o.treeBounds[b+2]=1e12;o.treeBounds[b+1]=o.treeBounds[b+3]=1e12;resting.add(root);}
 }
 function wake(){const o=map?.treeOcclusion,back=[];if(o?.byRoot)for(const root of resting)if(o.byRoot.get(root)?.look&&!root.isDisposed?.())back.push(root);resting.clear();if(back.length)o.refreshRoots(back);}
 // Is it there? True when the answer has changed.
 const stands=(row,away)=>{const none=away||!row.fell&&gone(records[row.place].record)===true;if(none===row.none)return false;row.none=none;return true;};
 const byName=name=>{for(const row of rows)if(records[row.place].id===name)return row;return null;};
 return {
  /** list: the planted rows; places: what they stand for; at: for every spot of ctx.veil the row it belongs to. */
  set(list,places,at=[]){rows=list;records=places;spots=at;stamp=-1;wait=0;cx=NaN;asked.clear();for(const row of rows){row.veil=1;row.none=false;row.cut??=0;}},
  /** One tree gives way (share 0..1 of it stays) until it is asked again with 1. tree: its name in the map's list, or its row. */
  fade(tree,share){const row=typeof tree==='object'?tree:byName(tree);if(!row)return false;if(share>=1&&!asked.has(row))return true;asked.set(row,{to:Math.max(0,Math.min(1,share))});return true;},
  rest(on){worn=on;if(on)lull();else wake();},
  /** No tree gives way or comes back just now (trees-part.js calm). */
  get calm(){return asked.size===0&&(veil()?.changed??stamp)===stamp;},
  /** true when something has changed and the lists must be written again. at: where she stands: only near her can a tree be struck (trees-fall.js). */
  update(dt,at=null){
   if(disposed||!rows.length)return false;if((wait-=dt)<=0){wait=.5;if(worn)lull();}
   let changed=falls?.update(dt,rows,records,at)??false;const away=map?.elenaDomainActive===true,v=veil();
   // All at once when one falls or lies no longer, when the whole land goes or comes back, and when one of those asked now has changed.
   let all=!few||changed||away!==was||!at;
   if(!all){
    if(!((at.x-cx)**2+(at.z-cz)**2<4)){cx=at.x;cz=at.z;close.length=0;for(let i=0;i<rows.length;i++){const row=rows[i];if((row.x-cx)**2+(row.z-cz)**2<(NEAR+2)**2)close.push(row);}}
    for(let i=0;i<close.length;i++)if(stands(close[i],away))all=true;
    turn=(turn+1)%TURNS;for(let i=turn;i<rows.length;i+=TURNS)if(stands(rows[i],away))all=true;
    if(all)changed=true;// where one goes others may go with it: they go in the same picture
   }
   if(all)for(let i=0;i<rows.length;i++)if(stands(rows[i],away))changed=true;
   was=away;
   if(v&&v.changed!==stamp){stamp=v.changed;for(let i=0;i<spots.length;i++){const row=spots[i],share=v.share[i]??1;if(!asked.has(row)&&row.veil!==share){row.veil=share;changed=true;}}}
   for(const [row,a] of asked){const step=dt*.75/(a.to<row.veil?HOLD.away:HOLD.back),d=a.to-row.veil;row.veil=Math.abs(d)<=step?a.to:row.veil+(d<0?-step:step);if(d)changed=true;if(row.veil===1&&a.to===1){asked.delete(row);stamp=-1;}}
   return changed;
  },
  dispose(){if(disposed)return;disposed=true;wake();for(const row of rows)row.veil=1;rows=[];close.length=0;records=null;spots=[];asked.clear();},
 };
}
