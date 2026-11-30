import type { Answers, Field, FunnelConfig, Question } from "@/config/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FREE_MAIL = new Set(["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "aol.com", "proton.me", "protonmail.com"]);

export const isFreeMail = (email: string) => FREE_MAIL.has(email.split("@")[1]?.toLowerCase() ?? "");

/** Adds https:// to bare domains so "school.edu" is accepted. */
export function normalizeUrl(v: string): string {
  const s = v.trim();
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function validateField(f: Field, raw: string | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return f.required ? "Please fill this in." : null;
  if (v.length > 200) return "That’s a little long.";
  if (f.type === "email" && !EMAIL.test(v)) return "Please enter a valid email address.";
  if (f.type === "tel" && !/^[+()\d][\d\s().-]{6,19}$/.test(v)) return "Please enter a valid phone number.";
  if (f.type === "url") {
    try { const u = new URL(normalizeUrl(v)); if (!u.hostname.includes(".")) throw 0; } catch { return "Please enter a valid website, like school.edu."; }
  }
  if (f.type === "text" && f.required && v.length < 2) return "Please fill this in.";
  return null;
}

/** Returns an error message for a single step, or null if it is valid. Field errors are keyed by field name. */
export function validateStep(q: Question, answers: Answers): string | Record<string, string> | null {
  const v = answers[q.id];
  switch (q.kind) {
    case "single":
      return typeof v === "string" && q.options.some((o) => o.value === v) ? null : "Please choose an option.";
    case "multi": {
      const arr = Array.isArray(v) ? v : [];
      if (!arr.length) return "Please choose at least one.";
      if (arr.some((x) => !q.options.some((o) => o.value === x))) return "Please choose from the options.";
      return q.max && arr.length > q.max ? `Choose up to ${q.max}.` : null;
    }
    case "text": {
      const s = typeof v === "string" ? v.trim() : "";
      if (!s) return q.optional ? null : "Please fill this in.";
      return s.length > (q.maxLength ?? 300) ? "That’s a little long." : null;
    }
    case "fields": {
      const obj = (typeof v === "object" && !Array.isArray(v) && v) || {};
      const errs: Record<string, string> = {};
      for (const f of q.fields) {
        const e = validateField(f, (obj as Record<string, string>)[f.name]);
        if (e) errs[f.name] = e;
      }
      if (q.consent && (obj as Record<string, string>).consent !== "yes") errs.consent = "Please confirm to continue.";
      return Object.keys(errs).length ? errs : null;
    }
  }
}

/** Server-side: every *visible* question must validate. Hidden (conditional) answers are dropped. */
export function validateAll(cfg: FunnelConfig, answers: Answers): { ok: true; clean: Answers } | { ok: false; errors: Record<string, unknown> } {
  const clean: Answers = {};
  const errors: Record<string, unknown> = {};
  for (const q of cfg.application.questions) {
    if (q.showIf && !q.showIf(clean)) continue;
    const e = validateStep(q, answers);
    if (e) errors[q.id] = e;
    else if (answers[q.id] !== undefined) clean[q.id] = answers[q.id];
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, clean };
}

export const visibleQuestions = (qs: Question[], a: Answers) => qs.filter((q) => !q.showIf || q.showIf(a));
