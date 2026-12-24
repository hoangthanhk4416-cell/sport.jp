// Decorative only. Leave navigation, analytics and product interactions native.
(() => {
  'use strict';
  if (document.getElementById('ts-winter')) return;
  // Start on every page, even if the previous version saved a pause.
  // The pause control is local to this document, independent of audio.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const light = navigator.connection?.saveData || navigator.deviceMemory <= 2;
  let enabled = true;

  const root = document.createElement('div');
  root.id = 'ts-winter';
  root.innerHTML = `
    <style>
      #ts-winter {
        position:fixed; inset:0; z-index:12; pointer-events:none;
        overflow:hidden; contain:strict; user-select:none;
      }
      #ts-winter canvas, #ts-winter img {
        display:block; position:absolute; top:0; left:0; margin:0;
        max-width:none; max-height:none; padding:0; pointer-events:none;
        background:transparent; border:none; box-shadow:none;
      }
      #ts-winter canvas { width:100%; height:100% }
      #ts-winter img {
        opacity:0; height:auto; aspect-ratio:440/174; transform-origin:50% 50%;
        filter:drop-shadow(0 2px 2px #03183233) drop-shadow(0 0 4px #fff3be77);
      }
      #ts-winter-toggle {
        box-sizing:border-box; position:absolute;
        left:max(env(safe-area-inset-left),14px); bottom:calc(env(safe-area-inset-bottom) + 16px);
        display:grid; place-items:center; pointer-events:auto;
        width:44px; height:44px; padding:0; border-radius:50%; cursor:pointer;
        color:#fff7d7; border:1px solid #ffe6a2;
        background:linear-gradient(140deg,#243f66,#091c3cf2);
        box-shadow:0 3px 12px #07132930,inset 0 0 0 3px #0b1c3c;
        transition:background-color .18s; touch-action:manipulation;
      }
      #ts-winter-toggle:focus-visible { outline:3px solid #3195ff; outline-offset:3px }
      #ts-winter-toggle:hover { color:white; border-color:white }
      #ts-winter-toggle::after {
        content:""; position:absolute; right:-3px; bottom:-2px;
        box-sizing:content-box; width:15px; height:15px; border-radius:50%;
        border:1px solid #fff; background:linear-gradient(90deg,#fff 2px,transparent 2px 4px,#fff 4px) center/6px 7px no-repeat #be2538;
      }
      #ts-winter-toggle[aria-pressed="false"] { background:#455574; color:white; border-color:white; box-shadow:0 2px 10px #001b3630 }
      #ts-winter-toggle[aria-pressed="false"]::after { background:#087a60 }
      #ts-winter-toggle[aria-pressed="false"]::before {
        content:""; position:absolute; right:2px; bottom:3px; z-index:1;
        border-left:5px solid white; border-block:3.5px solid transparent;
      }
      #ts-winter [hidden] { display:none!important }
      html.ts-festive .field-hero::after {
        content:""; position:absolute; top:0; left:40%; width:clamp(104px,11vw,195px);
        aspect-ratio:190/206; pointer-events:none; z-index:-1;
        background:url('/assets/winter-ornaments.svg?v=1') top center/contain no-repeat;
      }
      @media(max-width:1020px) {
        html.ts-festive .field-hero::after { left:44%; width:10vw }
      }
      @media(max-width:900px) {
        #ts-winter-toggle { width:39px; height:39px; left:max(env(safe-area-inset-left),10px) }
        .storefront-with-order-bar #ts-winter-toggle { bottom:calc(env(safe-area-inset-bottom) + 84px) }
      }
      @media(max-width:760px) {
        html.ts-festive .field-hero::after { width:min(24vw,128px); left:2% }
      }
      #app .head .top #ts-winter-toggle {
        position:absolute; inset:0 auto 0 0; z-index:2; width:44px; height:100%;
        background:#0b1834; box-shadow:6px 0 6px #0b1834; border:0;
        color:#ffe4a4; border-radius:0;
      }
      #app .head .top #ts-winter-toggle svg { width:22px; height:22px }
      #app .head .top #ts-winter-toggle:focus-visible { outline-offset:-3px!important }
      :is(.top,.storefront-header-actions) #ts-winter-toggle::after {
        right:2px; bottom:2px; width:13px; height:13px; background-size:5px 6px;
      }
      :is(.top,.storefront-header-actions) #ts-winter-toggle[aria-pressed="false"]::before {
        right:6px; bottom:6px;
      }
      .storefront-header-actions #ts-winter-toggle {
        flex:none; position:relative; inset:auto; width:38px; height:38px;
        background:#f5f9ff; color:#0b305b; border-color:#b8c9da; box-shadow:none;
      }
      .storefront-header-actions { align-items:center; gap:5px }
      .storefront-header-actions #ts-winter-toggle svg { width:23px; height:23px }
      @media(max-width:360px) {
        .storefront-header-actions { gap:0 }
        .storefront-header-actions #ts-winter-toggle { width:32px }
      }
      @media print { #ts-winter,#ts-winter-toggle,html.ts-festive .field-hero::after { display:none!important } }
    </style>
    <canvas aria-hidden="true" hidden></canvas>
    <img alt="" aria-hidden="true" width="440" height="174" hidden>
    <button id="ts-winter-toggle" type="button" lang="ja" aria-label="クリスマス演出" aria-pressed="false">
      <svg width="25" height="25" viewBox="-15 -15 30 30" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" aria-hidden="true">
        <path id="ts-ice" d="M0-13V13M-3.4-10L0-7 3.4-10M-3.4 10L0 7 3.4 10"/>
        <use href="#ts-ice" transform="rotate(60)"/><use href="#ts-ice" transform="rotate(120)"/>
        <circle r="3.2"/>
      </svg>
    </button>`;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const santa = root.querySelector('img');
  const button = root.querySelector('button');
  document.body.appendChild(root);

  // Rasterize the shapes once, then composite the small textures at different depths.
  function sprite(paint) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 80;
    const brush = tile.getContext('2d');
    brush.translate(40,40);
    paint(brush);
    return tile;
  }
  const textures = {};
  function prepare() {
    if (textures.flake) return;
    textures.snow = sprite(c => {
      const g = c.createRadialGradient(-3,-4,0,0,0,39);
      g.addColorStop(0,'#fff');
      g.addColorStop(.34,'#fff');
      g.addColorStop(.47,'#d1ebfcef');
      g.addColorStop(.57,'#abceea99');
      g.addColorStop(.7,'#b9e7ff38');
      g.addColorStop(1,'#e6f6ff00');
      c.fillStyle = g;
      c.fillRect(-40,-40,80,80);
    });
    textures.flake = sprite(c => {
      c.lineJoin = c.lineCap = 'round';
      c.beginPath();
      for (let i=0; i<6; i++) {
        c.rotate(Math.PI/3);
        c.moveTo(0,0); c.lineTo(0,-35);
        c.moveTo(-8,-28); c.lineTo(0,-21); c.lineTo(8,-28);
        c.moveTo(0,-12); c.lineTo(10.4,-6);
      }
      c.strokeStyle = '#6494bead'; c.lineWidth = 8; c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke();
    });
    textures.star = sprite(c => {
      const glow = c.createRadialGradient(0,0,0,0,0,40);
      glow.addColorStop(0,'#fff7ba');
      glow.addColorStop(.27,'#ffc15580');
      glow.addColorStop(1,'#ffda6300');
      c.fillStyle = glow;
      c.fillRect(-40,-40,80,80);
      c.fillStyle = '#fff8d9';
      c.fill(new Path2D('M0-36 Q3-4 27 0Q4 3 0 36Q-4 3-27 0Q-3-4 0-36'));
    });
    textures.petals = ['#ff6e98','#f192ab','#fc83a2'].map((pink,i) => sprite(c => {
      const petal = new Path2D('M0 35C-19 22-33-9-19-28Q-12-37-6-33L0-22Q5-35 13-33C36-23 24 17 0 35Z');
      const silk = c.createLinearGradient(-20,-27,18,25);
      silk.addColorStop(0,'#fff5f2');
      silk.addColorStop(.38,i === 1 ? '#ffe7ed' : '#ffd1dc');
      silk.addColorStop(.8,pink);
      silk.addColorStop(1,'#d94d7a');
      c.fillStyle = silk;
      c.fill(petal);
      c.strokeStyle = '#e475946e'; c.lineWidth = 1.7; c.stroke(petal);
      c.fillStyle = '#fff7f77d';
      c.fill(new Path2D('M0 35Q5-3 0-21Q24-50 23-12Q12 23 0 35'));
      c.fillStyle = '#cf306232';
      c.fill(new Path2D('M0 35Q-2-10-16-17Q-6 3 0 35'));
    }));
  }

  const tau = 2*Math.PI;
  let width, height, size, density, particles = [];
  function seed(initial) {
    const kind = Math.random();
    const petal = kind < .16;
    const crystal = !petal && kind < .235;
    const z = Math.random();
    const texture = petal ? textures.petals[Math.floor(Math.random()*3)] :
      crystal ? textures.flake : textures.snow;
    return {
      texture, petal, crystal, depth:z,
      x: Math.random()*(width+100)-50,
      y: initial ? Math.random()*height : -22,
      speed: petal ? 31+z*39 : 19+z*44,
      radius: (petal ? 6+6*z : crystal ? 5+6*z : 1.4+4.2*z*z) * (width<660 ? .88 : 1),
      phase: Math.random()*tau,
      twist: (.7+Math.random()*1.8) * (Math.random()<.5 ? -1 : 1),
      alpha: (petal ? .68+.26*z : crystal ? .55+.28*z : .33+.59*z)
    };
  }
  function resize() {
    width = root.clientWidth;
    height = root.clientHeight;
    if (!width || !height) return;
    const pixels = width*height;
    density = Math.min(devicePixelRatio || 1, 1.65, Math.sqrt((light ? 850000 : 1850000)/pixels));
    canvas.width = Math.round(width*density);
    canvas.height = Math.round(height*density);
    size = Math.max(136, Math.min(304, width*(width<760 ? .42 : .205)));
    size = Math.min(size, height*.39);
    santa.style.width = (size*2)+'px';
    const target = Math.round(Math.min(180, 36+pixels/9800)*(reduced.matches ? .38 : light ? .68 : 1));
    if (particles.length > target) particles.length = target;
    particles.forEach(p => { if (p.x > width+50 || p.y>height) Object.assign(p,seed(true)); });
    while (particles.length < target) particles.push(seed(true));
  }
  function drawWeather(seconds, dt) {
    if (reduced.matches) dt *= .38;
    const breeze = Math.sin(seconds*.49)*13+6;
    for (let i=0; i<particles.length; i++) {
      const p = particles[i];
      const phase = p.phase + seconds*(.8+p.depth*.55);
      const roll = p.phase+seconds*p.twist;
      const swing = Math.sin(phase);
      const tumble = p.petal ? Math.cos(roll) : 1;
      p.y += p.speed*dt*(1 + (p.petal ? .31 : .1)*swing);
      p.x += dt*(breeze*(.55+p.depth) + (p.petal ? 31 : 12)*swing);
      if (p.y > height+24) { particles[i] = seed(false); continue; }
      if (p.x > width+50) p.x = -40;
      if (p.x < -50) p.x = width+40;
      const x = p.x*density, y = p.y*density;
      const r = p.radius*density;
      // Softer over navigation, readable over both white product cards and navy photography.
      ctx.globalAlpha = p.alpha*(.86+.14*swing)*Math.min(1,Math.max(.05,(p.y-78)/74));
      if (p.petal || p.crystal) {
        const angle = p.petal ? swing*1.25+roll*.45 : roll*.36;
        const s = Math.sin(angle), c = Math.cos(angle);
        const squash = p.petal ? .19+.81*Math.abs(tumble) : 1;
        ctx.setTransform(c*squash, s*squash, -s, c, x, y);
        ctx.drawImage(p.texture,-r,-r,2*r,2*r);
        ctx.resetTransform();
      } else ctx.drawImage(p.texture,x-r,y-r,2*r,2*r);
    }
  }

  // Place the flight through the open part of the banner. Elsewhere it crosses
  // the upper third of the viewport, clear of the fixed navigation and contact bar.
  let time = 0, lastFrame = 0, lastPaint = 0, flight, frame = 0;
  const trail = Array.from({length:38}, (_,i) => ({
    offset:i/38, size:2+Math.random()*3.8, spread:Math.random()-.5, star:i%5===0
  }));
  function launch(direction = 1, first = true) {
    const hero = document.querySelector('.field-hero')?.getBoundingClientRect();
    const compact = width <= 760;
    const banner = hero && hero.top >= 0 && hero.top < height*.45;
    const intro = banner && !compact ? document.querySelector('.field-cta')?.getBoundingClientRect() : null;
    const safeX = intro ? Math.min(.76,(intro.right + size*.36)/width) : .46;
    const y = banner ? (compact ? hero.top + Math.min(width*.36,205) :
      hero.top + hero.height*.72) : Math.min(height*.37, Math.max(178, height*.29));
    // Reverse just past the edge so the illustration never flips in view.
    const edge = (banner ? .48 : .44) * size / width * (reduced.matches ? .75 : 1);
    const leftEdge = banner && !compact ? edge*.45 : edge;
    const start = first ? (banner && !compact ? Math.max(.46,safeX) : .085) :
      -(direction > 0 ? leftEdge : edge);
    const span = 1 + (direction > 0 ? edge : leftEdge) - start;
    flight = {
      direction, first, start, span, y, compact, banner, safeX,
      lower: intro ? (intro.bottom+hero.bottom)/2 : y,
      at:time, duration:span*(compact ? 5.6 : 8.6)*(reduced.matches ? 1.8 : 1)
    };
    santa.hidden = false;
    santa.style.willChange = 'transform, opacity';
  }
  function glide(p) {
    const {banner, compact, start, span, y, direction, safeX, lower} = flight;
    const travel = start + span*p;
    const u = direction > 0 ? travel : 1-travel;
    const wave = Math.sin(tau*p);
    let arc = compact ? .092*wave : -.24*wave;
    let scale = (banner ? .94 : .86) + .035*wave;
    if (banner && !compact) {
      // Fly below the text and buttons, then climb on the photo side.
      const blend = Math.max(0, Math.min(1, (safeX+.115-u)/.19));
      const dip = blend*blend*(3-2*blend);
      arc = (-.16-.175*Math.sin(Math.PI*p))*(1-dip) + dip*(lower-y)/size;
      scale *= 1-.55*dip;
    }
    if (reduced.matches) scale *= .75;
    return {x:width*u, y:y+size*(arc+.018*Math.sin(4*tau*p)), scale};
  }
  function drawFlight(tick) {
    if (!flight && santa.complete && santa.naturalWidth) launch();
    if (!flight) return;
    let p = (time-flight.at) / flight.duration;
    if (p >= 1) {
      launch(-flight.direction, false);
      p = 0;
    }
    const {x,y,scale} = glide(p);
    const direction = flight.direction;
    const opacity = flight.first ? Math.min(1,(time-flight.at)*3) : 1;
    const angle = direction*(Math.sin(p*tau*1.65)*3.5-3.5);
    santa.style.opacity = opacity;
    santa.style.transform = 'translate3d('+(x-size)+'px,'+(y-size*174/440)+'px,0) rotate('+angle+'deg) scale('+(direction*scale/2)+','+(scale/2)+')';
    if (!tick) return;
    // The sparkle tail follows the path the runners have just travelled.
    const unit = size*density;
    for (const bit of trail) {
      const age = (bit.offset + time*.89) % 1;
      const old = p-age*1.15/flight.duration;
      if (old < 0) continue;
      const pos = glide(old);
      const tx = pos.x*density - direction*unit*pos.scale*.412;
      const ty = pos.y*density + unit*(pos.scale*.18 + bit.spread*(.03+age*.24)+.05*age*age);
      const glow = .62+.38*Math.cos(6*time+bit.offset*28);
      const r = bit.size*density*(1-age*.5)*(bit.star ? 2.25 : 1)*(1+glow*.3);
      ctx.globalAlpha = Math.max(0,(1-age)*glow*opacity);
      ctx.drawImage(bit.star ? textures.star : textures.snow,tx-r,ty-r,2*r,2*r);
    }
  }
  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (lastFrame && now-lastFrame < (flight && !light ? 15 : 31)) return;
    if (lastFrame) time += Math.min(60, now-lastFrame)/1000;
    lastFrame = now;
    const tick = !lastPaint || now-lastPaint >= (light ? 45 : 31);
    if (tick) {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      drawWeather(time,lastPaint ? Math.min(90,now-lastPaint)/1000 : 0);
      lastPaint = now;
    }
    drawFlight(tick);
  }

  function placeToggle() {
    const slot = document.querySelector('#app .head .top, .storefront-header-actions') || root;
    if (button.parentNode !== slot || !button.isConnected) {
      if (slot === root || slot.classList.contains('top')) slot.appendChild(button);
      else slot.prepend(button);
    }
  }
  const blockedBy = [
    'dialog[open]', '.ts-store-inspect', '.contact-choice:not([hidden])',
    '.storefront-menu-open', '.mobile-category-panel.is-open', '.storefront-search-open',
    '#tsSupportLauncher[aria-expanded="true"]', '#tsContactLauncher[aria-expanded="true"]',
    'input:focus','textarea:focus','select:focus','[contenteditable="true"]:focus'
  ].join(',');
  function refresh() {
    placeToggle();
    const blocked = Boolean(document.querySelector(blockedBy));
    root.hidden = blocked;
    const active = enabled && !blocked && !document.hidden;
    document.documentElement.classList.toggle('ts-festive',active);
    button.setAttribute('aria-pressed',String(enabled));
    button.title = enabled ? 'クリスマス演出をオフにする' : 'クリスマス演出をオンにする';
    if (active && !frame) {
      prepare();
      resize();
      if (!santa.src) santa.src = '/assets/winter-sleigh.svg?v=1';
      canvas.hidden = false;
      frame = requestAnimationFrame(animate);
    } else if (!active && frame) {
      cancelAnimationFrame(frame);
      frame = lastFrame = lastPaint = 0;
      flight = null;
      canvas.hidden = santa.hidden = true;
      santa.style.opacity = '0';
      santa.style.willChange = 'auto';
    }
  }
  button.addEventListener('click', () => {
    enabled = !enabled;
    refresh();
  });
  reduced.addEventListener?.('change', () => {
    if (frame) resize();
  });
  let sync = 0;
  function schedule() {
    if (sync) return;
    sync = requestAnimationFrame(() => { sync = 0; refresh(); });
  }
  for (const event of ['click','keydown','focusin','focusout','close','hashchange','pageshow']) {
    window.addEventListener(event,schedule,true);
  }
  document.addEventListener('ts:mounted',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('resize', () => {
    if (frame && (width!==root.clientWidth || height!==root.clientHeight)) {
      if (Math.abs(width-root.clientWidth)>100) {
        flight = null;
        santa.hidden = true;
      }
      resize();
    }
  },{passive:true});
  refresh();
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded', placeToggle, {once:true});
  }
})();
