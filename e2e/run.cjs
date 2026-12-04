/* End-to-end test of both funnels against the real production build, on desktop and an iPhone profile (touch + CPU throttling),
 * with mock lead webhook, Supabase REST and Calendly endpoints.   Run: npm run e2e   (SKIP_BUILD=1 reuses the last build) */
const { spawn, execSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
let pw; try { pw = require("playwright"); } catch { pw = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); }
const { chromium, devices } = pw;
const mock = require("./mock.cjs");

const ROOT = path.resolve(__dirname, ".."), OUT = process.env.E2E_OUT || path.join(ROOT, ".e2e");
const APP = 3100, NOSINK = 3101, MOCK = 4010, BASE = `http://localhost:${APP}`;
fs.mkdirSync(OUT, { recursive: true });

const DEV = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { ...devices["iPhone 13"] },
};
const CALENDLY_STUB = `<body style="font:16px sans-serif"><h2>Stub Calendly</h2><button id="confirm" style="min-height:48px;padding:0 24px">Confirm booking</button>
<script>parent.postMessage({event:"calendly.page_height",payload:{height:"900px"}},"*");document.getElementById("confirm").onclick=()=>parent.postMessage({event:"calendly.event_scheduled",payload:{}},"*")</script></body>`;

// Stand-in for the YouTube IFrame API: lets the test drive player state and time so the real player code runs offline.
const YT_STUB = `window.YT={Player:class{constructor(el,o){window.__yt={o,t:0,d:100}}getCurrentTime(){return window.__yt.t}getDuration(){return window.__yt.d}seekTo(s){window.__yt.t=s}playVideo(){}}};window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();`;

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`  ${ok ? "✓" : "✗"} ${name}${ok ? "" : "  → " + detail}`); return ok; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = async () => (await fetch(`http://localhost:${MOCK}/__state`)).json();
const reset = () => fetch(`http://localhost:${MOCK}/__reset`);
const failMode = (on) => fetch(`http://localhost:${MOCK}/__fail?on=${on ? 1 : 0}`);

const METRICS = `
window.__ev=[];addEventListener('flinto:event',e=>window.__ev.push(e.detail));
window.__m={cls:0,tbt:0};
try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__m.cls+=e.value}).observe({type:'layout-shift',buffered:true});
new PerformanceObserver(l=>{for(const e of l.getEntries())window.__m.tbt+=Math.max(0,e.duration-50)}).observe({type:'longtask',buffered:true})}catch(e){}`;

// ───────── helpers ─────────
const at = (p, re, t = 9000) => p.waitForFunction((src) => { const h = document.querySelector("[role=dialog] h2"); return !!h && new RegExp(src).test(h.textContent); }, re.source, { timeout: t });
const dlg = (p) => p.locator("[role=dialog]");
const opt = (p, label, role = "radio") => dlg(p).locator(`button[role=${role}]`, { has: p.locator("span", { hasText: new RegExp(`^${esc(label)}$`) }) });
async function press(loc, dev) { return dev === "mobile" ? loc.tap() : loc.click(); }
async function choose(p, dev, label, role = "radio") { await press(opt(p, label, role), dev); }
async function chooseKey(p, label) {
  const labels = await dlg(p).locator("button[role=radio] span.flex-1").allTextContents();
  await p.keyboard.press("ABCDEFGHIJKLMNOP"[labels.indexOf(label)]);
}
async function next(p, dev, name = /^(OK|Next|Skip)/) {
  if (dev === "desktop") await p.keyboard.press("Enter"); else await press(dlg(p).getByRole("button", { name }).first(), dev);
}
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const dialogFits = (p) => p.evaluate(() => { const d = document.querySelector("[role=dialog]"); return d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll("*")].every((e) => { const r = e.getBoundingClientRect(); return r.width === 0 || (r.left >= -1 && r.right <= window.innerWidth + 1) || e.closest("[aria-hidden=true]"); }); });
const shot = (p, name) => p.screenshot({ path: path.join(OUT, name + ".png") });

async function scrollThrough(p) {
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 500) { await p.evaluate((v) => scrollTo(0, v), y); await sleep(70); }
  await sleep(900); await p.evaluate(() => scrollTo(0, 0)); await sleep(300);
}

async function newPage(browser, dev, f) {
  const ctx = await browser.newContext({ ...DEV[dev], baseURL: BASE });
  await ctx.route("https://calendly.com/**", (r) => r.fulfill({ contentType: "text/html", body: CALENDLY_STUB }));
  await ctx.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "application/javascript", body: YT_STUB }));
  await ctx.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<body style='background:#000;color:#fff'>stub player</body>" }));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { // the 502 is the deliberate storage-outage check, logged by the browser for the failed fetch
    if (m.type() === "error" && !/ERR_(NAME|INTERNET|CONNECTION|BLOCKED|TUNNEL|PROXY)|status of 502 \(Bad Gateway\)/i.test(m.text())) errors.push("console: " + m.text()); });
  await page.addInitScript(METRICS);
  if (dev === "mobile") { const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
  return { ctx, page, errors };
}

// ───────── landing checks (shared) ─────────
async function landing(page, f, dev, tag) {
  const route = f === "b2c" ? "parents" : "schools";
  await page.goto(`/${route}?cid=e2e-${f}-${dev}&utm_source=ssanz&utm_medium=email&utm_campaign=nov`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("h1")?.textContent.length > 20);
  check(`${tag} hero headline`, new RegExp(f === "b2c" ? "built something real" : "for the teachers at").test((await page.locator("h1").textContent()).replace(/\s+/g, " ")), await page.locator("h1").textContent());
  check(`${tag} no horizontal scroll`, await noHScroll(page));
  await sleep(1500);
  await shot(page, `${tag}-landing-top`.replace("/", "_"));
  const heroCta = page.locator("main button", { hasText: f === "b2c" ? "Explore the residency" : "Book a workshop conversation" }).first();
  check(`${tag} hero CTA visible in first viewport`, await heroCta.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  // VSL: B2C has no film yet (labelled placeholder); B2B plays its YouTube video (covered by ytVsl)
  if (f === "b2c") {
    await press(page.locator('button[aria-label^="Play video"]'), dev);
    check(`${tag} VSL placeholder shown when no video is supplied`, await page.getByText("VSL placeholder").waitFor({ timeout: 4000 }).then(() => true, () => false));
    await press(page.getByRole("button", { name: "Back to poster" }), dev);
  }
  await page.locator('button[aria-label^="Play video"]').waitFor();
  await scrollThrough(page);
  const text = await page.locator("main").innerText();
  if (f === "b2b") {
    check(`${tag} B2B page: no student products or consumer pricing`, (await page.locator('img[src*="work"], img[src*="/work/"]').count()) === 0 && !/\$\d|per semester|Demo Day|marketplace/i.test(text), "found student/pricing content");
    check(`${tag} B2B page speaks to teacher workshops`, /workshop/i.test(text) && /teachers/i.test(text));
  } else {
    check(`${tag} B2C page: student products + price present`, (await page.locator('img[alt^="College Buddy"]').count()) > 0 && /\$1,250/.test(text));
  }
  check(`${tag} page still fits after scroll`, await noHScroll(page));
  await page.evaluate(() => scrollTo(0, 700)); await sleep(600);
  check(`${tag} header CTA appears after scrolling`, await page.locator("header button", { hasText: f === "b2c" ? "Explore the residency" : "Book a workshop conversation" }).isVisible());
  await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
  return heroCta;
}

async function openApp(page, dev, f, how = "hero") {
  const label = f === "b2c" ? "Explore the residency" : "Book a workshop conversation";
  const loc = how === "hero" ? page.locator("main button", { hasText: label }).first() : page.locator("header button", { hasText: label });
  await press(loc, dev);
  await dlg(page).waitFor();
  await sleep(400);
}
async function closeApp(page, dev) { if (dev === "desktop") await page.keyboard.press("Escape"); else await press(dlg(page).getByRole("button", { name: "Close application" }), dev); await dlg(page).waitFor({ state: "detached" }); }

// ───────── contact + booking (shared) ─────────
async function contactStep(page, dev, f, c, tag) {
  const label = /Continue to scheduling/;
  await press(dlg(page).getByRole("button", { name: label }), dev); await sleep(400);
  const empty = await dlg(page).locator("p.text-rust").allTextContents();
  check(`${tag} contact: empty submit shows required errors + consent`, empty.length >= (f === "b2c" ? 3 : 5) && empty.some((e) => /confirm/i.test(e)), JSON.stringify(empty));
  for (const [k, v] of Object.entries(c.fields)) await page.fill(`#f-${k}`, v);
  await page.fill("#f-email", "nope"); if (c.fields.phone === undefined) await page.fill("#f-phone", "abc");
  await press(dlg(page).getByRole("button", { name: label }), dev); await sleep(400);
  const bad = (await dlg(page).locator("p.text-rust").allTextContents()).join("|");
  check(`${tag} contact: invalid email and phone rejected`, /valid email/i.test(bad) && /valid phone/i.test(bad), bad);
  await page.fill("#f-email", c.email); await page.fill("#f-phone", ""); await page.fill("#f-phone", c.phone ?? "");
  await dlg(page).locator("input[type=checkbox]").check();
  if (dev === "mobile") check(`${tag} contact: fits mobile viewport`, await dialogFits(page));
  await shot(page, `${tag}-contact`.replace("/", "_"));
  // error state: every sink down → visitor sees a retryable error and stays put
  await failMode(true);
  await press(dlg(page).getByRole("button", { name: label }), dev);
  await page.waitForFunction(() => /couldn’t save|couldn't save/i.test(document.querySelector("[aria-live=assertive]")?.textContent ?? ""), null, { timeout: 15000 }).then(() => check(`${tag} contact: storage outage shows a retryable error`, true)).catch(() => check(`${tag} contact: storage outage shows a retryable error`, false, "no error shown"));
  check(`${tag} contact: stays on the form after failure`, /Where should we send/.test(await dlg(page).locator("h2").first().textContent()));
  await failMode(false);
  await press(dlg(page).getByRole("button", { name: label }), dev);
  await at(page, /time|talk/i);
}

async function verifyStored(f, leadEmail, tag, expect) {
  const s = await state();
  const q = s.webhook.filter((w) => w.body.stage === "qualified" && w.body.lead.email === leadEmail);
  check(`${tag} webhook: one qualified lead, signature valid`, q.length === 1 && q[0].sigOk, `count=${q.length} sig=${q[0]?.sigOk}`);
  const b = q[0]?.body ?? {};
  check(`${tag} webhook: funnel/offer/audience`, b.funnel === (f === "b2c" ? "B2C" : "B2B") && b.offer === expect.offer, JSON.stringify([b.funnel, b.offer]));
  check(`${tag} webhook: campaign + UTM attribution`, b.attribution?.campaign === expect.campaign && b.attribution?.utm_source === "ssanz" && b.attribution?.utm_medium === "email" && b.attribution?.utm_campaign === "nov" && !!b.attribution?.landingPath, JSON.stringify(b.attribution));
  check(`${tag} webhook: consent + labelled answers`, b.consent?.given === true && /contact me/.test(b.consent?.text ?? "") && Object.values(b.answers ?? {}).every((a) => a.question && a.label), JSON.stringify(b.consent));
  const row = s.supabase[b.leadId];
  check(`${tag} supabase: qualified row stored (pending)`, !!row && row.booking_status === "pending" && row.lead?.email === leadEmail && row.offer === expect.offer, JSON.stringify(row)?.slice(0, 200));
  return b;
}
async function verifyBooked(f, leadId, tag, status = "booked") {
  const s = await state();
  const u = s.webhook.filter((w) => w.body.stage === "booking_update" && w.body.leadId === leadId);
  check(`${tag} webhook: booking update (${status}) with same lead id`, u.length === 1 && u[0].sigOk && u[0].body.booking.status === status, `count=${u.length}`);
  const row = s.supabase[leadId];
  check(`${tag} supabase: row merged, booking ${status}, lead kept`, row?.booking_status === status && !!row?.lead?.name && !!row?.answers, JSON.stringify(row)?.slice(0, 160));
}

async function finish(page, errors, tag, f, dev, extra = {}) {
  const ev = await page.evaluate(() => window.__ev ?? []);
  const names = ev.map((e) => e.event);
  const want = ["funnel_visit", "cta_click", "application_started", "qualification_step_completed", "application_submitted", "booking_initiated", "booking_completed"];
  check(`${tag} analytics: all conversion events fired`, want.every((w) => names.includes(w)), `missing: ${want.filter((w) => !names.includes(w))}`);
  const stepIds = ev.filter((e) => e.event === "qualification_step_completed").map((e) => e.step_id);
  check(`${tag} analytics: one event per step (no duplicates after Back)`, new Set(stepIds).size === stepIds.length, stepIds.join(","));
  check(`${tag} analytics: campaign carried, no PII`, ev.every((e) => e.campaign === `e2e-${f}-${dev}`) && !/@|Sam|Pat|Oak|oakhall|555/i.test(JSON.stringify(ev)), JSON.stringify(ev).slice(0, 200));
  check(`${tag} analytics: booking_completed fired exactly once`, names.filter((n) => n === "booking_completed").length === 1);
  check(`${tag} no console/page errors`, errors.length === 0, errors.join(" | "));
  void extra;
}

async function perf(page, tag) {
  const m = await page.evaluate(() => window.__m);
  console.log(`    perf ${tag}: CLS ${m.cls.toFixed(3)} · long-task blocking ${Math.round(m.tbt)}ms`);
  check(`${tag} perf: CLS < 0.1`, m.cls < 0.1, m.cls.toFixed(3));
  check(`${tag} perf: blocking time < 1200ms`, m.tbt < 1200, Math.round(m.tbt) + "ms");
}

// ───────── schools VSL (YouTube) ─────────
async function ytVsl(page, dev, tag) {
  await press(page.locator('button[aria-label^="Play video"]'), dev);
  const frame = page.locator('iframe[src*="youtube-nocookie.com/embed/SF2ItI9j8N0"]');
  const up = await frame.waitFor({ timeout: 5000 }).then(() => true, () => false);
  check(`${tag} VSL: YouTube embed (privacy domain) loads only after Play`, up);
  const src = up ? await frame.getAttribute("src") : "";
  check(`${tag} VSL: embed params (autoplay, jsapi, no related videos, origin)`, /autoplay=1/.test(src) && /enablejsapi=1/.test(src) && /rel=0/.test(src) && /origin=/.test(src), src);
  await page.waitForFunction(() => !!window.__yt, null, { timeout: 5000 });
  const emit = (d) => page.evaluate((v) => window.__yt.o.events.onStateChange({ data: v }), d);
  const at = (t) => page.evaluate((v) => { window.__yt.t = v; }, t);
  await emit(1);
  for (const t of [30, 55, 80, 96]) { await at(t); await sleep(1100); }
  await emit(0);
  const ev = (await page.evaluate(() => window.__ev)).filter((e) => /vsl/.test(e.event));
  const pr = ev.filter((e) => e.event === "vsl_progress").map((e) => e.vsl_percent);
  check(`${tag} VSL analytics: started once, progress 25/50/75, completed once`, ev.filter((e) => e.event === "vsl_started").length === 1 && [25, 50, 75].every((m) => pr.includes(m)) && ev.filter((e) => e.event === "vsl_completed").length === 1, JSON.stringify(ev));
  check(`${tag} VSL: end-card CTA appears when the video ends`, await page.getByText("Ready to take the next step?").isVisible());
  await page.evaluate(() => window.__yt.o.events.onError({ data: 150 }));
  check(`${tag} VSL: embed failure shows YouTube's error code and cause`, await page.getByText("YouTube error 150: the video owner has turned off embedding.").isVisible());
  check(`${tag} VSL: embed failure offers a Watch-on-YouTube link`, (await page.getByRole("link", { name: "Watch on YouTube" }).getAttribute("href")) === "https://youtu.be/SF2ItI9j8N0" && (await page.getByText("The video couldn’t load.").isVisible()));
  await press(page.locator('[role=region][aria-label^="Video"] button', { hasText: "Book a workshop conversation" }), dev);
  await dlg(page).waitFor();
  check(`${tag} VSL: end-card CTA opens the application`, (await page.evaluate(() => location.hash)) === "#apply");
  await closeApp(page, dev);
}

// ───────── B2C journey ─────────
async function b2c(browser, dev) {
  const tag = `b2c/${dev}`; console.log(`\n▶ ${tag}`);
  await reset();
  const { ctx, page, errors } = await newPage(browser, dev, "b2c");
  await landing(page, "b2c", dev, tag);
  await openApp(page, dev, "b2c");
  check(`${tag} app: opens with #apply, page behind is inert`, (await page.evaluate(() => location.hash)) === "#apply" && (await page.locator("main").getAttribute("inert")) !== null);
  await at(page, /A few quick questions/);
  await next(page, dev, /Let’s begin/);
  await at(page, /What grade/);
  // conditional: below 6th → fit question
  await choose(page, dev, "Below 6th grade");
  await at(page, /built for grades 6–12/);
  check(`${tag} logic: below-6th grade inserts the fit question`, true);
  await press(dlg(page).getByRole("button", { name: "Back to previous question" }), dev);
  await at(page, /What grade/);
  check(`${tag} back: previous answer preserved`, (await opt(page, "Below 6th grade").getAttribute("aria-checked")) === "true");
  // race: pick then Back before the auto-advance fires; it must not jump forward afterwards
  await choose(page, dev, "Grade 8"); await sleep(80);
  await press(dlg(page).getByRole("button", { name: "Back to previous question" }), dev);
  await sleep(900);
  check(`${tag} auto-advance: Back during the delay cancels it`, /A few quick questions/.test(await dlg(page).locator("h2").first().textContent()));
  await next(page, dev, /Let’s begin/);
  await at(page, /What grade/);
  check(`${tag} back: re-entering shows saved answer + Next button`, (await opt(page, "Grade 8").getAttribute("aria-checked")) === "true" && (await dlg(page).getByRole("button", { name: /^Next/ }).count()) === 1);
  await next(page, dev, /^Next/);
  await at(page, /most interested/);
  check(`${tag} logic: grade 8 skips the fit question`, true);
  const pb = await dlg(page).locator("[role=progressbar]").getAttribute("aria-valuenow");
  check(`${tag} progress: advances`, Number(pb) >= 2, pb);
  if (dev === "desktop") await chooseKey(page, "Artificial intelligence"); else await choose(page, dev, "Artificial intelligence");
  await at(page, /built a project/);
  // Esc / Close then reopen resumes; browser Back closes
  await closeApp(page, dev);
  check(`${tag} nav: close removes #apply`, (await page.evaluate(() => location.hash)) === "");
  await openApp(page, dev, "b2c", "header").catch(async () => { await page.evaluate(() => scrollTo(0, 0)); await openApp(page, dev, "b2c"); });
  await at(page, /built a project/);
  check(`${tag} nav: reopening resumes at the same question`, true);
  await page.goBack(); await dlg(page).waitFor({ state: "detached" }).then(() => check(`${tag} nav: browser Back closes the application`, true)).catch(() => check(`${tag} nav: browser Back closes the application`, false));
  await openApp(page, dev, "b2c"); await at(page, /built a project/);
  if (dev === "mobile") { check(`${tag} mobile: options are tappable (≥44px) and fit`, (await opt(page, "Not yet").boundingBox()).height >= 44 && await dialogFits(page)); await shot(page, `${tag}-question`.replace("/", "_")); }
  await choose(page, dev, "They’ve built something");
  await at(page, /Tell us a little/);
  await dlg(page).locator("input").fill("A small trivia game");
  await next(page, dev);
  await at(page, /most like your child to gain/);
  for (const l of ["Confidence and independence", "Practical, in-demand skills", "A real body of work"]) await choose(page, dev, l, "checkbox");
  check(`${tag} multi: max 2 enforced with message`, /Choose up to 2/.test(await dlg(page).locator("[aria-live=assertive]").textContent()) && (await dlg(page).locator("button[role=checkbox][aria-checked=true]").count()) === 2);
  await next(page, dev, /^OK/);
  await at(page, /When would you like/);
  await press(dlg(page).getByRole("button", { name: "Back to previous question" }), dev); await at(page, /most like your child to gain/);
  check(`${tag} back: multi selection preserved`, (await dlg(page).locator("button[role=checkbox][aria-checked=true]").count()) === 2);
  await next(page, dev, /^OK/); await at(page, /When would you like/);
  if (dev === "desktop") await chooseKey(page, "As soon as the next cohort begins"); else await choose(page, dev, "As soon as the next cohort begins");
  await at(page, /\$1,250 per semester/);
  await choose(page, dev, "It depends on what’s included");
  await at(page, /What would help you decide/);
  check(`${tag} logic: price hesitation adds the follow-up`, true);
  await next(page, dev, /^Skip/); // optional → skip
  await at(page, /Where should we send/);
  await contactStep(page, dev, "b2c", { fields: { name: "Sam Parent" }, email: "sam.parent@example.com", phone: "" }, tag);
  const lead = await verifyStored("b2c", "sam.parent@example.com", tag, { offer: "student-ai-residency", campaign: `e2e-b2c-${dev}` });
  const iframeSrc = await dlg(page).locator("iframe").getAttribute("src");
  const u = new URL(iframeSrc);
  check(`${tag} calendar: embedded with prefill + campaign/UTM passthrough`, u.searchParams.get("name") === "Sam Parent" && u.searchParams.get("email") === "sam.parent@example.com" && u.searchParams.get("utm_campaign") === "nov" && u.searchParams.get("utm_source") === "ssanz", iframeSrc);
  check(`${tag} calendar: iframe requested from the calendar host`, (await state()).calendarHits.length >= 1);
  if (dev === "mobile") check(`${tag} mobile: booking step fits`, await dialogFits(page));
  await shot(page, `${tag}-booking`.replace("/", "_"));
  await press(page.getByRole("button", { name: /I’ve booked my time/ }), dev);
  await page.waitForURL("**/parents/confirmed");
  await page.waitForFunction(() => /Thank you, Sam/.test(document.querySelector("h1")?.textContent ?? ""));
  check(`${tag} confirmation: personalised, correct content`, /Thank you, Sam\./.test(await page.locator("h1").textContent()) && /what the call will cover/i.test(await page.locator("main").innerText()) && (await page.locator('a[href*="flintolabs.com/marketplace"]').count()) === 1);
  check(`${tag} confirmation: fits viewport`, await noHScroll(page));
  await sleep(500); await shot(page, `${tag}-confirmed`.replace("/", "_"));
  await verifyBooked("b2c", lead.leadId, tag);
  await page.goBack(); await page.waitForURL(/\/parents(\?|$)/);
  check(`${tag} nav: Back from confirmation lands on the funnel, application closed`, (await dlg(page).count()) === 0 && (await page.evaluate(() => location.hash)) === "");
  await finish(page, errors, tag, "b2c", dev);
  await perf(page, tag);
  await ctx.close();
}

// ───────── B2B journey ─────────
async function b2b(browser, dev) {
  const tag = `b2b/${dev}`; console.log(`\n▶ ${tag}`);
  await reset();
  const { ctx, page, errors } = await newPage(browser, dev, "b2b");
  await landing(page, "b2b", dev, tag);
  await ytVsl(page, dev, tag);
  await openApp(page, dev, "b2b");
  await at(page, /Tell us about your school/); await next(page, dev, /^Begin/);
  await at(page, /What type of school/);
  await choose(page, dev, "School group or network");
  await at(page, /How many schools are in the group/);
  check(`${tag} logic: school group inserts the group-size question`, true);
  await press(dlg(page).getByRole("button", { name: "Back to previous question" }), dev); await at(page, /What type of school/);
  check(`${tag} back: previous answer preserved`, (await opt(page, "School group or network").getAttribute("aria-checked")) === "true");
  await choose(page, dev, "Boarding school"); await sleep(80);
  await press(dlg(page).getByRole("button", { name: "Back to previous question" }), dev); await sleep(900);
  check(`${tag} auto-advance: Back during the delay cancels it`, /Tell us about your school/.test(await dlg(page).locator("h2").first().textContent()));
  await next(page, dev, /^Begin/); await at(page, /What type of school/);
  await next(page, dev, /^Next/); await at(page, /What is your role/);
  check(`${tag} logic: boarding school skips the group-size question`, true);
  if (dev === "desktop") await chooseKey(page, "Another role"); else await choose(page, dev, "Another role");
  await at(page, /What’s your role/);
  await next(page, dev); await sleep(300);
  check(`${tag} validation: required free-text role`, /fill this in/i.test(await dlg(page).locator("[aria-live=assertive]").textContent()));
  await dlg(page).locator("input").fill("Dean of studies"); await next(page, dev);
  await at(page, /how many teachers/);
  await choose(page, dev, "20–50"); await at(page, /Where are your teachers with AI/);
  await choose(page, dev, "Some use it, with no shared approach"); await at(page, /workshops to achieve/);
  for (const l of ["Confidence using AI day to day", "Less time on planning and admin", "Safe, responsible classroom use"]) await choose(page, dev, l, "checkbox");
  check(`${tag} multi: max 2 enforced`, (await dlg(page).locator("button[role=checkbox][aria-checked=true]").count()) === 2);
  await next(page, dev, /^OK/); await at(page, /When would you like to get started/);
  await choose(page, dev, "Next term"); await at(page, /Where should we send/);
  await contactStep(page, dev, "b2b", { fields: { institution: "Oak Hall School", website: "oakhall.edu", name: "Pat Lee" }, email: "pat.lee@gmail.com", phone: "" }, tag);
  const lead = await verifyStored("b2b", "pat.lee@gmail.com", tag, { offer: "teacher-ai-workshops", campaign: `e2e-b2b-${dev}` });
  check(`${tag} webhook: school fields + personal-email flag`, lead.lead.institution === "Oak Hall School" && lead.lead.website === "https://oakhall.edu" && lead.lead.personalEmailDomain === true, JSON.stringify(lead.lead));
  check(`${tag} webhook: answers carry the new workshop questions`, ["type", "role", "roleOther", "teachers", "experience", "goals", "timeframe"].every((k) => k in lead.answers) && !("campuses" in lead.answers), Object.keys(lead.answers).join(","));
  const src = new URL(await dlg(page).locator("iframe").getAttribute("src"));
  check(`${tag} calendar: Calendly embed params + UTM passthrough`, src.hostname === "calendly.com" && src.searchParams.get("embed_domain") === "localhost" && src.searchParams.get("embed_type") === "Inline" && src.searchParams.get("utm_campaign") === "nov" && src.searchParams.get("name") === "Pat Lee", src.toString());
  check(`${tag} calendar: no manual "I booked" shortcut for Calendly (auto-detected)`, (await page.getByText("I’ve booked my time").count()) === 0 && (await page.getByText("Email me times instead").count()) === 1);
  if (dev === "mobile") check(`${tag} mobile: booking step fits`, await dialogFits(page));
  await shot(page, `${tag}-booking`.replace("/", "_"));
  await press(dlg(page).frameLocator("iframe").locator("#confirm"), dev);   // stub posts calendly.event_scheduled from the calendly.com origin
  await page.waitForURL("**/schools/confirmed");
  await page.waitForFunction(() => /Thank you, Pat/.test(document.querySelector("h1")?.textContent ?? ""));
  const ct = await page.locator("main").innerText();
  check(`${tag} confirmation: personalised workshop content, no student products`, /workshop conversation/i.test(ct) && /what we’ll discuss/i.test(ct) && (await page.locator("main img").count()) === 0 && !/marketplace|\$\d/i.test(ct));
  check(`${tag} confirmation: fits viewport`, await noHScroll(page));
  await sleep(500); await shot(page, `${tag}-confirmed`.replace("/", "_"));
  await verifyBooked("b2b", lead.leadId, tag);
  await finish(page, errors, tag, "b2b", dev);
  await perf(page, tag);
  await ctx.close();
}

// ───────── tablet + API hardening ─────────
async function tablet(browser) {
  console.log("\n▶ tablet landing");
  for (const f of ["b2c", "b2b"]) {
    const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, baseURL: BASE });
    const page = await ctx.newPage();
    await page.goto(`/${f === "b2c" ? "parents" : "schools"}`, { waitUntil: "networkidle" }); await scrollThrough(page); await sleep(1200);
    check(`tablet/${f}: no horizontal scroll`, await noHScroll(page));
    await shot(page, `tablet_${f}`); await ctx.close();
  }
}

async function api() {
  console.log("\n▶ API hardening");
  await reset();
  const post = (body, headers = {}, port = APP) => fetch(`http://localhost:${port}/api/lead`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const good = { funnel: "b2c", leadId: "api-1", stage: "qualified", attribution: { campaign: "api" }, answers: { grade: "8", interest: "ai", experience: "none", gain: ["skills"], start: "next", investment: "yes", contact: { name: "Api Test", email: "api@example.com", consent: "yes" } } };
  check("api: cross-origin POST rejected (403)", (await post(good, { origin: "https://evil.example" })).status === 403);
  check("api: invalid answers rejected (422)", (await post({ ...good, answers: { ...good.answers, grade: "99" } })).status === 422);
  check("api: unknown funnel rejected (400)", (await post({ funnel: "zzz", leadId: "x" })).status === 400);
  check("api: malformed JSON rejected (400)", (await post("not json")).status === 400);
  check("api: oversized body rejected (413)", (await post("x".repeat(30000))).status === 413);
  check("api: invalid booking status rejected (422)", (await post({ funnel: "b2c", leadId: "api-1", stage: "booking", bookingStatus: "hacked", contact: { name: "A", email: "a@b.co" } })).status === 422);
  const before = (await state()).webhook.length;
  check("api: honeypot returns ok but stores nothing", (await post({ ...good, hp_field: "bot" })).status === 200 && (await state()).webhook.length === before);
  const ok = await post(good, { origin: BASE });
  check("api: valid lead accepted and stored in webhook + supabase", ok.status === 200 && (await state()).webhook.some((w) => w.body.leadId === "api-1" && w.sigOk) && !!(await state()).supabase["api-1"]);
  await failMode(true);
  check("api: all sinks down → 502, visitor can retry", (await post(good)).status === 502);
  await failMode(false);
  // one sink down is tolerated: the lead is still stored
  const s2 = { ...good, leadId: "api-2" };
  check("api: valid lead accepted again after recovery", (await post(s2)).status === 200);
  // default configuration (no FUNNELS_LIVE): only the schools funnel is public
  const get = (path) => fetch(`http://localhost:${NOSINK}${path}`, { redirect: "manual" });
  const root = await get("/");
  check("live default: / redirects to /schools", root.status >= 300 && root.status < 400 && /\/schools$/.test(root.headers.get("location") ?? ""), `${root.status} ${root.headers.get("location")}`);
  check("live default: /schools is public (200)", (await get("/schools")).status === 200 && (await get("/schools/confirmed")).status === 200);
  check("live default: /parents and /parents/confirmed return 404", (await get("/parents")).status === 404 && (await get("/parents/confirmed")).status === 404);
  check("api: production with no sink configured refuses (503), never silently drops", (await post(good, {}, NOSINK)).status === 503);
}

// ───────── orchestration ─────────
function serve(port, env) {
  // detached + group kill: `npx` spawns a child next-server that would otherwise outlive the run and serve a stale build next time
  const p = spawn("npx", ["next", "start", "-p", String(port)], { cwd: ROOT, env: { ...process.env, ...env }, stdio: "ignore", detached: true });
  p.stop = () => { try { process.kill(-p.pid); } catch {} };
  return p;
}
async function waitUp(port) { for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${port}/schools`)).ok) return; } catch {} await sleep(500); } throw new Error("server did not start on " + port); }

(async () => {
  if (!process.env.SKIP_BUILD) {
    console.log("building production bundle…");
    execSync("npx next build", { cwd: ROOT, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_CALENDAR_URL_B2C: `http://localhost:${MOCK}/cal`, NEXT_PUBLIC_CALENDAR_URL_B2B: "https://calendly.com/e2e-test/intro" } });
  }
  const mockServer = await mock.start(MOCK);
  const app = serve(APP, { FUNNELS_LIVE: "b2c,b2b", LEAD_WEBHOOK_URL: `http://localhost:${MOCK}/lead`, LEAD_WEBHOOK_SECRET: mock.SECRET, SUPABASE_URL: `http://localhost:${MOCK}`, SUPABASE_SERVICE_ROLE_KEY: mock.SB_KEY });
  const bare = serve(NOSINK, { LEAD_WEBHOOK_URL: "", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" });
  let browser;
  try {
    await waitUp(APP); await waitUp(NOSINK);
    browser = await chromium.launch();
    const only = process.env.ONLY; // e.g. ONLY=b2b/mobile
    for (const dev of ["desktop", "mobile"]) for (const [f, fn] of [["b2c", b2c], ["b2b", b2b]]) if (!only || only === `${f}/${dev}`) await fn(browser, dev);
    if (!only) { await tablet(browser); await api(); }
  } finally {
    await browser?.close(); app.stop(); bare.stop(); mockServer.close();
  }
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length}/${results.length} checks passed${bad.length ? `, ${bad.length} FAILED:` : ""}`);
  bad.forEach((r) => console.log(`  ✗ ${r.name} → ${r.detail}`));
  console.log(`screenshots: ${OUT}`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
