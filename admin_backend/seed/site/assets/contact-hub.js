(() => {
  "use strict";

  const LINE_URL = "https://lin.ee/qE1TJJ5";
  const INSTAGRAM_URL = "https://www.instagram.com/teamspirit_jp/";
  const REDIRECT_PATH = "/contact/redirect/";
  function redirectUrl(channel) {
    const url = new URL(REDIRECT_PATH, location.origin);
    url.searchParams.set("to", channel);
    url.searchParams.set("from", location.pathname);
    return url.href;
  }

  function channelForLink(anchor) {
    const raw = anchor.getAttribute("href") || "";
    if (!raw || raw.startsWith("#") || raw.startsWith("mailto:") || raw.startsWith("tel:")) return "";
    let url;
    try { url = new URL(raw, location.href); } catch (_) { return ""; }
    if (url.origin === location.origin && /^\/pages\/line(?:\/|$)/i.test(url.pathname)) return "line";
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "lin.ee" || host === "line.me" || host.endsWith(".line.me")) return "line";
    if (host === "instagram.com" || host.endsWith(".instagram.com")) return "instagram";
    return "";
  }

  function routeSocialLinks(root = document) {
    const anchors = [];
    if (root.nodeType === Node.ELEMENT_NODE && root.matches("a[href]")) anchors.push(root);
    if (root.querySelectorAll) anchors.push(...root.querySelectorAll("a[href]"));
    for (const anchor of anchors) {
      const channel = channelForLink(anchor);
      if (channel) anchor.href = redirectUrl(channel);
    }
  }

  function ensureStyles() {
    if (document.getElementById("tsContactHubStyles")) return;
    const style = document.createElement("style");
    style.id = "tsContactHubStyles";
    style.textContent = `
      .ts-contact-dock{position:fixed;right:max(6px,env(safe-area-inset-right));bottom:calc(123px + env(safe-area-inset-bottom));z-index:2147483002;font:14px/1.35 Arial,"Noto Sans JP",sans-serif}
      .ts-contact-launcher{display:flex;flex-direction:column;align-items:center;justify-content:center;width:44px;min-height:88px;gap:4px;padding:5px 3px;border:1px solid rgba(255,255,255,.6);border-radius:16px;background:rgba(19,38,35,.87);box-shadow:0 3px 10px rgba(0,0,0,.18);cursor:pointer;opacity:.3;transition:opacity .18s ease,box-shadow .18s ease}
      .ts-contact-launcher:hover,.ts-contact-launcher:focus-visible,.ts-contact-launcher[aria-expanded="true"]{opacity:1;box-shadow:0 5px 14px rgba(0,0,0,.24)}
      .ts-contact-logos{display:flex;flex-direction:column;align-items:center;gap:4px}
      .ts-contact-logos img{display:block;width:32px;height:32px;border:1px solid #fff;border-radius:50%;background:#fff;object-fit:cover;box-sizing:border-box}
      .ts-contact-plus,.ts-contact-label{display:none}
      .ts-contact-popover{position:absolute;right:calc(100% + 8px);bottom:0;display:grid;gap:7px;width:min(225px,calc(100vw - 76px));padding:9px;border:1px solid #dce4e2;border-radius:13px;background:#fff;box-shadow:0 12px 32px rgba(0,0,0,.2)}
      .ts-contact-popover[hidden]{display:none}
      .ts-contact-option{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 10px;border:1px solid #e4eae8;border-radius:10px;color:#16201f;background:#fff;text-decoration:none;font:700 13px/1.25 Arial,"Noto Sans JP",sans-serif}
      .ts-contact-option:hover{background:#f3f8f6;border-color:#b7d8d1}
      .ts-contact-option img{width:28px;height:28px;border-radius:9px;object-fit:contain}
      .ts-contact-launcher:focus-visible,.ts-contact-option:focus-visible{outline:3px solid #ffd24d;outline-offset:3px}
      html.ts-contact-hub-ready .floating-tools .floating-tool.line,html.ts-contact-hub-ready .floating-tools .floating-tool.instagram{display:none!important}
      html.ts-contact-options-open #tsSupportLauncher{opacity:0;pointer-events:none}
      html.ts-support-open #tsContactDock{display:none}
      @media(max-width:600px){.ts-contact-dock{right:max(6px,env(safe-area-inset-right));bottom:calc(125px + env(safe-area-inset-bottom))}.ts-contact-launcher{width:42px;min-height:86px}.ts-contact-logos img{width:31px;height:31px}}
      @media(prefers-reduced-motion:reduce){.ts-contact-launcher{transition:none}}
    `;
    document.head.appendChild(style);
  }

  function mountContactDock() {
    if (document.getElementById("tsContactDock")) return;
    ensureStyles();
    document.documentElement.classList.add("ts-contact-hub-ready");
    const line = redirectUrl("line");
    const instagram = redirectUrl("instagram");
    document.body.insertAdjacentHTML("beforeend", `
      <div class="ts-contact-dock" id="tsContactDock">
        <button class="ts-contact-launcher" id="tsContactLauncher" type="button" aria-label="LINEまたはInstagramで相談" aria-expanded="false" aria-controls="tsContactPopover">
          <span class="ts-contact-logos" aria-hidden="true"><img src="/assets/line-logo.svg" alt=""><span class="ts-contact-plus">+</span><img src="/assets/instagram-logo.svg" alt=""></span>
          <span class="ts-contact-label">LINE・Instagramで相談</span>
        </button>
        <nav class="ts-contact-popover" id="tsContactPopover" aria-label="お問い合わせ先" hidden>
          <a class="ts-contact-option" href="${line}"><img src="/assets/line-logo.svg" alt="" aria-hidden="true"><span>LINEで相談</span></a>
          <a class="ts-contact-option" href="${instagram}"><img src="/assets/instagram-logo.svg" alt="" aria-hidden="true"><span>Instagramで相談</span></a>
        </nav>
      </div>`);
    const dock = document.getElementById("tsContactDock");
    const launcher = document.getElementById("tsContactLauncher");
    const popover = document.getElementById("tsContactPopover");
    const setOpen = open => {
      popover.hidden = !open;
      launcher.setAttribute("aria-expanded", String(open));
      document.documentElement.classList.toggle("ts-contact-options-open", open);
    };
    launcher.addEventListener("click", () => setOpen(popover.hidden));
    document.addEventListener("pointerdown", event => { if (!dock.contains(event.target)) setOpen(false); }, true);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !popover.hidden) { setOpen(false); launcher.focus(); }
    });
  }

  function routeFloatingContact(provider) {
    const channel = provider === "instagram" ? "instagram" : "line";
    window.open(redirectUrl(channel), "_blank", "noopener");
  }

  window.openFloatingContact = routeFloatingContact;
  routeSocialLinks();
  if (document.documentElement) {
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) routeSocialLinks(node);
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountContactDock, { once: true });
  else mountContactDock();
})();

