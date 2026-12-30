import assert from 'node:assert/strict';
import test from 'node:test';
import {parseHTML} from 'linkedom';
import {createPlayHud} from '../src/v03/play-hud.js';
import {createPickupNotice} from '../src/v03/pickup-notice.js';
import {createRewardCelebration,LEVEL_SECONDS} from '../src/v03/reward-celebration.js';
import {t,useLanguage} from '../src/v03/i18n.js';

// 2026-11-29 (U13~U19, user: "알림이 한 자리에 겹침", recommended option): each kind has
// its own place. Top centre: one banner at a time (this line or the level-up banner),
// later ones wait. Bottom left: rewards as one row with the pickups.

function hudFixture(ctx){
 const {document}=parseHTML('<html><body></body></html>');
 ctx.mock.timers.enable({apis:['setTimeout','Date']});
 const hud=createPlayHud({doc:document,now:()=>Date.now()});
 const banner=()=>document.querySelector('.v03-banner');
 ctx.after(()=>hud.dispose());
 return {hud,banner};
}

test('top-centre lines take turns instead of covering each other, and stay longer when longer',ctx=>{
 const {hud,banner}=hudFixture(ctx);
 hud.flash('여관에서 쉬었습니다.');
 assert.equal(banner().textContent,'여관에서 쉬었습니다.');assert.equal(banner().hidden,false);
 hud.flash('말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.');
 hud.flash('말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.');
 assert.equal(banner().textContent,'여관에서 쉬었습니다.','the second line waits');
 assert.equal(hud.bannerBusy(),true);
 ctx.mock.timers.tick(3599);assert.equal(banner().textContent,'여관에서 쉬었습니다.');
 ctx.mock.timers.tick(1);
 assert.equal(banner().textContent,'말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.');
 assert.ok(parseFloat(banner().style.animationDuration)>3.6,'a longer line stays longer');
 ctx.mock.timers.tick(6000);
 assert.equal(hud.bannerBusy(),false,'the repeated line was shown once');
});

test('the level-up banner holds the lane; combat feedback shows at once',ctx=>{
 const {hud,banner}=hudFixture(ctx);
 hud.holdBanner(LEVEL_SECONDS);
 hud.flash('퀘스트 완료');
 assert.notEqual(banner().textContent,'퀘스트 완료','waits for the level-up banner');
 hud.flash('저스트 가드!',{now:true});
 assert.equal(banner().textContent,'저스트 가드!');
 ctx.mock.timers.tick(3600);
 assert.equal(banner().textContent,'퀘스트 완료');
});

// Astra 0020 (2026-11-29, first village arrival): LEVEL UP, the horse line and the place name
// showed at once. The place name takes the lane; under the loading card nothing starts, and a
// line that was up when the card lifts plays again, so it holds the lane again.
test('the place name takes the lane first; under the loading card lines wait and the place goes first',ctx=>{
 const {hud,banner}=hudFixture(ctx);
 const doc=banner().ownerDocument,place=()=>doc.querySelector('.v03-place'),name=()=>doc.querySelector('.v03-place-name').textContent,html=doc.documentElement;
 const ended=node=>node.dispatchEvent(new doc.defaultView.Event('animationend'));
 hud.showPlace('몬트하임 마을');
 assert.equal(place().hidden,false);assert.equal(hud.bannerBusy(),true,'a level-up waits for the place name');
 ctx.mock.timers.tick(4200);ended(place());assert.equal(hud.bannerBusy(),false);
 // A line up: the place name goes first, the line plays again right after it.
 hud.flash('퀘스트 완료');hud.showPlace('윈드몬 대평원');
 assert.equal(name(),'윈드몬 대평원');assert.equal(place().hidden,false);assert.equal(banner().hidden,true);
 ctx.mock.timers.tick(4200);ended(place());assert.equal(banner().hidden,false);assert.equal(banner().textContent,'퀘스트 완료');
 ctx.mock.timers.tick(3600);ended(banner());
 // A level-up banner keeps the lane: the name waits at the front, before an earlier line.
 hud.holdBanner(LEVEL_SECONDS);hud.flash('여관에서 쉬었습니다.');hud.showPlace('몬트하임 마을');
 assert.equal(place().hidden,true);
 ctx.mock.timers.tick(LEVEL_SECONDS*1000);assert.equal(place().hidden,false);assert.equal(name(),'몬트하임 마을');assert.equal(banner().hidden,true);
 ctx.mock.timers.tick(4200);ended(place());assert.equal(banner().textContent,'여관에서 쉬었습니다.');
 ctx.mock.timers.tick(3600);ended(banner());
 // Covered: nothing starts; when the card lifts the place goes first, then the line.
 html.setAttribute('data-loading','');hud.watchCover();
 hud.flash('말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.');hud.showPlace('윈드몬 대평원');
 assert.equal(hud.bannerBusy(),true);assert.equal(banner().hidden,true,'the horse line waits');
 ctx.mock.timers.tick(5000);assert.equal(banner().hidden,true,'still covered');assert.equal(place().hidden,true);
 html.removeAttribute('data-loading');hud.watchCover();
 ctx.mock.timers.tick(0);
 assert.equal(name(),'윈드몬 대평원');assert.equal(place().hidden,false);assert.equal(banner().hidden,true);
 ctx.mock.timers.tick(4200);ended(place());
 assert.equal(banner().textContent,'말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.');assert.equal(banner().hidden,false);assert.equal(hud.bannerBusy(),true);
});

test('a line shown under the loading card plays after the arrival name when the card lifts',ctx=>{
 const {hud,banner}=hudFixture(ctx);
 const doc=banner().ownerDocument,html=doc.documentElement;
 html.setAttribute('data-loading','');hud.watchCover();
 hud.flash('말을 얻었습니다. 가방 옆 말 아이콘이나 H를 눌러 타세요.');
 hud.showPlace('몬트하임 마을');
 html.removeAttribute('data-loading');hud.watchCover();ctx.mock.timers.tick(0);
 assert.equal(doc.querySelector('.v03-place').hidden,false);assert.equal(banner().hidden,true);
});

test('a line still up when the loading card lifts holds the lane again (it plays from its start)',ctx=>{
 const {hud,banner}=hudFixture(ctx);
 const html=banner().ownerDocument.documentElement;
 hud.flash('여관에서 쉬었습니다.');
 html.setAttribute('data-loading','');hud.watchCover();ctx.mock.timers.tick(10000);
 html.removeAttribute('data-loading');hud.watchCover();
 assert.equal(hud.bannerBusy(),true,'the banner is on screen again for its seconds');
 ctx.mock.timers.tick(3600);assert.equal(hud.bannerBusy(),false);
});

test('a waiting level-up starts only when the lane is free, then holds it',()=>{
 const {document}=parseHTML('<html><body></body></html>');
 const shown=[],celebration=createRewardCelebration({doc:document,createFx:()=>null,createHud:()=>({showLevel:v=>shown.push(v.level),hideLevel(){},updateLevel(){},showReward:()=>true,hideReward(){},tick(){},dispose(){}})});
 let busy=true;const held=[];
 const state={scene:null,player:null,mapId:'village',allowed:()=>true,bannerFree:()=>!busy,onLevelBanner:s=>held.push(s)};
 celebration.levelUp({level:3,points:1});
 celebration.update(.1,state);assert.deepEqual(shown,[],'a banner is up: the level-up waits');
 busy=false;celebration.update(.1,state);
 assert.deepEqual(shown,[3]);assert.deepEqual(held,[LEVEL_SECONDS]);
 celebration.dispose();
});

test('a quest reward is one row with the pickups, not a second copy',ctx=>{
 useLanguage('ko');
 const {document,window}=parseHTML('<main></main>'),root=document.querySelector('main');
 ctx.mock.timers.enable({apis:['setTimeout','Date']});
 const original=window.matchMedia;window.matchMedia=()=>({matches:false});
 const feed=createPickupNotice(root);
 try{
  assert.equal(feed.reward('경험치 +60 · 30 G · 회복 물약 1개'),true);
  const rows=[...root.querySelectorAll('.acquisition-row')];
  assert.equal(rows.length,1);assert.ok(rows[0].classList.contains('is-reward'));
  assert.equal(rows[0].lastChild.textContent,t('reward.got',{items:'경험치 +60 · 30 G · 회복 물약 1개'}));assert.equal(rows[0].querySelector('strong').textContent,'경험치 +60 · 30 G · 회복 물약 1개');
  feed.show({potion:1});
  assert.equal(root.querySelectorAll('.acquisition-row').length,2,'pickups share the place');
  ctx.mock.timers.tick(6000);
  assert.equal(root.querySelectorAll('.acquisition-row.is-reward').length,0,'the reward row leaves after its time');
  assert.equal(feed.reward(''),false);
 }finally{feed.dispose();if(original===undefined)delete window.matchMedia;else window.matchMedia=original;}
});

// Astra 0009 (2026-11-29): touch screens have no H key, Space or J.
test('the horse lines on a touch screen name the on-screen buttons, in every language',async()=>{
 const {ridingLabels}=await import('../src/v03/riding-locale.js');
 for(const lang of ['ko','en','ja','vi','zh']){
  const doc=coarse=>({documentElement:{lang},defaultView:{matchMedia:query=>({matches:coarse&&query.includes('coarse')})}});
  const touch=ridingLabels(doc(true)),keys=ridingLabels(doc(false));
  for(const key of ['acquired','ready','controlsHint']){
   assert.doesNotMatch(touch[key],/\bH\b|Space|\bJ\b|H키|H キー|H 键|(?<![A-Za-z])H(?![A-Za-z])/,lang+' '+key);
   assert.notEqual(touch[key],keys[key]);
  }
  assert.equal(touch.mounted,keys.mounted,'the other lines are shared');
  assert.equal(ridingLabels(doc(true)),touch,'one object per language (riding-horse.js compares by identity)');
 }
});

test('a place name that is up or waits for a cover to lift goes when one leaves for the title',ctx=>{
 const {hud,banner}=hudFixture(ctx),document=banner().ownerDocument,root=document.documentElement,place=()=>document.querySelector('.v03-place');
 hud.showPlace('몬트하임 마을');assert.equal(place().hidden,false);
 hud.leavePlace();assert.equal(place().hidden,true);assert.equal(place().classList.contains('is-shown'),false,'nothing that could play again when the screen comes back');
 root.setAttribute('data-loading','');hud.watchCover();hud.showPlace('윈드몬 대평원');hud.leavePlace();root.removeAttribute('data-loading');hud.watchCover();ctx.mock.timers.tick(6000);assert.equal(place().hidden,true,'the waiting one is forgotten');
 hud.showPlace('마물의 숲');assert.equal(place().hidden,false);assert.match(place().textContent,/마물의 숲/);
});
