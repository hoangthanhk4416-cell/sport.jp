// Keep the document, audio element, analytics and support widgets alive.
// The static HTML remains the source for both direct visits and internal links.
(() => {
  'use strict';
  if (window.tsBrowse || !window.fetch || !window.AbortController) return;

  const currentScript = document.currentScript;
  const optIn = currentScript.getAttribute('src');
  const path = url => url.pathname.replace(/\/index\.html$/, '/');
  const key = url => path(url) + url.search;
  const canVisit = url => url.origin === location.origin &&
    /^\/(?:(?:products|collections|blog|pages)\/[a-z0-9-]+\/|(?:blog|about|privacy|returns|shipping|tokushoho|contact)\/)?$/.test(path(url)) &&
    path(url) !== '/pages/line/';
  if (!canVisit(location)) return;

  const meta = 'meta[name="description"],meta[name="keywords"],meta[name="robots"],' +
    'meta[name^="twitter:"],meta[property^="og:"],meta[property^="product:"],' +
    'link[rel="canonical"],link[rel="alternate"],script[type="application/ld+json"]';
  const shell = 'script,noscript,style,iframe,#ts-season-audio,#ts-winter,#ts-ny-banner,#ts-music-toggle,' +
    '#tsSupportLauncher,#tsSupportPanel,#tsContactDock';
  const modules = ['storefront','order-flow','product-fabric-notice','order-tracking'];
  const libraries = ['order-config','uniform-size-chart','sport-catalog','field','home-products','home-store'];
  const loading = new Map();
  const positions = new Map();
  const progress = document.createElement('style');
  progress.textContent = `
    html.ts-navigating { cursor:progress }
    html.ts-navigating::before {
      content:"";position:fixed;z-index:2147483500;inset:0 0 auto;height:3px;pointer-events:none;
      background:#3296fa;transform-origin:left;animation:ts-load 4s .16s cubic-bezier(.08,.64,.16,.98) both
    }
    @keyframes ts-load { from{transform:scaleX(0)} to{transform:scaleX(.94)} }
    @media(prefers-reduced-motion:reduce){html.ts-navigating::before{animation:none}}
  `;
  document.head.append(progress);
  let active = new URL(location.href);
  let home = null, request = null;
  const visibleNodes = () => [...document.body.children].filter(el => !el.matches(shell));
  const pageStyles = doc => [...doc.head.querySelectorAll('link[rel="stylesheet"],style[data-ts-view]')]
    .filter(node => node.tagName === 'STYLE' || new URL(node.getAttribute('href'),location.href).origin === location.origin);
  let styles = pageStyles(document);
  const asset = name => '/assets/' + name + '.js';

  function load(name, src) {
    if (loading.has(name)) return loading.get(name);
    if (window.tsPageModules?.[name] ||
        [...document.scripts].some(s => s.src && new URL(s.src).pathname === asset(name))) {
      return Promise.resolve();
    }
    const promise = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.dataset.tsLoad = '';
      script.onload = resolve;
      script.onerror = reject;
      script.src = src;
      document.head.append(script);
    });
    loading.set(name,promise);
    return promise;
  }

  function describe(doc, url) {
    const view = {title:doc.title, body:doc.body.className, lang:doc.documentElement.lang,
      meta:[...doc.head.querySelectorAll(meta)], styles:pageStyles(doc),
      init:[], nodes:[], resources:new Map()};
    if (doc !== document) for (const link of view.styles) {
      if (link.tagName === 'LINK') link.href = new URL(link.getAttribute('href'),url).href;
    }
    for (const script of doc.querySelectorAll('script[src]')) {
      const src = new URL(script.getAttribute('src'),url);
      const name = [...libraries,...modules,'google-customer-reviews'].find(n => asset(n) === src.pathname);
      if (name && src.origin === location.origin) view.resources.set(name,src.href);
    }
    if (doc === document) {
      view.nodes = visibleNodes();
    } else {
      view.init = [...doc.body.querySelectorAll('script[data-ts-init]:not([src])')].map(s=>s.textContent);
      doc.body.querySelectorAll('script,noscript').forEach(s=>s.remove());
      view.nodes = [...doc.body.children];
    }
    return view;
  }

  async function getView(url, signal) {
    if (path(url) === '/' && home) return home;
    const response = await fetch(url, {signal,mode:'same-origin',headers:{Accept:'text/html'}});
    if (!response.ok || response.redirected || !response.headers.get('Content-Type')?.includes('text/html')) {
      throw new Error('Use normal navigation');
    }
    const doc = new DOMParser().parseFromString(await response.text(),'text/html');
    if (!doc.head.querySelector('script[src="'+optIn+'"]') || !doc.title || !doc.body.children.length) {
      throw new Error('Different storefront version');
    }
    return describe(doc,url);
  }

  // Prepare styles in source order while the previous view is still visible.
  async function prepare(view, signal, staged) {
    const waiting = [];
    for (const [name,src] of view.resources) {
      if (name !== 'google-customer-reviews') waiting.push(load(name,src));
    }
    const same = styles.length === view.styles.length && styles.every((node,i) =>
      node.tagName === 'LINK' && node.href === view.styles[i].href);
    if (!same) for (const source of view.styles) {
      const node = document.importNode(source,true);
      node.media = 'not all';
      if (node.tagName === 'LINK') waiting.push(new Promise((resolve,reject)=>{
        node.onload = resolve;
        node.onerror = reject;
      }));
      staged.push(node);
      document.head.insertBefore(node,styles[0] || null);
    }
    await Promise.race([
      Promise.all(waiting),
      new Promise(resolve => signal.addEventListener('abort',resolve,{once:true}))
    ]);
    return !signal.aborted;
  }

  function display(view, staged, url) {
    document.dispatchEvent(new Event('ts:leave'));
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    if (path(active) === '/') {
      document.querySelector('.mobile-menu-button[aria-expanded="true"]')?.click();
      document.querySelector('.storefront-search-toggle[aria-expanded="true"]')?.click();
      window.closeContactChoice?.();
      home = describe(document,active);
      home.styles = styles;
      home.resources.clear();
    }
    if (staged.length) {
      for (const node of styles) node.remove();
      styles = staged.splice(0);
      for (const node of styles) {
        node.onload = node.onerror = null;
        node.removeAttribute('media');
      }
    }
    for (const node of visibleNodes()) node.remove();
    for (const node of document.head.querySelectorAll(meta)) node.remove();
    for (const node of view.meta) document.head.append(document.importNode(node,true));
    document.title = view.title;
    document.documentElement.lang = view.lang || 'ja';
    document.body.className = view.body;
    document.body.prepend(...view.nodes);
    active = url;

    // Only the explicitly marked initializers in our own storefront may run.
    for (const code of view.init) {
      const script = document.createElement('script');
      script.textContent = '(() => {\n' + code + '\n})();';
      document.body.append(script);
      script.remove();
    }
    for (const name of modules) {
      if (view.resources.has(name)) window.tsPageModules[name]();
    }
    const reviews = view.resources.get('google-customer-reviews');
    if (reviews) load('google-customer-reviews',reviews).catch(()=>{});
    document.dispatchEvent(new Event('ts:mounted',{bubbles:true}));
    window.positionTeamspiritSupport?.();
  }

  function position(url, back) {
    if (back && positions.has(url.href)) {
      window.scrollTo({top:positions.get(url.href),behavior:'instant'});
      return;
    }
    let id = url.hash.slice(1);
    try { id = decodeURIComponent(id); } catch { /* Literal id. */ }
    const target = id && document.getElementById(id);
    if (target) {
      const details = target.closest('details');
      if (details) details.open = true;
      target.scrollIntoView({block:'start',behavior:'instant'});
    } else window.scrollTo({top:0,behavior:'instant'});
    if (path(url) === '/' && url.searchParams.get('search') === '1') {
      const search = document.querySelector('.head .storefront-search-toggle');
      if (search?.getAttribute('aria-expanded') !== 'true' && matchMedia('(max-width:900px)').matches) search?.click();
      document.querySelector('.head input[type=search]')?.focus({preventScroll:true});
    }
  }

  async function visit(url, back = false) {
    request?.abort();
    const tx = new AbortController();
    request = tx;
    const staged = [];
    const timer = setTimeout(()=>tx.abort(),12000);
    document.documentElement.classList.add('ts-navigating');
    try {
      const view = await getView(url,tx.signal);
      if (tx.signal.aborted || !await prepare(view,tx.signal,staged)) return;
      if (positions.size >= 100) positions.delete(positions.keys().next().value);
      positions.set(back ? active.href : location.href,window.scrollY);
      if (!back) history.pushState(null,'',url.href);
      display(view,staged,url);
      position(url,back);
      if (!back && document.activeElement === document.body) {
        const main = document.querySelector('main');
        if (main) {
          if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
          main.focus({preventScroll:true});
        }
      }
    } catch {
      if (request === tx && !tx.signal.aborted) {
        if (location.href === url.href) location.reload();
        else location.assign(url.href);
      }
    } finally {
      clearTimeout(timer);
      staged.forEach(node=>node.remove());
      if (request === tx) {
        if (tx.signal.aborted) location.assign(url.href);
        request = null;
        document.documentElement.classList.remove('ts-navigating');
      }
    }
  }

  function cancel() {
    request?.abort();
    request = null;
    document.documentElement.classList.remove('ts-navigating');
  }
  function follow(url) {
    if (key(url) !== key(location)) visit(url);
    else {
      cancel();
      if (url.hash !== location.hash) history.pushState(null,'',url.href);
      active = url;
      position(url,false);
    }
  }
  window.tsBrowse = href => {
    const url = new URL(href,location.href);
    if (canVisit(url)) follow(url);
    else location.assign(url.href);
  };
  window.addEventListener('click', event=>{
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') || link.relList.contains('external') ||
        (link.target && link.target !== '_self')) return;
    const url = new URL(link.href,location.href);
    if (!canVisit(url)) return;
    if (key(url) === key(location) && (url.hash || link.getAttribute('href').startsWith('#'))) {
      cancel();
      return;
    }
    event.preventDefault();
    follow(url);
  });
  window.addEventListener('popstate',()=>{
    const url = new URL(location.href);
    if (key(url) !== key(active)) visit(url,true);
    else {
      cancel();
      active = url;
    }
  });
})();
