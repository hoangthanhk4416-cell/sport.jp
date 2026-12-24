// Keep the product configurator and size deep links. Orders are discussed on LINE or Instagram.
window.tsPageModules ||= {};
window.tsPageModules['order-flow'] = () => {
 'use strict';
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

 function init() {
  document.querySelectorAll('.product-info[data-order-quote]').forEach(enhanceQuoteOptions);
  const size = new URLSearchParams(location.search).get('size');
  if (size) Array.from(document.querySelectorAll('.product-info .product-size[data-size]'))
    .find(button => button.dataset.size === size)?.click();
 }
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
 else init();
};
if (!document.currentScript?.hasAttribute('data-ts-load')) window.tsPageModules['order-flow']();
