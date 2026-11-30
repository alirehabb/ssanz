import test from "node:test";
import assert from "node:assert/strict";
import { validateAll, validateField, normalizeUrl, visibleQuestions } from "./validate";
import { b2c } from "../config/b2c";
import { b2b } from "../config/b2b";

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
  const base = { type: "network", campuses: "2-3", role: "other", roleOther: "Dean", size: "500-1000", grades: "9-12", initiative: "pilot", participants: "20-50", timeframe: "term",
    contact: { institution: "Oak", website: "oak.edu", name: "A B", email: "a@oak.edu", consent: "yes" } };
  assert.ok(validateAll(b2b, base).ok);
  const { campuses, ...noCampuses } = base;
  assert.ok(!validateAll(b2b, noCampuses).ok);
});
