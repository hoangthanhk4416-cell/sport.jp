(() => {
  "use strict";

  const LINE_URL = "https://lin.ee/qE1TJJ5";
  const INSTAGRAM_URL = "https://www.instagram.com/teamspirit_jp/";

  function mountContactDock() {
    if (document.getElementById("tsContactDock")) return;
    const style = document.createElement("style");
    style.id = "tsContactHubStyles";
    style.textContent = `
      #tsContactDock {
        position: fixed;
        z-index: 2147483002;
        right: max(8px, env(safe-area-inset-right));
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        flex-direction: column;
        background: white;
        border-radius: 15px;
        box-shadow: 0 4px 16px rgb(11 24 52 / 22%);
      }
      #tsContactDock a {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 12px;
        touch-action: manipulation;
      }
      #tsContactDock img { width: 32px; height: 32px; border-radius: 10px; }
      #tsContactDock a:hover { background: #eef4ff; }
      #tsContactDock a:focus-visible { outline: 3px solid #1743a6; }
      html.ts-support-open #tsContactDock { display: none; }
      html.ts-contact-hub-ready .floating-tools :is(.floating-tool.line, .floating-tool.instagram) {
        display: none !important;
      }
      @media (max-width: 900px) {
        #tsContactDock { flex-direction: row; }
      }
    `;
    document.head.appendChild(style);
    document.body.insertAdjacentHTML("beforeend", `
      <div class="ts-contact-dock" id="tsContactDock" role="group" aria-label="お問い合わせ先">
        <a href="${LINE_URL}" target="_blank" rel="noopener" aria-label="LINEで相談">
          <img src="/assets/line-logo.svg" alt="">
        </a>
        <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener" aria-label="Instagramで相談">
          <img src="/assets/instagram-logo.svg" alt="">
        </a>
      </div>`);
    document.documentElement.classList.add("ts-contact-hub-ready");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountContactDock, { once: true });
  else mountContactDock();
})();

