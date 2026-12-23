// A link to the game shows its picture and one line about it. Three addresses are passed on: the site itself, the game,
// and on phones the shell page the game runs in (its address is the one in the bar). Red-team report 2026-12-22.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {EDITION_PAGE_FILES,rootPage} from '../scripts/edition-deployment.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const tags=html=>Object.fromEntries([...parseHTML(html).document.querySelectorAll('head meta[property^="og:"],head meta[name^="twitter:"],head meta[name=description]')].map(node=>[node.getAttribute('property')??node.getAttribute('name'),node.getAttribute('content')]));
test('the site, the game and the phone shell show the same preview',()=>{
 const game=tags(read('moonforest-0.4.html'));
 for(const key of ['description','og:title','og:description','og:image','og:url','twitter:card'])assert.ok(game[key],key);
 assert.deepEqual(tags(read('moonforest-shell.html')),game,'the shell');
 assert.deepEqual(tags(rootPage),game,'the start page of the site');
 // Crawlers take whole addresses only, and the picture is one the build publishes.
 const image=new URL(game['og:image']);assert.equal(image.protocol,'https:');
 const path=image.pathname.split('/ArcherPreviewSite/')[1];assert.ok(existsSync(new URL('../public/'+path,import.meta.url)));
 assert.ok(EDITION_PAGE_FILES.includes(path),'the build copies only what it is told to');
 assert.match(read('scripts/build-moonforest-edition.mjs'),/\.\.\.EDITION_PAGE_FILES/);
});
