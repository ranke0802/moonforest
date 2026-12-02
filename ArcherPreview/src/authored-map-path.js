// Where a registered authored map is published. 0.1 is frozen with authored/maps/<map>.json at its approved
// bytes, so a later revision goes beside it as authored/maps/<map>.r<revision>.json (2026-12-02: the release
// build refused to change 0.1's plains file). Used by the loader, the site build and apply-authored-map.
export function authoredMapFile(mapId,revision){return `authored/maps/${mapId}.r${revision}.json`;}
export function authoredMapPath(mapId,path){
 if(typeof mapId!=='string'||typeof path!=='string'||!/^[a-z][a-z-]*$/.test(mapId))return false;
 return path===`authored/maps/${mapId}.json`||new RegExp('^authored/maps/'+mapId+'\\.r[1-9][0-9]{0,8}\\.json$').test(path);
}
