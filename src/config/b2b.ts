import type { FunnelConfig } from "./types";
import { LINKS } from "./shared";

/**
 * B2B offer: hands-on AI professional-development workshops for teachers at private, independent and boarding schools.
 * Copy is drafted from the brief plus facts Flintolabs already publishes. Anything workshop-specific (format, length,
 * price, outcomes) is deliberately NOT stated: it is shaped in conversation. Flintolabs must approve this copy.
 */
export const b2b: FunnelConfig = {
  id: "b2b",
  route: "/schools",
  audience: "schools",
  offer: "teacher-ai-workshops",
  brandLabel: "Flintolabs for Schools",
  hero: {
    eyebrow: "Flintolabs for schools",
    headline: ["Hands-on AI workshops", "for the teachers at"],
    emphasis: "your school.",
    supporting: "Professional development where teachers learn AI by working with it directly. Built for private, independent and boarding schools by the team behind the Flintolabs AI residency.",
    cta: "Book a workshop conversation",
    microcopy: "about two minutes · then choose a time",
  },
  vsl: { youtube: "SF2ItI9j8N0", title: "AI for your teachers, hands-on", kicker: "A short introduction for school leaders" },
  journey: {
    eyebrow: "How teachers learn",
    title: "Teachers learn AI by working with it.",
    stages: [
      { key: "Idea", label: "Idea", line: "Start from a real task from a teacher’s own work, not a demo." },
      { key: "Build", label: "Build", line: "Work with AI directly, hands-on, to make something usable." },
      { key: "Validate", label: "Validate", line: "Check the result with professional judgment. See where AI helps and where it doesn’t." },
      { key: "Ship", label: "Ship", line: "Put it to work in a real lesson, resource or routine." },
      { key: "Present", label: "Present", line: "Share it with colleagues so good practice spreads across the school." },
    ],
  },
  application: {
    calendarUrlEnv: "B2B",
    intro: { title: "Tell us about your school.", body: "A few short questions so the workshop conversation is relevant from the first minute. About two minutes.", cta: "Begin" },
    booking: { title: "Choose a time to talk.", body: "A conversation with the Flintolabs team about whether and how hands-on AI workshops could work for your teachers. Formats and pricing are shaped together, not presumed." },
    questions: [
      { id: "type", kind: "single", title: "What type of school are you with?", autoAdvance: true,
        options: [
          { value: "independent", label: "Independent school" }, { value: "private", label: "Private school" },
          { value: "boarding", label: "Boarding school" }, { value: "network", label: "School group or network" }, { value: "other", label: "Another kind of school" },
        ] },
      { id: "campuses", kind: "single", title: "How many schools are in the group?", autoAdvance: true,
        showIf: (a) => a.type === "network",
        options: [{ value: "2-3", label: "2–3" }, { value: "4-10", label: "4–10" }, { value: "10+", label: "More than 10" }] },
      { id: "role", kind: "single", title: "What is your role?", autoAdvance: true,
        options: [
          { value: "head", label: "Head of school or principal" }, { value: "innovation", label: "Director of innovation or technology" },
          { value: "pd", label: "Curriculum, academic or PD lead" }, { value: "admin", label: "School administrator" }, { value: "other", label: "Another role" },
        ] },
      { id: "roleOther", kind: "text", title: "What’s your role?", maxLength: 80, placeholder: "e.g. Dean of studies",
        showIf: (a) => a.role === "other" },
      { id: "teachers", kind: "single", title: "Roughly how many teachers might take part?", help: "A rough range is fine.", autoAdvance: true,
        options: [{ value: "<20", label: "Fewer than 20" }, { value: "20-50", label: "20–50" }, { value: "50-100", label: "50–100" }, { value: "100+", label: "More than 100" }, { value: "unsure", label: "Not sure yet" }] },
      { id: "experience", kind: "single", title: "Where are your teachers with AI today?", autoAdvance: true,
        options: [
          { value: "new", label: "Mostly new to it" }, { value: "some", label: "Some use it, with no shared approach" },
          { value: "many", label: "Many use it regularly" }, { value: "policy", label: "We have a policy but little practice" },
        ] },
      { id: "goals", kind: "multi", max: 2, title: "What would you most like the workshops to achieve?", help: "Choose up to two.",
        options: [
          { value: "confidence", label: "Confidence using AI day to day" }, { value: "time", label: "Less time on planning and admin" },
          { value: "responsible", label: "Safe, responsible classroom use" }, { value: "aligned", label: "A shared approach across staff" },
          { value: "policy", label: "Support for an AI policy or review" }, { value: "other", label: "Something else" },
        ] },
      { id: "timeframe", kind: "single", title: "When would you like to get started?", autoAdvance: true,
        options: [{ value: "month", label: "Within a month" }, { value: "term", label: "This term" }, { value: "next-term", label: "Next term" }, { value: "year", label: "Next academic year" }, { value: "exploring", label: "Just exploring" }] },
      { id: "contact", kind: "fields", title: "Where should we send the details?", submit: true,
        fields: [
          { name: "institution", label: "School name", type: "text", required: true, autoComplete: "organization" },
          { name: "website", label: "School website", type: "url", required: true, placeholder: "school.edu", autoComplete: "url" },
          { name: "name", label: "Your name", type: "text", required: true, autoComplete: "name" },
          { name: "email", label: "Work email", type: "email", required: true, autoComplete: "email" },
          { name: "phone", label: "Phone (optional)", type: "tel", autoComplete: "tel" },
        ],
        consent: { text: "I agree that Flintolabs and its marketing partner SSANZ Growth AI may contact me about AI workshops for our teachers. I can opt out at any time." } },
    ],
  },
  confirmation: {
    eyebrow: "Conversation scheduled",
    title: (n) => (n ? `Thank you, ${n}.` : "Thank you."),
    steps: [
      { title: "Confirmation in your inbox", body: "A calendar invitation is on its way from the booking tool you just used." },
      { title: "We review your context", body: "The Flintolabs team will read your answers so the conversation is specific to your school." },
      { title: "A workshop conversation", body: "Exploratory and unhurried, with the right people from your side welcome to join." },
    ],
    agenda: { title: "What we’ll discuss", items: ["Where your teachers are with AI today and what you want them to be able to do", "Workshop formats that could fit your calendar", "Who would take part, and how many", "What hands-on practice would look like for your staff", "Implementation requirements and pricing, which are shaped to your school rather than listed"] },
    prepare: { title: "How to prepare", items: ["Think about which teachers or departments would start", "Note any AI policy or review you have planned", "Bring colleagues who would be involved in the decision"] },
    explore: { title: "In the meantime, meet the team", body: "The founders behind Flintolabs have shipped AI products at Microsoft, Twilio and enterprise startups.", links: [{ label: "Meet the founders", href: LINKS.mentors }] },
  },
};
