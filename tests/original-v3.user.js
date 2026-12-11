// ==UserScript==
// @name         Instagram Minimal Seek Bar
// @namespace    local
// @version      3.0
// @description  Minimal transparent Instagram video seek bar
// @match        https://www.instagram.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
    'use strict';

    const style = document.createElement('style');
    style.textContent = `
        #ig-minimal-seek {
            position: fixed;
            z-index: 2147483647;
            height: 22px;
            display: none;
            align-items: center;
            cursor: pointer;
            touch-action: none;
            user-select: none;
            box-sizing: border-box;
        }

        #ig-seek-track {
            position: relative;
            width: 100%;
            height: 3px;
            border-radius: 8px;
            background: rgba(255,255,255,.18);
            transition: height .15s, background .15s;
        }

        #ig-seek-progress {
            position: absolute;
            left: 0;
            top: 0;
            height: 100%;
            width: 0%;
            border-radius: inherit;
            background: rgba(255,255,255,.55);
            transition: background .15s;
        }

        #ig-seek-thumb {
            position: absolute;
            top: 50%;
            right: 0;
            width: 9px;
            height: 9px;
            background: white;
            border-radius: 50%;
            transform: translate(50%, -50%) scale(0);
            transition: transform .15s;
            box-shadow: 0 0 5px #0005;
        }

        #ig-seek-time {
            position: absolute;
            bottom: 25px;
            right: 0;
            padding: 3px 7px;
            color: white;
            background: rgba(0,0,0,.35);
            border-radius: 5px;
            font: 11px Arial, sans-serif;
            opacity: 0;
            pointer-events: none;
            transition: opacity .15s;
        }

        #ig-minimal-seek:hover #ig-seek-track,
        #ig-minimal-seek.dragging #ig-seek-track {
            height: 5px;
            background: rgba(255,255,255,.3);
        }

        #ig-minimal-seek:hover #ig-seek-progress,
        #ig-minimal-seek.dragging #ig-seek-progress {
            background: rgba(255,255,255,.95);
        }

        #ig-minimal-seek:hover #ig-seek-thumb,
        #ig-minimal-seek.dragging #ig-seek-thumb {
            transform: translate(50%, -50%) scale(1);
        }

        #ig-minimal-seek:hover #ig-seek-time,
        #ig-minimal-seek.dragging #ig-seek-time {
            opacity: 1;
        }
    `;

    document.head.appendChild(style);

    const bar = document.createElement('div');
    bar.id = 'ig-minimal-seek';

    bar.innerHTML = `
        <div id="ig-seek-track">
            <div id="ig-seek-progress">
                <div id="ig-seek-thumb"></div>
            </div>
        </div>
        <div id="ig-seek-time"></div>
    `;

    document.body.appendChild(bar);

    const progress = bar.querySelector('#ig-seek-progress');
    const time = bar.querySelector('#ig-seek-time');

    let activeVideo = null;
    let dragging = false;

    function findActiveVideo() {
        let best = null;
        let bestScore = 0;

        for (const video of document.querySelectorAll('video')) {
            const r = video.getBoundingClientRect();

            const width = Math.max(0,
                Math.min(r.right, innerWidth) -
                Math.max(r.left, 0));

            const height = Math.max(0,
                Math.min(r.bottom, innerHeight) -
                Math.max(r.top, 0));

            const score = width * height *
                (video.paused ? 1 : 2);

            if (score > bestScore) {
                bestScore = score;
                best = video;
            }
        }

        return best;
    }

    function formatTime(seconds) {
        if (!Number.isFinite(seconds)) return '0:00';

        return Math.floor(seconds / 60) + ':' +
            String(Math.floor(seconds % 60)).padStart(2, '0');
    }

    function update() {
        if (!dragging) activeVideo = findActiveVideo();

        const v = activeVideo;

        if (!v || !v.isConnected ||
            !Number.isFinite(v.duration) || v.duration <= 0) {
            bar.style.display = 'none';
            return;
        }

        const r = v.getBoundingClientRect();

        if (r.bottom > innerHeight || r.bottom < 22 ||
            r.right <= 0 || r.left >= innerWidth) {
            bar.style.display = 'none';
            return;
        }

        const left = Math.max(0, r.left) + 12;
        const right = Math.min(innerWidth, r.right) - 12;

        if (right <= left) {
            bar.style.display = 'none';
            return;
        }

        bar.style.display = 'flex';
        bar.style.left = left + 'px';
        bar.style.top = (r.bottom - 25) + 'px';
        bar.style.width = (right - left) + 'px';

        if (!dragging) {
            progress.style.width =
                (v.currentTime / v.duration * 100) + '%';
        }

        time.textContent =
            formatTime(v.currentTime) + ' / ' +
            formatTime(v.duration);
    }

    function seekTo(event) {
        const v = activeVideo;

        if (!v || !Number.isFinite(v.duration)) return;

        const r = bar.getBoundingClientRect();

        const fraction = Math.max(0, Math.min(1,
            (event.clientX - r.left) / r.width));

        v.currentTime = fraction * v.duration;
        progress.style.width = (fraction * 100) + '%';

        time.textContent =
            formatTime(v.currentTime) + ' / ' +
            formatTime(v.duration);
    }

    bar.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;

        e.preventDefault();
        e.stopPropagation();

        dragging = true;
        bar.classList.add('dragging');
        bar.setPointerCapture(e.pointerId);

        seekTo(e);
    });

    bar.addEventListener('pointermove', e => {
        if (dragging) seekTo(e);
    });

    function stopDragging() {
        dragging = false;
        bar.classList.remove('dragging');
    }

    bar.addEventListener('pointerup', stopDragging);
    bar.addEventListener('pointercancel', stopDragging);
    bar.addEventListener('lostpointercapture', stopDragging);

    for (const event of [
        'click', 'dblclick', 'mousedown',
        'mouseup', 'touchstart'
    ]) {
        bar.addEventListener(event, e => e.stopPropagation());
    }

    setInterval(update, 100);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);

    update();
})();
