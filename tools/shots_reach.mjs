// Render the "reicht noch … Tage" card light and dark with synthetic history (no Home Assistant, no network).
// Usage (needs Playwright): PW_FROM=<dir with node_modules/playwright>/x.js node tools/shots_reach.mjs <out-dir>
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Playwright is not a dependency of this repo: set PW_FROM, or it is looked up in the sibling checkout "landingpage".
const require = createRequire(process.env.PW_FROM || path.join(HERE, "../../landingpage/x.js"));
const { chromium } = require("playwright");
const SRC = fs.readFileSync(path.join(HERE, "../mangfall-cards/app/mangfall-cards.js"), "utf8");
const out = process.argv[2] || "shots";
fs.mkdirSync(out, { recursive: true });

// Synthetic, anonymised history: 80 L/day, one rain event, 14 days, one value every 30 min
const DAY = 864e5, HOUR = 36e5;
const series = (days, start) => {
  const now = Date.now(), pts = []; let L = start;
  for (let i = 0; i <= days * 48; i++) {
    const t = now - days * DAY + i * 18e5;
    if (i) { L -= 80 / 48; const a = now - 9 * DAY; if (t > a && t <= a + 3 * HOUR) L += 450 / 6; if (t > now - 0.6 * DAY && t <= now - 0.6 * DAY + 2 * HOUR) L += 200 / 4; }
    pts.push([t / 1000, Math.max(0, L).toFixed(1)]);
  }
  return pts;
};
const CASES = { ok: series(14, 3000), unsure: series(1.5, 600) };

const page = (dark) => `<!doctype html><html lang="de"><head><meta charset="utf-8">
<style>:root{color-scheme:${dark ? "dark" : "light"};
${dark ? "--card-background-color:#1c1c1e;--primary-text-color:#f2f2f2;--secondary-text-color:#9a9aa0;--secondary-background-color:#2a2a2d;--divider-color:#3a3a3d;"
       : "--card-background-color:#fff;--primary-text-color:#1c1c1c;--secondary-text-color:#6b6b6b;--secondary-background-color:#f1efea;--divider-color:#e3e0d8;"}}
body{margin:0;background:${dark ? "#101012" : "#f4f2ee"};font-family:-apple-system,"Segoe UI",Roboto,sans-serif}
#wrap{width:420px;padding:24px;display:flex;flex-direction:column;gap:16px}
ha-card{display:block;background:var(--card-background-color);border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.12);overflow:hidden}</style>
</head><body><div id="wrap"></div>
<script>
customElements.define("ha-card", class extends HTMLElement {});
customElements.define("ha-icon", class extends HTMLElement {});
const CASES = ${JSON.stringify(CASES)};
const mkHass = (key) => { const pts = CASES[key], last = pts[pts.length - 1][1];
  return { states: { "sensor.zisterne_fuellstand": { entity_id: "sensor.zisterne_fuellstand", state: last, attributes: { unit_of_measurement: "L", friendly_name: "Zisterne Füllstand" }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() } },
    entities: {}, devices: {}, areas: {}, language: "de", callApi: async () => [], callService: async () => ({}),
    callWS: async () => ({ "sensor.zisterne_fuellstand": pts.map(([lu, s]) => ({ lu, s })) }) }; };
window.show = async (key, sheet) => { const wrap = document.getElementById("wrap"); const el = document.createElement("mangfall-reach-card");
  el.setConfig({ entity: "sensor.zisterne_fuellstand" }); const h = mkHass(key); el.hass = h; wrap.appendChild(el);
  await new Promise((r) => setTimeout(r, 400)); if (sheet) el._toggleSheet(sheet); };
</script><script>${SRC.replace(/<\/script>/g, "<\\/script>")}</script></body></html>`;

const browser = await chromium.launch();
const errors = [];
for (const dark of [false, true]) {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 470, height: 900 }, locale: "de-DE", timezoneId: "Europe/Berlin", colorScheme: dark ? "dark" : "light" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.setContent(page(dark), { waitUntil: "load" });
  await p.evaluate(async () => { await window.show("ok", "f"); await window.show("unsure"); });
  await p.waitForTimeout(500);
  await p.locator("#wrap").screenshot({ path: path.join(out, `reach-${dark ? "dark" : "light"}.png`) });
  await ctx.close();
}
await browser.close();
if (errors.length) { console.error("page errors:", errors); process.exit(1); }
console.log("ok:", out);
