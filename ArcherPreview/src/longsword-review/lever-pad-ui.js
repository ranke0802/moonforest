// Integrated In-Game Camera Controls (Right-Click Orbit + Wheel + Touch Pinch) +
// 8-Direction Defensive Guard Compass Dynamic Lever + Left Virtual Move Stick (R3).
//
// Input parity with MoonForest 0.4 main game (src/input.js):
//   - Right Mouse Button drag on canvas: exact `orbitCamera(camera, dx, dy)` (alpha += dx*0.005,
//     beta -= dy*0.005), works even simultaneously while holding Left Mouse Button!
//   - Mouse Wheel: smooth exponential zoom identical to main game.
//   - Touch empty canvas 1-finger drag: orbitCamera; 2-finger pinch: zoom.
//   - Left Mouse Button on canvas: short tap = 1st/2nd normal attack combo; hold/drag = Dynamic Lever!
//   - Right Compass Pad: uses exact visual center so pressing/dragging any of the 8 defensive
//     guard wedges (12 Vom Tag, 11/1 Ochs, 9/3 Zwerch, 7/5 Pflug, 6 Alber) maps 1:1 to that guard!

import { orbitCamera } from '../input.js';
import { GUARD_SECTORS, GUARDS, HUB_META } from './meisterhau-data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const POINTER_LOCK_GRACE_MS = 500;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function polarToSvg(cx, cy, r, degFromTop) {
  const rad = (degFromTop - 90) * (Math.PI / 180);
  return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
}

function makeWedgePath(cx, cy, rIn, rOut, degStart, degEnd) {
  const [x1, y1] = polarToSvg(cx, cy, rOut, degStart);
  const [x2, y2] = polarToSvg(cx, cy, rOut, degEnd);
  const [x3, y3] = polarToSvg(cx, cy, rIn, degEnd);
  const [x4, y4] = polarToSvg(cx, cy, rIn, degStart);
  const span = ((degEnd - degStart) % 360 + 360) % 360;
  const large = span > 180 ? 1 : 0;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 ${large} 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
}

export function createLeverPadUI({
  canvas, camera, rightHost, leftHost, leverController,
  getInBind = () => false, onMoveInput = () => {}, onTap = () => {},
  onBeforeLeverPress = null, onDeferredPressReleased = null,
}) {
  // ---------------- 1. Build 8-Guard SVG Compass (PC: Half-size center + same rim thickness + compact total; Mobile: unchanged!) ----------------
  const isCompactDesktop = typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: fine) and (min-width: 861px)')?.matches;
  const size = isCompactDesktop ? 152 : 224;
  const cx = size / 2, cy = size / 2;
  // Desktop: center radius halved (78 -> 39), outer directional rim thickness preserved (24 -> 26), compact total!
  // Mobile: preserves original 78 / 102 thumb-friendly dimensions!
  const rInner = isCompactDesktop ? 39 : 78;
  const rOuter = isCompactDesktop ? 65 : 102;
  const rVis = isCompactDesktop ? 52 : 90;
  const knobR = isCompactDesktop ? 9 : 13;
  const guideR = isCompactDesktop ? 14 : 22;

  if (isCompactDesktop) {
    // Tighter, agile mouse throw matching the smaller PC circular lever (rInner/rOuter = 0.60!)
    leverController.setInputProfile?.({ maxRadiusPx: 30, outerEnterR: 0.58, hubReturnR: 0.45 });
  }

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('class', 'ls-lever-svg');

  const wedgeEls = new Map();
  const wedgeAngles = {
    vom_tag:      [-22.5,  22.5,   0, '폼탁'],
    ochs_right:   [ 22.5,  67.5,  45, '우옥'],
    zwerch_right: [ 67.5, 112.5,  90, '우즈'],
    pflug_right:  [112.5, 157.5, 135, '우플'],
    alber:        [157.5, 202.5, 180, '알버'],
    pflug_left:   [202.5, 247.5, 225, '좌플'],
    zwerch_left:  [247.5, 292.5, 270, '좌즈'],
    ochs_left:    [292.5, 337.5, 315, '좌옥'],
  };

  for (const s of GUARD_SECTORS) {
    const [a0, a1, mid, tag] = wedgeAngles[s.id];
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', makeWedgePath(cx, cy, rInner + 1.5, rOuter, a0 + 1.0, a1 - 1.0));
    path.setAttribute('class', 'ls-wedge');
    path.dataset.guard = s.id;
    path.style.setProperty('--sec-color', s.color);
    svg.appendChild(path);
    wedgeEls.set(s.id, path);

    const [lx, ly] = polarToSvg(cx, cy, (rInner + rOuter) * 0.50, mid);
    const txt = document.createElementNS(SVG_NS, 'text');
    txt.setAttribute('x', lx.toFixed(1));
    txt.setAttribute('y', (ly + 3.4).toFixed(1));
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('class', 'ls-wedge-label');
    txt.textContent = tag;
    svg.appendChild(txt);
  }

  const hubCircle = document.createElementNS(SVG_NS, 'circle');
  hubCircle.setAttribute('cx', cx); hubCircle.setAttribute('cy', cy); hubCircle.setAttribute('r', rInner - 2);
  hubCircle.setAttribute('class', 'ls-hub-ring');
  svg.appendChild(hubCircle);

  // Subtle center crosshair guide inside the central hub
  const centerDot = document.createElementNS(SVG_NS, 'circle');
  centerDot.setAttribute('cx', cx); centerDot.setAttribute('cy', cy); centerDot.setAttribute('r', guideR);
  centerDot.setAttribute('class', 'ls-hub-center-guide');
  svg.appendChild(centerDot);

  const hubLabel = document.createElementNS(SVG_NS, 'text');
  hubLabel.setAttribute('x', cx); hubLabel.setAttribute('y', isCompactDesktop ? cy - 16 : cy - 28);
  hubLabel.setAttribute('text-anchor', 'middle');
  hubLabel.setAttribute('class', 'ls-hub-label');
  hubLabel.textContent = isCompactDesktop ? '즈버크' : '즈버크 (중앙)';
  svg.appendChild(hubLabel);

  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', cx); line.setAttribute('y1', cy);
  line.setAttribute('x2', cx); line.setAttribute('y2', cy);
  line.setAttribute('class', 'ls-lever-line');
  svg.appendChild(line);

  const knob = document.createElementNS(SVG_NS, 'circle');
  knob.setAttribute('cx', cx); knob.setAttribute('cy', cy); knob.setAttribute('r', knobR);
  knob.setAttribute('class', 'ls-lever-knob');
  svg.appendChild(knob);

  // Virtual cursor dot strictly confined inside the circular lever while holding!
  const vCursor = document.createElementNS(SVG_NS, 'path');
  vCursor.setAttribute('d', 'M 0 0 L 0 13 L 3.8 9.8 L 7 15.5 L 9.2 14.3 L 6 8.6 L 10.6 8.6 Z');
  vCursor.setAttribute('fill', '#ffffff');
  vCursor.setAttribute('stroke', '#15181e');
  vCursor.setAttribute('stroke-width', '1.4');
  vCursor.setAttribute('style', 'pointer-events:none;display:none');
  svg.appendChild(vCursor);

  const attackFace = document.createElement('div');
  attackFace.className = 'ls-attack-face';
  attackFace.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M34 9 16 27m-4-2 7 7m-5-1-5 5m25-27-3 9-13 13-4-4L25 12Z"/></svg><span>공격</span>`;

  const badge = document.createElement('div');
  badge.className = 'ls-lever-badge';
  badge.textContent = '탭: 1·2타 · 꾹/드래그: 8방위 방어자세→검격';
  rightHost.appendChild(badge);
  rightHost.appendChild(attackFace);
  rightHost.appendChild(svg);

  // ---------------- 2. Left Virtual Move Stick (Outer rim >= 88% triggers Mobile Sprint!) ----------------
  const leftKnob = leftHost?.querySelector('.ls-move-knob') ?? null;
  const leftCap = leftHost?.querySelector('.ls-stick-cap') ?? null;
  let leftPointerId = null;
  let leftOriginX = 0, leftOriginY = 0;
  let moveX = 0, moveY = 0;

  function setLeftStick(dx, dy) {
    const maxR = 46;
    const d = Math.hypot(dx, dy);
    const cl = Math.min(maxR, d);
    const mag = d > 1e-4 ? (cl / maxR) : 0;
    const nx = d > 1e-4 ? (dx / d) * mag : 0;
    const ny = d > 1e-4 ? (-dy / d) * mag : 0;
    moveX = nx; moveY = ny;
    const isSprint = mag >= 0.88;
    if (leftHost) leftHost.classList.toggle('is-sprinting', isSprint);
    if (leftCap) {
      const nextCap = isSprint ? '⚡ 질주 중!' : '이동 · 외곽 질주';
      if (leftCap.textContent !== nextCap) leftCap.textContent = nextCap;
    }
    if (leftKnob) leftKnob.style.transform = `translate(${(nx * maxR).toFixed(1)}px, ${(-ny * maxR).toFixed(1)}px)`;
    onMoveInput(moveX, moveY);
  }

  if (leftHost) {
    leftHost.addEventListener('pointerdown', e => {
      if (leftPointerId !== null) return;
      e.preventDefault(); e.stopPropagation();
      leftPointerId = e.pointerId;
      if (!document.pointerLockElement) try { leftHost.setPointerCapture?.(e.pointerId); } catch {}
      const rect = leftHost.getBoundingClientRect();
      leftOriginX = rect.left + rect.width * 0.5;
      leftOriginY = rect.top + rect.height * 0.5;
      leftHost.classList.add('is-active');
      setLeftStick(e.clientX - leftOriginX, e.clientY - leftOriginY);
    });
    leftHost.addEventListener('pointermove', e => {
      if (e.pointerId !== leftPointerId) return;
      e.preventDefault();
      setLeftStick(e.clientX - leftOriginX, e.clientY - leftOriginY);
    });
    const endLeft = e => {
      if (e.pointerId !== leftPointerId) return;
      leftPointerId = null;
      leftHost.classList.remove('is-active');
      setLeftStick(0, 0);
    };
    leftHost.addEventListener('pointerup', endLeft);
    leftHost.addEventListener('pointercancel', endLeft);
  }

  // ---------------- 3. Right Dynamic Lever Pad Pointer (+ Physical Pointer Lock w/ 0.5s Release Grace!) ----------------
  let leverPointerId = null;
  let leverSource = null; // 'pad' | 'canvas'
  let lastLeverPointerType = 'mouse';
  let canvasLeftMouseIsLever = true;
  let lockRequested = false;
  let lockGraceTimer = null;
  let inLockGrace = false;
  let graceNx = 0;
  let graceNy = 0;
  let engagedLeverThisPress = false;
  let deferredForDraw = false;
  let deferredPressInfo = null;

  function isPointerLocked() {
    const el = document.pointerLockElement;
    return !!(el && (el === rightHost || el === canvas));
  }

  function acquirePointerLock(targetEl) {
    if (!targetEl || !targetEl.requestPointerLock || isPointerLocked() || lockRequested) return;
    lockRequested = true;
    try {
      const p = targetEl.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => { lockRequested = false; });
    } catch {
      lockRequested = false;
    }
  }

  function releasePointerLock() {
    lockRequested = false;
    if (isPointerLocked() && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch {}
    }
  }

  function cancelLockGrace() {
    if (lockGraceTimer !== null) {
      clearTimeout(lockGraceTimer);
      lockGraceTimer = null;
    }
    inLockGrace = false;
    rightHost.classList.remove('is-lock-grace');
  }

  function finishLockGrace() {
    cancelLockGrace();
    if (leverPointerId === null) {
      setLeverCursorLocked(false);
      releasePointerLock();
    }
  }

  function startLockGrace(nx = 0, ny = 0) {
    cancelLockGrace();
    inLockGrace = true;
    graceNx = clamp(nx, -1, 1);
    graceNy = clamp(ny, -1, 1);
    const mag = Math.hypot(graceNx, graceNy);
    if (mag > 1) { graceNx /= mag; graceNy /= mag; }
    rightHost.classList.add('is-lock-grace');
    setLeverCursorLocked(true);
    lockGraceTimer = setTimeout(finishLockGrace, POINTER_LOCK_GRACE_MS);
  }

  function stepGraceDelta(dx, dy) {
    const scale = 1 / Math.max(18, leverController.config?.maxRadiusPx ?? 30);
    let nx = graceNx + (Number.isFinite(dx) ? dx : 0) * scale;
    let ny = graceNy - (Number.isFinite(dy) ? dy : 0) * scale;
    const m = Math.hypot(nx, ny);
    if (m > 1) { nx /= m; ny /= m; }
    graceNx = nx;
    graceNy = ny;
  }

  document.addEventListener('pointerlockchange', () => {
    if (!isPointerLocked()) {
      lockRequested = false;
      if (inLockGrace) {
        cancelLockGrace();
        if (leverPointerId === null) setLeverCursorLocked(false);
      }
    }
  });

  function setLeverCursorLocked(locked) {
    document.body.classList.toggle('ls-lever-cursor-hidden', !!locked);
    vCursor.style.display = locked ? '' : 'none';
  }

  function startLever(e, source, useRectCenter) {
    if (leverPointerId !== null) return;
    const ptrType = e.pointerType || 'mouse';
    if (typeof onBeforeLeverPress === 'function' && onBeforeLeverPress({ source, pointerType: ptrType })) {
      cancelLockGrace();
      leverPointerId = e.pointerId;
      leverSource = source;
      lastLeverPointerType = ptrType;
      engagedLeverThisPress = false;
      deferredForDraw = true;
      if (source === 'pad' && !document.pointerLockElement) try { rightHost.setPointerCapture?.(e.pointerId); } catch {}
      deferredPressInfo = {
        source,
        useRectCenter,
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: ptrType,
        isTouchMorphBtn: ptrType !== 'mouse' && source === 'pad' && !rightHost.classList.contains('is-lever-open'),
      };
      rightHost.classList.add('is-engaged');
      return;
    }
    const wasLockedOrGrace = isPointerLocked() || inLockGrace;
    const savedGraceNx = graceNx;
    const savedGraceNy = graceNy;
    cancelLockGrace();
    leverPointerId = e.pointerId;
    leverSource = source;
    lastLeverPointerType = e.pointerType || 'mouse';
    engagedLeverThisPress = wasLockedOrGrace || source === 'pad';
    if (source === 'pad' && !document.pointerLockElement) try { rightHost.setPointerCapture?.(e.pointerId); } catch {}
    let ox = e.clientX, oy = e.clientY;
    let immediate = false;
    const isTouchMorphBtn = e.pointerType !== 'mouse' && source === 'pad' && !rightHost.classList.contains('is-lever-open');
    if (useRectCenter && !wasLockedOrGrace && !isTouchMorphBtn) {
      const rect = rightHost.getBoundingClientRect();
      ox = rect.left + rect.width * 0.5;
      oy = rect.top + rect.height * 0.5;
      // Only engage immediately if user taps directly on the thin outer directional rim!
      const rimPx = rect.width * (rInner / size) * 0.92;
      immediate = Math.hypot(e.clientX - ox, e.clientY - oy) >= rimPx;
    }
    const res = leverController.pressStart(ox, oy, { immediate, moveRight: moveX, moveFwd: moveY, inBind: !!getInBind() });
    if (res === 'thrust') {
      engagedLeverThisPress = true;
    } else if (useRectCenter && !wasLockedOrGrace && !isTouchMorphBtn) {
      // Seed initial absolute contact position on the pad, then subsequent moves use clamped-boundary deltas!
      leverController.pressMove(e.clientX, e.clientY, { moveRight: moveX, moveFwd: moveY, absolute: true });
    } else if (wasLockedOrGrace && (Math.abs(savedGraceNx) > 1e-3 || Math.abs(savedGraceNy) > 1e-3)) {
      // Continue seamlessly from confined virtual cursor position inside the circular lever!
      const maxR = leverController.config?.maxRadiusPx ?? 30;
      leverController.pressMoveDelta(savedGraceNx * maxR, -savedGraceNy * maxR, { moveRight: moveX, moveFwd: moveY });
    }
    // Physically confine OS mouse cursor inside the circular lever while holding on pad, thrusting, or continuing within 0.5s grace!
    if (e.pointerType === 'mouse' && (source === 'pad' || res === 'thrust' || wasLockedOrGrace)) {
      acquirePointerLock(source === 'pad' ? rightHost : canvas);
    }
    rightHost.classList.add('is-engaged');
    setLeverCursorLocked(e.pointerType === 'mouse');
  }

  function moveLever(e) {
    if (e.pointerId !== leverPointerId) return;
    if (deferredForDraw) {
      if (deferredPressInfo) {
        deferredPressInfo.clientX = e.clientX;
        deferredPressInfo.clientY = e.clientY;
      }
      return;
    }
    // Engage physical pointer lock once the user is holding/dragging the lever on canvas too!
    if (e.pointerType === 'mouse' && (leverController.state.leverActive || leverController.state.active)) {
      engagedLeverThisPress = true;
      if (!isPointerLocked()) {
        acquirePointerLock(leverSource === 'pad' ? rightHost : canvas);
      }
    }
    if (isPointerLocked()) {
      leverController.pressMoveDelta(e.movementX ?? 0, e.movementY ?? 0, { moveRight: moveX, moveFwd: moveY });
    } else {
      leverController.pressMove(e.clientX, e.clientY, { moveRight: moveX, moveFwd: moveY });
    }
  }

  function endLever(e) {
    if (e.pointerId !== leverPointerId) return;
    if (deferredForDraw) {
      deferredForDraw = false;
      deferredPressInfo = null;
      leverPointerId = null;
      leverSource = null;
      engagedLeverThisPress = false;
      rightHost.classList.remove('is-engaged');
      if (typeof onDeferredPressReleased === 'function') onDeferredPressReleased();
      return;
    }
    const lsBefore = leverController.state;
    const shouldKeepGrace = e.pointerType === 'mouse' &&
      (engagedLeverThisPress || isPointerLocked() || lsBefore.leverActive || lsBefore.active);
    const keepNx = lsBefore.leverNx ?? 0;
    const keepNy = lsBefore.leverNy ?? 0;
    leverPointerId = null;
    leverSource = null;
    engagedLeverThisPress = false;
    const outcome = leverController.pressEnd();
    rightHost.classList.remove('is-engaged');
    if (shouldKeepGrace && (outcome !== 'tap' || isPointerLocked())) {
      // Keep mouse cursor confined inside the circular lever for 0.50s after releasing a hold/thrust
      // so 0.30s double-click thrusts & rapid re-engagements NEVER leak the OS pointer outside!
      startLockGrace(keepNx, keepNy);
    } else {
      cancelLockGrace();
      setLeverCursorLocked(false);
      releasePointerLock();
    }
    if (outcome === 'tap') onTap();
  }

  rightHost.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) {
      if (inLockGrace && leverPointerId === null) finishLockGrace();
      return;
    }
    e.preventDefault(); e.stopPropagation();
    startLever(e, 'pad', true);
  });
  rightHost.addEventListener('pointermove', e => {
    if (e.pointerId === leverPointerId) {
      e.preventDefault();
      moveLever(e);
    } else if (e.pointerType === 'mouse' && inLockGrace && leverPointerId === null && isPointerLocked()) {
      e.preventDefault();
      stepGraceDelta(e.movementX ?? 0, e.movementY ?? 0);
    }
  });
  rightHost.addEventListener('pointerup', endLever);
  rightHost.addEventListener('pointercancel', endLever);

  // ---------------- 4. In-Game Identical Canvas Mouse & Touch Camera + Left-Click Lever ----------------
  // Matches src/input.js: Right Mouse Button (buttons & 2) ALWAYS orbits camera via orbitCamera(dx, dy)!
  // Left Mouse Button (buttons & 1) drives Tap 1-2 Combo / Dynamic Lever (or orbits when LMB=Camera mode).
  let mousePointerId = null;
  let mouseRightPrev = null; // { x, y } while right button held
  let mouseLeftOrbitPrev = null;
  const touchCam = new Map();
  let lastPinchDist = null;

  function zoomCamera(factor) {
    if (!camera) return;
    camera.radius = clamp(camera.radius * factor, camera.lowerRadiusLimit ?? 1.2, camera.upperRadiusLimit ?? 11.0);
  }

  if (canvas) {
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.getBoundingClientRect().height : 1;
      zoomCamera(Math.exp(clamp(e.deltaY * unit * 0.0025, -0.5, 0.5)));
    }, { passive: false });

    canvas.addEventListener('pointerdown', e => {
      e.preventDefault();
      canvas.focus?.({ preventScroll: true });
      if (!document.pointerLockElement) try { canvas.setPointerCapture?.(e.pointerId); } catch {}

      if (e.pointerType === 'mouse') {
        mousePointerId = e.pointerId;
        const buttons = e.buttons || (e.button === 2 ? 2 : e.button === 1 ? 4 : 1);
        // Right button (2) or Middle button (4): In-game Right-Click Orbit!
        if (buttons & 2 || buttons & 4) {
          mouseRightPrev = { x: e.clientX, y: e.clientY };
        }
        // Left button (1): Dynamic Lever / Tap 1-2 Combo (or Orbit if LMB-Camera toggle selected)
        if (buttons & 1) {
          if (canvasLeftMouseIsLever) startLever(e, 'canvas', false);
          else mouseLeftOrbitPrev = { x: e.clientX, y: e.clientY };
        }
        return;
      }

      // Touch on empty canvas: 1-finger orbit, 2-finger pinch zoom
      touchCam.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchCam.size === 2) {
        const [a, b] = [...touchCam.values()];
        lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      } else {
        lastPinchDist = null;
      }
    });

    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') {
        const buttons = e.buttons ?? 0;
        // Handle chorded right-button press/release while left button is held!
        if (buttons & 2 || buttons & 4) {
          if (isPointerLocked()) {
            orbitCamera(camera, e.movementX ?? 0, e.movementY ?? 0);
          } else if (mouseRightPrev) {
            orbitCamera(camera, e.clientX - mouseRightPrev.x, e.clientY - mouseRightPrev.y);
          }
          mouseRightPrev = { x: e.clientX, y: e.clientY };
        } else {
          mouseRightPrev = null;
        }

        if (buttons & 1) {
          if (canvasLeftMouseIsLever) {
            if (leverPointerId === null) startLever(e, 'canvas', false);
            else if (leverSource === 'canvas') moveLever(e);
          } else {
            if (mouseLeftOrbitPrev) orbitCamera(camera, e.clientX - mouseLeftOrbitPrev.x, e.clientY - mouseLeftOrbitPrev.y);
            mouseLeftOrbitPrev = { x: e.clientX, y: e.clientY };
          }
        } else {
          mouseLeftOrbitPrev = null;
          if (leverSource === 'canvas' && leverPointerId === e.pointerId) endLever(e);
          else if (inLockGrace && leverPointerId === null && isPointerLocked()) {
            stepGraceDelta(e.movementX ?? 0, e.movementY ?? 0);
          }
        }
        return;
      }

      const prev = touchCam.get(e.pointerId);
      if (!prev) return;
      touchCam.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchCam.size === 1) {
        orbitCamera(camera, e.clientX - prev.x, e.clientY - prev.y);
      } else if (touchCam.size === 2) {
        const [a, b] = [...touchCam.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinchDist && dist > 5) zoomCamera(lastPinchDist / dist);
        lastPinchDist = dist;
      }
    });

    const onCanvasUp = e => {
      if (e.pointerType === 'mouse') {
        const buttons = e.buttons ?? 0;
        if (!(buttons & 2) && !(buttons & 4)) mouseRightPrev = null;
        if (!(buttons & 1)) {
          mouseLeftOrbitPrev = null;
          if (leverSource === 'canvas' && leverPointerId === e.pointerId) endLever(e);
        }
        if (buttons === 0 && mousePointerId === e.pointerId) mousePointerId = null;
        return;
      }
      touchCam.delete(e.pointerId);
      if (touchCam.size < 2) lastPinchDist = null;
    };
    canvas.addEventListener('pointerup', onCanvasUp);
    canvas.addEventListener('pointercancel', onCanvasUp);
    window.addEventListener('blur', () => {
      mouseRightPrev = null; mouseLeftOrbitPrev = null; touchCam.clear();
      cancelLockGrace();
      if (leverPointerId !== null) {
        const wasDeferred = deferredForDraw;
        deferredForDraw = false; deferredPressInfo = null;
        leverPointerId = null; leverSource = null; engagedLeverThisPress = false;
        if (!wasDeferred) leverController.pressEnd();
        rightHost.classList.remove('is-engaged');
      }
      setLeverCursorLocked(false);
      releasePointerLock();
    });
  }

  // ---------------- 5. Per-Frame Compass Visual Sync ----------------
  let lastBadgeText = '';
  let lastGuardHl = '';

  function resumeDeferredPress() {
    if (!deferredForDraw || leverPointerId === null || !deferredPressInfo) return false;
    const info = deferredPressInfo;
    deferredForDraw = false;
    deferredPressInfo = null;
    engagedLeverThisPress = true;
    let ox = info.clientX, oy = info.clientY;
    if (info.useRectCenter && !info.isTouchMorphBtn) {
      const rect = rightHost.getBoundingClientRect();
      ox = rect.left + rect.width * 0.5;
      oy = rect.top + rect.height * 0.5;
    }
    leverController.pressStart(ox, oy, { immediate: true, moveRight: moveX, moveFwd: moveY, inBind: !!getInBind() });
    if (info.useRectCenter && !info.isTouchMorphBtn) {
      leverController.pressMove(info.clientX, info.clientY, { moveRight: moveX, moveFwd: moveY, absolute: true });
    }
    if (info.pointerType === 'mouse') {
      acquirePointerLock(info.source === 'pad' ? rightHost : canvas);
      setLeverCursorLocked(true);
    }
    return true;
  }

  function cancelActivePointer() {
    cancelLockGrace();
    deferredForDraw = false;
    deferredPressInfo = null;
    leverPointerId = null;
    leverSource = null;
    engagedLeverThisPress = false;
    rightHost.classList.remove('is-engaged');
    rightHost.classList.remove('is-stance-grace');
    setLeverCursorLocked(false);
    releasePointerLock();
  }

  function sync(ls) {
    const active = !!(ls && (ls.active || ls.leverActive));
    const graceRemain = ls?.stanceGraceRemain ?? 0;
    const isStanceGrace = !isCompactDesktop && leverPointerId === null && active && graceRemain > 0.01;
    // Even if user holds LMB still on canvas without moving 1px, lock pointer the instant hold enters lever!
    if (leverPointerId !== null && lastLeverPointerType === 'mouse' && active) {
      engagedLeverThisPress = true;
      if (!isPointerLocked()) {
        acquirePointerLock(leverSource === 'pad' ? rightHost : canvas);
      }
      setLeverCursorLocked(true);
    }
    // On mobile touch: fold the big 8-way wheel back into the Attack button during the 3.0s release grace
    // so the adjacent Wrestle & Dodge buttons stay 100% unobstructed for 1-thumb operation!
    const openWheel = isCompactDesktop
      ? (active || inLockGrace)
      : ((leverPointerId !== null && active) || inLockGrace);
    rightHost.classList.toggle('is-lever-open', openWheel);
    rightHost.classList.toggle('is-stance-grace', isStanceGrace);
    const faceLbl = attackFace.querySelector('span');
    if (faceLbl) {
      const nextFace = isStanceGrace ? `검술 ${graceRemain.toFixed(1)}s` : '공격';
      if (faceLbl.textContent !== nextFace) faceLbl.textContent = nextFace;
    }

    const nx = (inLockGrace && leverPointerId === null) ? graceNx : (ls?.leverNx ?? 0);
    const ny = (inLockGrace && leverPointerId === null) ? graceNy : (ls?.leverNy ?? 0);
    // Knob & virtual cursor stay strictly confined inside the circular lever (rOuter)!
    const kx = cx + nx * rVis;
    const ky = cy - ny * rVis;
    knob.setAttribute('cx', kx.toFixed(1));
    knob.setAttribute('cy', ky.toFixed(1));
    line.setAttribute('x2', kx.toFixed(1));
    line.setAttribute('y2', ky.toFixed(1));
    vCursor.setAttribute('transform', `translate(${kx.toFixed(1)}, ${ky.toFixed(1)})`);

    const hlGuard = active ? ls.currentGuard : '';
    if (hlGuard !== lastGuardHl) {
      lastGuardHl = hlGuard;
      hubCircle.classList.toggle('is-active', hlGuard === 'zwerch_hub');
      for (const [id, el] of wedgeEls) el.classList.toggle('is-active', id === hlGuard);
    }

    let nextBadge = '탭: 1·2타 · 꾹/드래그: 8방위 방어자세→검격';
    if (ls?.tapAttack) {
      const cut = ls.tapCut;
      nextBadge = cut ? `일반 공격 ${cut.index + 1}타 (${GUARDS[cut.from].short}→${GUARDS[cut.to].short})` : ls.tapState === 'slash' ? '일반 공격 1타 (한손 베기)' : '일반 공격 2타 (베고 찌르기)';
    } else if (active) {
      const toMeta = GUARDS[ls.currentGuard] ?? HUB_META;
      if (ls.mode === 'lever_move' && ls.transition?.isStrike) {
        const fromMeta = GUARDS[ls.fromGuard] ?? HUB_META;
        nextBadge = `${fromMeta.short}(${fromMeta.clock})→${toMeta.short}(${toMeta.clock}) · ${ls.transition.label}`;
      } else if (graceRemain > 0.01) {
        nextBadge = `검술 유지: ${toMeta.short} (${graceRemain.toFixed(1)}s · 레슬링 가능)`;
      } else {
        nextBadge = `방어자세: ${toMeta.label} (${toMeta.clock})`;
      }
    }
    if (nextBadge !== lastBadgeText) {
      lastBadgeText = nextBadge;
      badge.textContent = nextBadge;
    }
  }

  return {
    sync,
    resumeDeferredPress,
    cancelActivePointer,
    setCanvasLeftMouse(enabled) { canvasLeftMouseIsLever = !!enabled; },
    get moveInput() { return { x: moveX, y: moveY }; },
  };
}
