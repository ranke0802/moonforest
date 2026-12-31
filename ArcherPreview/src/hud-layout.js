import authoredDefault from './hud-layout-default.json' with {type:'json'};
// User offsets are relative to the viewport, never to a map or camera.
export const HUD_LAYOUT_KEY='moonforest-game-hud-layout-v1';
export const HUD_GROUPS=Object.freeze([
  ['health','#player-hud','체력 · 스태미나',false,.85,1.4],
  ['gold','#gold-balance','골드',false,.85,1.4],
  ['quest','.chapter-stack, .uit-track','의뢰 · 이야기',false,.85,1.4],
  ['tools','.top-actions','상단 도구',false,1,1.25],
  ['map','#dot-minimap','미니맵',false,.85,1.4],
  ['diagnostics','#frame-diagnostics','성능 진단',false,1,1.4],
  ['shield','#guard-button','방패 밀치기 · 말에서 내리기',false,.85,1.25],
  ['potion','#potion-button','물약',false,.85,1.25],
  ['dodge','#dodge-button','회피',false,.85,1.25],
  ['attack','#attack-button','검 공격',false,.85,1.25],
  ['boss','#boss-hud','보스 체력',false,.6,2],
  ['joystick','#joystick','이동 조이스틱',false,.6,2],
  ['travel','#map-travel','이동 안내',false,.6,2],
  ['story','.chapter-story','이야기 버튼',false,.6,2],
  ['interact','.chapter-context','상호작용 버튼',false,.6,2],
  ['fps','.top-actions [data-top-action="fps"]','FPS 표시',false,.6,2],
  ['status','.top-actions [data-top-action="status"]','상태',false,.6,2],
  ['bag','.top-actions [data-top-action="bag"]','가방',false,.6,2],
  ['journal','.top-actions [data-top-action="journal"]','수첩',false,.6,2],
  ['summon','.top-actions [data-top-action="summon"]','소환',false,.6,2],
  ['fullscreen','.top-actions [data-top-action="fullscreen"]','전체화면',false,.6,2],
  ['settings','.top-actions [data-top-action="settings"]','설정',false,.6,2],
  ['chapterDialog','#chapter-dialog','소지품 · 의뢰 창',false,.6,1.4],
  ['summonDialog','#summon-dialog','소환 창',false,.6,1.4],
  ['settingsDialog','#motion-speed-dialog','설정 창',false,.6,1.4],
  ['mapDialog','#minimap-travel-dialog','지역 이동 창',false,.6,1.4],
  ['helpDialog','#help-dialog','도움말 창',false,.6,1.4],
  ['diagnosticsDialog','#diagnostic-detail-dialog','성능 진단 창',false,.6,1.4],
  ['bossSettingsDialog','#boss-pattern-dialog','보스 설정 창',false,.6,1.4],
  ['characterSettingsDialog','#character-style-dialog','캐릭터 설정 창',false,.6,1.4],
  ['brand','.topbar .brand','게임 이름',false,.6,2],
  ['characterInfo','.character-info','캐릭터 정보',false,.6,2],
  ['cameraTools','.camera-tools','카메라 도구',false,.6,2],
  ['keyboardHint','.keyboard-hint','키보드 안내',false,.6,2],
  ['cameraHint','.camera-hint','카메라 안내',false,.6,2],
  ['joystickHint','#joystick-hint','이동 안내',false,.6,2],
  ['run','#run-button','달리기',false,.6,2],
  ['hit','#hit-button','피격 버튼',false,.6,2],
  ['death','#death-button','사망 버튼',false,.6,2],
  ['toast','#toast','게임 안내 메시지',false,.6,2],
  ['chapterToast','.chapter-toast','의뢰 안내 메시지',false,.6,2],
  ['deathDialog','#death-dialog','사망 안내 창',false,.6,1.4],
  ['authoredInteraction','.authored-interaction-button','상호작용',false,.6,2],
  ['authoredDialog','.authored-interaction-dialog','상호작용 창',false,.6,1.4],
  ['streamLoading','#stream-loading','추가 로딩 표시',false,.6,2],
  // 0.3 only (moonforest-0.4.html): absent elsewhere, so nothing is placed there.
  ['jump','#jump-button','점프',false,.85,1.25],
  // Chapter 2 (party/). Rule (CLAUDE.md, user 2026-12-22): whatever is put on the play screen gets its row here.
  ['heal','.v03-party-heal','엘레나의 빛 (힐 · 축복)',false,.85,1.25],
  ['party','.v03-party','동료 얼굴 (교대)',false,.85,1.4],
  ['sceneKey','.v04-beat','장면 행동 버튼',false,.6,2],
  ['sceneSkip','.v04-scene-skip','장면 건너뛰기 버튼',false,.6,2],
  ['partyChat','.v04-chat','이동 중 대사',false,.6,2],
  ['rival','.v04-rival','상대 체력 (2장 대결)',false,.6,2],
  // Built at the first bout with Baltan's double (village-doppelganger.js); it joins the list then.
  ['sparring','#v03-doppelganger-hud','도플갱어 대련 정보',false,.6,2],
  // Older than the rule, found missing on 2026-12-23. The cave's line is built in the cave.
  ['tip','.v03-tip','조작 팁',false,.6,2],
  ['prompt','.v03-prompt','말 걸기 안내',false,.6,2],
  // Beside it, at an animal of the village (v03/pet-plates.js); built when the first one is met.
  ['petFeed','.v03-prompt-feed','동물 먹이 주기',false,.6,2],
  ['petHome','.v03-prompt-home','동물 집에 보내기 · 부르기',false,.6,2],
  ['caveProgress','.v03-dungeon-hud','동굴 진행 표시',false,.6,2],
].map(([id,selector,label,locked,min])=>Object.freeze({id,selector,label,locked,min,max:5})));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// 0.3 enlarges HUD panels with CSS zoom on large PC windows (v03/ui-scale.js).
// Boxes and pointer moves are measured on screen, but a zoomed node multiplies
// its own translate lengths, so written offsets are divided by its zoom, and
// the responsive scale is taken on the window as the zoomed panels see it.
const cssZoom=node=>{const zoom=node?.currentCSSZoom;return zoom>0&&Number.isFinite(zoom)?zoom:1;};
// Parts that stand on their own no longer. A layout saved with one is still read: the band of guards goes with the attack
// button now (2026-12-28), before it was a ring with a place of its own.
// The sword's guard button went the same day (user: "칼 하나로 막기 다하는거임"); where it was put, the left-hand button stands (parseHudLayout).
const RETIRED=new Set(['ring','wrestle']);
const combatControls=new Set(['shield','potion','dodge','attack','jump','heal']);
// The left-hand skill of whoever is played stands in one place: where the shield's button was put. A player who moved the
// attack and the dodge while there was no shield to move finds it halfway between the two, not under one of them.
const likeShield=new Set(['heal']);
const besideSword=({shield,attack,dodge})=>shield.x||shield.y||shield.scale!==1?{...shield}:{x:(attack.x+dodge.x)/2,y:(attack.y+dodge.y)/2,scale:clamp((attack.scale+dodge.scale)/2,.85,5)};
const alwaysSeen=new Set(['heal','party']);
// In the list to choose from, what is under the thumb comes together (chapter 2's two were at the end of fifty rows, 2026-12-23).
const LIST_FIRST=['attack','dodge','shield','heal','party','potion','jump','joystick','health','map','quest'];
const listOrder=rows=>{const at=g=>{const i=LIST_FIRST.indexOf(g.id);return i<0?LIST_FIRST.length:i;};return [...rows].sort((a,b)=>at(a)-at(b));};
// Nested elements inherit their parent's responsive scale. The saved scale is
// still an independent multiplier so an edited HUD follows later resizes.
const responsiveGroups=new Set(['health','gold','quest','tools','map','diagnostics','shield','potion','dodge','attack','boss','brand','jump','heal','party']);
export function responsiveHudScale(viewport){
  if(!viewport?.width||!viewport?.height)return 1;
  return clamp(Math.min(viewport.width/1280,viewport.height/720),.8,1.2);
}
const componentKey=/^component:([A-Za-z][A-Za-z0-9]*):([A-Za-z0-9_-]+):([0-9]+(?:\.[0-9]+)*):([a-z0-9-]+):([A-Za-z0-9_-]*):([A-Za-z0-9_-]*)(?::([A-Za-z0-9_-]*))?$/;
function componentParts(key){const m=componentKey.exec(key);if(!m)return null;const path=m[3].split('.').map(Number);return path.length<=24&&path.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=512)?{group:m[1],screen:m[2],path,tag:m[4],action:m[5],id:m[6],elementId:m[7]}:null;}
function componentNode(base,parts){if(!base||!parts||(base.dataset.screen||'default')!==parts.screen)return null;let node=base;for(const index of parts.path){node=node.children?.[index];if(!node)return null;}if(node.tagName?.toLowerCase()!==parts.tag||(node.dataset.chapter??'')!==parts.action||(node.dataset.id??'')!==parts.id||parts.elementId!==undefined&&(node.id??'')!==parts.elementId)return null;return node;}
function componentId(group,base,node){const path=[];let current=node;while(current&&current!==base){const parent=current.parentElement;if(!parent)return null;path.unshift([...parent.children].indexOf(current));current=parent;}if(current!==base||!path.length)return null;const key=`component:${group.id}:${base.dataset.screen||'default'}:${path.join('.')}:${node.tagName.toLowerCase()}:${node.dataset.chapter??''}:${node.dataset.id??''}:${node.id??''}`;return componentParts(key)?key:null;}
export const defaultHudLayout=()=>parseHudLayout(authoredDefault);
export function parseHudLayout(raw){
  const value=typeof raw==='string'?JSON.parse(raw):raw;
  if(value?.version!==1||!value.items||Array.isArray(value.items)||Object.keys(value.items).length>256||Object.keys(value.items).some(id=>!RETIRED.has(id)&&!RETIRED.has(componentParts(id)?.group)&&!HUD_GROUPS.some(g=>g.id===id)&&(!componentParts(id)||!HUD_GROUPS.some(g=>g.id===componentParts(id).group))))throw Error('올바른 HUD 배치 파일이 아닙니다.');
  const result={};
  for(const [index,g] of HUD_GROUPS.entries()){
    const v=(g.id==='shield'?value.items.wrestle:null)??value.items[g.id]??(likeShield.has(g.id)&&result.shield&&result.attack&&result.dodge?besideSword(result):index>=10?{x:0,y:0,scale:1}:null);
    if(!v||Object.keys(v).length!==3||!['x','y','scale'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k]))||Math.abs(v.x)>1||Math.abs(v.y)>1||v.scale<g.min||v.scale>g.max)throw Error('HUD 위치 또는 크기 범위를 확인해 주세요.');
    result[g.id]={x:g.locked?0:v.x,y:g.locked?0:v.y,scale:v.scale};
  }
  for(const [id,v] of Object.entries(value.items))if(componentParts(id)&&!RETIRED.has(componentParts(id).group)){if(!v||Object.keys(v).length!==3||!['x','y','scale'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k]))||Math.abs(v.x)>1||Math.abs(v.y)>1||v.scale<.6||v.scale>5)throw Error('UI 위치 또는 크기 범위를 확인해 주세요.');result[id]={x:v.x,y:v.y,scale:v.scale};}
  return result;
}
export function resolveHudBox(group,value,box,viewport,responsiveScale=1){
  if(!box?.width||!box?.height)return {x:0,y:0,scale:1};
  if(value.x===0&&value.y===0&&value.scale===1&&responsiveScale===1)return {...value};
  const edge=8,halfW=viewport.width/2,halfH=viewport.height/2;
  const cx=box.x+box.width/2,cy=box.y+box.height/2;
  const cap=group.locked?Math.min((cx-edge)*2/box.width,(viewport.width-edge-cx)*2/box.width,(cy-edge)*2/box.height,(viewport.height-edge-cy)*2/box.height):Infinity;
  const minimum=combatControls.has(group.id)?44/Math.min(box.width,box.height):0;
  const scale=Math.max(.1,Math.min(cap,Math.max(minimum,clamp(value.scale,group.min,group.max)*responsiveScale)));
  // Oversized elements are centered on that axis instead of silently shrinking
  // below the chosen size. Reset and the editor controls remain available.
  const axis=(offset,center,size,extent)=>size>extent-2*edge?(extent/2-center)/extent:clamp(offset,(edge+size/2-center)/extent,(extent-edge-size/2-center)/extent);
  return {x:group.locked?0:axis(value.x,cx,box.width*scale,halfW*2),y:group.locked?0:axis(value.y,cy,box.height*scale,halfH*2),scale};
}

// selectors: per-group selector overrides (0.3 edits its own quest panel).
// orientationDefaults: {landscape:rawLayout} keeps a separate layout per
// orientation (stored under HUD_LAYOUT_KEY+':landscape' / ':portrait'), with
// that default for landscape and the authored default for portrait.
export const POTION_SLOTS_HUD_SELECTOR='#app[data-potion-slots][data-hud-input=pc] .mf-potion-bar, #app:not([data-potion-slots]) #potion-button, #app:not([data-hud-input=pc]) #potion-button';
// ridingPlace (0.4): in the saddle the shield's button is the way down, and stands where the skill it takes the place of stands:
// returns that group's id ('heal') or null.
// readableText (0.4): a group drawn smaller than authored gets --hud-text = 1/scale, which its words are multiplied by.
export function setupHudLayout({root,storage,getReady=()=>true,resetInput=()=>{},onPauseChange=()=>{},onClose=()=>{},selectors={},orientationDefaults=null,readableText=false,ridingPlace=null}){
  const doc=root.ownerDocument,win=doc.defaultView;
  const resolveGroups=()=>HUD_GROUPS.map(g=>({...g,selector:selectors[g.id]??g.selector})).map(g=>({...g,node:root.querySelector(g.selector)??doc.querySelector(g.selector)})).filter(g=>g.node);
  let groups=resolveGroups();
  const original=new Map(groups.map(g=>[g.id,{translate:g.node.style.translate||'',scale:g.node.style.scale||'',origin:g.node.style.transformOrigin||''}]));
  // PC (mouse and keyboard) keeps its own layout and default, apart from the
  // touch layouts: the reviewed landscape default is sized for phone thumbs.
  const orientationOf=box=>root.dataset.hudInput==='pc'?'pc':box.width>=box.height?'landscape':'portrait';
  let orientation=orientationDefaults?orientationOf(root.getBoundingClientRect()):null;
  const storageKey=()=>orientation?`${HUD_LAYOUT_KEY}:${orientation}`:HUD_LAYOUT_KEY;
  const orientedDefault=()=>orientationDefaults?.[orientation]?parseHudLayout(orientationDefaults[orientation]):defaultHudLayout();
  function loadCommitted(){let value=orientedDefault();try{const raw=storage?.getItem(storageKey());if(raw)value=parseHudLayout(raw);}catch{storageError=true;}return value;}
  const dialog=doc.createElement('dialog');dialog.id='hud-layout-dialog';dialog.dataset.ui='';dialog.setAttribute('aria-label','HUD 위치와 크기 편집');
  dialog.innerHTML=`<section class="hud-layout-panel"><header><strong>UI 편집</strong><span id="hud-layout-current"></span><button type="button" class="hud-layout-collapse" data-hud-collapse aria-expanded="true" title="편집 창 접기">▾</button><button type="button" data-hud-command="reset-all">초기화</button><button type="button" data-hud-command="cancel">취소</button><button type="button" data-hud-command="save">저장</button></header><p>화면의 UI를 선택해 드래그하세요. PC는 가장자리, 모바일은 두 손가락으로 크기를 조절합니다.</p><details class="hud-layout-options"><summary>다른 항목 · 세부 설정</summary><label>편집할 항목<select id="hud-layout-selection">${listOrder(groups).map(g=>`<option value="${g.id}">${g.label}</option>`).join('')}</select></label><p id="hud-layout-note"></p><div class="hud-layout-fields">${[['x','가로 위치'],['y','세로 위치'],['scale','크기']].map(([key,label])=>`<label>${label}<input type="range" data-hud-field="${key}" aria-label="${label}" step="1"><output data-hud-output="${key}"></output></label>`).join('')}</div><div class="hud-layout-actions"><button type="button" data-hud-command="reset">선택 초기화</button></div><details><summary>배치 내보내기 · 가져오기</summary><textarea id="hud-layout-json" aria-label="HUD 배치 데이터" spellcheck="false"></textarea><div class="hud-layout-actions"><button type="button" data-hud-command="export">내보내기</button><button type="button" data-hud-command="import">가져오기</button></div></details></details><p id="hud-layout-status" role="status" aria-live="polite"></p></section>`;
  root.append(dialog);
  // The editor panel folds down to its header so the HUD behind stays visible.
  dialog.addEventListener('click',event=>{const button=event.target.closest?.('[data-hud-collapse]');if(!button)return;event.stopPropagation();const panel=dialog.querySelector('.hud-layout-panel'),folded=panel.classList.toggle('is-collapsed');button.textContent=folded?'▴':'▾';button.title=folded?'편집 창 펼치기':'편집 창 접기';button.setAttribute('aria-expanded',String(!folded));});
  const preview=doc.createElement('div');preview.id='hud-layout-preview';preview.setAttribute('aria-hidden','true');dialog.prepend(preview);
  const find=s=>dialog.querySelector(s),select=find('#hud-layout-selection'),status=find('#hud-layout-status');
  const componentChoice=doc.createElement('label');componentChoice.innerHTML='<input type="checkbox" data-hud-components> 창 미리보기에서 내부 요소 선택';find('#hud-layout-note').after(componentChoice);
  const fileActions=doc.createElement('div'),fileInput=doc.createElement('input');fileActions.className='hud-layout-actions hud-layout-files';fileActions.innerHTML='<button type="button" data-hud-command="download">저장 · JSON 내보내기</button><button type="button" data-hud-command="open-file">JSON 파일 열기</button><button type="button" data-hud-command="copy">JSON 복사</button>';fileInput.type='file';fileInput.accept='.json,application/json';fileInput.hidden=true;find('.hud-layout-options').before(fileActions,fileInput);
  find('[data-hud-command="save"]').textContent='저장하고 닫기';
  find('[data-hud-command="export"]').textContent='JSON 내용 표시';
  const downloadLink=doc.createElement('a');downloadLink.className='hud-layout-download';downloadLink.download='moonforest-hud-layout.json';downloadLink.textContent='내보낸 JSON 파일 다시 받기';downloadLink.hidden=true;status.before(downloadLink);
  const urls=win.URL?.createObjectURL?win.URL:globalThis.URL;
  let downloadUrl=null,editSession=0,fileRequest=0;
  let committed=null,draft=null,editing=false,selected=groups[0]?.id,selectedComponent=null,drag=null,scheduled=null,disposed=false,boxes={},view={width:0,height:0,left:0,top:0},storageError=false,previewNode=null;
  const componentOriginal=new Map();
  const pointers=new Map();
  committed=loadCommitted();
  const listen=(node,type,fn,options)=>{node.addEventListener(type,fn,options);cleanups.push(()=>node.removeEventListener(type,fn,options));};
  const cleanups=[];
  const group=()=>groups.find(g=>g.id===selected);
  const displayNode=g=>editing&&g.id===selected&&previewNode?previewNode:g.node;
  const componentInput=componentChoice.querySelector('input');
  const clearReveal=()=>{for(const g of groups)g.node.removeAttribute('data-hud-edit-reveal');};
  function updatePreview(){
    preview.replaceChildren();previewNode=null;dialog.removeAttribute('data-preview');clearReveal();
    const g=group();if(!editing||!g)return;
    const isCombat=combatControls.has(g.id);
    if(isCombat&&componentInput.checked)componentInput.checked=false;
    componentInput.disabled=isCombat;
    const isDialog=g.node.tagName==='DIALOG';
    // A selected hidden combat button is revealed in-place inside its real container, so it keeps its
    // exact authored CSS position & size instead of warping to top-left (0,0) in #hud-layout-preview.
    // Chapter 2's faces and healing button stand there from the first look, not only when they are found in the list.
    for(const row of groups)if(alwaysSeen.has(row.id)&&row.node.hidden)row.node.setAttribute('data-hud-edit-reveal','');
    if(isCombat){
      const rect=g.node.getBoundingClientRect();
      if(!rect.width||!rect.height)g.node.setAttribute('data-hud-edit-reveal','');
      return;
    }
    const rect=g.node.getBoundingClientRect();
    if(!isDialog&&!rect.width&&!rect.height){g.node.setAttribute('data-hud-edit-reveal','');return;}
    if(!isDialog&&!componentInput.checked)return;
    if(isDialog&&rect.width&&rect.height&&!componentInput.checked)return;
    // Only clone <dialog> popups (or explicit non-combat containers when editing inner components).
    // For visible non-dialog containers, anchor the clone at its exact un-transformed screen rect so
    // it never jumps to top-left (0,0) and never breaks resolveHudBox clamping.
    if(!isDialog){
      restore(g);
      const baseRect=g.node.getBoundingClientRect();
      if(!baseRect.width||!baseRect.height)return;
      const clone=g.node.cloneNode(true);clone.removeAttribute('hidden');clone.setAttribute('inert','');
      clone.style.pointerEvents='none';clone.style.visibility='visible';clone.style.position='fixed';
      clone.style.left=`${baseRect.left}px`;clone.style.top=`${baseRect.top}px`;
      clone.style.width=`${baseRect.width}px`;clone.style.height=`${baseRect.height}px`;
      clone.style.right='auto';clone.style.bottom='auto';clone.style.margin='0';
      clone.style.translate='';clone.style.scale='';
      preview.append(clone);previewNode=clone;dialog.setAttribute('data-preview','');
      return;
    }
    const clone=g.node.cloneNode(true);clone.removeAttribute('hidden');clone.setAttribute('inert','');
    clone.setAttribute('open','');
    clone.style.pointerEvents='none';clone.style.visibility='visible';clone.style.display='block';clone.style.translate='';clone.style.scale='';
    preview.append(clone);previewNode=clone;dialog.setAttribute('data-preview','');
  }
  function textScale(node,scale){const value=scale<.995?(1/scale).toFixed(3):'';if((node.style.getPropertyValue('--hud-text')||'')===value)return;if(value)node.style.setProperty('--hud-text',value);else node.style.removeProperty('--hud-text');}
  function restore(g){const o=original.get(g.id);g.node.style.translate=o.translate;g.node.style.scale=o.scale;g.node.style.transformOrigin=o.origin;}
  function restoreComponents(){for(const [node,style] of componentOriginal){node.style.translate=style.translate;node.style.scale=style.scale;node.style.transformOrigin=style.origin;}componentOriginal.clear();}
  function applyComponent(node,value){if(!node)return;if(!componentOriginal.has(node))componentOriginal.set(node,{translate:node.style.translate||'',scale:node.style.scale||'',origin:node.style.transformOrigin||''});const zoom=cssZoom(node);node.style.translate=`${value.x*view.width/zoom}px ${value.y*view.height/zoom}px`;node.style.scale=String(value.scale);node.style.transformOrigin='50% 50%';}
  function draw(){
    if(disposed)return;
    const viewport=root.getBoundingClientRect();if(!viewport.width||!viewport.height)return;
    if(!editing&&groupsChanged()){rebind();return;}
    view={width:viewport.width,height:viewport.height,left:viewport.left,top:viewport.top};
    // Turning the device swaps to that orientation's own layout.
    if(orientationDefaults&&!editing){const next=orientationOf(viewport);if(next!==orientation){orientation=next;committed=loadCommitted();}}
    // Restore all authored transforms before measuring. No per-frame work.
    // What is hidden now keeps its place for when it comes back: a button without a box was put back to where the style sheet has it, and
    // Elena's light came up on top of the attack button after a ride (user 2026-12-24).
    const kept=new Map();for(const g of groups)if(g.node.hidden)kept.set(g,{translate:g.node.style.translate,scale:g.node.style.scale,origin:g.node.style.transformOrigin});
    restoreComponents();for(const g of groups)restore(g);
    boxes={};
    if(previewNode){previewNode.style.translate='';previewNode.style.scale='';}
    const items=draft??committed,fit=g=>{if(!responsiveGroups.has(g.id))return 1;const zoom=cssZoom(g.node);return responsiveHudScale({width:view.width/zoom,height:view.height/zoom});};
    const lent=!editing&&root.dataset.v03Riding==='mounted'?ridingPlace?.():null,placed=g=>g.id==='shield'&&items[lent]?items[lent]:items[g.id];
    // Before measuring: larger words can make the group's box larger.
    if(readableText)for(const g of groups){textScale(g.node,clamp(placed(g).scale,g.min,g.max)*fit(g));if(displayNode(g)!==g.node)textScale(displayNode(g),clamp(items[g.id].scale,g.min,g.max)*fit(g));}
    for(const g of groups){const r=displayNode(g).getBoundingClientRect();boxes[g.id]={x:r.left-view.left,y:r.top-view.top,width:r.width,height:r.height};}
    for(const g of groups){const was=kept.get(g);if(was&&!boxes[g.id].width&&!boxes[g.id].height){g.node.style.translate=was.translate;g.node.style.scale=was.scale;g.node.style.transformOrigin=was.origin;continue;}
      const value=resolveHudBox(g,placed(g),boxes[g.id],view,fit(g));for(const node of new Set([g.node,displayNode(g)])){if(value.x||value.y||value.scale!==1){const own=cssZoom(node);node.style.translate=`${value.x*view.width/own}px ${value.y*view.height/own}px`;node.style.scale=String(value.scale);node.style.transformOrigin='50% 50%';}node.toggleAttribute('data-hud-selected',editing&&g.id===selected);}}
    previewNode?.querySelectorAll('[data-hud-component-selected]').forEach(node=>node.removeAttribute('data-hud-component-selected'));
    for(const [key,value] of Object.entries(items)){const parts=componentParts(key);if(!parts)continue;const owner=groups.find(g=>g.id===parts.group);if(!owner)continue;applyComponent(componentNode(owner.node,parts),value);if(previewNode&&owner.id===selected){const node=componentNode(previewNode,parts);applyComponent(node,value);if(editing&&key===selectedComponent)node?.setAttribute('data-hud-component-selected','');}}
    if(editing)controls();
  }
  function schedule(){if(disposed||scheduled!==null)return;scheduled=win.requestAnimationFrame(()=>{scheduled=null;draw();});}
  function controls(){
    const g=group();if(!g)return;
    select.value=selected;find('#hud-layout-current').textContent=g.label;find('#hud-layout-note').textContent=selectedComponent?'선택한 창 내부 요소를 조절합니다.':'위치는 화면 비율로 저장됩니다. 겹치지 않게 배치해 주세요.';
    for(const input of dialog.querySelectorAll('[data-hud-field]')){const key=input.dataset.hudField,v=draft[selectedComponent??g.id];input.disabled=g.locked&&key!=='scale';input.min=String(key==='scale'?(selectedComponent ? .6 : g.min)*100:-90);input.max=String(key==='scale'?(selectedComponent?5:g.max)*100:90);input.value=String(Math.round(v[key]*100));find(`[data-hud-output="${key}"]`).textContent=Math.round(v[key]*100)+'%';}
    const chosen=boxes[g.id];if((!chosen?.width||!chosen?.height)&&!status.textContent)status.textContent='현재 숨겨진 항목입니다. 표시될 때 저장한 배치가 적용됩니다.';
  }
  function snapshot(){return {version:1,items:parseHudLayout({version:1,items:draft??committed})};}
  function jsonText(){return JSON.stringify(snapshot(),null,2)+'\n';}
  function persist(){
    committed=snapshot().items;
    try{if(!storage?.setItem||!storage?.getItem)throw Error();const text=JSON.stringify({version:1,items:committed});storage.setItem(storageKey(),text);if(storage.getItem(storageKey())!==text)throw Error();storageError=false;}catch{storageError=true;}
  }
  function showJson(text){
    const area=find('#hud-layout-json');area.value=text;
    for(let parent=area.parentElement;parent&&parent!==dialog;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
    area.focus();area.select?.();
  }
  function releaseDownload(){if(downloadUrl){urls?.revokeObjectURL?.(downloadUrl);downloadUrl=null;}downloadLink.removeAttribute('href');downloadLink.hidden=true;}
  function downloadJson(){
    clearDrag();persist();releaseDownload();const text=jsonText();find('#hud-layout-json').value=text;
    try{
      const blob=new (win.Blob??globalThis.Blob)([text],{type:'application/json;charset=utf-8'}),url=urls.createObjectURL(blob);
      downloadUrl=url;downloadLink.href=url;downloadLink.hidden=false;
      // The active modal makes its outside body inert. Keep the real link in
      // this dialog and retain its URL for mobile/download-manager retries.
      downloadLink.click();
      status.textContent=(storageError?'배치를 적용했습니다. 브라우저 저장은 사용할 수 없습니다. ':'배치를 저장했습니다. ')+'JSON 다운로드를 요청했습니다. 시작되지 않으면 파일 링크를 눌러 주세요.';
    }catch{
      showJson(text);status.textContent='파일 다운로드를 시작하지 못했습니다. JSON 복사 버튼 또는 아래 선택된 내용을 복사해 보관하세요.';
    }
    draw();
  }
  async function copyJson(){
    clearDrag();const text=jsonText(),session=editSession;find('#hud-layout-json').value=text;
    try{if(!win.navigator?.clipboard?.writeText)throw Error();await win.navigator.clipboard.writeText(text);if(editing&&!disposed&&session===editSession)status.textContent='현재 UI 배치 JSON을 복사했습니다.';}
    catch{if(editing&&!disposed&&session===editSession){showJson(text);status.textContent='자동 복사가 지원되지 않습니다. 아래 선택된 JSON을 복사하세요.';}}
  }
  function clearDrag(){drag=null;const ids=[...pointers.keys()];pointers.clear();for(const id of ids){try{dialog.releasePointerCapture(id);}catch{}}}
  function finish(save){
    if(!editing)return;
    clearDrag();if(save)persist();editSession++;fileRequest++;
    editing=false;draft=null;selectedComponent=null;componentInput.checked=false;componentInput.disabled=false;
    clearReveal();preview.replaceChildren();previewNode=null;dialog.removeAttribute('data-preview');root.removeAttribute('data-hud-editing');
    for(const g of groups)g.node.removeAttribute('data-hud-selected');
    dialog.close();resetInput();draw();onPauseChange();
    (root.querySelector('#motion-speed-toggle')??root.querySelector('#viewport'))?.focus({preventScroll:true});
    onClose(save&&storageError?'배치를 적용했습니다. 저장 공간을 사용할 수 없어 이번 접속에서만 유지됩니다.':save?'HUD 배치를 저장했습니다.':'HUD 편집을 취소했습니다.');
  }
  // HUD parts created after setup (0.3's quest panel) join the editor and get
  // their saved place as soon as they exist.
  const groupsChanged=()=>{const next=resolveGroups();return next.length!==groups.length||next.some((g,i)=>groups[i]?.id!==g.id||groups[i]?.node!==g.node);};
  function open(){
    if(groupsChanged())rebind();
    if(editing||disposed||!getReady())return false;
    if(scheduled!==null){win.cancelAnimationFrame(scheduled);scheduled=null;}
    resetInput();clearDrag();editing=true;editSession++;fileRequest++;
    selectedComponent=null;componentInput.checked=false;
    draft=JSON.parse(JSON.stringify(committed));root.setAttribute('data-hud-editing','');
    root.querySelector('#motion-speed-dialog')?.close();dialog.showModal();status.textContent=storageError?'저장 배치를 읽지 못했거나 저장 공간을 사용할 수 없습니다.':'';updatePreview();draw();onPauseChange();dialog.querySelector('[data-hud-command="save"]').focus();return true;
  }
  listen(select,'change',()=>{selected=select.value;selectedComponent=null;status.textContent='';updatePreview();draw();});
  listen(dialog,'input',event=>{const key=event.target.dataset.hudField,g=group();if(!key||!g||g.locked&&key!=='scale')return;draft[selectedComponent??g.id][key]=clamp(Number(event.target.value)/100,key==='scale'?(selectedComponent ? .6 : g.min):-.9,key==='scale'?(selectedComponent?5:g.max):.9);status.textContent='저장 전 미리보기';draw();});
  listen(componentChoice.querySelector('input'),'change',()=>{selectedComponent=null;updatePreview();draw();});
  listen(dialog,'click',event=>{const command=event.target.closest('[data-hud-command]')?.dataset.hudCommand;if(command==='reset'&&selectedComponent){draft[selectedComponent]={x:0,y:0,scale:1};event.stopImmediatePropagation();draw();}else if(command==='reset-all'||command==='import')selectedComponent=null;});
  listen(dialog,'click',event=>{
    const command=event.target.closest('[data-hud-command]')?.dataset.hudCommand;if(!command||!editing)return;
    try{
      if(command==='cancel'||command==='save'){finish(command==='save');return;}
      if(command==='reset')draft[selected]=orientedDefault()[selected];
      if(command==='reset-all'){draft=orientedDefault();status.textContent='기본 배치로 초기화했습니다. 저장하면 적용됩니다.';}
      if(command==='export'){showJson(jsonText());status.textContent='현재 배치 JSON입니다. 파일로 받으려면 저장 · JSON 내보내기를 누르세요.';}
      if(command==='download'){downloadJson();return;}
      if(command==='copy'){void copyJson();return;}
      if(command==='open-file')fileInput.click();
      if(command==='import'){draft=parseHudLayout(find('#hud-layout-json').value);status.textContent='배치를 불러왔습니다. 저장하면 적용됩니다.';}
      draw();
    }catch(error){status.textContent=error.message||'UI 배치를 처리하지 못했습니다. JSON 내용을 확인해 주세요.';}
  });
  listen(fileInput,'change',async()=>{
    const file=fileInput.files?.[0];if(!file||!editing||disposed)return;
    const session=editSession,request=++fileRequest;
    const current=()=>editing&&!disposed&&session===editSession&&request===fileRequest;
    try{
      if(file.size>65536)throw Error('배치 파일이 너무 큽니다.');
      const value=parseHudLayout(await file.text());if(!current())return;
      clearDrag();selectedComponent=null;draft=value;status.textContent='배치를 불러왔습니다. 저장하면 적용됩니다.';draw();
    }catch(error){if(current())status.textContent=error.message;}finally{fileInput.value='';}
  });
  listen(dialog,'cancel',event=>{event.preventDefault();finish(false);});
  listen(dialog,'close',()=>{if(editing)finish(false);});
  listen(dialog,'pointerdown',event=>{
    if(event.target.closest('.hud-layout-panel')||event.button!==undefined&&event.button!==0||pointers.size>=2)return;
    const point={x:event.clientX,y:event.clientY};
    if(pointers.size===1&&event.pointerType==='touch'){
      event.preventDefault();pointers.set(event.pointerId,point);const [a,b]=[...pointers.values()];drag={mode:'pinch',distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),start:{...draft[selectedComponent??selected]}};dialog.setPointerCapture?.(event.pointerId);return;
    }
    if(pointers.size)return;
    const contains=node=>{const r=node.getBoundingClientRect(),margin=event.pointerType==='touch'?0:10;return r.width&&r.height&&point.x>=r.left-margin&&point.x<=r.right+margin&&point.y>=r.top-margin&&point.y<=r.bottom+margin;};
    const hit=previewNode&&contains(previewNode)?group():[...groups].reverse().find(g=>contains(displayNode(g)));
    if(!hit)return;event.preventDefault();if(selected!==hit.id){selected=hit.id;selectedComponent=null;updatePreview();}
    let target=displayNode(hit);selectedComponent=null;if(previewNode&&target===previewNode&&componentChoice.querySelector('input').checked){const nodes=[...previewNode.querySelectorAll('*')].filter(node=>!['svg','path','option','script','style'].includes(node.tagName.toLowerCase()));const child=nodes.reverse().find(contains);if(child){const id=componentId(hit,previewNode,child);if(id){selectedComponent=id;draft[id]??={x:0,y:0,scale:1};target=child;}}}
    draw();const rect=target.getBoundingClientRect(),nearX=Math.min(Math.abs(point.x-rect.left),Math.abs(point.x-rect.right))<=12,nearY=Math.min(Math.abs(point.y-rect.top),Math.abs(point.y-rect.bottom))<=12;
    pointers.set(event.pointerId,point);const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    const rawStart={...draft[selectedComponent??hit.id]};
    if(!selectedComponent&&!hit.locked&&boxes[hit.id]?.width&&boxes[hit.id]?.height){
      const zoom=cssZoom(hit.node);
      const eff=resolveHudBox(hit,rawStart,boxes[hit.id],view,responsiveGroups.has(hit.id)?responsiveHudScale({width:view.width/zoom,height:view.height/zoom}):1);
      rawStart.x=eff.x;rawStart.y=eff.y;
    }
    drag={mode:event.pointerType!=='touch'&&(nearX||nearY)?'resize':'move',id:event.pointerId,x:point.x,y:point.y,cx,cy,distance:Math.max(1,Math.hypot(point.x-cx,point.y-cy)),start:rawStart};dialog.setPointerCapture?.(event.pointerId);
  });
  listen(dialog,'pointermove',event=>{
    if(!drag||!pointers.has(event.pointerId)){
      if(event.pointerType==='mouse'&&!event.target.closest('.hud-layout-panel')){const item=[...groups].reverse().find(g=>{const r=displayNode(g).getBoundingClientRect();return r.width&&r.height&&event.clientX>=r.left-10&&event.clientX<=r.right+10&&event.clientY>=r.top-10&&event.clientY<=r.bottom+10;});if(!item){dialog.style.cursor='';return;}let hover=displayNode(item);if(hover===previewNode&&componentChoice.querySelector('input').checked){const children=[...previewNode.querySelectorAll('*')].filter(node=>!['svg','path','option','script','style'].includes(node.tagName.toLowerCase()));hover=children.reverse().find(node=>{const b=node.getBoundingClientRect();return b.width&&b.height&&event.clientX>=b.left-10&&event.clientX<=b.right+10&&event.clientY>=b.top-10&&event.clientY<=b.bottom+10;})??hover;}const r=hover.getBoundingClientRect(),x=Math.abs(event.clientX-r.left)<=12?-1:Math.abs(event.clientX-r.right)<=12?1:0,y=Math.abs(event.clientY-r.top)<=12?-1:Math.abs(event.clientY-r.bottom)<=12?1:0;dialog.style.cursor=x&&y?(x===y?'nwse-resize':'nesw-resize'):x?'ew-resize':y?'ns-resize':'move';}return;
    }event.preventDefault();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});const g=group();
    const target=draft[selectedComponent??g.id],min=selectedComponent ? .6 : g.min,max=selectedComponent?5:g.max;
    if(drag.mode==='pinch'&&pointers.size===2){const [a,b]=[...pointers.values()];target.scale=clamp(drag.start.scale*Math.hypot(a.x-b.x,a.y-b.y)/drag.distance,min,max);}
    else if(drag.mode==='resize')target.scale=clamp(drag.start.scale*Math.hypot(event.clientX-drag.cx,event.clientY-drag.cy)/drag.distance,min,max);
    else if(drag.mode==='move'){target.x=clamp(drag.start.x+(event.clientX-drag.x)/view.width,-.9,.9);target.y=clamp(drag.start.y+(event.clientY-drag.y)/view.height,-.9,.9);}
    draw();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(dialog,name,event=>{if(pointers.has(event.pointerId))clearDrag();});
  listen(win,'blur',clearDrag);listen(doc,'visibilitychange',()=>{if(doc.hidden)clearDrag();});
  listen(dialog,'keydown',event=>{if(event.target.closest('input,textarea,select,button,summary'))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();const g=group();if(g.locked)return;const step=event.shiftKey?10:1,v=draft[selectedComponent??g.id];if(event.key.includes('Left')||event.key.includes('Right'))v.x=clamp(v.x+(event.key==='ArrowLeft'?-step:step)/view.width,-.9,.9);else v.y=clamp(v.y+(event.key==='ArrowUp'?-step:step)/view.height,-.9,.9);draw();}});
  const entry=doc.createElement('button');entry.type='button';entry.id='open-hud-layout';entry.textContent='HUD 위치 · 크기';entry.setAttribute('aria-haspopup','dialog');entry.setAttribute('aria-controls',dialog.id);entry.className='motion-speed-toggle';
  const host=root.querySelector('.settings-display-options')?.parentElement??root.querySelector('#camera-follow-options')?.parentElement??root.querySelector('.settings-sections');host?.append(entry);listen(entry,'click',open);
  const observer=win.ResizeObserver?new win.ResizeObserver(schedule):null;observer?.observe(root);for(const g of groups)observer?.observe(g.node);
  // A closed dialog has no box: what changes in it (the frame rate in the settings, twice a second) must not measure the whole
  // HUD again. Opening it changes its size, which the observer above sees; one with parts the player has moved stays ready.
  const unseen=node=>{const dialog=(node.nodeType===1?node:node.parentElement)?.closest?.('dialog'),own=dialog&&!dialog.open?groups.find(g=>g.node===dialog):null;return !!own&&!Object.keys(draft??committed).some(key=>componentParts(key)?.group===own.id);};
  const mutations=win.MutationObserver?new win.MutationObserver(rows=>{if(!rows?.length||rows.some(row=>!unseen(row.target)))schedule();}):null;for(const g of groups)if(g.node.tagName==='DIALOG')mutations?.observe(g.node,{childList:true,subtree:true});listen(win,'resize',schedule);if(ridingPlace)listen(root,'v03ridingchange',schedule);draw();
  // A piece that is made later than the last rebind() finds its place too (until 2026-12-23 Elena's healing button, made with the first
  // frame of chapter 2, could stay on top of the attack button). Only children of the app and the page are watched, not what is in them.
  const every=HUD_GROUPS.map(g=>selectors[g.id]??g.selector).join(','),arrivals=win.MutationObserver?new win.MutationObserver(rows=>{if(disposed)return;for(const row of rows)for(const node of row.addedNodes??[])if(node.nodeType===1&&(node.matches?.(every)||node.querySelector?.(every))){rebind();return;}}):null;
  for(const place of new Set([root,doc.body]))if(place)arrivals?.observe(place,{childList:true});
  // Picks up HUD pieces created after setup (the 0.3 story HUD).
  function rebind(){
    const next=resolveGroups();
    // The touch potion button and PC slot bar can trade places repeatedly.
    // Restore the outgoing node before treating its successor as the authored layout.
    for(const g of groups)if(!next.some(row=>row.id===g.id&&row.node===g.node))restore(g);
    for(const g of next)if(!original.has(g.id)||groups.find(row=>row.id===g.id)?.node!==g.node)original.set(g.id,{translate:g.node.style.translate||'',scale:g.node.style.scale||'',origin:g.node.style.transformOrigin||''});
    // And its coming and going is seen, like that of everything that was there from the start.
    for(const g of next)if(!groups.some(row=>row.node===g.node))observer?.observe(g.node);
    groups=next;if(!groups.some(g=>g.id===selected))selected=groups[0]?.id;
    select.replaceChildren(...listOrder(groups).map(g=>{const option=doc.createElement('option');option.value=g.id;option.textContent=g.label;return option;}));select.value=selected;schedule();
  }
  function dispose(){if(disposed)return;finish(false);releaseDownload();disposed=true;if(scheduled!==null)win.cancelAnimationFrame(scheduled);observer?.disconnect();mutations?.disconnect();arrivals?.disconnect();for(const stop of cleanups)stop();clearReveal();restoreComponents();for(const g of groups){restore(g);textScale(g.node,1);g.node.removeAttribute('data-hud-selected');}dialog.remove();entry.remove();}
  return {open,rebind,isOpen:()=>editing,close:()=>finish(false),refresh:schedule,inspect:()=>({version:1,items:JSON.parse(JSON.stringify(committed)),editing,storageAvailable:!storageError}),dispose};
}
