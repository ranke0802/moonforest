import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import postcss from 'postcss';
import {createDialogue} from '../src/v03/dialogue.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const policy = read('../src/v03/game-viewport.js');
function event(target, type, properties = {}) {
  const doc = target.ownerDocument ?? target;
  const e = new doc.defaultView.Event(type, {bubbles:true, cancelable:true});
  Object.assign(e, properties);
  target.dispatchEvent(e);
  return e;
}
function install(doc) {
  assert.ok(doc.querySelector('head script[src="./src/v03/game-viewport.js"]'));
  assert.ok(doc.querySelector('head link[href="./src/v03/game-viewport.css"]'));
  vm.runInNewContext(policy, {document:doc});
}

test('0.3 suppresses native magnification from splash through play, with live clicks and canvas pointer/wheel delivery', () => {
  const {document} = parseHTML(read('../moonforest-0.4.html'));
  install(document);
  const canvas = document.querySelector('#viewport'), attack = document.querySelector('#attack-button');
  const field = document.querySelector('#diagnostic-detail-export');
  for (const target of [document, document.body, canvas, attack, field]) {
    for (const type of ['gesturestart', 'gesturechange']) assert.equal(event(target, type).defaultPrevented, true);
    assert.equal(event(target, 'wheel', {ctrlKey:true}).defaultPrevented, true);
    assert.equal(event(target, 'wheel').defaultPrevented, false);
  }
  let seen = 0;
  canvas.addEventListener('wheel', () => seen++);
  event(canvas, 'wheel', {ctrlKey:true});
  assert.equal(seen, 1);
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'click', 'scroll', 'copy']) {
    assert.equal(event(attack, type).defaultPrevented, false, type);
  }
  assert.equal(event(field, 'keydown', {code:'KeyC', metaKey:true}).defaultPrevented, false);
  assert.equal(event(field, 'keydown', {code:'Equal', ctrlKey:true}).defaultPrevented, false);

  const dialogue = createDialogue({doc:document, blip:null, typewriter:{
    start(node, text) { node.textContent = text; }, complete() { return false; }, stop() {},
  }});
  dialogue.play([{text:'first'}, {text:'second'}]);
  const text = document.querySelector('.v03-dialogue-text');
  text.scrollTop = 40;
  assert.equal(event(text, 'touchmove').defaultPrevented, false);
  event(text, 'click');
  assert.equal(text.textContent, 'second');
  assert.equal(text.scrollTop, 0);
  event(document.querySelector('.v03-dialogue-next'), 'click');
  assert.equal(dialogue.open, false);
  dialogue.dispose();
});

test('the mobile shell locks its own viewport and opens 0.4, or 0.3 beside it when the address names that page', () => {
  for (const [game, locked] of [['', true], ['moonforest-0.4.html', true], ['moonforest-0.3.html', true], ['https://other.test/x.html', true]]) {
    const {document} = parseHTML(read('../moonforest-shell.html'));
    const location = {search:game ? '?game=' + game : '', origin:'https://moonforest.test'};
    vm.runInNewContext(document.querySelector('#moonforest-shell').textContent, {
      document, location, URLSearchParams, navigator:{}, window:{addEventListener(){}},
    });
    install(document);
    assert.equal(document.querySelector('iframe').getAttribute('src'), game === 'moonforest-0.3.html' ? game : 'moonforest-0.4.html');
    assert.equal(document.documentElement.classList.contains('v03-viewport'), locked);
    assert.equal(document.querySelector('meta[name="viewport"]').content.includes('maximum-scale=1'), locked);
    assert.equal(event(document.body, 'gesturestart').defaultPrevented, locked);
    assert.equal(event(document.body, 'wheel', {ctrlKey:true}).defaultPrevented, locked);
  }
});

test('viewport CSS confines the document to the visible height and leaves inner scroll containers available', () => {
  const {document} = parseHTML(read('../moonforest-0.4.html'));
  const sheet = postcss.parse(read('../src/v03/game-viewport.css'));
  function properties(node) {
    const style = {};
    sheet.walkRules(rule => {
      if (node.matches(rule.selector)) rule.walkDecls(d => { style[d.prop] = d.value; });
    });
    return style;
  }
  for (const node of [document.documentElement, document.body, document.querySelector('#app')]) {
    const css = properties(node);
    assert.equal(css.height, '100dvh');
    assert.equal(css.overflow, 'clip');
    assert.equal(css['touch-action'], 'none');
    assert.equal(css['overscroll-behavior'], 'none');
  }
  assert.equal(properties(document.querySelector('#app'))['min-height'], '0');
  assert.equal(properties(document.querySelector('.action-controls'))['touch-action'], 'none');
  // No blanket descendant rule blocks one-finger scrolling in menus or text fields.
  for (const cls of ['mf-menu-card', 'diagnostic-detail-body', 'mf-shop-scroll', 'v03-panel-box', 'v03-dialogue-text']) {
    const panel = document.createElement('section');
    panel.className = cls;
    document.body.append(panel);
    assert.equal(properties(panel)['touch-action'], undefined, cls);
  }
  const dialogueCSS = postcss.parse(read('../src/v03/v03.css'));
  const textStyle = {};
  dialogueCSS.walkRules('.v03-dialogue-text', rule => rule.walkDecls(d => { textStyle[d.prop] = d.value; }));
  assert.equal(textStyle['touch-action'], 'pan-y');
  assert.equal(textStyle['overflow-y'], 'auto');
});

// 2026-12-08, iPhone 14 Pro home-screen app: after a message and coming back,
// the page sat ~59pt low; after turning to landscape the picture returned but
// touches still landed 59pt lower.
function iosHost({ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', standalone=true}={}) {
  const host = new EventTarget(), timers = new Map(), frames = [];
  let id = 0;
  const visualViewport = Object.assign(new EventTarget(), {offsetTop:59, pageTop:59, height:334, scale:1});
  Object.assign(host, {
    navigator:{userAgent:ua, standalone, platform:'iPhone', maxTouchPoints:5},
    matchMedia:() => ({matches:false}), visualViewport, innerHeight:393, scrollY:59, scrolls:[],
    scrollTo(x, y) { this.scrolls.push([x, y]); this.scrollY = y; visualViewport.offsetTop = 0; visualViewport.pageTop = 0; },
    setTimeout(fn, ms) { timers.set(++id, {fn, ms}); return id; },
    clearTimeout(key) { timers.delete(key); },
    requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
    CustomEvent,
  });
  return {host, visualViewport, frames,
    runTimers() { const due = [...timers.values()].sort((a, b) => a.ms - b.ms); timers.clear(); for (const t of due) t.fn(); return due.map(t => t.ms); }};
}

test('an iOS home-screen page that resumes displaced is put back and its hit-test geometry re-read', () => {
  const {document} = parseHTML(read('../moonforest-0.4.html'));
  const ios = iosHost(), meta = document.querySelector('meta[name="viewport"]'), seen = [];
  ios.host.addEventListener('v03:viewport-realign', event => seen.push(event.detail));
  vm.runInNewContext(policy, {document, window:ios.host});
  const root = document.documentElement, locked = meta.content.replace('maximum-scale=1.0', 'maximum-scale=1');
  assert.equal(root.classList.contains('v03-ios-standalone'), true);
  assert.deepEqual(ios.host.scrolls, [[0, 0]], 'the restored scroll offset is dropped at once');
  assert.equal(root.style.getPropertyValue('--v03-vh'), '334px');
  assert.equal(meta.content.includes('maximum-scale=1.0'), true, 'the viewport tag is re-read while displaced');
  ios.frames.shift()();
  assert.equal(meta.content, locked, 'and restored on the next frame');
  assert.equal(seen.length, 1);assert.equal(seen[0].before.offsetTop, 59);assert.equal(seen[0].after.offsetTop, 0);

  // Coming back from another app: realign now and as WebKit settles.
  ios.host.scrollY = 59;ios.visualViewport.offsetTop = 59;
  document.dispatchEvent(new document.defaultView.Event('visibilitychange'));
  assert.deepEqual(ios.runTimers(), [0, 120, 350, 700]);
  assert.equal(ios.host.scrolls.length, 2, 'only a displaced page is scrolled');
  assert.equal(seen.length, 5);assert.equal(seen[1].forced, true);
  assert.equal(meta.content.includes('maximum-scale=1.0'), true);
  for (const frame of ios.frames.splice(0)) frame();
  assert.equal(meta.content, locked);
  // A rotation is handled the same way, after the earlier probes are cancelled.
  ios.host.dispatchEvent(new Event('orientationchange'));ios.host.dispatchEvent(new Event('orientationchange'));
  assert.deepEqual(ios.runTimers(), [0, 120, 350, 700]);
});

test('browsers, Android and non-installed iOS pages keep the plain viewport policy', () => {
  for (const options of [{standalone:false}, {ua:'Mozilla/5.0 (Linux; Android 14; SM-S911N)'}]) {
    const {document} = parseHTML(read('../moonforest-0.4.html'));
    const ios = iosHost(options), meta = document.querySelector('meta[name="viewport"]');
    vm.runInNewContext(policy, {document, window:ios.host});
    assert.equal(document.documentElement.classList.contains('v03-ios-standalone'), false);
    assert.deepEqual(ios.host.scrolls, []);assert.equal(ios.frames.length, 0);
    assert.equal(meta.content.includes('maximum-scale=1.0'), false);
  }
  const sheet = postcss.parse(read('../src/v03/game-viewport.css'));
  const ios = [];
  sheet.walkRules(rule => { if (rule.selector.includes('v03-ios-standalone')) ios.push(rule.selector); });
  assert.ok(ios.length >= 2 && ios.every(selector => selector.split(',').every(part => part.includes('html.v03-viewport.v03-ios-standalone'))));
});

test('cold-launched landscape iOS PWA with a 59pt-clipped height (334px on 393pt) re-probes without locking 334px', () => {
  const {document} = parseHTML(read('../moonforest-0.4.html'));
  const ios = iosHost(), meta = document.querySelector('meta[name="viewport"]'), seen = [];
  ios.visualViewport.offsetTop = 0; ios.visualViewport.pageTop = 0; ios.visualViewport.width = 852; ios.visualViewport.height = 334;
  ios.host.scrollY = 0; ios.host.innerWidth = 852; ios.host.innerHeight = 334;
  ios.host.screen = {width: 393, height: 852};
  ios.host.addEventListener('v03:viewport-realign', event => seen.push(event.detail));
  vm.runInNewContext(policy, {document, window: ios.host});
  const root = document.documentElement;
  assert.equal(seen.length, 1);
  assert.equal(seen[0].shortLandscape, true);
  assert.equal(root.style.getPropertyValue('--v03-vh'), '', 'must not pin the clipped 334px height');
  assert.equal(meta.content.includes('maximum-scale=1.0'), true, 're-reads viewport metadata immediately on clipped landscape');
  for (const frame of ios.frames.splice(0)) frame();
  // WebKit finishes settling to full 393pt height; cold-boot probes pick it up even without resize.
  ios.visualViewport.height = 393; ios.host.innerHeight = 393;
  assert.deepEqual(ios.runTimers(), [120, 350, 700, 1500]);
  assert.equal(root.style.getPropertyValue('--v03-vh'), '393px');
  assert.equal(seen.at(-1).shortLandscape, false);
});
