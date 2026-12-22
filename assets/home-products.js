/* Enhance the real, linked product photography rendered in the initial document.
   Each scene owns its selection. Opening another product clears the previous size. */
(() => {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  function button(name, label, action, text) {
    const el = node('button', name, text);
    el.type = 'button';
    el.setAttribute('aria-label', label);
    el.addEventListener('click', action);
    return el;
  }
  const direction = (dir, fn) => button('lk-arrow lk-' + (dir < 0 ? 'prev' : 'next'),
    dir < 0 ? '前の商品' : '次の商品', () => fn(dir));

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const mix = (a, b, t) => a + (b - a) * t;

  // Let the browser handle vertical scrolling, pinch zoom and ordinary taps.
  // Once horizontal intent is clear, keep capture until the gesture ends.
  function swipe(track, start, preview, release) {
    let drag, swallow = false;
    track.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary) return;
      swallow = false;
      drag = { x:e.clientX, y:e.clientY, id:e.pointerId, last:e.clientX, time:e.timeStamp };
    });
    track.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      const dx = drag.x - e.clientX;
      if (!drag.distance) {
        const dy = e.clientY - drag.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (Math.abs(dx) <= Math.abs(dy)) { drag = null; return; }
        track.setPointerCapture(e.pointerId);
        swallow = true;
        drag.distance = Math.max(1, start());
      }
      const dt = e.timeStamp - drag.time;
      if (dt > 0) drag.speed = (drag.last - e.clientX) / dt;
      drag.last = e.clientX;
      drag.time = e.timeStamp;
      if (!reduced.matches) preview(dx / drag.distance);
    });
    function finish(e) {
      if (drag?.id !== e.pointerId || (e.type === 'lostpointercapture' && e.target !== track)) return;
      const {distance, x, speed, time} = drag;
      drag = null;
      if (!distance) return;
      const dx = x - e.clientX;
      const flick = e.timeStamp - time < 80 && Math.abs(speed) > .45 && speed * dx > 0;
      const commit = e.type === 'pointerup' && Math.abs(dx) >= (flick ? 14 : Math.min(54,distance * .27));
      release(commit ? dx / distance : 0);
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) track.addEventListener(event, finish);
    track.addEventListener('pointerleave', e => {
      if (!drag?.distance && e.pointerType === 'mouse') finish(e);
    });
    track.addEventListener('click', e => {
      if (swallow && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
      swallow = false;
    }, true);
  }

  // Each product follows the same continuous path. Use the resting positions
  // from the responsive stylesheet, including the diagonal on the lower rows.
  function productMotion(stage, products, hero, pause, step) {
    const count = products.length;
    const cards = products.map(({link}) => ({link, image:link.querySelector('img')}));
    let cursor = 0, target = 0, origin, frame, slots, reach;
    function prepare() {
      cancelAnimationFrame(frame);
      if (slots) return;
      const width = stage.clientWidth, height = stage.clientHeight;
      reach = hero || matchMedia('(max-width:760px)').matches || count < 5 ? 1 : 2;
      slots = {};
      for (const {link} of cards) {
        const pos = Number(link.dataset.pos);
        if (Math.abs(pos) > reach) continue;
        const style = getComputedStyle(link);
        const value = (key, fallback) => Number(style.getPropertyValue(key) || fallback);
        slots[pos] = {
          x:(value('--x',50) - 50) * width / 100,
          y:hero ? 0 : (value('--y',43) - 50) * height / 100,
          scale:value('--scale',1), opacity:hero || !pos ? 1 : Math.abs(pos) === 1 ? .88 : .66
        };
      }
      if (!slots[-1]) slots[-1] = {...slots[1], x:-slots[1].x, y:-slots[1].y};
      for (const sign of [-1,1]) {
        const edge = slots[sign * reach];
        slots[sign * (reach + 1)] = {x:sign*width*.64, y:edge.y, scale:edge.scale*.75, opacity:0};
      }
      stage.classList.add('is-moving');
    }
    function paint(value) {
      cursor = value;
      cards.forEach(({link,image}, index) => {
        // Wrap only beyond the last visible slot. A five-item row has half
        // a slot at each edge in which to fade before entering on the other side.
        const raw = index - cursor;
        const pos = raw - count * Math.round(raw/count);
        const distance = Math.abs(pos), sign = Math.sign(pos) || 1;
        const n = Math.min(reach, Math.floor(distance));
        const a = slots[sign*n], b = slots[sign*(n+1)];
        const span = n === reach ? Math.min(1, count/2 - reach) : 1;
        const t = span > 0 ? Math.min(1, (distance-n)/span) : 0;
        const x = mix(a.x,b.x,t), y = mix(a.y,b.y,t);
        link.style.transform = 'translate(-50%,' + (hero ? '0' : '-50%') + ') translate3d(' +
          x + 'px,' + y + 'px,0) scale(' + mix(a.scale,b.scale,t) + ')';
        link.style.opacity = mix(a.opacity,b.opacity,t);
        link.style.zIndex = distance <= .5 ? 3 : distance <= 1.5 ? 2 : 1;
        if (hero) {
          link.classList.toggle('is-nearest',distance <= .5);
          const fade = Math.min(1,distance);
          image.style.filter = 'contrast(1.04) blur(' + fade**3*2.4 + 'px)';
          image.style.opacity = 1 - fade*.2;
        }
      });
    }
    function reset() {
      cancelAnimationFrame(frame);
      if (!slots) return;
      cursor = target;
      slots = null;
      stage.classList.remove('is-moving');
      for (const {link,image} of cards) {
        for (const prop of ['transform','opacity','z-index']) link.style.removeProperty(prop);
        if (hero) {
          link.classList.remove('is-nearest');
          image.style.removeProperty('filter');
          image.style.removeProperty('opacity');
        }
      }
    }
    function settle(delta) {
      if (count < 2) return;
      target += delta;
      const from = cursor, distance = Math.abs(target - from);
      if (reduced.matches || distance < .001 || !stage.isConnected) {
        reset();
        cursor = target;
        return;
      }
      const held = stage.classList.contains('is-dragging');
      prepare();
      paint(from);
      const duration = held ? clamp(distance*400,160,360) : 450 + Math.min(2,distance-1)*80;
      const start = performance.now();
      function tick(now) {
        if (!stage.isConnected || reduced.matches || now-start >= duration) return reset();
        const t = Math.max(0,(now-start)/duration);
        const eased = 1 - (1-t)**3 * (held ? 1 : 1 + 3*t);
        paint(mix(from,target,eased));
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    if (count > 1) swipe(stage, () => {
      pause();
      if (reduced.matches) return stage.clientWidth*.35;
      prepare();
      origin = cursor;
      stage.classList.add('is-dragging');
      return Math.abs(slots[1].x - slots[0].x);
    }, amount => {
      if (slots) paint(origin + amount);
    }, amount => {
      // Start from the visual position, but advance at least one item in the
      // committed direction even if the previous move was still settling.
      const dir = Math.sign(amount);
      const offset = slots ? origin - target + amount : amount;
      step(dir * Math.max(1,Math.round(dir * offset)));
      stage.classList.remove('is-dragging');
    });
    return {settle, reset};
  }

  // Limit animated scrolling to the local shortcut links. A real scroll or
  // a new action takes over immediately, including while the gallery loads.
  function sectionLinks(root) {
    let frame;
    const interruptions = ['wheel','touchstart','pointerdown','keydown','popstate','hashchange','resize','pagehide'];
    function stop() {
      cancelAnimationFrame(frame);
      for (const type of interruptions) window.removeEventListener(type,stop);
    }
    function follow(event) {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || reduced.matches) return;
      const link = event.target.closest('.lk-strip a[href^="#"],.field-hero a[href^="#"],.field-proof a[href^="#"],.lk-next-section');
      const section = link && document.getElementById(link.hash.slice(1));
      if (!section || !root.contains(section)) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null,'',link.hash);
      scrollTo(section, !event.detail);
    }
    function scrollTo(section, focus = false) {
      stop();
      if (reduced.matches) {
        section.scrollIntoView({block:'start',behavior:'instant'});
        return;
      }
      const from = window.scrollY;
      const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const to = clamp(section.getBoundingClientRect().top + from - margin, 0, max);
      const duration = clamp(Math.sqrt(Math.abs(to-from))*13,280,830);
      const start = performance.now();
      function move(now) {
        if (!root.isConnected) return stop();
        const t = clamp((now-start)/duration,0,1);
        window.scrollTo({top:mix(from,to,t*t*(3-2*t)),behavior:'instant'});
        if (t < 1) frame = requestAnimationFrame(move);
        else {
          stop();
          if (focus) {
            if (!section.hasAttribute('tabindex')) section.tabIndex = -1;
            section.focus({preventScroll:true});
          }
        }
      }
      for (const type of interruptions) window.addEventListener(type,stop,{passive:true});
      frame = requestAnimationFrame(move);
    }
    root.addEventListener('click',follow);
    return {scrollTo, destroy() { stop(); root.removeEventListener('click',follow); }};
  }

  window.mountHomeProducts = function (root, visibleProducts) {
    const books = root.querySelectorAll('.ts-lookbook');
    const book = books[0];
    if (!book || book.dataset.mounted) return;
    books.forEach(group => group.dataset.mounted = 'true');
    const catalog = Array.isArray(visibleProducts) ?
      new Map(visibleProducts.map(product => [product.id, product])) : null;
    const dialog = node('dialog', 'lk-detail');
    dialog.setAttribute('aria-labelledby', 'lk-detail-name');
    const close = button('lk-close', '閉じる', () => dialog.close());
    const detail = node('div', 'lk-split');
    dialog.append(close, detail);
    book.append(dialog);
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    // The cropped posters can reach the browser's lazy-load threshold
    // long before the stage. Keep the real image URLs and reserve the frame.
    const pending = window.IntersectionObserver && new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        delete entry.target.dataset.waiting;
        pending.unobserve(entry.target);
      }
    }, {rootMargin: '850px 0px'});
    const navigation = sectionLinks(root);
    const cleanup = [navigation.destroy];
    root.querySelectorAll('.ts-lookbook [data-lk]').forEach(mount);
    if (!root.querySelector('.lk-picked:not([hidden])')) {
      book.querySelector('.lk-strip').hidden = true;
      root.querySelector('.lk-next-section')?.setAttribute('href','#sport-catalog');
    }
    return {
      scrollTo: navigation.scrollTo,
      destroy() {
        pending?.disconnect();
        cleanup.forEach(stop => stop());
      }
    };
    function mount(scene) {
      const type = scene.dataset.lk, hero = type === 'look';
      const stage = scene.querySelector('.lk-stage');
      const products = [...stage.querySelectorAll('.lk-sku')].filter(link => {
        if (catalog && !catalog.has(link.dataset.sku)) { link.remove(); return false; }
        return true;
      }).map(link => {
        const d = link.dataset, product = catalog?.get(d.sku);
        const image = link.querySelector('img');
        const src = image.getAttribute('src');
        const shots = [src, ...(d.lkExtra || '').split(' ').filter(Boolean)];
        if (type === 'training') shots.splice(1, 0, src);
        const priced = (type === 'football' || type === 'volley') && !product?.orderByInquiry;
        return {link, shots, alt: image.alt, name: d.lkName, kind: d.lkKind,
          code: d.lkCode, tone: d.lkTone, href: link.getAttribute('href'),
          price: priced ? product?.setPrice || product?.price || '¥4,800' : '',
          action: priced || type === 'basketball' || type === 'volley' ? '詳細・ご相談へ' : '詳細・お見積もりへ'};
      });
      const count = products.length;
      if (!count) {
        if (hero) {
          scene.classList.add('lk-empty');
          scene.querySelector('.lk-rail').remove();
          stage.remove();
        } else {
          scene.hidden = true;
          book.querySelector('[href="#' + scene.id + '"]')?.remove();
        }
        return;
      }
      if (pending && type !== 'football') {
        stage.dataset.waiting = '';
        pending.observe(stage);
      }
      const canSelect = ['look', 'football', 'training', 'shell'].includes(type);
      const wrap = n => ((n % count) + count) % count;
      const browse = scene.querySelector('.lk-browse');
      const jump = node('div', 'lk-index');
      const step = dir => { pause(); select(active + dir, dir); };
      const panel = scene.querySelector('.lk-choices');
      let active = 0, size = '', timer = 0;
      const play = button('lk-play', '自動再生', () => {
        if (timer) return pause();
        play.setAttribute('aria-pressed', 'true');
        play.setAttribute('aria-label', '一時停止');
        timer = setInterval(() => {
          if (!book.isConnected || dialog.open || document.hidden || stage.getBoundingClientRect().bottom < 0) pause();
          else select(active + 1);
        }, 4200);
      });
      function pause() {
        clearInterval(timer);
        timer = 0;
        play.setAttribute('aria-pressed', 'false');
        play.setAttribute('aria-label', '自動再生');
      }
      const wheel = node('input', 'lk-wheel');
      wheel.type = 'range';
      wheel.min = 1;
      wheel.max = count;
      wheel.setAttribute('aria-label', 'ドラッグして商品を切り替える');
      wheel.addEventListener('input', () => select(+wheel.value - 1));
      const tabs = products.map((it, i) => {
        const tab = button('lk-tab', it.name + 'を表示', () => { pause(); select(i); }, pad(i + 1));
        if (hero) {
          it.link.querySelector('.lk-pin').textContent = pad(i + 1);
          tab.append(node('span', '', it.name));
        }
        jump.append(tab);
        return tab;
      });
      if (count > 1) {
        browse.append(direction(-1,step));
        if (hero) browse.append(jump, play);
        else {
          const rail = node('div', 'lk-wheel-rail');
          rail.append(wheel, jump);
          browse.append(rail);
        }
        browse.append(direction(1,step));
      }
      stage.addEventListener('dragstart', e => e.preventDefault());
      const motion = productMotion(stage, products, hero, pause, step);
      cleanup.push(() => { pause(); motion.reset(); });
      function keys(e) {
        if (e.defaultPrevented || e.target.tagName === 'INPUT' ||
            !['ArrowLeft','ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
        if (stage.contains(e.target)) products[active].link.focus({preventScroll:true});
        else if (jump.contains(e.target)) tabs[active].focus({preventScroll:true});
      }
      scene.addEventListener('keydown', keys);
      scene.addEventListener('focusin', e => { if (e.target !== play) pause(); });
      scene.addEventListener('click', e => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest('.lk-sku,.lk-row,[data-lk-open]');
        if (!link || !dialog.showModal) return;
        e.preventDefault();
        pause();
        const i = link.matches('.lk-row') ? +link.dataset.row :
          link.matches('.lk-sku') ? products.findIndex(p => p.link === link) : active;
        if (i !== active) {
          select(i);
          if (link.matches('.lk-sku') && !e.target.closest('.lk-pin')) return;
        }
        show();
      });
      function select(i, direction) {
        const next = wrap(i);
        const delta = next - active;
        if (tabs[active].hasAttribute('aria-pressed')) {
          const shortest = Math.abs(delta) > count/2 ? delta - Math.sign(delta)*count : delta;
          motion.settle(direction ?? shortest);
          if (!delta) return;
        }
        size = '';
        active = next;
        const it = products[active];
        products.forEach(({link}, n) => {
          let pos = wrap(n - active);
          if (pos > count / 2) pos -= count;
          link.dataset.pos = pos > 0 ? '+' + pos : String(pos);
          link.tabIndex = pos === 0 ? 0 : -1;
          link.setAttribute('aria-hidden', String(Math.abs(pos) > (hero ? 1 : 2)));
          tabs[n].setAttribute('aria-pressed', String(pos === 0));
        });
        if (hero) {
          const list = scene.querySelector('.lk-items');
          list.replaceChildren(...[active, wrap(active+1), wrap(active-1)]
            .slice(0,count).map(row));
          scene.querySelector('[data-lk-open]').href = it.href;
        } else {
          scene.querySelector('.lk-page').textContent = pad(active+1) + ' / ' + pad(count);
          wheel.value = active+1;
          wheel.setAttribute('aria-valuetext', it.name);
          fill(panel);
        }
      }
      function row(i) {
        const it = products[i];
        const a = node('a', 'lk-row');
        a.href = it.href;
        a.dataset.row = i;
        a.setAttribute('aria-label', it.name + 'の詳細');
        const photo = node('img');
        photo.width = 720; photo.height = 900; photo.alt = ''; photo.loading = 'lazy'; photo.src = it.shots[1];
        const label = node('span');
        label.append(node('small','',it.kind), node('b','',it.name), node('small','',it.tone));
        a.append(node('span','lk-seq',pad(i+1)),photo,label,node('i'));
        return a;
      }
      function applySize(target) {
        if (!target) return;
        const it = products[active];
        const link = target.querySelector('.lk-primary');
        link.href = it.href + (size ? '?size=' + encodeURIComponent(size) : '');
        link.textContent = (size ? size+'　' : '') + it.action;
        target.querySelectorAll('.lk-size button').forEach(btn =>
          btn.setAttribute('aria-pressed', String(size === btn.textContent)));
      }
      function fill(target) {
        const it = products[active];
        const info = target.querySelector('.lk-info');
        info.querySelector('small').textContent = type === 'volley' ? it.kind :
          (hero ? it.kind + '　' + it.code : it.code);
        info.querySelector('h3').textContent = it.name;
        info.querySelector('p').textContent = it.price ? '上下セット ' :
          (hero ? it.tone + '　' : '') + '価格はお問い合わせください';
        if (it.price) info.querySelector('p').append(node('b','',it.price));
        const sizes = target.querySelector('.lk-size');
        if (canSelect && !sizes.childElementCount) {
          sizes.append(node('b','','大人サイズ'));
          for (const value of ['S','M','L','XL','2XL','3XL','4XL']) {
            const btn = button('', 'サイズ ' + value, () => {
              size = value === size ? '' : value;
              applySize(panel);
              if (dialog.open) applySize(detail);
            }, value);
            btn.translate = false;
            sizes.append(btn);
          }
        }
        const chart = target.querySelector('.lk-chart');
        if (chart) chart.href = it.href + (type === 'volley' ? '#vb-details-title' : '#sizeGuideCard');
        applySize(target);
      }
      function show() {
        const frame = node('div','lk-detail-photos');
        const gallery = node('div','lk-gallery');
        function photo(it, index, alt) {
          const img = node('img');
          img.draggable = false;
          img.src = it.shots[index];
          img.alt = alt;
          if (type !== 'training' || index !== 0) return img;
          const front = node('span', 'lk-zip');
          front.append(img);
          return front;
        }
        const thumbs = node('div','lk-thumbs');
        const navigation = node('div','lk-navigate');
        const quantity = node('span');
        const choices = panel ? panel.cloneNode(true) : node('div','lk-choices');
        if (hero) {
          choices.innerHTML = '<div class="lk-info"><small></small><h3></h3><p></p></div><div class="lk-size"></div><a class="lk-primary"></a>';
        }
        choices.querySelector('.lk-size').replaceChildren();
        choices.querySelector('h3').id = 'lk-detail-name';
        const more = node('a','lk-category','商品ページを見る');
        choices.append(more);
        let current, incoming, side;
        // Retain the two live images until the movement finishes. Cancelling
        // a short drag animates back to the same shot without replacing it.
        function place(el, offset, animate = false, remove = false) {
          const first = { transform:el.style.transform, opacity:el.style.opacity };
          el.style.transform = 'translateX(' + offset*100 + '%) scale(' + (1 - Math.abs(offset)*.14) + ')';
          el.style.opacity = 1 - Math.abs(offset)*.45;
          if (animate && !reduced.matches && el.animate && first.transform) {
            const anim = el.animate([first,{transform:el.style.transform,opacity:el.style.opacity}],
              {duration:310,easing:'cubic-bezier(.2,.72,.24,1)'});
            if (remove) anim.onfinish = () => el.remove();
          } else if (remove) el.remove();
        }
        function preview(amount) {
          const dir = Math.sign(amount);
          if (dir && dir !== side) {
            incoming?.remove();
            side = dir;
            const it = products[wrap(active + dir)];
            incoming = photo(it, 0, it.alt);
            incoming.setAttribute('aria-hidden','true');
            gallery.append(incoming);
          }
          const fraction = clamp(amount,-1,1);
          place(current,-fraction);
          if (incoming) place(incoming,side-fraction);
        }
        function change(dir) {
          if (!dir) {
            place(current,0,true);
            if (incoming) place(incoming,side,true,true);
            incoming = side = null;
            return;
          }
          step(dir);
          load(dir);
        }
        const toPrev = direction(-1,change);
        const toNext = direction(1,change);
        if (count>1) navigation.append(toPrev,quantity,toNext);
        frame.append(gallery,thumbs,navigation);
        detail.replaceChildren(frame,choices);
        function load(direction = 0) {
          const it = products[active];
          let shot = 0;
          const showImage = (j, dir = Math.sign(j-shot)) => {
            if (current && !dir) return;
            const next = dir && dir === side ? incoming : photo(it, j, it.alt + '　写真 ' + (j+1));
            if (next !== incoming) incoming?.remove();
            incoming = side = null;
            next.removeAttribute('aria-hidden');
            const previous = current;
            if (!next.isConnected) gallery.append(next);
            if (previous) {
              if (!next.style.transform) place(next,dir);
              previous.setAttribute('aria-hidden','true');
              place(previous,-dir,true,true);
            }
            place(next,0,!!previous);
            current = next;
            shot = j;
            [...thumbs.children].forEach((btn,k) => btn.setAttribute('aria-pressed',String(j===k)));
          };
          thumbs.replaceChildren();
          it.shots.forEach((_,j) => {
            const btn = button('', '写真 ' + (j+1), () => showImage(j));
            btn.append(photo(it, j, ''));
            thumbs.append(btn);
          });
          thumbs.hidden = it.shots.length < 2;
          quantity.textContent = pad(active+1) + ' / ' + pad(count);
          more.href = it.href;
          fill(choices);
          showImage(0,direction);
        }
        if (count > 1) swipe(gallery, () => {
          current.getAnimations?.().forEach(animation => animation.finish());
          return gallery.clientWidth;
        }, preview, amount => change(Math.sign(amount)));
        dialog.onkeydown = e => {
          if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
          e.preventDefault();
          change(e.key==='ArrowLeft'?-1:1);
        };
        load();
        const source = products[active].link.getBoundingClientRect();
        dialog.showModal();
        if (!reduced.matches && source.width && gallery.animate) {
          const dest = gallery.getBoundingClientRect();
          const dx = source.left + source.width/2 - dest.left - dest.width/2;
          const dy = source.top + source.height/2 - dest.top - dest.height/2;
          const scale = clamp(source.height/dest.height,.32,.92);
          gallery.animate([{transform:'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')',opacity:.65},
            {transform:'none',opacity:1}], {duration:370,easing:'cubic-bezier(.2,.8,.25,1)'});
        }
        dialog.scrollTop = 0;
        close.focus({preventScroll:true});
      }
      select(0);
    }
  };
})();
