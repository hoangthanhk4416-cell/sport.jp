const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const script = read("assets/contact-tracking.js");
const line = "https://lin.ee/qE1TJJ5";
const instagram = "https://www.instagram.com/teamspirit_jp/";

function setup() {
  let now = 0;
  const events = [];
  const handlers = {};
  const context = vm.createContext({
    URL,
    location: new URL("https://teamspiritsport.jp/products/volleyball-volt/?ref=private"),
    performance: { now: () => now },
    document: {
      addEventListener(type, fn) { assert.ok(!handlers[type]); handlers[type] = fn; },
      querySelector: () => null
    },
    window: { gtag(type, name, params) { if (type === "event") events.push({ name, params }); } }
  });
  vm.runInContext(script, context);
  vm.runInContext(script, context);
  function click(href, overrides = {}) {
    const event = { type: "click", button: 0, isTrusted: true, ...overrides };
    event.target = { closest: () => ({ href, hasAttribute: () => false }) };
    handlers[event.type](event);
  }
  return { click, events, window: context.window, advance: ms => { now += ms; } };
}

test("only explicit clicks on the two shop accounts count", () => {
  const { click, events } = setup();
  click(line, { isTrusted: false });
  click(line, { defaultPrevented: true });
  click(line, { type: "auxclick", button: 2 });
  click("https://lin.ee/other");
  click("https://www.instagram.com/other/");
  click("/contact/redirect/?to=line");
  assert.equal(events.length, 0);
});

test("links and contact buttons share one deduplication window per channel", () => {
  const { click, events, window, advance } = setup();
  click(line);
  window.TSContactTracking.track({ isTrusted: true }, line);
  click(instagram, { type: "auxclick", button: 1 });
  advance(1100);
  window.TSContactTracking.track({ isTrusted: true }, line);
  assert.equal(events.length, 6);
  for (const index of [0, 2, 4]) {
    const ads = events[index], analytics = events[index + 1];
    assert.equal(ads.name, "conversion");
    assert.equal(ads.params.send_to, "AW-18626687359/Ks5aCMCi-8kdEP_i8rFF");
    assert.equal(analytics.name, "contact_click");
    assert.equal(analytics.params.contact_method, index === 2 ? "instagram" : "line");
    assert.equal(analytics.params.source_page, "/products/volleyball-volt/");
  }
});

test("blocked tags do not throw in a contact button handler", () => {
  const { window, click } = setup();
  window.gtag = () => { throw new Error("blocked"); };
  click(instagram);
  delete window.gtag;
  click(line);
});

test("the legacy redirect cannot fire the Ads page view rule", () => {
  assert.doesNotMatch(read("contact/redirect/index.html"), /googletagmanager|gtag\(|contact-tracking\.js/);
  assert.doesNotMatch(read("assets/contact-hub.js"), /contact\/redirect|openFloatingContact/);
  for (const file of ["index.html", "test/index.html", "products/volleyball-volt/index.html",
    "products/teamspirit-jp21/index.html", "pages/custom-uniform-order/index.html"]) {
    assert.equal(read(file).split("/assets/contact-tracking.js").length, 2, file);
  }
});
