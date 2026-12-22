// Listeners stay on the homepage instance so navigating back never stacks handlers.
window.mountField = function mountField(root) {
  const hero = root.querySelector('.field-hero');
  const proof = root.querySelector('.field-proof');
  if (!hero || !proof || hero.dataset.ready) return;
  hero.dataset.ready = 'true';
  const images = Array.from(hero.querySelectorAll('.field-images img'));
  const count = hero.querySelector('.field-count b');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  function slide(step) {
    current = (current + step + images.length) % images.length;
    const next = images[current];
    if (!next.src) next.src = next.dataset.src;
    function show() {
      if (next !== images[current]) return;
      for (const img of images) {
        img.classList.toggle('is-current', img === next);
        img.setAttribute('aria-hidden', String(img !== next));
      }
      count.textContent = String(current + 1).padStart(2, '0');
    }
    if (next.complete && next.naturalWidth) show();
    else next.onload = show;
  }
  function swipe(element, move) {
    let x, y;
    element.addEventListener('touchstart', e => {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    }, {passive:true});
    element.addEventListener('touchend', e => {
      const dx = x - e.changedTouches[0].clientX;
      const dy = y - e.changedTouches[0].clientY;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy)*1.5)) move(Math.sign(dx));
    }, {passive:true});
  }
  const buttons = (target, move) => target.querySelectorAll('[data-step]').forEach(btn =>
    btn.addEventListener('click', () => move(Number(btn.dataset.step))));
  buttons(hero, slide);
  swipe(hero, slide);
  const tabs = proof.querySelectorAll('[aria-controls]');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    for (const other of tabs) {
      const active = other === tab;
      other.setAttribute('aria-pressed', String(active));
      proof.querySelector('#' + other.getAttribute('aria-controls')).hidden = !active;
    }
  }));
  for (const band of proof.querySelectorAll('.field-band')) {
    buttons(band, direction => {
      const rail = band.querySelector('.field-reel:not([hidden])');
      const end = rail.scrollWidth - rail.clientWidth;
      const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
      const visible = Math.max(1, Math.round(rail.clientWidth / step));
      let left = (Math.round(rail.scrollLeft / step) + direction * visible) * step;
      if (direction === 1 && rail.scrollLeft >= end - 2) left = 0;
      if (direction === -1 && rail.scrollLeft <= 2) left = end;
      rail.scrollTo({left, behavior:reduce.matches ? 'instant' : 'smooth'});
    });
  }
  const dialog = proof.querySelector('dialog');
  if (!dialog.showModal) return;
  const main = dialog.querySelector('img');
  const caption = dialog.querySelector('[aria-live]');
  let items, index, origin;
  function view(step) {
    index = (index + step + items.length) % items.length;
    const item = items[index];
    const image = item.querySelector('img');
    main.alt = image.alt;
    main.src = item.href;
    caption.textContent = (index+1) + ' / ' + items.length + '　' + item.textContent;
  }
  for (const item of proof.querySelectorAll('.field-shot')) {
    item.addEventListener('click', e => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      origin = item;
      items = Array.from(item.parentNode.children);
      index = items.indexOf(item);
      view(0);
      dialog.showModal();
    });
  }
  buttons(dialog, view);
  swipe(dialog, view);
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') view(1);
    if (e.key === 'ArrowLeft') view(-1);
  });
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('.field-close')) dialog.close();
  });
  dialog.addEventListener('close', () => origin.focus({preventScroll:true}));
};
