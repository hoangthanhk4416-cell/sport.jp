window.tsPageModules ||= {};
window.tsPageModules['product-fabric-notice'] = () => {
  const options = document.querySelector('.product-options');
  const heading = options?.querySelector('h2');
  if (!heading) return;
  const note = document.createElement('p');
  note.className = 'storefront-fabric-note';
  note.textContent = '表示価格は通常生地です。高級ジャカードは＋500円です。';
  heading.after(note);
};
if (!document.currentScript?.hasAttribute('data-ts-load')) window.tsPageModules['product-fabric-notice']();
