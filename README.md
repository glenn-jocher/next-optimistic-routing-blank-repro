# Blank page segment after `<Link>` navigation to an on-demand ISR page (16.5.0, optimistic routing)

- `app/[[...slug]]/page.js`: `generateStaticParams` returns `/` and `/a`; `revalidate = 10`; `dynamicParams` is the default (true). Other paths render on demand and take 3 s (a stand-in for a slow data fetch).
- `app/layout.js` + `app/fresh-link.js`: links to `/`, `/a`, and a "fresh" link to a path no one has requested yet (`/r<timestamp>`), so every run targets a new on-demand page.
- `next.config.mjs`: `optimisticRouting` is on unless the app is built with `OPTIMISTIC_ROUTING=0` (the workaround).
- `repro.cjs`: Playwright script. Opens a start page, clicks the fresh link about 0.5 s after load (its prefetch is still in flight), and prints the RSC requests for the target plus a `RESULT` line ending in `RENDERED` or `BLANK`.

## Run against a Vercel deployment

Deploy this folder as-is (framework preset Next.js). For the workaround, deploy a second time with the build environment variable `OPTIMISTIC_ROUTING=0`.

```bash
npm install && npx playwright install chromium
# Protected preview: add REPRO_HEADERS='{"x-vercel-protection-bypass":"<secret>"}' before each command.
node repro.cjs https://<deployment> / regen     # start page regenerated at runtime (takes ~15 s)
node repro.cjs https://<deployment> /c build    # start page rendered on demand (use a new path each run: /c, /d, ...)
node repro.cjs https://<deployment> /a build    # control: start page from the build prerender
```

Blank (the bug):
```
  after click /r... segment=/$oc$slug/__PAGE__ 200 ...B matched=/[[...slug]].rsc postponed=-
RESULT target=/r... url=/r... h1=null body.innerText.length=44 => BLANK
```
Rendered (16.4.6, `OPTIMISTIC_ROUTING=0`, or the `/a` control): `h1="Page: /r..."`, `body.innerText.length=99`, `=> RENDERED`, usually with an extra `segment=-` navigation request or a `segment=/_tree` request.

## Run locally

`next start` answers segment requests with real segments, so it renders. `EMULATE_VERCEL=1` makes the script answer on-demand segment requests the way a Vercel deployment does (full route RSC payload, `x-matched-path: /[[...slug]].rsc`, no `x-nextjs-postponed`).

```bash
npx next build && npx next start -H 127.0.0.1 -p 4310
node repro.cjs http://127.0.0.1:4310 / regen                    # RENDERED
EMULATE_VERCEL=1 node repro.cjs http://127.0.0.1:4310 / regen   # BLANK on 16.5.0
```
