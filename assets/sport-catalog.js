window.mountSportCatalog = function (root, productsFor, renderCard) {
  const tabs = [...root.querySelectorAll("[data-sport-category]")];
  const title = root.querySelector("[data-sport-title]");
  const rail = root.querySelector("[data-sport-products]");
  const strip = root.querySelector("[data-sport-strip]");
  const empty = root.querySelector("[data-sport-empty]");
  const controls = root.querySelector("[data-sport-controls]");
  const prev = controls.querySelector("[data-sport-prev]");
  const next = controls.querySelector("[data-sport-next]");
  const count = controls.querySelector("[data-sport-count]");
  const toggle = root.querySelector("[data-sport-auto]");
  const mobile = matchMedia("(max-width: 700px)");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const inventory = tabs.map(tab => productsFor(tab.dataset.sportCategory));
  const mobileBatch = 6;
  let current = 0;
  let page = 0;
  let loaded = 0;
  let auto = !reducedMotion.matches;
  let visible = false;
  let timer;

  function updateControls() {
    const total = inventory[current].length;
    if (mobile.matches) {
      controls.hidden = total <= 1;
      const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 3;
      prev.disabled = rail.scrollLeft < 3;
      next.disabled = atEnd && loaded >= total;
      count.textContent = "";
    } else {
      const pages = Math.ceil(total / 10);
      controls.hidden = pages <= 1;
      prev.disabled = page === 0;
      next.disabled = page + 1 >= pages;
      count.textContent = pages > 1 ? (page + 1) + " / " + pages : "";
    }
  }

  function appendMobileProducts() {
    const batch = inventory[current].slice(loaded, loaded + mobileBatch);
    rail.insertAdjacentHTML("beforeend", batch.map(renderCard).join(""));
    loaded += batch.length;
  }

  function showProducts() {
    const products = inventory[current];
    rail.replaceChildren();
    rail.scrollLeft = 0;
    loaded = 0;
    rail.hidden = products.length === 0;
    empty.hidden = products.length > 0;
    if (mobile.matches) {
      appendMobileProducts();
    } else {
      rail.innerHTML = products.slice(page * 10, (page + 1) * 10).map(renderCard).join("");
    }
    updateControls();
  }

  function schedule() {
    clearTimeout(timer);
    if (!auto || !visible || document.hidden || !root.isConnected) return;
    const focused = root.contains(document.activeElement) && document.activeElement !== toggle;
    if (focused || (!mobile.matches && rail.matches(":hover"))) return;
    timer = setTimeout(() => {
      for (let step = 1; step < tabs.length; step++) {
        const index = (current + step) % tabs.length;
        if (inventory[index].some(product => product.image)) {
          select(index);
          break;
        }
      }
    }, 6500);
  }

  function setAuto(enabled) {
    auto = enabled;
    toggle.textContent = auto ? "自動切替を停止" : "自動切替を開始";
    schedule();
  }

  function select(index, fromUser = false) {
    if (fromUser) setAuto(false);
    current = index;
    page = 0;
    tabs.forEach((tab, i) => {
      if (i === index) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    });
    const active = tabs[index];
    title.textContent = active.lastElementChild.textContent;
    const left = active.offsetLeft - strip.scrollLeft;
    if (left < 0 || left + active.offsetWidth > strip.clientWidth) {
      strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
    }
    showProducts();
    schedule();
  }

  tabs.forEach((tab, index) => tab.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(index, true);
  }));

  rail.addEventListener("scroll", () => {
    if (!mobile.matches || rail.hidden) return;
    if (rail.scrollLeft + 2 * rail.clientWidth >= rail.scrollWidth && loaded < inventory[current].length) {
      appendMobileProducts();
    }
    updateControls();
  }, { passive: true });

  function move(direction) {
    setAuto(false);
    if (mobile.matches) {
      if (direction > 0 && loaded < inventory[current].length &&
          rail.scrollLeft + 2 * rail.clientWidth >= rail.scrollWidth) appendMobileProducts();
      const firstCard = rail.firstElementChild;
      rail.scrollBy({
        left: direction * ((firstCard?.offsetWidth || rail.clientWidth) + 10),
        behavior: reducedMotion.matches ? "instant" : "smooth",
      });
    } else {
      page += direction;
      showProducts();
    }
  }

  prev.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  toggle.addEventListener("click", () => setAuto(!auto));
  strip.addEventListener("pointerdown", () => {
    if (mobile.matches) setAuto(false);
  });
  rail.addEventListener("pointerdown", () => setAuto(false));
  rail.addEventListener("pointerenter", schedule);
  rail.addEventListener("pointerleave", schedule);
  root.addEventListener("focusin", schedule);
  root.addEventListener("focusout", () => setTimeout(schedule, 0));
  rail.addEventListener("click", event => {
    const placeholder = event.target.closest("[data-sport-unavailable]");
    if (!placeholder) return;
    const message = placeholder.parentElement.querySelector("[data-sport-updating]");
    message.hidden = !message.hidden;
    placeholder.setAttribute("aria-expanded", String(!message.hidden));
  });

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(root);
  const fit = () => {
    page = 0;
    showProducts();
  };
  const motionChange = () => {
    if (reducedMotion.matches) setAuto(false);
  };
  mobile.addEventListener("change", fit);
  reducedMotion.addEventListener("change", motionChange);
  document.addEventListener("visibilitychange", schedule);
  select(0);
  setAuto(auto);

  return {
    select(slug) {
      const index = tabs.findIndex(tab => tab.dataset.sportCategory === slug);
      if (index < 0) return false;
      select(index, true);
      root.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
      tabs[index].focus({ preventScroll: true });
      return true;
    },
    destroy() {
      observer.disconnect();
      clearTimeout(timer);
      mobile.removeEventListener("change", fit);
      reducedMotion.removeEventListener("change", motionChange);
      document.removeEventListener("visibilitychange", schedule);
    },
  };
};
