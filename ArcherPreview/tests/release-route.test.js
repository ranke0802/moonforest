import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {releaseRoute,releaseSelectionUrl,releaseSelectionValue,MOONFOREST_RELEASE,MOONFOREST_RELEASE_V2,MOONFOREST_EDITION_V3} from '../src/release-route.js';
import {travelUrl} from '../src/map-route.js';
import {uiTestRoute,uiTestSelectionUrl} from '../src/ui-test-route.js';

test('MoonForest 0.1 entry starts in the production village with a separate release identity',()=>{
 const route=releaseRoute('https://test.invalid/?character=moonforest-0.1&uiTest=1&arrival=portal&from=warrior-v5&elenaReview=battle&rev=abc');
 assert.equal(route.enabled,true);assert.equal(route.url.searchParams.get('character'),'warrior-v3');
 assert.equal(route.url.searchParams.get('rev'),'abc');assert.equal(uiTestRoute(route.url).enabled,false);
 for(const key of ['arrival','from','elenaReview'])assert.equal(route.url.searchParams.has(key),false);
 assert.equal(releaseSelectionValue(true,'warrior-v3'),MOONFOREST_RELEASE);
});
test('release identity survives repeated four-map portal travel without replacing map IDs or input options',()=>{
 let href=releaseRoute('https://test.invalid/?character=moonforest-0.1&fps=60&camera=follow').url.href;
 for(let round=0;round<3;round++)for(const id of ['warrior-plains','warrior-v4','warrior-v5','warrior-v4','warrior-plains','warrior-v3']){
  href=travelUrl(href,id);const route=releaseRoute(href);
  assert.equal(route.enabled,true);assert.equal(route.url.searchParams.get('character'),id);
  assert.equal(route.url.searchParams.get('fps'),'60');assert.equal(route.url.searchParams.get('camera'),'follow');
 }
});
test('selecting another version or UI test exits release mode; legacy links remain identical',()=>{
 const release='https://test.invalid/?character=warrior-v5&release=moonforest-0.1&arrival=portal&from=warrior-v4';
 for(const id of ['archer','warrior-v3','warrior-v5','ui-test']){
  let url=releaseSelectionUrl(release,id);if(id==='ui-test')url=uiTestSelectionUrl(url,id);
  assert.equal(releaseRoute(url).enabled,false);assert.equal(url.searchParams.has('arrival'),false);
  assert.equal(uiTestRoute(url).enabled,id==='ui-test');
 }
 const legacy='https://test.invalid/?character=warrior-v5&uiTest=1';
 assert.equal(releaseRoute(legacy).url.href,legacy);assert.equal(releaseSelectionValue(false,'warrior-v5'),'warrior-v5');
 assert.equal(releaseSelectionValue(true,'warrior-v3',true),'ui-test');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/<option value="moonforest-0\.1">MoonForest 0\.1 ver<\/option>/);
});

test('a 0.3 game stays on the 0.3 entry across portal travel and its address never names 0.2',()=>{
  // Old addresses (bookmarks, history, records made before 2026-11-30) still carry the marker.
  for(const start of ['https://x.invalid/ArcherPreviewSite/moonforest-0.3.html?rev=f9d347f3&release=moonforest-0.2&character=warrior-plains',
    'https://x.invalid/ArcherPreviewSite/moonforest-0.3.html']){
    let href=releaseRoute(start).url.href;
    for(const map of ['warrior-v4','warrior-v5','warrior-v4','warrior-plains','warrior-v3','warrior-plains']){
      const route=releaseRoute(travelUrl(href,map));href=route.url.href;
      assert.equal(route.edition,MOONFOREST_EDITION_V3);assert.equal(route.release,MOONFOREST_RELEASE_V2,'0.3 keeps the 0.2 combat ruleset inside');
      assert.equal(route.label,'MoonForest 0.3');assert.equal(route.url.pathname,'/ArcherPreviewSite/moonforest-0.3.html');
      assert.equal(route.url.searchParams.get('character'),map);assert.equal(route.url.searchParams.has('release'),false);
      assert.doesNotMatch(href,/0\.2/);
    }
  }
  // 0.2 itself keeps its marker.
  assert.equal(releaseRoute('https://x.invalid/moonforest-0.2.html').url.searchParams.get('release'),MOONFOREST_RELEASE_V2);
});
test('a 0.3 address that names the archer or a warrior before v3 opens the plains: those are not published with 0.3',async()=>{
 const {RETIRED_EDITION_CHARACTERS}=await import('../src/release-route.js');
 assert.deepEqual([...RETIRED_EDITION_CHARACTERS],['archer','warrior','warrior-v2']);
 for(const id of RETIRED_EDITION_CHARACTERS)assert.equal(releaseRoute('https://x.invalid/ArcherPreviewSite/moonforest-0.3.html?character='+id).url.searchParams.get('character'),'warrior-plains',id);
 for(const id of ['warrior-v3','warrior-plains','warrior-v4','warrior-v5'])assert.equal(releaseRoute('https://x.invalid/ArcherPreviewSite/moonforest-0.3.html?character='+id).url.searchParams.get('character'),id);
 // Other entries keep what they name.
 assert.equal(releaseRoute('https://x.invalid/ArcherPreviewSite/?character=archer').url.searchParams.get('character'),'archer');
});
