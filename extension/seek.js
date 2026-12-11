(() => {
  'use strict';

  // Adapted from the original userscript: choose the visible video, draw a
  // single fixed transparent track at its lower edge, and scrub currentTime.
  const videos = new Map();
  const thresholds = [0, .1, .25, .5, .75, 1];
  const host = document.createElement('quiet-seek-overlay');
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host { all: initial !important; position: fixed !important; inset: 0 !important;
      pointer-events: none !important; z-index: 2147483646 !important; }
    [hidden] { display: none !important; }
    .bar { position: absolute; height: 24px; display: grid; align-items: center;
      pointer-events: auto; cursor: pointer; touch-action: none; user-select: none;
      -webkit-user-select: none; direction: ltr; color-scheme: dark; }
    .bar:focus-visible:not(.pointer-focus) { outline: 2px solid white; outline-offset: 2px; border-radius: 4px; }
    .track { height: 3px; position: relative; background: #ffffff38; border-radius: 12px;
      box-shadow: 0 1px 3px #0005; transition: height 120ms, background 120ms; }
    .fill { position: absolute; inset: 0; border-radius: inherit; background: #ffffff95;
      transform: scaleX(var(--progress, 0)); transform-origin: left center; }
    .dot { position: absolute; left: var(--percent, 0%); top: 50%; width: 9px; height: 9px;
      border-radius: 50%; background: white; box-shadow: 0 0 4px #0009;
      transform: translate(-50%, -50%) scale(0); transition: transform 120ms; }
    .time { position: absolute; right: 0; bottom: 25px; padding: 3px 6px; color: white;
      background: #111d; border-radius: 4px; font: 11px/1.4 system-ui,sans-serif;
      font-variant-numeric: tabular-nums; opacity: 0; transition: opacity 120ms; }
    .track, .time { pointer-events: none; }
    .bar:is(:hover, :focus-visible:not(.pointer-focus), .drag) .track { height: 5px; background: #ffffff55; }
    .bar:is(:hover, :focus-visible:not(.pointer-focus), .drag) .fill { background: #fffffff0; }
    .bar:is(:hover, :focus-visible:not(.pointer-focus), .drag) .dot { transform: translate(-50%, -50%) scale(1); }
    .bar:is(:hover, :focus-visible:not(.pointer-focus), .drag) .time { opacity: 1; }
    @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
    @media (forced-colors: active) {
      .track, .time { forced-color-adjust: none; }
      .track { background: CanvasText !important; }
      .fill, .dot { background: Highlight !important; }
      .time { background: Canvas; color: CanvasText; }
    }
  `);
  shadow.adoptedStyleSheets = [sheet];
  const elem = (tag, className, parent) => {
    const node = document.createElement(tag);
    node.className = className;
    parent.append(node);
    return node;
  };
  const bar = elem('div', 'bar', shadow);
  bar.hidden = true;
  bar.tabIndex = 0;
  bar.setAttribute('role', 'slider');
  bar.setAttribute('aria-label', 'Video position');
  bar.setAttribute('aria-valuemin', '0');
  const track = elem('span', 'track', bar);
  elem('span', 'fill', track);
  elem('span', 'dot', track);
  const time = elem('span', 'time', bar);
  time.setAttribute('aria-hidden', 'true');
  document.body.append(host);

  let active = null;
  let drag = null;
  let frame = 0;
  let box = null;
  let shownValue = '';
  let lastPath = location.pathname;

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(layout);
  }
  const observed = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (videos.has(entry.target)) videos.set(entry.target, entry.isIntersecting);
    }
    schedule();
  }, { threshold: thresholds });
  const resized = new ResizeObserver(schedule);
  const mediaEvents = ['loadedmetadata', 'emptied', 'durationchange', 'playing', 'pause', 'ended', 'seeking', 'progress'];
  function trackVideo(video) {
    if (videos.has(video) || !video.isConnected) return;
    videos.set(video, true);
    observed.observe(video);
    for (const name of mediaEvents) video.addEventListener(name, schedule);
  }
  function untrack(video) {
    videos.delete(video);
    observed.unobserve(video);
    for (const name of mediaEvents) video.removeEventListener(name, schedule);
  }
  function walk(node, fn) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node instanceof HTMLVideoElement) fn(node);
    else for (const video of node.querySelectorAll('video')) fn(video);
  }
  const changes = new MutationObserver(records => {
    let relevant = false;
    for (const rec of records) {
      for (const node of rec.addedNodes) walk(node, video => {
        trackVideo(video);
        relevant = true;
      });
      for (const node of rec.removedNodes) walk(node, video => {
        if (!video.isConnected) untrack(video);
        relevant = true;
      });
    }
    if (relevant || lastPath !== location.pathname) schedule();
  });
  changes.observe(document.body, { childList: true, subtree: true });
  for (const video of document.querySelectorAll('video')) trackVideo(video);
  window.addEventListener('scroll', schedule, { capture: true, passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('popstate', schedule);
  window.addEventListener('pageshow', schedule);
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('fullscreenchange', schedule);

  const clamp = (val, lo, hi) => Math.min(hi, Math.max(lo, val));
  const eligible = v => v?.isConnected && Number.isFinite(v.duration) &&
    v.duration > 0 && v.seekable.length > 0;
  function permittedPage() {
    return !/^\/(?:direct|stories|accounts|live|challenge)(?:\/|$)/i.test(location.pathname);
  }
  function measure(video) {
    if (!eligible(video)) return null;
    if (video.checkVisibility && !video.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    const rect = video.getBoundingClientRect();
    let { left, right, top, bottom } = rect;
    const style = getComputedStyle(video);
    if (style.objectFit === 'contain' && video.videoWidth && video.videoHeight &&
        (!style.objectPosition || style.objectPosition === '50% 50%')) {
      const scale = Math.min(rect.width / video.videoWidth, rect.height / video.videoHeight);
      const xPad = (rect.width - video.videoWidth * scale) / 2;
      const yPad = (rect.height - video.videoHeight * scale) / 2;
      left += xPad; right -= xPad; top += yPad; bottom -= yPad;
    }
    const mediaBottom = bottom;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    left = Math.max(0, left); right = Math.min(vw, right);
    top = Math.max(0, top); bottom = Math.min(vh, bottom);
    // Carousel siblings can have a viewport-sized rect but be clipped by
    // an overflow wrapper. Intersect their actual visible bounds.
    for (let node = video.parentElement; node && node !== document.body; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (!/^(hidden|clip|scroll|auto|overlay)$/.test(s.overflowX) &&
          !/^(hidden|clip|scroll|auto|overlay)$/.test(s.overflowY)) continue;
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (/^(hidden|clip|scroll|auto|overlay)$/.test(s.overflowX)) {
        left = Math.max(left, r.left);
        right = Math.min(right, r.left + (node.clientWidth || r.width));
      }
      if (/^(hidden|clip|scroll|auto|overlay)$/.test(s.overflowY)) {
        top = Math.max(top, r.top);
        bottom = Math.min(bottom, r.top + (node.clientHeight || r.height));
      }
    }
    if (right - left < 96 || bottom - top < 60 || mediaBottom > bottom + 4) return null;
    const modal = video.closest('[role="dialog"], dialog');
    const topModal = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
      ?.closest('[role="dialog"], dialog');
    if (topModal && modal !== topModal) return null;
    const area = (right - left) * (bottom - top);
    const distance = Math.abs((top + bottom) / 2 - vh / 2) / Math.max(vh, 1);
    const score = area * (video.paused ? 1 : 1.25) * (1 - distance * .35) *
      (modal ? 2 : 1) * (video === active ? 1.05 : 1);
    const padding = Math.min(12, (right - left) * .05);
    return { left: left + padding, top: bottom - 27, width: right - left - padding * 2, score };
  }
  function setActive(video) {
    if (video === active) return;
    if (active) {
      active.removeEventListener('timeupdate', paint);
      resized.unobserve(active);
    }
    active = video;
    if (active) {
      active.addEventListener('timeupdate', paint);
      resized.observe(active);
    }
  }
  function layout() {
    frame = 0;
    lastPath = location.pathname;
    let winner = null;
    let best = null;
    if (!permittedPage() || document.fullscreenElement || document.hidden || !host.isConnected) {
      cancelDrag();
    } else if (drag) {
      best = measure(drag.video);
      if (best) winner = drag.video;
      else cancelDrag();
    }
    if (!drag && permittedPage() && !document.fullscreenElement && !document.hidden && host.isConnected) {
      for (const [video, visible] of videos) {
        if (!visible) continue;
        const candidate = measure(video);
        if (candidate && (!best || candidate.score > best.score)) {
          winner = video;
          best = candidate;
        }
      }
    }
    setActive(winner);
    box = best;
    bar.hidden = !best;
    if (!best) return;
    bar.style.left = best.left + 'px';
    bar.style.top = best.top + 'px';
    bar.style.width = best.width + 'px';
    paint();
  }
  function stamp(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    const pad = n => String(n).padStart(2, '0');
    return h ? h + ':' + pad(m % 60) + ':' + pad(s % 60) : m + ':' + pad(s % 60);
  }
  function paint() {
    if (lastPath !== location.pathname) { schedule(); return; }
    if (!box || !eligible(active) || bar.hidden) return;
    const duration = active.duration;
    const current = clamp(drag?.preview ?? active.currentTime, 0, duration);
    const percent = current / duration;
    const label = stamp(current) + ' / ' + stamp(duration);
    bar.style.setProperty('--progress', String(percent));
    bar.style.setProperty('--percent', (100 * percent) + '%');
    if (label !== shownValue) {
      shownValue = label;
      time.textContent = label;
      bar.setAttribute('aria-valuetext', stamp(current) + ' of ' + stamp(duration));
    }
    bar.setAttribute('aria-valuemax', String(duration));
    bar.setAttribute('aria-valuenow', String(Math.min(duration, Math.round(current * 1000) / 1000)));
  }
  function nearestSeekable(video, target) {
    const ranges = video.seekable;
    let near = null;
    for (let i = 0; i < ranges.length; i++) {
      const start = ranges.start(i);
      const end = ranges.end(i);
      const candidate = clamp(target, start, end);
      if (near === null || Math.abs(candidate - target) < Math.abs(near - target)) near = candidate;
    }
    return near;
  }
  function seek(video, target) {
    if (!permittedPage() || !eligible(video)) return;
    try {
      const t = nearestSeekable(video, target);
      if (t !== null) video.currentTime = t;
    } catch { /* The media source may have changed during this interaction. */ }
    paint();
  }
  function fromPointer(x, video) {
    return clamp((x - box.left) / box.width, 0, 1) * video.duration;
  }
  function cancelDrag() {
    if (!drag) return;
    const { id } = drag;
    drag = null;
    bar.classList.remove('drag');
    if (bar.hasPointerCapture(id)) bar.releasePointerCapture(id);
  }
  bar.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !box || !eligible(active) || !permittedPage()) return;
    event.preventDefault();
    event.stopPropagation();
    bar.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, video: active, source: active.currentSrc, preview: fromPointer(event.clientX, active) };
    bar.classList.add('drag', 'pointer-focus');
    bar.focus({ preventScroll: true });
    paint();
  });
  bar.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id || !box) return;
    event.stopPropagation();
    drag.preview = fromPointer(event.clientX, drag.video);
    paint();
  });
  bar.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return;
    event.stopPropagation();
    const { video, source, preview } = drag;
    const target = box ? fromPointer(event.clientX, video) : preview;
    cancelDrag();
    if (video.currentSrc === source) seek(video, target);
    schedule();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    bar.addEventListener(type, event => {
      if (event.pointerId !== drag?.id) return;
      cancelDrag();
      paint();
      schedule();
    });
  }
  for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'touchstart']) {
    bar.addEventListener(type, event => event.stopPropagation());
  }
  bar.addEventListener('blur', () => bar.classList.remove('pointer-focus'));
  bar.addEventListener('keydown', event => {
    bar.classList.remove('pointer-focus');
    if (!eligible(active) || !permittedPage() || event.ctrlKey || event.altKey || event.metaKey) return;
    const step = event.shiftKey ? 1 : 5;
    let target;
    switch (event.key) {
      case 'ArrowRight': case 'ArrowUp': target = active.currentTime + step; break;
      case 'ArrowLeft': case 'ArrowDown': target = active.currentTime - step; break;
      case 'Home': target = 0; break;
      case 'End': target = active.duration; break;
      case 'PageUp': target = active.currentTime + active.duration / 10; break;
      case 'PageDown': target = active.currentTime - active.duration / 10; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    seek(active, clamp(target, 0, active.duration));
  });
  schedule();
})();
