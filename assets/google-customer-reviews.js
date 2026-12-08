(() => {
  "use strict";

  const config = window.TEAMSPIRIT_ORDER_CONFIG || {};
  const merchantId = Number(config.merchantId) || 5858640562;
  const widgetId = "merchantWidgetScript";

  function startStoreWidget() {
    if (window.merchantwidget && typeof window.merchantwidget.start === "function") {
      window.merchantwidget.start({merchant_id: merchantId, position: "RIGHT_BOTTOM"});
    }
  }

  function loadStoreWidget() {
    const existing = document.getElementById(widgetId);
    if (existing) {
      existing.addEventListener("load", startStoreWidget, {once: true});
      return;
    }
    const script = document.createElement("script");
    script.id = widgetId;
    script.src = "https://www.gstatic.com/shopping/merchant/merchantwidget.js";
    script.defer = true;
    script.addEventListener("load", startStoreWidget, {once: true});
    document.head.appendChild(script);
  }

  function renderPendingOptIn() {
    const order = window.__TEAMSPIRIT_GCR_PENDING_ORDER;
    if (!order || !window.gapi) return;
    window.gapi.load("surveyoptin", function () {
      const pending = window.__TEAMSPIRIT_GCR_PENDING_ORDER;
      if (!pending || !window.gapi.surveyoptin) return;
      window.gapi.surveyoptin.render(pending);
      window.__TEAMSPIRIT_GCR_PENDING_ORDER = null;
    });
  }

  window.teamspiritGoogleReviewOptIn = function (order) {
    if (!order || !order.orderId || !order.email) return;
    const days = Math.max(1, Number(order.estimatedDeliveryDays) || 24);
    const deliveryDate = new Date();
    deliveryDate.setDate(deliveryDate.getDate() + days);
    const date = `${deliveryDate.getFullYear()}-${String(deliveryDate.getMonth() + 1).padStart(2, "0")}-${String(deliveryDate.getDate()).padStart(2, "0")}`;
    window.__TEAMSPIRIT_GCR_PENDING_ORDER = {
      merchant_id: Number(config.merchantId) || 5858640562,
      order_id: String(order.orderId),
      email: String(order.email).trim(),
      delivery_country: String(order.deliveryCountry || config.deliveryCountry || "JP").toUpperCase(),
      estimated_delivery_date: date
    };

    window.renderOptIn = renderPendingOptIn;
    if (window.gapi) {
      renderPendingOptIn();
      return;
    }
    let script = document.getElementById("tsGoogleCustomerReviewsOptInScript");
    if (!script) {
      script = document.createElement("script");
      script.id = "tsGoogleCustomerReviewsOptInScript";
      script.src = "https://apis.google.com/js/platform.js?onload=renderOptIn";
      script.async = true;
      script.defer = true;
      script.addEventListener("error", function () {
        window.__TEAMSPIRIT_GCR_PENDING_ORDER = null;
      }, {once: true});
      document.head.appendChild(script);
    }
  };

  if (document.head) loadStoreWidget();
})();