// The 0.3 entry and its optional outer frame each own a separate viewport.
// These listeners live for the document, including splash, reload and errors.
if (document.documentElement.classList.contains('v03-viewport')) {
  const viewport = document.querySelector('meta[name="viewport"]');
  // The optional outer frame also serves the 0.4 demo, which keeps its own policy.
  if (viewport && !viewport.content.includes('maximum-scale')) viewport.content += ', minimum-scale=1, maximum-scale=1';

  const options = {capture: true, passive: false};
  const preventZoom = event => event.preventDefault();
  document.addEventListener('gesturestart', preventZoom, options);
  document.addEventListener('gesturechange', preventZoom, options);
  // Chromium and Firefox represent a trackpad pinch as Ctrl+wheel. The
  // canvas can still use the event for its own camera. Ordinary wheel events
  // and native button, touch, selection and keyboard events keep their defaults.
  document.addEventListener('wheel', event => {
    if (event.ctrlKey) event.preventDefault();
  }, options);

  // iOS home-screen app (2026-12-08, iPhone 14 Pro): after answering a message
  // and coming back, the page sat ~59pt low (the portrait status-bar inset kept
  // as a document scroll offset), and after turning to landscape the picture
  // returned while touches still landed 59pt lower. Only that mode is handled
  // here; browsers, Android and PC keep the rules above unchanged.
  const host = typeof window === 'undefined' ? null : window;
  const nav = host?.navigator;
  const ios = !!nav && (/iPhone|iPad|iPod/.test(nav.userAgent ?? '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));
  const standalone = !!host && (nav?.standalone === true || !!host.matchMedia?.('(display-mode: standalone)')?.matches);
  if (ios && standalone) {
    const root = document.documentElement;
    root.classList.add('v03-ios-standalone');
    const PROBES = [0, 120, 350, 700];
    let timers = [], restoring = 0, restoreContent = null;
    const cancelRestore = () => {
      if (restoring) { host.cancelAnimationFrame?.(restoring); restoring = 0; }
      if (restoreContent !== null && viewport) { viewport.content = restoreContent; restoreContent = null; }
    };
    const measure = () => {
      const view = host.visualViewport;
      return {offsetTop: view?.offsetTop ?? 0, pageTop: view?.pageTop ?? 0,
        width: view?.width ?? host.innerWidth ?? 0, height: view?.height ?? host.innerHeight,
        scale: view?.scale ?? 1, scrollY: host.scrollY ?? 0};
    };
    // 1. Drop the scroll offset WebKit restores into a page that cannot scroll.
    // 2. Size the page from what is actually visible instead of a stale 100dvh,
    //    without locking a portrait-inset landscape height (e.g. 334px on a 393pt phone).
    // 3. When the page was displaced, re-read the viewport tag (same values in
    //    another spelling) so WebKit rebuilds the hit-test geometry with it.
    const realign = force => {
      const editing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
      if (editing) return;
      const before = measure();
      if (before.scrollY || root.scrollTop || document.body?.scrollTop) {
        host.scrollTo(0, 0); root.scrollTop = 0; if (document.body) document.body.scrollTop = 0;
      }
      const sw = Number(host.screen?.width) || 0, sh = Number(host.screen?.height) || 0;
      const shortEdge = sw > 0 && sh > 0 ? Math.min(sw, sh) : 0;
      const shortLandscape = shortEdge > 0 && before.width > before.height && before.height > 0 && before.height < shortEdge - 20;
      const height = Math.round(before.height * 100) / 100;
      if (shortLandscape) {
        if ((host.innerHeight ?? 0) >= shortEdge - 4) root.style.setProperty('--v03-vh', Math.round(host.innerHeight * 100) / 100 + 'px');
        else root.style.removeProperty('--v03-vh');
      } else if (height > 0) root.style.setProperty('--v03-vh', height + 'px');
      const displaced = before.offsetTop !== 0 || before.pageTop !== 0 || before.scrollY !== 0 || shortLandscape;
      if ((force || displaced) && !restoring && viewport && viewport.content.includes('maximum-scale=1')) {
        const content = viewport.content;
        restoreContent = content;
        viewport.content = content.replace('maximum-scale=1', 'maximum-scale=1.0');
        void root.offsetHeight;
        restoring = host.requestAnimationFrame(() => { restoring = 0; restoreContent = null; viewport.content = content; void root.offsetHeight; });
      }
      const after = measure();
      host.dispatchEvent(new host.CustomEvent('v03:viewport-realign', {detail: {before, after, forced: !!force, shortLandscape}}));
    };
    // WebKit finishes resume and rotation layout late; check again as it settles.
    const schedule = force => {
      for (const id of timers) host.clearTimeout(id);
      timers = PROBES.map((delay, i) => host.setTimeout(() => realign(force && i === 0 || force && i === PROBES.length - 1), delay));
    };
    const resume = () => { if (document.hidden) cancelRestore(); else schedule(true); };
    document.addEventListener('visibilitychange', resume);
    document.addEventListener('focusout', () => schedule(true));
    host.addEventListener('pagehide', cancelRestore);
    host.addEventListener('pageshow', resume);
    host.addEventListener('focus', resume);
    host.addEventListener('orientationchange', () => schedule(true));
    host.visualViewport?.addEventListener('resize', () => schedule(false));
    host.visualViewport?.addEventListener('scroll', () => schedule(false));
    realign(false);
    // Cold-launching a landscape iOS PWA can report a 59pt-clipped height (334px on 393pt)
    // at 0ms with zero scroll offset and never emit a resize until focus/rotation; re-probe
    // while WebKit finishes settling.
    timers = [120, 350, 700, 1500].map((delay, i, list) => host.setTimeout(() => realign(i === 0 || i === list.length - 1), delay));
  }
}
