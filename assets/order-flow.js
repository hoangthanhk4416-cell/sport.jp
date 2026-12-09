(() => {
 "use strict";

 const config = window.TEAMSPIRIT_ORDER_CONFIG || {};
 const sizes = ["S","M","L","XL","2XL","3XL","4XL","キッズ 120","キッズ 130","キッズ 140","キッズ 150","キッズ 160"];
 const colors = [
 { label: "既存デザインのまま", value: "Giữ nguyên thiết kế" },
 { label: "カラー変更を希望", value: "Màu sắc tùy chỉnh" },
 ];
 const contacts = ["LINE","Instagram","お電話（TEL）"];
 let selectedProduct = null;
 let cartOrderItems = [];
 let orderMode = "single";
 let currentStep = 1;

 const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[char]));
 const normalizeSize = value => {
 const text = String(value || "").trim().replace(/\b(lít|lit|liters?|litres?)\b/gi, "L");
 const match = text.match(/^(\d+)\s*\(?\s*(XS|S|M|L|XL|2XL|3XL|4XL)\s*\)?$/i);
 return match ? `${match[1]} (${match[2].toUpperCase()})` : text;
 };
 const numericPrice = value => {
 const digits = String(value || "").replace(/[^\d]/g, "");
 return digits ? Number(digits) : 0;
 };
 const productIdFromUrl = url => {
 const match = String(url || "").match(/\/products\/([^/?#]+)/);
 return match ? match[1] : "";
 };
 const currentProduct = () => {
 const title = document.querySelector(".product-info h1");
 if (!title) return null;
 const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href;
 const productInfo = title.closest(".product-info");
 const quoteSku = productInfo.dataset.orderQuote;
 const selectedSet = productInfo.querySelector(".set-option-btn.active");
 const selectedSize = document.querySelector(".product-size.active")?.dataset.size || "";
 return {
 id: productIdFromUrl(canonical) || location.pathname.split("/").filter(Boolean).pop(),
 name: title.textContent.trim(),
 quoteSku,
 quoteLabel: productInfo.dataset.orderQuoteLabel,
 quoteUrl: quoteSku ? productInfo.querySelector(".catalog-line-quote")?.href : "",
 price: productInfo.querySelector(".current-price, .catalog-quote-price")?.textContent.trim() || "",
 unitPrice: Number(selectedSet?.dataset.priceNum) || numericPrice(document.querySelector(".product-info .current-price")?.textContent || ""),
 size: selectedSize,
 quantity: Math.max(1, Number(document.getElementById("productQuantity")?.value) || 1),
 image: document.querySelector("#productMainImage,.product-gallery-main img,.catalog-photos img")?.src || "",
 url: canonical,
 };
 };
 const productFromCard = card => {
 const link = card.querySelector('a[href*="/products/"]');
 const inlineOpen = card.querySelector("[onclick*='openProduct']")?.getAttribute("onclick") || "";
 const id = productIdFromUrl(link?.href) || inlineOpen.match(/openProduct\(['"]([^'"]+)/)?.[1] || "";
 const catalogProduct = window.SITE_DATA?.products?.find(product => product.id === id);
 return {
 id,
 name: catalogProduct?.name || card.querySelector(".name,h2")?.textContent.trim() || id,
 price: catalogProduct?.price || card.querySelector(".price,.current-price")?.textContent.trim() || "",
 orderByInquiry: Boolean(catalogProduct?.orderByInquiry),
 image: catalogProduct?.image || card.querySelector("img")?.src || "",
 url: link?.href || `${location.origin}/products/${id}/`,
 };
 };

 function ensureModal() {
 if (document.getElementById("tsOrderModal")) return;
 document.body.insertAdjacentHTML("beforeend", `
 <div class="ts-order-modal" id="tsOrderModal" hidden>
 <section class="ts-order-dialog" role="dialog" aria-modal="true" aria-labelledby="tsOrderTitle">
 <header class="ts-order-head">
 <h2 id="tsOrderTitle">TEAMSPIRIT-jpで注文</h2>
 <button class="ts-order-close" type="button" aria-label="閉じる">×</button>
 </header>
 <div class="ts-order-body" id="tsOrderBody"></div>
 <footer class="ts-order-actions" id="tsOrderActions"></footer>
 </section>
 </div>`);
 const modal = document.getElementById("tsOrderModal");
 modal.querySelector(".ts-order-close").addEventListener("click", closeModal);
 modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
 document.addEventListener("keydown", event => {
 if (event.key === "Escape" && !modal.hidden) closeModal();
 });
 }

 function progress(step) {
 return `<div class="ts-order-progress"><span class="${step === 1 ? "active" : ""}">1. 商品 </span><span class="${step === 2 ? "active" : ""}">2. ${selectedProduct?.quoteSku ? "LINEでお見積もり" : "配送情報"}</span></div>`;
 }

 function renderStepOne() {
 if (orderMode === "cart") {
 renderCartStepOne();
 return;
 }
 currentStep = 1;
 const body = document.getElementById("tsOrderBody");
 const pageSizes = [...document.querySelectorAll(".product-size")].map(button => button.dataset.size).filter(Boolean);
 const availableSizes = pageSizes.length ? [...new Set(pageSizes)] : sizes;
 const existingSize = normalizeSize(selectedProduct?.size || document.querySelector(".product-size.active")?.dataset.size || "");
 body.innerHTML = `${progress(1)}
 <div class="ts-order-product">
 <img src="${escapeHtml(selectedProduct.image)}" alt="">
 <div><strong>${escapeHtml(selectedProduct.name)}</strong><span>${escapeHtml(selectedProduct.price || "価格はお問い合わせください")}</span></div>
 </div>
 <div class="ts-order-grid">
 <div class="ts-order-field"><label for="tsSize">サイズ *</label><select id="tsSize" translate="no" required><option value="">サイズを選択</option>${availableSizes.map(size => `<option value="${escapeHtml(size)}" translate="no" ${normalizeSize(size) === existingSize ? "selected" : ""}>${escapeHtml(size)}</option>`).join("")}</select></div>
 <div class="ts-order-field"><label for="tsColor">カラー *</label><select id="tsColor" required><option value="">カラーを選択</option>${colors.map(color => `<option value="${escapeHtml(color.value)}" ${selectedProduct?.color === color.value ? "selected" : ""}>${escapeHtml(color.label)}</option>`).join("")}</select></div>
 <div class="ts-order-field"><label for="tsQuantity">数量 *</label><input id="tsQuantity" type="number" min="1" max="999" value="${escapeHtml(selectedProduct?.quantity || 1)}" inputmode="numeric" required></div>
 <div class="ts-order-field"><label for="tsJerseyNumber">背番号</label><input id="tsJerseyNumber" maxlength="3" placeholder="例：10" value="${escapeHtml(selectedProduct?.jerseyNumber || "")}"></div>
 <div class="ts-order-field"><label for="tsPrintName">マーキング名</label><input id="tsPrintName" maxlength="30" placeholder="名前または文字を入力" value="${escapeHtml(selectedProduct?.printName || "")}"></div>
 <div class="ts-order-field full"><label for="tsDesignRequest">制作に関するご要望</label><textarea id="tsDesignRequest" maxlength="1000" placeholder="希望する 変更 入力 Instagram LINE 相談 こと あります.">${escapeHtml(selectedProduct?.designRequest || "")}</textarea></div>
 </div>
 <p class="ts-order-note">制作前にTEAMSPIRIT-jpの担当者がデザインと制作日程を確認します。</p>
 <p class="ts-order-status" id="tsOrderStatus" role="status" aria-live="polite"></p>`;
 document.getElementById("tsOrderActions").innerHTML = `<button class="ts-order-secondary" type="button" data-action="cancel">キャンセル</button><button class="ts-order-primary" type="button" data-action="continue">${selectedProduct?.quoteSku ? "見積もり内容を確認" : "注文手続きへ"}</button>`;
 bindActions();
 }

 function collectStepOne() {
 if (orderMode === "cart") return collectCartStepOne();
 const size = normalizeSize(document.getElementById("tsSize").value);
 const colorSelect = document.getElementById("tsColor");
 const color = colorSelect.value;
 const colorLabel = colorSelect.selectedOptions[0]?.textContent || color;
 const quantityInput = document.getElementById("tsQuantity");
 const quantity = selectedProduct?.quoteSku
 ? (quantityInput.validity.valid ? quantityInput.valueAsNumber : 0)
 : Math.max(1, Math.min(999, Number(quantityInput.value) || 0));
 if (!size || !color || !quantity) {
 document.getElementById("tsOrderStatus").textContent = "サイズ、カラー、数量を選択してください。";
 return false;
 }
 selectedProduct = {
 ...selectedProduct,
 size,
 color,
 colorLabel,
 quantity,
 printName: document.getElementById("tsPrintName").value.trim(),
 jerseyNumber: document.getElementById("tsJerseyNumber").value.trim(),
 designRequest: document.getElementById("tsDesignRequest").value.trim(),
 unitPrice: Number(selectedProduct.unitPrice) || numericPrice(selectedProduct.price),
 };
 return true;
 }

 function renderCartStepOne() {
 currentStep = 1;
 const body = document.getElementById("tsOrderBody");
 body.innerHTML = `${progress(1)}
 <div class="ts-cart-order-list">
 ${cartOrderItems.map((item, index) => `
 <article class="ts-cart-order-item">
 <div class="ts-order-product">
 <img src="${escapeHtml(item.image)}" alt="">
 <div><strong>${escapeHtml(item.name)}</strong><span><span translate="no">${escapeHtml(normalizeSize(item.size))}</span> · ${escapeHtml(item.quantity)}</span></div>
 </div>
 <div class="ts-order-field">
 <label for="tsCartColor${index}">カラー *</label>
 <select id="tsCartColor${index}" data-cart-color="${index}" required>
 <option value="">カラーを選択</option>
 ${colors.map(color => `<option value="${escapeHtml(color.value)}">${escapeHtml(color.label)}</option>`).join("")}
 </select>
 </div>
 </article>`).join("")}
 </div>
 <div class="ts-order-grid">
 <div class="ts-order-field"><label for="tsJerseyNumber">背番号</label><input id="tsJerseyNumber" maxlength="3" placeholder="例：10"></div>
 <div class="ts-order-field"><label for="tsPrintName">マーキング名</label><input id="tsPrintName" maxlength="30" placeholder="名前または文字を入力"></div>
 <div class="ts-order-field full"><label for="tsDesignRequest">制作に関するご要望</label><textarea id="tsDesignRequest" maxlength="1000" placeholder="希望する 変更 入力 Instagram LINE 相談 こと あります."></textarea></div>
 </div>
 <p class="ts-order-note">各商品のカラーを選択してください。 制作前にTEAMSPIRIT-jpの担当者がデザインと制作日程を確認します。</p>
 <p class="ts-order-status" id="tsOrderStatus" role="status" aria-live="polite"></p>`;
 document.getElementById("tsOrderActions").innerHTML = `<button class="ts-order-secondary" type="button" data-action="cancel">キャンセル</button><button class="ts-order-primary" type="button" data-action="continue">注文手続きへ</button>`;
 bindActions();
 }

 function collectCartStepOne() {
 const printName = document.getElementById("tsPrintName").value.trim();
 const jerseyNumber = document.getElementById("tsJerseyNumber").value.trim();
 const designRequest = document.getElementById("tsDesignRequest").value.trim();
 let valid = true;
 cartOrderItems = cartOrderItems.map((item, index) => {
 const colorSelect = document.querySelector(`[data-cart-color="${index}"]`);
 const color = colorSelect?.value || "";
 if (!color) valid = false;
 return {
 ...item,
 size: normalizeSize(item.size),
 color,
 colorLabel: colorSelect?.selectedOptions[0]?.textContent || color,
 printName,
 jerseyNumber,
 designRequest,
 unitPrice: Number(item.unitPrice) || numericPrice(item.price),
 };
 });
 if (!valid) {
 document.getElementById("tsOrderStatus").textContent = "すべての商品のカラーを選択してください。";
 return false;
 }
 return true;
 }

 const formatYen = amount => new Intl.NumberFormat("ja-JP", {style:"currency", currency:"JPY"}).format(amount);

 function checkoutTotals(items) {
 const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
 const shipping = subtotal >= 10000 ? 0 : 600;
 return {subtotal, shipping, total: subtotal + shipping};
 }

 function renderStepTwo() {
 if (!collectStepOne()) return;
 if (selectedProduct?.quoteSku) {
  renderQuote();
  return;
 }
 const items = orderMode === "cart" ? cartOrderItems : [selectedProduct];
 if (items.some(item => !Number.isSafeInteger(item.unitPrice) || item.unitPrice < 1)) {
 document.getElementById("tsOrderStatus").textContent = "商品の価格を確認できません。商品ページに戻ってご確認ください。";
 return;
 }
 const {subtotal, shipping, total} = checkoutTotals(items);
 currentStep = 2;
 const productSummary = orderMode === "cart"
 ? `<div class="ts-cart-order-review">${cartOrderItems.map(item => `
 <div class="ts-order-product">
 <img src="${escapeHtml(item.image)}" alt="">
 <div><strong>${escapeHtml(item.name)}</strong><span><span translate="no">${escapeHtml(item.size)}</span> · ${escapeHtml(item.colorLabel || item.color)} · ${item.quantity}</span></div>
 </div>`).join("")}</div>`
 : `<div class="ts-order-product">
 <img src="${escapeHtml(selectedProduct.image)}" alt="">
 <div><strong>${escapeHtml(selectedProduct.name)}</strong><span><span translate="no">${escapeHtml(selectedProduct.size)}</span> · ${escapeHtml(selectedProduct.colorLabel || selectedProduct.color)} · ${selectedProduct.quantity}</span></div>
 </div>`;
 document.getElementById("tsOrderBody").innerHTML = `${progress(2)}
 ${productSummary}
 <section class="ts-order-product" style="display:block" aria-label="お支払い内容">
 <div>商品小計（税込） ${formatYen(subtotal)}</div>
 <div>配送料（税込） ${formatYen(shipping)}</div>
 <strong>お支払い合計（税込） ${formatYen(total)}</strong>
 <p>お支払い方法：銀行振込（前払い）。デザイン確定後に振込先をご案内します。振込手数料はお客様負担です。</p>
 <a href="/tokushoho/" target="_blank" rel="noopener">お支払い・返品の条件</a>
 </section>
 <div class="ts-order-grid">
 <div class="ts-order-field"><label for="tsCustomerName">お名前 *</label><input id="tsCustomerName" autocomplete="name" maxlength="80" required></div>
 <div class="ts-order-field"><label for="tsPhone">電話番号 *</label><input id="tsPhone" type="tel" autocomplete="tel" inputmode="tel" maxlength="24" placeholder="090-XXXX-XXXX" required></div>
 <div class="ts-order-field full"><label for="tsAddress">配送先住所 *</label><textarea id="tsAddress" autocomplete="street-address" maxlength="300" required></textarea></div>
 <div class="ts-order-field full"><label for="tsEmail">メールアドレス *</label><input id="tsEmail" type="email" autocomplete="email" maxlength="254" placeholder="name@example.com" required><small>Google カスタマーレビューのアンケート案内に使用します。</small></div>
 <div class="ts-order-field full"><label for="tsContactChannel">希望する連絡方法（任意）</label><select id="tsContactChannel"><option value="">連絡を希望しない</option>${contacts.map(channel => `<option>${escapeHtml(channel)}</option>`).join("")}</select></div>
 </div>
 <p class="ts-order-status" id="tsOrderStatus" role="status" aria-live="polite"></p>`;
 document.getElementById("tsOrderActions").innerHTML = `<button class="ts-order-secondary" type="button" data-action="back">戻る</button><button class="ts-order-primary" type="button" data-action="submit">注文を確定</button>`;
 bindActions();
 }

 function renderQuote() {
  currentStep = 2;
  const product = selectedProduct;
  const details = [
   `${product.quoteLabel || "ジップ付きチームウェア"}のお見積もりをお願いします。`,
   `商品: ${product.name}`,
   `品番: ${product.quoteSku}`,
   `サイズ: ${product.size}`,
   `数量: ${product.quantity}点`,
   `カラー: ${product.colorLabel}`,
  ];
  if (product.jerseyNumber) details.push(`背番号: ${product.jerseyNumber}`);
  if (product.printName) details.push(`マーキング名: ${product.printName}`);
  if (product.designRequest) details.push(`ご要望: ${product.designRequest}`);
  details.push(product.url);
  document.getElementById("tsOrderBody").innerHTML = `${progress(2)}
   <div class="ts-order-field">
    <label for="tsQuoteMessage">見積もり依頼内容</label>
    <textarea id="tsQuoteMessage" rows="8" readonly>${escapeHtml(details.join("\n"))}</textarea>
   </div>
   <p class="ts-order-note">依頼内容をコピーし、LINEのトークに貼り付けて送信してください。</p>
   <p class="ts-order-status" id="tsOrderStatus" role="status" aria-live="polite"></p>`;
  const footer = document.getElementById("tsOrderActions");
  footer.innerHTML = `<button class="ts-order-secondary" type="button" data-action="back">戻る</button>
   <button class="ts-order-secondary" type="button" data-action="copy-quote">内容をコピー</button>
   <a class="ts-order-primary ts-order-line-link" href="${escapeHtml(product.quoteUrl)}" target="_blank" rel="noopener noreferrer">LINEを開く</a>`;
  bindActions();
  footer.querySelector('[data-action="copy-quote"]').addEventListener("click", async () => {
   const message = document.getElementById("tsQuoteMessage");
   const status = document.getElementById("tsOrderStatus");
   try {
    await navigator.clipboard.writeText(message.value);
    status.classList.add("is-success");
    status.textContent = "コピーしました。LINEに貼り付けてください。";
   } catch {
    status.classList.remove("is-success");
    message.focus();
    message.select();
    status.textContent = "選択された内容をコピーして、LINEに貼り付けてください。";
   }
  });
 }

 function validateCustomer() {
 const name = document.getElementById("tsCustomerName").value.trim();
 const phone = document.getElementById("tsPhone").value.trim();
 const address = document.getElementById("tsAddress").value.trim();
 const email = document.getElementById("tsEmail").value.trim();
 const normalizedPhone = phone.replace(/\D/g, "");
 if (name.length < 2 || !/^0\d{8,10}$/.test(normalizedPhone) || address.length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
 document.getElementById("tsOrderStatus").textContent = "お名前、正しい電話番号、配送先住所、メールアドレスを入力してください。";
 return null;
 }
 return {
 name,
 phone: normalizedPhone,
 address,
 email,
 contactChannel: document.getElementById("tsContactChannel").value || "指定なし",
 };
 }

 async function submitOrder(button) {
 if (selectedProduct?.quoteSku) return;
 const customer = validateCustomer();
 if (!customer) return;
 const endpoint = String(config.endpoint || "").trim();
 if (!endpoint || !/^https:\/\/script\.google\.com\//.test(endpoint)) {
 document.getElementById("tsOrderStatus").textContent = "現在、注文を受け付けられません。時間をおいて再度お試しください。";
 return;
 }
 button.disabled = true;
 button.textContent = "送信中…";
 const orderId = `TS-${new Date().toISOString().slice(0,10).replaceAll("-","")}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0,6)}`;
 const orderItems = orderMode === "cart" ? cartOrderItems : [selectedProduct];
 const {total} = checkoutTotals(orderItems);
 const payload = {
 orderId,
 submittedAt: new Date().toISOString(),
 customer: {name: customer.name, phone: customer.phone, address: customer.address, contactChannel: customer.contactChannel},
 items: orderItems.map(item => ({
 ...item,
 lineTotal: item.unitPrice * item.quantity,
 })),
 source: "Website",
 pageUrl: location.href,
 userAgent: navigator.userAgent,
 };
 try {
 const response = await fetch(endpoint, {
 method: "POST",
 headers: { "Content-Type": "text/plain;charset=utf-8" },
 body: JSON.stringify(payload),
 });
 const result = await response.json();
 if (!response.ok || result.ok !== true) throw new Error(result.error || "注文を保存できませんでした。");
 try {
  window.teamspiritGoogleReviewOptIn?.({orderId, email: customer.email, deliveryCountry: config.deliveryCountry || "JP", estimatedDeliveryDays: config.estimatedDeliveryDays || 24});
 } catch (_reviewError) {}
 if (orderMode === "cart") {
 localStorage.removeItem("teamspirit_cart_v1");
 window.dispatchEvent(new CustomEvent("teamspirit:cart-order-success"));
 }
 document.getElementById("tsOrderBody").innerHTML = `<div class="ts-order-success"><div class="ts-order-success-mark">✓</div><h3>ご注文を受け付けました</h3><p>ご注文番号を控えてください。担当者から内容確認のご連絡を差し上げます。</p><div class="ts-order-code"><strong>${escapeHtml(orderId)}</strong><button type="button" data-action="copy-order" data-order-id="${escapeHtml(orderId)}">注文番号をコピー</button></div><p>お支払い合計（税込）は ${formatYen(total)} です。デザイン確定後に銀行振込先をご案内します。</p></div>`;
 document.getElementById("tsOrderActions").innerHTML = `<button class="ts-order-secondary" type="button" data-action="done">閉じる</button><button class="ts-order-primary" type="button" data-action="track-order" data-order-id="${escapeHtml(orderId)}">注文状況を確認</button>`;
 bindActions();
 } catch (error) {
 const message = error.message || "通信に失敗しました";
 document.getElementById("tsOrderStatus").textContent = `注文を送信できませんでした（${message}）。時間をおいて再度お試しください。`;
 button.disabled = false;
 button.textContent = "注文を確定";
 }
 }

 function bindActions() {
 document.getElementById("tsOrderActions").querySelectorAll("[data-action]").forEach(button => {
 button.addEventListener("click", () => {
 if (button.dataset.action === "cancel" || button.dataset.action === "done") closeModal();
 if (button.dataset.action === "continue") renderStepTwo();
 if (button.dataset.action === "back") renderStepOne();
 if (button.dataset.action === "submit") submitOrder(button);
 if (button.dataset.action === "track-order") location.href = `/pages/orders/?orderId=${encodeURIComponent(button.dataset.orderId)}`;
 });
 });
 document.getElementById("tsOrderBody").querySelectorAll("[data-action='copy-order']").forEach(button => {
 button.addEventListener("click", async () => {
 const orderId = button.dataset.orderId || "";
 try {
 await navigator.clipboard.writeText(orderId);
 } catch (_error) {
 const temporary = document.createElement("textarea");
 temporary.value = orderId;
 document.body.appendChild(temporary);
 temporary.select();
 document.execCommand("copy");
 temporary.remove();
 }
 button.textContent = "コピーしました";
 });
 });
 }

 function openModal(product) {
 if (!product?.id) return;
 ensureModal();
 orderMode = "single";
 cartOrderItems = [];
 selectedProduct = product;
 const modal = document.getElementById("tsOrderModal");
 modal.classList.toggle("ts-order-quote-modal", Boolean(product.quoteSku));
 modal.querySelector("#tsOrderTitle").textContent = product.quoteSku ? "TEAMSPIRIT-jpでお見積もり" : "TEAMSPIRIT-jpで注文";
 modal.hidden = false;
 document.body.style.overflow = "hidden";
 renderStepOne();
 }

 function storedCartProducts() {
 let storedItems = [];
 try {
 storedItems = JSON.parse(localStorage.getItem("teamspirit_cart_v1")) || [];
 } catch (_error) {
 storedItems = [];
 }
 const catalog = Array.isArray(window.SITE_DATA?.products) ? window.SITE_DATA.products : [];
 const detailProduct = currentProduct();
 return storedItems.map(item => {
 const product = catalog.find(entry => entry.id === item.id)
 || (detailProduct?.id === item.id ? detailProduct : null)
 || {};
 return {
 id: item.id,
 name: product.name || item.name || item.id,
 price: product.price || item.price || "",
 image: product.image || item.image || "",
 url: product.url || item.url || `${location.origin}/products/${item.id}/`,
 size: normalizeSize(item.size),
 quantity: Math.max(1, Number(item.quantity) || 1),
 };
 }).filter(item => item.id && item.size);
 }

 function openCartOrder(items) {
 const preparedItems = Array.isArray(items) ? items.filter(item => item?.id && item?.size) : [];
 if (!preparedItems.length) {
 window.showFloatingToast?.("カートは空です。");
 return;
 }
 ensureModal();
 orderMode = "cart";
 selectedProduct = null;
 cartOrderItems = preparedItems.map(item => ({ ...item }));
 document.getElementById("tsOrderModal").classList.remove("ts-order-quote-modal");
 document.getElementById("tsOrderTitle").textContent = "TEAMSPIRIT-jpで注文";
 ["cartModal", "seoCartModal"].forEach(id => {
 const modal = document.getElementById(id);
 if (modal) modal.hidden = true;
 });
 document.getElementById("tsOrderModal").hidden = false;
 document.body.style.overflow = "hidden";
 renderStepOne();
 }

 window.openTeamspiritCartOrder = openCartOrder;
 window.openTeamspiritStoredCartOrder = () => openCartOrder(storedCartProducts());

 function closeModal() {
 const modal = document.getElementById("tsOrderModal");
 if (modal) modal.hidden = true;
 document.body.style.overflow = "";
 }

 function enhanceQuoteOptions(productInfo) {
  const options = productInfo.querySelector(".product-options");
  if (!options || options.dataset.quoteBound) return;
  options.dataset.quoteBound = "true";
  const quantity = options.querySelector("#productQuantity");
  const summary = options.querySelector("#selectedOption");
  const sizes = [...options.querySelectorAll(".product-size")];
  const boundedQuantity = value => Math.max(1, Math.min(Number(quantity.max), Math.trunc(Number(value) || 1)));
  function update() {
   const size = options.querySelector(".product-size.active")?.dataset.size;
   const caption = size ? `選択サイズ: ${size}` : "サイズを選択してください。";
   summary.textContent = `${caption}（数量: ${boundedQuantity(quantity.value)}点）`;
  }
  options.addEventListener("click", event => {
   const size = event.target.closest(".product-size");
   const step = event.target.closest("[data-quantity-change]");
   if (size) sizes.forEach(button => {
    button.classList.toggle("active", button === size);
    button.setAttribute("aria-pressed", String(button === size));
   });
   if (step) quantity.value = boundedQuantity(boundedQuantity(quantity.value) + Number(step.dataset.quantityChange));
   update();
  });
  quantity.addEventListener("input", update);
  quantity.addEventListener("change", () => {
   quantity.value = boundedQuantity(quantity.value);
   update();
  });
 }

 function enhanceProducts() {
 const detailProduct = currentProduct();
 const productInfo = document.querySelector(".product-info");
 if (detailProduct && productInfo) {
  if (detailProduct.quoteSku) enhanceQuoteOptions(productInfo);
  let button = productInfo.querySelector(".ts-order-button");
  if (!button) {
   button = document.createElement("button");
   button.type = "button";
   button.className = "ts-order-button";
   button.textContent = "注文・無料サンプル";
   const actions = productInfo.querySelector(".contact-order-actions");
   productInfo.insertBefore(button, actions || null);
  }
  if (button.dataset.orderBound !== "true") {
   button.addEventListener("click", () => openModal(currentProduct()));
   button.dataset.orderBound = "true";
   if (detailProduct.quoteUrl) button.hidden = false;
  }
 }
 document.querySelectorAll(".card,.product-card").forEach(card => {
 if (card.querySelector(".ts-order-button")) return;
 const product = productFromCard(card);
 if (!product.id || product.orderByInquiry || numericPrice(product.price) <= 0) return;
 const button = document.createElement("button");
 button.type = "button";
 button.className = "ts-order-button";
 button.textContent = "注文・無料サンプル";
 button.addEventListener("click", event => {
 event.preventDefault();
 event.stopPropagation();
 openModal(product);
 });
 card.appendChild(button);
 });
 document.querySelectorAll(".seo-cart-panel .contact-order-actions").forEach(actions => {
 if (actions.querySelector(".ts-cart-checkout")) return;
 const button = document.createElement("button");
 button.type = "button";
 button.className = "ts-cart-checkout";
 button.textContent = "注文する";
 button.addEventListener("click", window.openTeamspiritStoredCartOrder);
 actions.insertBefore(button, actions.firstChild);
 });
 }

 function init() {
 ensureModal();
 const requestedSize = new URLSearchParams(location.search).get("size");
 if (requestedSize) {
 Array.from(document.querySelectorAll(".product-info .product-size[data-size]"))
 .find(button => button.dataset.size === requestedSize)?.click();
 }
 enhanceProducts();
 let enhancementScheduled = false;
 const selector = ".product-info,.card,.product-card,.seo-cart-panel .contact-order-actions";
 const observer = new MutationObserver(records => {
 if (enhancementScheduled || !records.some(record => Array.from(record.addedNodes).some(node =>
 node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))
 ))) return;
 enhancementScheduled = true;
 requestAnimationFrame(() => {
 enhancementScheduled = false;
 enhanceProducts();
 });
 });
 observer.observe(document.body, { childList: true, subtree: true });
 }

 if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
 else init();
})();
