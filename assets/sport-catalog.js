window.mountSportCatalog = function (root, productsFor, renderCard, scrollToSection = el => el.scrollIntoView({block:'start'})) {
  const tabs = [...root.querySelectorAll('[data-sport-category]')];
  const title = root.querySelector('[data-sport-title]');
  const collection = root.querySelector('[data-sport-collection]');
  const rail = root.querySelector('[data-sport-products]');
  const empty = root.querySelector('[data-sport-empty]');
  const controls = root.querySelector('[data-sport-controls]');
  const prev = controls.querySelector('[data-sport-prev]');
  const next = controls.querySelector('[data-sport-next]');
  const count = controls.querySelector('[data-sport-count]');
  const mobile = matchMedia('(max-width: 900px)');
  const inventory = tabs.map(tab => productsFor(tab.dataset.sportCategory));
  const storageKey = 'teamspirit-sport-category';
  let current = 0;
  let page = 0;
  title.tabIndex = -1;

  function renderPage(direction = 0) {
    const products = inventory[current];
    const pageSize = mobile.matches ? 6 : 8;
    const pages = Math.ceil(products.length / pageSize);
    page = Math.max(0, Math.min(page, pages - 1));
    rail.innerHTML = products.slice(page * pageSize, (page + 1) * pageSize).map(renderCard).join('');
    rail.hidden = products.length === 0;
    if (typeof direction === 'number' && direction && rail.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      rail.animate([{opacity:.48,transform:'translateX(' + Math.sign(direction)*12 + 'px) scale(.985)'},
        {opacity:1,transform:'none'}], {duration:270,easing:'ease-out'});
    }
    empty.hidden = products.length > 0;
    controls.hidden = pages <= 1;
    prev.disabled = page === 0;
    next.disabled = page + 1 >= pages;
    count.textContent = pages > 1 ? `${page + 1} / ${pages}` : '';
  }

  function select(index, remember = true) {
    const direction = index - current;
    current = index;
    page = 0;
    const active = tabs[index];
    tabs.forEach(tab => {
      if (tab === active) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });
    title.textContent = active.lastElementChild.textContent;
    collection.href = active.href;
    if (remember) {
      try { sessionStorage.setItem(storageKey, active.dataset.sportCategory); } catch {}
    }
    renderPage(remember ? direction : 0);
  }

  tabs.forEach((tab, index) => tab.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(index);
  }));

  function turnPage(direction) {
    page += direction;
    renderPage(direction);
    title.focus({preventScroll: true});
    scrollToSection(title);
  }

  prev.addEventListener('click', () => turnPage(-1));
  next.addEventListener('click', () => turnPage(1));
  rail.addEventListener('click', event => {
    const button = event.target.closest('[data-sport-unavailable]');
    if (!button) return;
    const message = button.parentElement.querySelector('[data-sport-updating]');
    message.hidden = !message.hidden;
    button.setAttribute('aria-expanded', String(!message.hidden));
  });

  let savedCategory;
  try { savedCategory = sessionStorage.getItem(storageKey); } catch {}
  select(Math.max(0, tabs.findIndex(tab => tab.dataset.sportCategory === savedCategory)), false);
  mobile.addEventListener('change', renderPage);

  return {
    select(slug) {
      const index = tabs.findIndex(tab => tab.dataset.sportCategory === slug);
      if (index < 0) return false;
      select(index);
      scrollToSection(root);
      tabs[index].focus({preventScroll: true});
      return true;
    },
    destroy() {
      mobile.removeEventListener('change', renderPage);
    }
  };
};
