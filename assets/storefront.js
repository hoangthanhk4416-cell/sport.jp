window.tsPageModules ||= {};
window.tsPageModules['storefront'] = () => {
  // Drop document and media-query listeners when the next view takes over.
  const lifetime = new AbortController();
  const {signal} = lifetime;
  document.addEventListener('ts:leave', () => lifetime.abort(), {once:true});
  const mobile = matchMedia('(max-width: 900px)');
  const searchIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>';

  function create(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function enhanceHeader() {
    const header = document.querySelector('body > header');
    const nav = header?.querySelector('nav');
    if (!nav) return;
    const actions = create('div', 'storefront-header-actions');
    const search = create('a', 'storefront-icon-button');
    search.href = '/?search=1';
    search.setAttribute('aria-label', '商品検索');
    search.innerHTML = searchIcon;
    const toggle = create('button', 'storefront-icon-button storefront-menu-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-label', 'メニュー');
    toggle.setAttribute('aria-expanded', 'false');
    nav.id ||= 'storefront-main-menu';
    toggle.setAttribute('aria-controls', nav.id);
    toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
    actions.append(search, toggle);
    header.append(actions);
    header.classList.add('storefront-header');

    function setMenu(open) {
      header.classList.toggle('storefront-menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }

    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('click', event => {
      if (!header.contains(event.target)) setMenu(false);
    }, {signal});
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
      setMenu(false);
      toggle.focus();
    }, {signal});
    mobile.addEventListener('change', () => setMenu(false), {signal});
  }

  function simplifyCards() {
    document.querySelector('.catalog-tabs .chip.active')?.setAttribute('aria-current', 'page');
    document.querySelectorAll('.product-grid .product-card').forEach(card => {
      const name = card.querySelector('h2');
      const link = card.querySelector('a[href^="/products/"]');
      if (!name || !link) return;
      const variant = name.textContent.match(/[［[]([^］\]]+)[］\]]\s*$/);
      const slug = link.pathname.split('/').filter(Boolean).at(-1);
      if (variant) name.textContent = variant[1].trim();
      else name.textContent = name.textContent.trim().replace(/^TEAMSPIRIT(?:-JP)?\s+/i, '');
      if (!card.querySelector('.storefront-card-code')) name.after(create('p', 'storefront-card-code', slug.toUpperCase()));
    });
  }

  function enhanceInquiryGallery(gallery) {
    const images = [...gallery.querySelectorAll('img')];
    if (images.length < 2) return;
    const media = create('div', 'storefront-media');
    gallery.before(media);
    media.append(gallery);
    gallery.classList.add('storefront-swipe');
    gallery.id ||= 'storefront-product-images';
    gallery.tabIndex = 0;
    gallery.setAttribute('aria-label', '商品画像');
    const controls = create('div', 'storefront-image-controls');
    const previous = create('button', 'storefront-icon-button', '‹');
    const next = create('button', 'storefront-icon-button', '›');
    const count = create('span', 'storefront-image-count');
    previous.setAttribute('aria-label', '前の画像');
    next.setAttribute('aria-label', '次の画像');
    [previous, next].forEach(button => {
      button.type = 'button';
      button.setAttribute('aria-controls', gallery.id);
    });
    count.setAttribute('aria-live', 'polite');
    controls.append(previous, count, next);
    media.append(controls);

    const current = () => Math.round(gallery.scrollLeft / Math.max(1, gallery.clientWidth));
    function update() {
      const index = Math.min(images.length - 1, current());
      previous.disabled = index === 0;
      next.disabled = index === images.length - 1;
      count.textContent = (index + 1) + ' / ' + images.length;
    }
    function move(delta) {
      gallery.scrollTo({left: Math.max(0, current() + delta) * gallery.clientWidth, behavior: 'instant'});
    }
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    gallery.addEventListener('scroll', update, {passive: true});
    mobile.addEventListener('change', update, {signal});
    update();
  }

  function enhanceInquirySizeGuide(guide) {
    if (!guide) return;
    const tabs = [...guide.querySelectorAll('.size-tab-btn')];
    const panels = [...guide.querySelectorAll('.size-panel')];
    function select(tab) {
      tabs.forEach(button => {
        const active = button === tab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', String(active));
        button.tabIndex = active ? 0 : -1;
      });
      panels.forEach(panel => {
        const active = panel.id === tab.getAttribute('aria-controls');
        panel.classList.toggle('active', active);
        panel.style.display = active ? '' : 'none';
      });
    }
    tabs.forEach((button, index) => {
      button.id = button.dataset.tab + '-button';
      panels.find(panel => panel.id === button.dataset.tab)?.setAttribute('aria-labelledby', button.id);
      button.addEventListener('click', () => select(button));
      button.addEventListener('keydown', event => {
        const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!offset && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1)
          : tabs[(index + offset + tabs.length) % tabs.length];
        select(next);
        next.focus();
      });
    });
    guide.querySelectorAll('.size-guide-table-wrap').forEach(wrapper => {
      if (!wrapper.previousElementSibling) return;
      wrapper.tabIndex = 0;
      wrapper.setAttribute('role', 'region');
      wrapper.setAttribute('aria-label', wrapper.previousElementSibling.textContent.trim());
    });
    const selected = tabs.find(button => button.getAttribute('aria-selected') === 'true');
    if (selected) select(selected);
  }

  function enableProductSwipe() {
    const gallery = document.querySelector('.product-gallery-main');
    const thumbnails = [...document.querySelectorAll('.product-thumbnail')];
    if (!gallery || thumbnails.length < 2) return;
    let start;
    gallery.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive: true});
    gallery.addEventListener('touchend', event => {
      if (!start || event.touches.length) return;
      const touch = event.changedTouches[0];
      const distance = touch.clientX - start.clientX;
      const vertical = touch.clientY - start.clientY;
      start = null;
      if (!mobile.matches || Math.abs(distance) < 45 || Math.abs(vertical) >= Math.abs(distance)) return;
      const index = thumbnails.findIndex(button => button.classList.contains('active'));
      thumbnails[Math.max(0, Math.min(thumbnails.length - 1, index + (distance < 0 ? 1 : -1)))].click();
    }, {passive: true});
  }

  function enhanceProduct() {
    const detail = document.querySelector('main .catalog-detail, main .product-detail');
    const info = detail?.querySelector('.product-info');
    const heading = info?.querySelector('h1');
    if (!heading) return;
    const price = info.querySelector('.current-price, .product-price strong');
    const options = info.querySelector('.product-options h2');
    const channels = info.querySelector('.contact-order-actions, .catalog-order');
    if (!channels) return;

    const summary = create('div', 'storefront-product-summary');
    const summaryName = create('p', 'storefront-summary-title', heading.textContent.trim());
    const summaryPrice = create('p', 'storefront-summary-price');
    summary.setAttribute('aria-hidden', 'true');
    summary.append(summaryName, summaryPrice);
    detail.before(summary);

    const actions = create('div', 'storefront-early-actions');
    const bar = create('div', 'storefront-order-bar');
    const barPrice = create('span', 'storefront-bar-price');
    const pricing = price?.closest('.product-pricing, .product-price');
    if (pricing) heading.after(pricing);
    if (info.querySelector('.current-price')) enableProductSwipe();
    const gallery = detail.querySelector('.catalog-photos');
    if (gallery) enhanceInquiryGallery(gallery);
    if (gallery) enhanceInquirySizeGuide(detail.querySelector('#sizeGuideCard'));

    const jumps = create('div', 'field-jumps');
    const reviews = document.querySelector('.customer-reviews-container');
    if (reviews && !reviews.id) reviews.id = 'customer-voices';
    function jump(url, label) {
      const a = create('a', 'field-jump', label);
      a.href = url;
      jumps.append(a);
    }
    if (options?.id) jump('#' + options.id, 'オプションを選ぶ');
    if (document.getElementById('team-photos')) jump('#team-photos', '着用写真');
    else jump('/#works', '製作実績');
    jump(reviews ? '#' + reviews.id : '/#customer-voices', 'お客様の声');
    bar.append(barPrice);
    for (const [selector, name, label] of [
      ['a[href^="https://lin.ee/"]', 'line', 'LINEで相談'],
      ['a[href^="https://www.instagram.com/"]', 'ig', 'Instagramで相談']
    ]) {
      const source = channels.querySelector(selector);
      if (!source) continue;
      const link = create('a', 'storefront-action field-' + name, label);
      link.href = source.href;
      link.target = '_blank';
      link.rel = 'noopener';
      actions.append(link);
      bar.append(link.cloneNode(true));
    }
    // A short product description only needs one pair of contacts.
    if (options) {
      (pricing || info.querySelector('.catalog-quote-price') || heading).after(actions, jumps);
      const copy = create('button', 'field-copy', '商品・選択内容をコピー');
      copy.type = 'button';
      const status = create('span', 'field-copy-status');
      status.setAttribute('role', 'status');
      copy.addEventListener('click', async () => {
        const size = info.querySelector('.product-size.active')?.dataset.size;
        const quantity = info.querySelector('#productQuantity')?.value;
        const text = [
          'こちらの商品について相談したいです。',
          heading.textContent.trim(),
          info.querySelector('#selectedSetType')?.textContent.trim(),
          size && 'サイズ：' + size,
          quantity && '数量：' + quantity,
          location.origin + location.pathname
        ].filter(Boolean).join('\n');
        try {
          await navigator.clipboard.writeText(text);
          status.textContent = 'コピーしました。LINEまたはInstagramに貼り付けてください。';
        } catch {
          const fallback = create('textarea', 'field-message');
          fallback.setAttribute('aria-label', 'ご相談内容を選択してコピー');
          fallback.readOnly = true;
          fallback.value = text;
          status.replaceChildren(fallback);
          fallback.select();
        }
      });
      channels.before(copy, status);
    } else {
      channels.after(jumps);
    }
    detail.closest('main').before(bar);
    document.body.classList.add('storefront-with-order-bar');

    function updatePrice() {
      const value = price?.textContent.trim() || info.querySelector('.catalog-quote-price')?.textContent.trim() || '';
      summaryPrice.textContent = value;
      barPrice.textContent = price ? value : '';
    }
    updatePrice();
    if (price) {
      const observer = new MutationObserver(updatePrice);
      observer.observe(price, {childList:true, characterData:true, subtree:true});
      signal.addEventListener('abort', () => observer.disconnect(), {once:true});
    }
  }

  function enhanceRealPhotos() {
    const gallery = document.getElementById('team-photos');
    const dialog = gallery?.querySelector('.real-photo-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const image = dialog.querySelector('img');
    const photos = Array.from(gallery.querySelectorAll('.real-photo-card a'));
    if (!photos.length) return;
    const more = create('a', 'field-gallery-more', '製作実績をもっと見る ↗');
    more.href = '/#works';
    gallery.querySelector('.real-photos-grid').append(more);
    const counter = create('span', 'field-image-title');
    counter.setAttribute('aria-live', 'polite');
    const back = create('button', 'field-prev', '‹');
    const next = create('button', 'field-next', '›');
    back.type = next.type = 'button';
    back.setAttribute('aria-label', '前の写真');
    next.setAttribute('aria-label', '次の写真');
    dialog.querySelector('form').prepend(counter, back, next);
    let trigger, index;
    function show(i) {
      index = (i + photos.length) % photos.length;
      const photo = photos[index];
      image.alt = photo.querySelector('img').alt;
      image.src = photo.href;
      counter.textContent = (index + 1) + ' / ' + photos.length + '　' + (photo.parentNode.querySelector('p')?.textContent.trim() || image.alt);
    }
    back.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    dialog.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') show(index + 1);
      if (e.key === 'ArrowLeft') show(index - 1);
    });
    let x, y;
    image.addEventListener('touchstart', e => {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    }, {passive:true});
    image.addEventListener('touchend', e => {
      const dx = x - e.changedTouches[0].clientX;
      if (Math.abs(dx) > Math.max(45, Math.abs(y - e.changedTouches[0].clientY)*1.5)) show(index + Math.sign(dx));
    }, {passive:true});
    photos.forEach((link, i) => {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        trigger = link;
        show(i);
        dialog.showModal();
      });
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => trigger?.focus({preventScroll: true}));
  }

  enhanceHeader();
  simplifyCards();
  enhanceProduct();
  enhanceRealPhotos();
};
if (!document.currentScript?.hasAttribute('data-ts-load')) window.tsPageModules['storefront']();
