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

  function swipe(track, onMove) {
    let drag, swallow = false;
    track.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary) return;
      swallow = false;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    track.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy)) return;
      if (!track.hasPointerCapture(e.pointerId)) track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');
      track.style.setProperty('--pull', Math.max(-55, Math.min(55, dx * .32)) + 'px');
    });
    function release(e) {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag = null;
      track.classList.remove('is-dragging');
      track.style.removeProperty('--pull');
      if (e.type === 'pointerup' && Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
        swallow = true;
        onMove(dx < 0 ? 1 : -1);
      }
    }
    track.addEventListener('pointerup', release);
    track.addEventListener('pointercancel', release);
    track.addEventListener('click', e => {
      if (swallow && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
      swallow = false;
    }, true);
  }

  window.mountHomeProducts = function (root, visibleProducts) {
    const book = root.querySelector('.ts-lookbook');
    if (!book || book.dataset.mounted) return;
    book.dataset.mounted = 'true';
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
    book.querySelectorAll('[data-lk]').forEach(mount);
    if (![...book.querySelectorAll('.lk-picked')].some(panel => !panel.hidden)) {
      book.querySelector('.lk-strip').hidden = true;
      book.querySelector('.lk-next-section').href = '#sport-catalog';
    }
    return () => pending?.disconnect();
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
          action: priced && type === 'football' ? '詳細・注文へ' :
            type === 'basketball' || type === 'volley' ? '詳細・ご相談へ' : '詳細・お見積もりへ'};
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
      if (pending && !hero && type !== 'football') {
        stage.dataset.waiting = '';
        pending.observe(stage);
      }
      const canSelect = ['look', 'football', 'training', 'shell'].includes(type);
      const wrap = n => ((n % count) + count) % count;
      const browse = scene.querySelector('.lk-browse');
      const jump = node('div', 'lk-index');
      const step = dir => { pause(); select(active + dir); };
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
      swipe(stage,step);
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
      function select(i) {
        const next = wrap(i);
        if (next === active && tabs[next].hasAttribute('aria-pressed')) return;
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
        photo.width = 720; photo.height = 900; photo.alt = ''; photo.src = it.shots[1];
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
        const change = dir => { step(dir); load(); };
        const toPrev = direction(-1,change);
        const toNext = direction(1,change);
        if (count>1) navigation.append(toPrev,quantity,toNext);
        frame.append(gallery,thumbs,navigation);
        detail.replaceChildren(frame,choices);
        function load() {
          const it = products[active];
          const showImage = j => {
            gallery.replaceChildren(photo(it, j, it.alt + '　写真 ' + (j+1)));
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
          showImage(0);
        }
        swipe(gallery,change);
        dialog.onkeydown = e => {
          if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
          e.preventDefault();
          change(e.key==='ArrowLeft'?-1:1);
        };
        load();
        dialog.showModal();
        dialog.scrollTop = 0;
        close.focus({preventScroll:true});
      }
      select(0);
    }
  };
})();
