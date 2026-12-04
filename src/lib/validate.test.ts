import test from "node:test";
import assert from "node:assert/strict";
import { validateAll, validateField, normalizeUrl, visibleQuestions } from "./validate";
import { b2c } from "../config/b2c";
import { b2b } from "../config/b2b";
import { calendarSrc, isCalendly, normalizeCalendarUrl } from "./calendar";

const contact = { name: "Sam Parent", email: "sam@example.com", consent: "yes" };

test("fields", () => {
  assert.equal(validateField({ name: "e", label: "", type: "email", required: true }, "nope"), "Please enter a valid email address.");
  assert.equal(validateField({ name: "p", label: "", type: "tel" }, ""), null);
  assert.equal(validateField({ name: "u", label: "", type: "url", required: true }, "school.edu"), null);
  assert.equal(normalizeUrl("school.edu"), "https://school.edu");
});

test("b2c conditional steps appear and disappear", () => {
  const ids = (a: any) => visibleQuestions(b2c.application.questions, a).map((q) => q.id);
  assert.ok(!ids({}).includes("gradeFit"));
  assert.ok(ids({ grade: "below-6" }).includes("gradeFit"));
  assert.ok(ids({ experience: "built" }).includes("experienceDetail"));
  assert.ok(!ids({ experience: "none" }).includes("experienceDetail"));
  assert.ok(ids({ investment: "depends" }).includes("investmentNote"));
});

test("b2c full valid lead passes; hidden answers dropped", () => {
  const r = validateAll(b2c, { grade: "8", interest: "ai", experience: "none", experienceDetail: "stale", gain: ["confidence"], start: "next", investment: "yes", contact });
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.clean.experienceDetail, undefined);
});

test("b2c rejects missing consent and bad option", () => {
  const base = { grade: "8", interest: "ai", experience: "none", gain: ["confidence"], start: "next", investment: "yes" };
  assert.ok(!validateAll(b2c, { ...base, contact: { ...contact, consent: "" } }).ok);
  assert.ok(!validateAll(b2c, { ...base, grade: "99", contact }).ok);
  assert.ok(!validateAll(b2c, { ...base, gain: ["a", "b", "c"], contact }).ok);
});

test("b2b conditional campuses + role other", () => {
  const base = { type: "network", campuses: "2-3", role: "other", roleOther: "Dean", teachers: "20-50", experience: "new", goals: ["confidence", "time"], timeframe: "term",
    contact: { institution: "Oak Hall", website: "oakhall.edu", name: "A B", email: "a@oak.edu", consent: "yes" } };
  assert.ok(validateAll(b2b, base).ok);
  const { campuses, ...noCampuses } = base;
  assert.ok(!validateAll(b2b, noCampuses).ok);              // network requires campuses
  assert.ok(validateAll(b2b, { ...noCampuses, type: "boarding", role: "head", roleOther: undefined } as never).ok); // both conditionals hidden
  assert.ok(!validateAll(b2b, { ...base, goals: ["a", "b", "c"] }).ok); // max 2
});

test("b2b is the teacher-workshop offer and carries no student-product or pricing content", () => {
  assert.equal(b2b.offer, "teacher-ai-workshops");
  const text = JSON.stringify([b2b.hero, b2b.journey, b2b.confirmation, b2b.application.questions.map((q) => [q.title, q.help, "options" in q ? q.options : []])]);
  assert.ok(!/\$\d|1,250|per semester|marketplace|student-built/i.test(text));
  assert.match(text, /teachers/i);
});

test("every funnel has exactly one submit step and it is the contact step", () => {
  for (const c of [b2c, b2b]) {
    const subs = c.application.questions.filter((q) => q.kind === "fields" && q.submit);
    assert.equal(subs.length, 1);
    assert.equal(subs[0].id, "contact");
  }
});

test("calendar src: prefill, utm passthrough, Calendly embed params", () => {
  const a = { campaign: "ssanz-01", utm_source: "email", landingPath: "/schools", firstTouchAt: "x" };
  const u = new URL(calendarSrc("https://calendly.com/flinto/intro", { name: "Pat Lee", email: "p@oak.edu" }, a, "funnels.example.com"));
  assert.equal(u.searchParams.get("name"), "Pat Lee");
  assert.equal(u.searchParams.get("utm_campaign"), "ssanz-01"); // falls back to the SSANZ campaign id
  assert.equal(u.searchParams.get("utm_source"), "email");
  assert.equal(u.searchParams.get("embed_domain"), "funnels.example.com");
  const o = new URL(calendarSrc("https://cal.com/flinto/intro", { name: "", email: "" }, a, "h"));
  assert.equal(o.searchParams.get("embed_domain"), null);
  assert.equal(new URL(calendarSrc("https://cal.com/x", { name: "", email: "" }, a, "h", "schools")).searchParams.get("utm_content"), "schools"); // shared calendar: funnel tag
  assert.equal(new URL(calendarSrc("https://cal.com/x", { name: "", email: "" }, { ...a, utm_content: "v2" }, "h", "schools")).searchParams.get("utm_content"), "v2"); // never overrides a campaign utm_content
  assert.ok(isCalendly("https://calendly.com/x") && isCalendly("https://sub.calendly.com/x") && !isCalendly("https://evilcalendly.com/x"));
});

test("Google appointment links are converted to the embeddable form; other links untouched", () => {
  const id = "AcZss123";
  const want = `https://calendar.google.com/calendar/appointments/schedules/${id}?gv=true`;
  for (const u of [`https://calendar.google.com/appointments/schedules/${id}`, `https://calendar.google.com/calendar/appointments/schedules/${id}`, `https://calendar.google.com/calendar/u/0/appointments/schedules/${id}`, `https://calendar.google.com/appointments/schedules/${id}?gv=true`])
    assert.equal(normalizeCalendarUrl(u), want, u);
  assert.equal(normalizeCalendarUrl("https://calendly.com/flinto/intro"), "https://calendly.com/flinto/intro");
  assert.equal(normalizeCalendarUrl("not a url"), "not a url");
});
