// Usage: node repro.cjs <base URL> [start=/] [mode=regen|build]
//   mode=regen: make the start page's HTML a runtime ISR regeneration first (request it, wait past
//               `revalidate`, request it again), then open it in the browser.
//   mode=build: open the start page as it is served right after deploy.
// It clicks the "fresh" link (a path never requested before, rendered on demand) about half a second after load, while the target's prefetch is in flight,
// then prints the RSC requests sent after the click and document.body.innerText.length.
// Env:
//   REPRO_HEADERS='{"x-vercel-protection-bypass":"..."}'  extra request headers (protected previews)
//   EMULATE_VERCEL=1  (local `next start` only) answer segment prefetch requests for on-demand paths with the
//                     path's full route RSC payload and the headers a Vercel deployment sends for an
//                     on-demand path (no `x-nextjs-postponed`).
const { chromium } = require("playwright");

const [base, start = "/", mode = "regen"] = process.argv.slice(2);
if (!base) throw new Error("usage: node repro.cjs <base URL> [start] [regen|build]");
let target = null;
const REVALIDATE_S = 10; // `revalidate` in app/[[...slug]]/page.js
const extra = JSON.parse(process.env.REPRO_HEADERS || "{}");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (path, headers = {}) => fetch(base + path, { headers: { ...extra, ...headers } });
const VERCEL_HEADERS = {
  "content-type": "text/x-component",
  "x-matched-path": "/[[...slug]].rsc",
  "x-nextjs-prerender": "1",
  "x-nextjs-stale-time": "300",
  "cache-control": "public, max-age=0, must-revalidate",
  vary: "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch",
};

(async () => {
  if (mode === "regen") {
    await get(start);
    await sleep((REVALIDATE_S + 2) * 1000);
    const stale = await get(start); // served stale, regenerated in the background
    console.log("regen trigger:", stale.headers.get("x-vercel-cache") || stale.headers.get("x-nextjs-cache"));
    await sleep(3000);
  }
  const browser = await chromium.launch();
  const context = await browser.newContext({ extraHTTPHeaders: extra });
  const page = await context.newPage();
  if (process.env.EMULATE_VERCEL) {
    await page.route("**/*", async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (!path.startsWith("/r") || !req.headers()["next-router-segment-prefetch"]) return route.continue(); // on-demand paths only
      const full = await get(path, { RSC: "1" });
      return route.fulfill({ status: 200, headers: VERCEL_HEADERS, body: Buffer.from(await full.arrayBuffer()) });
    });
  }
  const rsc = [];
  page.on("response", async (res) => {
    const url = new URL(res.url());
    if (!url.searchParams.has("_rsc")) return;
    const h = res.request().headers();
    const body = await res.body().catch(() => Buffer.alloc(0));
    const rh = res.headers();
    rsc.push({
      t: Date.now(),
      line: `${url.pathname} segment=${h["next-router-segment-prefetch"] || "-"} ${res.status()} ${body.length}B matched=${rh["x-matched-path"] || "-"} postponed=${rh["x-nextjs-postponed"] || "-"}`,
    });
  });
  const doc = await page.goto(base + start, { waitUntil: "load" });
  const cache = doc.headers()["x-vercel-cache"] || doc.headers()["x-nextjs-cache"];
  console.log(`start ${start} | cache=${cache} | ${await page.textContent("main p")} | next ${await page.evaluate(() => window.next?.version)}`);
  const link = page.locator("#fresh");
  target = await link.getAttribute("href");
  await link.hover();
  await sleep(500);
  const clickAt = Date.now();
  await link.click();
  await sleep(+(process.env.WAIT_MS || 8000));
  for (const r of rsc.filter((x) => x.t >= clickAt && x.line.startsWith(target + " "))) console.log("  after click", r.line);
  const len = await page.evaluate(() => document.body.innerText.length);
  const h1 = await page.locator("h1").textContent({ timeout: 1000 }).catch(() => null);
  console.log(`RESULT target=${target} url=${new URL(page.url()).pathname} h1=${JSON.stringify(h1)} body.innerText.length=${len} => ${h1 === `Page: ${target}` ? "RENDERED" : "BLANK"}`);
  await browser.close();
})();
