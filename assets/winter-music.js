// A local, audio-only holiday track. Declare the source on the deferred script.
(() => {
  'use strict';
  const src = document.currentScript?.dataset.track;
  if (!src || document.getElementById('ts-season-audio')) return;
  const player = new Audio();
  player.id = 'ts-season-audio';
  player.loop = true;
  player.volume = .21;
  // No audio transfer until playback is allowed. A saved pause also prevents loading.
  player.preload = 'none';
  const key = 'ts-music:' + src;
  const read = () => {
    try { return JSON.parse(sessionStorage.getItem(key)) || {}; }
    catch { return {}; }
  };
  // A fresh external visit should not inherit an old paused tab. Within the
  // current visit, keep intentional pauses through history and refreshes.
  const fresh = performance.getEntriesByType('navigation')[0]?.type === 'navigate' &&
    !document.referrer.startsWith(location.origin + '/');
  const saved = fresh ? {} : read();
  let muted = saved.muted === true;
  let offset = Number(saved.position) || 0;
  let pending = false, leaving = false, ready = false;
  function save() {
    if (ready && !player.seeking) offset = player.currentTime;
    try { sessionStorage.setItem(key,JSON.stringify({position:offset, muted})); }
    catch { /* Restricted storage never blocks local playback. */ }
  }

  const button = document.createElement('button');
  button.id = 'ts-music-toggle';
  button.type = 'button';
  button.lang = 'ja';
  button.setAttribute('aria-label','クリスマスの音楽');
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9H7L12 5V19L7 15H3Z"/><path class="ts-waves" d="M16 8Q20 12 16 16M19 5Q26 12 19 19"/><path class="ts-silent" d="M16 10L21 15M16 15L21 10"/></svg>';
  const css = document.createElement('style');
  css.textContent = [
    '#ts-music-toggle{display:grid;place-items:center;flex:none;width:38px;height:38px;padding:0;border-radius:50%;border:1px solid #c4d3eb;color:#132a52;background:#fff;cursor:pointer;touch-action:manipulation}',
    '#ts-music-toggle[aria-pressed="true"] .ts-silent,#ts-music-toggle[aria-pressed="false"] .ts-waves{display:none}',
    '#ts-music-toggle:focus-visible{outline:2px solid #368bff;outline-offset:-3px}',
    '#app .head .top #ts-music-toggle{position:absolute;inset:0 auto 0 44px;height:100%;z-index:2;color:#ffdfa4;background:#0b1834;box-shadow:6px 0 6px #0b1834;border:0;border-radius:0}',
    '#ts-winter #ts-music-toggle,body>#ts-music-toggle{position:fixed;pointer-events:auto;bottom:calc(66px + env(safe-area-inset-bottom));left:14px;z-index:18}',
    '@media(max-width:375px){.storefront-header-actions #ts-music-toggle,.storefront-header-actions #ts-winter-toggle{width:30px}}',
    '@media(max-width:355px){body>header.storefront-header:has(#ts-music-toggle)>.brand{scale:.85;transform-origin:left center}}',
    '@media print{#ts-music-toggle{display:none!important}}'
  ].join('\n');
  css.id = 'tsMusicStyles';
  document.head.append(css);
  function place() {
    if (player.error) return;
    if (!player.isConnected) document.body.append(player);
    const snow = document.getElementById('ts-winter-toggle');
    if (snow) snow.after(button);
    else document.body.append(button);
  }
  function show() {
    const on = !muted && !player.paused;
    button.setAttribute('aria-pressed',String(on));
    button.title = on ? '音楽を止める' : '音楽を再生する';
  }
  async function start() {
    if (muted || pending || leaving || !player.paused || player.error) return;
    pending = true;
    try { await player.play(); }
    catch { /* Some browsers require a user gesture. */ }
    finally { pending = false; show(); }
  }
  function seek() {
    if (!Number.isFinite(player.duration) || !player.duration) return;
    const position = offset % player.duration;
    if (Math.abs(player.currentTime - position) > .12) player.currentTime = position;
    ready = true;
  }
  player.addEventListener('loadedmetadata',seek);
  player.addEventListener('playing',()=>{ player.autoplay = false; show(); });
  player.addEventListener('pause',show);
  player.addEventListener('error',()=>{ button.remove(); css.remove(); });
  button.addEventListener('click',()=>{
    player.autoplay = false;
    muted = !player.paused || pending;
    if (muted) player.pause();
    else start();
    save();
    show();
  });
  const gesture = e => {
    if (!e.isTrusted || button.contains(e.target) || e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.type === 'keydown' && (e.repeat || ['Escape','Shift','Meta','Alt','Control'].includes(e.key))) return;
    start();
  };
  // Unlock on the first ordinary interaction when audible autoplay was denied.
  // Never rely on a particular button or start again after the visitor muted it.
  for (const name of ['pointerdown','pointerup','touchend','click','keydown']) {
    document.addEventListener(name,gesture,{capture:true,passive:true});
  }
  window.addEventListener('ts:mounted',place);
  window.addEventListener('pagehide',()=>{
    leaving = true;
    save();
    player.pause();
  });
  window.addEventListener('pageshow',e=>{
    if (!e.persisted) return;
    leaving = false;
    const previous = read();
    muted = previous.muted ?? muted;
    offset = Number(previous.position ?? offset);
    seek();
    start();
    show();
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && !leaving) save();
    else if (!document.hidden) start();
  });
  // Start as soon as the async script arrives, without waiting for the page
  // or its photos. Only the controls need the finished header.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded',place,{once:true});
  } else {
    place();
    if (!document.querySelector('#ts-winter-toggle')) {
      document.addEventListener('DOMContentLoaded',place,{once:true});
    }
  }
  player.autoplay = !muted;
  player.src = src;
  if (offset > 0) player.currentTime = offset;
  show();
  start();
})();