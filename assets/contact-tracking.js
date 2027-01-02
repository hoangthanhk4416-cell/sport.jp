(() => {
  "use strict";
  if (window.TSContactTracking) return;

  const adsId = "AW-18626687359";
  const analyticsId = "G-DNZW7L3MGX";
  const lastClick = new Map();

  function channelFor(href) {
    let url;
    try { url = new URL(href, location.href); } catch { return ""; }
    if (url.origin === "https://lin.ee" && /^\/qE1TJJ5\/?$/.test(url.pathname)) return "line";
    if ((url.origin === "https://www.instagram.com" || url.origin === "https://instagram.com") &&
        /^\/teamspirit_jp\/?$/i.test(url.pathname)) return "instagram";
    return "";
  }

  // Keep navigation native, even with tracking blocked or the Google tag still loading.
  function track(event, href) {
    if (!event?.isTrusted || event.defaultPrevented || typeof window.gtag !== "function") return;
    const channel = channelFor(href);
    if (!channel) return;
    const now = performance.now();
    if (lastClick.has(channel) && now - lastClick.get(channel) < 1000) return;
    lastClick.set(channel, now);

    try {
      window.gtag("event", "conversion", {
        send_to: adsId + "/Ks5aCMCi-8kdEP_i8rFF",
        value: 1.0, currency: "VND"
      });
      window.gtag("event", "contact_click", {
        send_to: analyticsId,
        contact_method: channel,
        source_page: location.pathname.slice(0, 200),
        transport_type: "beacon"
      });
    } catch {
      // A blocked analytics library must not interrupt the contact buttons.
    }
  }

  function trackLink(event) {
    if (event.button !== (event.type === "auxclick" ? 1 : 0)) return;
    // The campaign banner uses a shadow root. At document level its host is the target.
    const origin = event.composedPath?.()[0] || event.target;
    const link = origin.closest?.("a[href]");
    if (link && !link.hasAttribute("download")) track(event, link.href);
  }

  window.TSContactTracking = { track };
  document.addEventListener("click", trackLink);
  document.addEventListener("auxclick", trackLink);

  // Configure Ads on the source page so ad attribution is ready before the click.
  if (typeof window.gtag === "function") {
    window.gtag("config", adsId, { send_page_view: false });
    if (!document.querySelector('script[src*="gtag/js?id=' + analyticsId + '"]')) {
      window.gtag("config", analyticsId, { send_page_view: false });
    }
  }
})();
