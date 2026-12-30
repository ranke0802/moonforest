import { normalizedStick } from './controller.js';
import { zoomCamera } from './camera-zoom.js';

export function orbitCamera(camera, dx, dy) {
  camera.alpha += dx * .005;
  camera.beta = Math.max(camera.lowerBetaLimit ?? .25, Math.min(camera.upperBetaLimit ?? Math.PI - .035, camera.beta - dy * .005));
}

export class PlaygroundInput {
  constructor(canvas, camera, callbacks) {
    this.canvas = canvas;
    this.camera = camera;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.stickIntent = { x: 0, y: 0 };
    this.joystickPointer = null;
    this.cameraPointers = new Map();
    this.mousePointer = null;
    this.mouseAttackPointer = null;
    this.mouseButtons = 0;
    this.mouseChordReleased = false;
    this.cameraMode = 'orbit';
    this.panOffset = { x: 0, y: 0, z: 0 };
    this.knob = document.querySelector('#joystick-knob');
    this.joystick = document.querySelector('#joystick');
    this.hint = document.querySelector('#joystick-hint');
    this.abort = new AbortController();
    const opts = { signal: this.abort.signal };
    canvas.addEventListener('pointerdown', e => this.pointerDown(e), opts);
    canvas.addEventListener('pointermove', e => this.pointerMove(e), opts);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, e => this.pointerUp(e), opts);
    canvas.addEventListener('contextmenu', e => e.preventDefault(), opts);
    canvas.addEventListener('wheel', e => {
      if(this.suspended)return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.getBoundingClientRect().height : 1;
      this.zoom(Math.exp(Math.max(-.5, Math.min(.5, e.deltaY * unit * .0025))));
    }, { ...opts, passive: false });
    window.addEventListener('keydown', e => this.keyDown(e), opts);
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if (e.code === 'KeyJ') this.callbacks.setAttackHeld?.(false);
      if (e.code === 'KeyF') this.callbacks.setShieldHeld?.(false,'keyboard');
      // 0.3 (callbacks.jumpKeys): Shift is the dodge/sprint press, Space jumps on press only.
      if (this.callbacks.jumpKeys?.()) { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.callbacks.setDodgeHeld?.(false,'keyboard:'+e.code); }
      else if (e.code === 'Space') this.callbacks.setDodgeHeld?.(false,'keyboard');
    }, opts);
    // Captured pointers can keep reporting outside the canvas; keyup may never
    // arrive after a browser menu/window exit. Cancel at the application edge.
    const captureOpts = { ...opts, capture: true };
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (!this.keys.size && this.mousePointer === null && this.joystickPointer === null && !this.cameraPointers.size) return;
      const box = (canvas.closest?.('#app') ?? canvas).getBoundingClientRect();
      if (e.clientX < box.left || e.clientX >= box.left + box.width || e.clientY < box.top || e.clientY >= box.top + box.height) this.leaveGame();
    }, captureOpts);
    window.addEventListener('pointerup', e => {
      if (this.ownsPointer(e.pointerId)) this.pointerUp(e);
    }, captureOpts);
    window.addEventListener('pointercancel', e => { if (this.ownsPointer(e.pointerId)) this.pointerUp(e); }, captureOpts);
    for (const name of ['pointerout', 'mouseout']) window.addEventListener(name, e => {
      if (e.relatedTarget != null || (name !== 'mouseout' && e.pointerType !== 'mouse')) return;
      // Removing/relabeling HUD descendants can emit a null relatedTarget
      // inside the game. It is not a window exit and must not erase a charge.
      const box=(canvas.closest?.('#app')??canvas).getBoundingClientRect();
      if(e.target!==window&&e.target!==document&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&e.clientX>=box.left&&e.clientX<box.left+box.width&&e.clientY>=box.top&&e.clientY<box.top+box.height)return;
      this.leaveGame();
    }, captureOpts);
    document.addEventListener('contextmenu', e => this.contextMenu(e), captureOpts);
    window.addEventListener('pagehide', () => this.reset(), opts);
    window.addEventListener('blur', () => this.reset(), opts);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); }, opts);
  }
  keyDown(e) {
    if(this.suspended)return;
    if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const controls = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyH', 'KeyK', 'KeyR', 'KeyF', 'KeyE', 'Digit1', 'Space'];
    const potionSlot=/^Digit[1-4]$/.test(e.code)?Number(e.code.slice(-1))-1:null;
    if (!controls.includes(e.code)&&!(potionSlot!==null&&this.callbacks.potionSlotsEnabled?.())) return;
    e.preventDefault();
    const wasDown = this.keys.has(e.code);
    if (e.repeat && !wasDown) return; // A cancelled hold requires a fresh press.
    this.keys.add(e.code);
    if(!wasDown&&!e.repeat&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.code))this.callbacks.move?.();
    if (e.code === 'KeyJ') {
      if (!wasDown && !e.repeat) {
        if (this.callbacks.setAttackHeld) this.callbacks.setAttackHeld(true);
        else this.callbacks.attack?.();
      }
    } else if(e.code==='KeyF'){
      if(!wasDown&&!e.repeat){if(this.callbacks.setShieldHeld)this.callbacks.setShieldHeld(true,'keyboard');else this.callbacks.guard?.();}
    } else if(this.callbacks.jumpKeys?.()&&(e.code==='Space'||e.code==='ShiftLeft'||e.code==='ShiftRight')){
      // 0.3: Space = jump. Shift: a short press (released within 0.2 s) rolls, a held one sprints.
      if(!wasDown&&!e.repeat){
        if(e.code==='Space')this.callbacks.jump?.();
        else if(this.callbacks.setDodgeHeld)this.callbacks.setDodgeHeld(true,'keyboard:'+e.code);else this.callbacks.dodge?.();
      }
    } else if(e.code==='Space'){
      if(!wasDown&&!e.repeat){if(this.callbacks.setDodgeHeld)this.callbacks.setDodgeHeld(true,'keyboard');else this.callbacks.dodge?.();}
    } else if(potionSlot!==null){
      if(!wasDown&&!e.repeat)this.callbacks.potion?.(potionSlot);
    } else if (!wasDown&&!e.repeat) ({ KeyH: this.callbacks.hit, KeyK: this.callbacks.death, KeyR: this.callbacks.revive }[e.code])?.();
  }
  pointerDown(e) {
    if(this.suspended)return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    this.canvas.focus({ preventScroll: true });
    if (!document.pointerLockElement) {
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* Pointer lock or synthetic/ended pointer. */ }
    }
    if (e.pointerType === 'mouse') { this.mousePointer = e.pointerId; this.updateMouseButtons(e); return; }
    const box = this.canvas.getBoundingClientRect();
    const inMoveZone = e.clientX - box.left < box.width * .42 && e.clientY - box.top > box.height * .55;
    if (e.pointerType === 'touch' && inMoveZone && this.joystickPointer === null && this.callbacks.canMove()) {
      this.joystickPointer = e.pointerId;
      this.origin = { x: e.clientX, y: e.clientY };
      this.joystick.style.left = `${e.clientX - box.left}px`;
      this.joystick.style.top = `${e.clientY - box.top}px`;
      this.joystick.hidden = false;
      this.hint.style.opacity = 0;
      this.moveStick(e); this.showStick();
    } else {
      this.cameraPointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType, button: e.button });
      this.gesture = this.measureGesture();
    }
  }
  pointerMove(e) {
    if(this.suspended)return;
    if (e.pointerType === 'mouse') {
      if (this.mousePointer === e.pointerId && (this.canvas.hasPointerCapture(e.pointerId) || document.pointerLockElement === this.canvas)) this.updateMouseButtons(e);
      return;
    }
    if (e.pointerId === this.joystickPointer) { this.moveStick(e); return; }
    const previous = this.cameraPointers.get(e.pointerId);
    if (!previous) return;
    const previousGesture = this.gesture;
    this.cameraPointers.set(e.pointerId, { ...previous, x: e.clientX, y: e.clientY });
    // Pen drags orbit; the mode switch applies to touch.
    if (e.pointerType !== 'touch') this.drag(e.clientX - previous.x, e.clientY - previous.y, previous.button === 1);
    else {
      const now = this.measureGesture();
      if (!now) this.drag(e.clientX - previous.x, e.clientY - previous.y, this.cameraMode === 'pan');
      else if (previousGesture && now.distance > 5 && previousGesture.distance > 5) {
        // A pinch changes distance only, even when its center moves or pan mode is selected.
        this.zoom(previousGesture.distance / now.distance);
      }
    }
    this.gesture = this.measureGesture();
  }
  updateMouseButtons(e) {
    // Pointer events report extra button presses/releases as pointermove.
    // Read the bitmask so attacking and orbiting can happen together.
    const buttons = e.buttons ?? (e.type === 'pointerup' ? 0 : e.button === 2 ? 2 : e.button === 1 ? 4 : 1);
    this.mouseChordReleased = Boolean(buttons && (this.mouseButtons & ~buttons));
    this.mouseButtons = buttons;
    if (buttons & 1) {
      if (this.mouseAttackPointer === null) {
        this.mouseAttackPointer = e.pointerId;
        if (this.callbacks.setAttackHeld) this.callbacks.setAttackHeld(true, `mouse:${e.pointerId}`);
        else this.callbacks.attack?.();
      }
    } else if (this.mouseAttackPointer === e.pointerId) {
      this.mouseAttackPointer = null;
      this.callbacks.setAttackHeld?.(false, `mouse:${e.pointerId}`);
    }
    const button = buttons & 2 ? 2 : buttons & 4 ? 1 : null;
    const previous = this.cameraPointers.get(e.pointerId);
    if (button === null) this.cameraPointers.delete(e.pointerId);
    else {
      if (previous?.button === button && e.type === 'pointermove') this.drag(e.clientX - previous.x, e.clientY - previous.y, button === 1);
      this.cameraPointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: 'mouse', button });
    }
  }
  measureGesture() {
    const pointers = [...this.cameraPointers.values()].filter(pointer => pointer.type === 'touch');
    if (pointers.length < 2) return null;
    const [a, b] = pointers;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  moveStick(e) {
    const v = normalizedStick(e.clientX - this.origin.x, e.clientY - this.origin.y);
    this.stick = { x: v.x, y: v.y };
    // Re-engaging or deliberately changing the stick counts as new movement, not finger jitter.
    if(Math.hypot(v.x,v.y)<=.08)this.stickIntent={x:0,y:0};
    else if(Math.hypot(this.stickIntent.x,this.stickIntent.y)<=.08||Math.hypot(v.x-this.stickIntent.x,v.y-this.stickIntent.y)>.25){
      this.stickIntent={x:v.x,y:v.y};this.callbacks.move?.();
    }
    this.knobX = v.knobX; this.knobY = v.knobY; this.knobMoved = true;
    // 0.4 (callbacks.knobWithPicture): the knob goes with the game's next picture (showStick). A phone reports a finger up to 120 times a second, and each
    // time the whole page was put together anew for a knob that lies under the thumb, twice for one picture of the world it steers.
    if (!this.callbacks.knobWithPicture) this.showStick();
  }
  // Called once per picture (main.js), and at once when the stick appears.
  showStick() {
    if (!this.knobMoved) return;
    this.knobMoved = false; this.knob.style.transform = `translate(${this.knobX}px,${this.knobY}px)`;
  }
  pointerUp(e) {
    // Some browsers also drop capture when one button of a chord is released.
    // Continue the remaining button, but still cancel on blur or pointercancel.
    if (e.type === 'lostpointercapture' && this.mousePointer === e.pointerId && this.mouseChordReleased && e.buttons === this.mouseButtons) {
      this.mouseChordReleased = false;
      if (!document.pointerLockElement) {
        try { this.canvas.setPointerCapture(e.pointerId); } catch { /* Pointer lock or released pointer. */ }
      }
      return;
    }
    // A cancelled mouse pointer may own attack and camera buttons together;
    // clear that whole chord. A separate touch/pen pointer owns only its stick
    // or camera gesture and must not erase a HUD or keyboard attack hold.
    if (e.type !== 'pointerup' && this.mousePointer === e.pointerId) { this.reset(); return; }
    if (this.mousePointer === e.pointerId) { this.mousePointer = null; this.mouseButtons = 0; this.mouseChordReleased = false; }
    if (this.mouseAttackPointer === e.pointerId) {
      this.mouseAttackPointer = null;
      if (e.type === 'pointerup') this.callbacks.setAttackHeld?.(false, `mouse:${e.pointerId}`);
      else if (this.callbacks.cancelAttackInput) this.callbacks.cancelAttackInput(`mouse:${e.pointerId}`);
      else this.callbacks.setAttackHeld?.(false, `mouse:${e.pointerId}`);
    }
    if (e.pointerId === this.joystickPointer) { this.stick = { x: 0, y: 0 }; this.stickIntent={x:0,y:0}; this.joystickPointer = null; this.joystick.hidden = true; this.hint.style.opacity = 1; }
    this.cameraPointers.delete(e.pointerId);
    this.gesture = this.measureGesture();
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* Native cancellation may release first. */ }
    }
  }
  drag(dx, dy, pan) {
    if(this.suspended||this.callbacks?.canTurn?.()===false)return;
    if (!pan) {
      orbitCamera(this.camera, dx, dy);
    } else {
      const scale = this.camera.radius * .0013;
      const rightX = Math.sin(this.camera.alpha), rightZ = -Math.cos(this.camera.alpha);
      this.panOffset.x -= rightX * dx * scale;
      this.panOffset.z -= rightZ * dx * scale;
      this.panOffset.y += dy * scale;
      this.panOffset.y = Math.max(-.8, Math.min(2.5, this.panOffset.y));
      const radius = Math.hypot(this.panOffset.x, this.panOffset.z);
      if (radius > 4) { this.panOffset.x *= 4 / radius; this.panOffset.z *= 4 / radius; }
    }
  }
  zoom(factor) { if(!this.suspended&&this.callbacks?.canTurn?.()!==false&&!this.callbacks?.zoomStep?.(factor))zoomCamera(this.camera, factor); }
  // One movement object per input, refilled on every call (it was a new object, a closure and three
  // argument arrays per frame). The frame reads it at once and sets its own added fields (alive, and
  // worldX/worldZ when it jumps) before each use; the dodge/jump handlers read x/y at once.
  value() {
    const out = this.movementValue ??= { x: 0, y: 0, run: false };
    if(this.suspended){out.x=0;out.y=0;out.run=false;return out;}
    const keys = this.keys;
    let x = this.stick.x + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    let y = this.stick.y + Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const magnitude = Math.hypot(x, y);
    if (magnitude > 1) { x /= magnitude; y /= magnitude; }
    out.x = x; out.y = y; out.run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    return out;
  }
  ownsPointer(id) { return id === this.mousePointer || id === this.joystickPointer || this.cameraPointers.has(id); }
  contextMenu(e) {
    const root = this.canvas.closest?.('#app') ?? this.canvas;
    if (e.target === root || root.contains?.(e.target)) e.preventDefault();
    // A touch long-press on a captured combat button can request a native menu even
    // though the menu was successfully suppressed. It is still the same held
    // input, not a loss of focus or a cancellation of the gesture.
    const target=e.target?.nodeType===3?e.target.parentElement:e.target;
    if(e.defaultPrevented&&e.pointerType!=='mouse'&&((target?.closest?.('#attack-button')&&this.callbacks.isHudAttackHeld?.(e.pointerType))||(target?.closest?.('#guard-button')&&this.callbacks.isHudShieldHeld?.(e.pointerType))||(target?.closest?.('#dodge-button')&&this.callbacks.isHudDodgeHeld?.(e.pointerType))))return;
    // Chrome may send contextmenu on right-button DOWN. A successfully blocked
    // canvas menu is the normal orbit gesture: W + right drag must still work.
    // UI/keyboard menus, or a native event that could not be cancelled, reset.
    if (e.target === this.canvas && e.defaultPrevented && (e.button === 2 || (e.buttons & 2))) return;
    this.reset();
  }
  reset() {
    const pointers = new Set([...this.cameraPointers.keys(), this.joystickPointer, this.mousePointer]);
    this.keys.clear(); this.stick = { x: 0, y: 0 }; this.joystickPointer = null; this.cameraPointers.clear(); this.gesture = null; this.joystick.hidden = true; this.hint.style.opacity = 1;
    this.mousePointer = null; this.mouseAttackPointer = null;
    this.mouseButtons = 0; this.mouseChordReleased = false;
    this.stickIntent={x:0,y:0};
    if(this.callbacks.cancelAttackInput)this.callbacks.cancelAttackInput();
    else this.callbacks.setAttackHeld?.(false);
    if(this.callbacks.cancelShieldInput)this.callbacks.cancelShieldInput();
    else this.callbacks.setShieldHeld?.(false,'keyboard');
    this.callbacks.cancelDodgeInput?.();
    for (const id of pointers) if (id !== null && this.canvas.hasPointerCapture(id)) {
      try { this.canvas.releasePointerCapture(id); } catch { /* Native cancellation may release first. */ }
    }
  }
  // The pointer left the game (2026-12-08, user: moving the cursor out of the game
  // stopped it). The window keeps keyboard focus and still gets every keyup, so held
  // keys keep moving the hero; only what the pointer held is released (mouse buttons
  // and a mouse charge, the touch stick, camera drags, captures). Losing focus
  // (blur, pagehide, hidden) still resets everything.
  leaveGame() {
    const pointers = new Set([...this.cameraPointers.keys(), this.joystickPointer, this.mousePointer]);
    const mouseAttack = this.mouseAttackPointer !== null;
    if (this.joystickPointer !== null) { this.stick = { x: 0, y: 0 }; this.stickIntent = { x: 0, y: 0 }; this.joystick.hidden = true; this.hint.style.opacity = 1; }
    this.joystickPointer = null; this.cameraPointers.clear(); this.gesture = null;
    this.mousePointer = null; this.mouseAttackPointer = null; this.mouseButtons = 0; this.mouseChordReleased = false;
    if (mouseAttack) { if (this.callbacks.cancelAttackInput) this.callbacks.cancelAttackInput(); else this.callbacks.setAttackHeld?.(false); }
    // Shield holds end at a real window exit as before: a HUD shield held with the mouse cannot be let go
    // out there, and the guard must not stay up unseen.
    if (this.callbacks.cancelShieldInput) this.callbacks.cancelShieldInput(); else this.callbacks.setShieldHeld?.(false, 'keyboard');
    for (const id of pointers) if (id !== null && this.canvas.hasPointerCapture(id)) {
      try { this.canvas.releasePointerCapture(id); } catch { /* Native cancellation may release first. */ }
    }
  }
  setSuspended(value){this.suspended=Boolean(value);this.reset();}
  dispose() { this.reset(); this.abort.abort(); }
}
