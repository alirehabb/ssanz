import type { FunnelConfig } from "./types";
import { LINKS } from "./shared";

const gradeOptions = ["6", "7", "8", "9", "10", "11", "12"].map((g) => ({ value: g, label: `Grade ${g}` }));

export const b2c: FunnelConfig = {
  id: "b2c",
  route: "/parents",
  audience: "parents",
  brandLabel: "Flintolabs",
  hero: {
    eyebrow: "The pre-college AI residency",
    headline: ["What if your child", "built something"],
    emphasis: "real",
    tail: "before graduating high school?",
    supporting: "A hands-on AI residency where students turn their ideas into real products, work alongside industry mentors, and develop the confidence to create their own future.",
    cta: "Explore the residency",
    microcopy: "Eight short questions · about two minutes · then pick a time",
  },
  vsl: { src: undefined, captionsSrc: undefined, title: "Inside the residency", kicker: "A short introduction for parents", posterVariant: "warm" },
  journey: {
    eyebrow: "How a semester moves",
    title: "From a blank page to a product with their name on it.",
    stages: [
      { key: "Idea", label: "Idea", line: "They start with a problem they actually care about, not an assignment." },
      { key: "Build", label: "Build", line: "With AI as the coworker, never the author. They direct it and own what ships." },
      { key: "Validate", label: "Validate", line: "Real people try it. Their mentors push back. They learn to take feedback well." },
      { key: "Ship", label: "Ship", line: "A working product, published under their name for anyone to use." },
      { key: "Present", label: "Present", line: "Demo Day. They present to the people who set the problem." },
    ],
  },
  application: {
    calendarUrlEnv: "B2C",
    intro: { title: "A few quick questions.", body: "So we can make the introduction call genuinely useful for your family. It takes about two minutes.", cta: "Let’s begin" },
    booking: { title: "Pick a time that suits you.", body: "A twenty-minute introduction call with the Flintolabs team. No pitch; we’ll talk through what your child would work on and whether it’s right for them." },
    questions: [
      { id: "grade", kind: "single", title: "What grade is your child in right now?", help: "The residency is designed for grades 6–12.", autoAdvance: true,
        options: [{ value: "below-6", label: "Below 6th grade" }, ...gradeOptions, { value: "other", label: "Something else" }] },
      { id: "gradeFit", kind: "single", title: "The residency is built for grades 6–12. Would you still like a conversation?", help: "We’re happy to talk it through, and we’ll tell you honestly whether it fits yet.", autoAdvance: true,
        showIf: (a) => a.grade === "below-6" || a.grade === "other",
        options: [{ value: "yes", label: "Yes, I’d still like to talk" }, { value: "later", label: "Keep me posted for later" }] },
      { id: "interest", kind: "single", title: "What is your child most interested in?", autoAdvance: true,
        options: [
          { value: "ai", label: "Artificial intelligence" }, { value: "entrepreneurship", label: "Entrepreneurship" },
          { value: "apps", label: "Building apps and products" }, { value: "tech", label: "Technology and engineering" },
          { value: "exploring", label: "Still exploring" },
        ] },
      { id: "experience", kind: "single", title: "Has your child built a project or used AI tools before?", help: "Any answer is fine. Semester 1 starts from a blank page and needs no coding experience.", autoAdvance: true,
        options: [{ value: "none", label: "Not yet" }, { value: "tools", label: "They’ve used AI tools" }, { value: "built", label: "They’ve built something" }] },
      { id: "experienceDetail", kind: "text", title: "Tell us a little about it.", help: "Optional. A sentence is plenty.", optional: true, maxLength: 300, placeholder: "A game, a school project, a website…",
        showIf: (a) => a.experience === "tools" || a.experience === "built" },
      { id: "gain", kind: "multi", max: 2, title: "What would you most like your child to gain?", help: "Choose up to two.",
        options: [
          { value: "confidence", label: "Confidence and independence" }, { value: "skills", label: "Practical, in-demand skills" },
          { value: "portfolio", label: "A real body of work" }, { value: "college", label: "A stronger college story" },
          { value: "mentors", label: "Time with people who’ve built things" }, { value: "interest", label: "A way to test a real interest" },
        ] },
      { id: "start", kind: "single", title: "When would you like your child to get started?", help: "Cohorts begin in January, April, July and October.", autoAdvance: true,
        options: [{ value: "next", label: "As soon as the next cohort begins" }, { value: "3-6", label: "In the next few months" }, { value: "later", label: "Later this year or beyond" }, { value: "unsure", label: "Not sure yet" }] },
      { id: "investment", kind: "single", title: "The residency is currently $1,250 per semester. Does that sit within what you’d expect to invest in an extracurricular?", help: "Includes live small-group sessions led by the founders, all-week mentor access, a shipped product, and CU Denver credit fees from Semester 2. Cancel after any semester.", autoAdvance: true,
        options: [{ value: "yes", label: "Yes, that works" }, { value: "depends", label: "It depends on what’s included" }, { value: "learn", label: "I’d like to learn more first" }] },
      { id: "investmentNote", kind: "text", title: "What would help you decide?", help: "Optional. We’ll make sure the call covers it.", optional: true, maxLength: 300,
        showIf: (a) => a.investment === "depends" || a.investment === "learn" },
      { id: "contact", kind: "fields", title: "Where should we send the details?", help: "Just you, the parent or guardian. We don’t need anything about your child.", submit: true,
        fields: [
          { name: "name", label: "Your name", type: "text", required: true, autoComplete: "name", placeholder: "Full name" },
          { name: "email", label: "Email", type: "email", required: true, autoComplete: "email", placeholder: "you@example.com" },
          { name: "phone", label: "Phone (optional)", type: "tel", autoComplete: "tel", placeholder: "Only if you’d like a text reminder" },
        ],
        consent: { text: "I agree that Flintolabs and its marketing partner SSANZ Growth AI may contact me about the residency. I can opt out at any time." } },
    ],
  },
  confirmation: {
    eyebrow: "You’re booked",
    title: (n) => (n ? `Thank you, ${n}.` : "Thank you."),
    steps: [
      { title: "Check your inbox", body: "A calendar invitation and confirmation are on their way from the booking tool you just used." },
      { title: "We’ll prepare for you", body: "The Flintolabs team will read your answers so the call starts from what matters to your family." },
      { title: "A twenty-minute conversation", body: "Relaxed, no pitch. You’ll leave knowing what your child would work on and who they’d work with." },
    ],
    agenda: { title: "What the call will cover", items: ["What your child would build in Semester 1, and what comes after", "Who they’d learn from: the founders and the advisor bench", "How the weekly rhythm fits around school", "College credit, the shipping guarantee and how enrollment works", "Whether this is the right fit, and honest next steps if not"] },
    prepare: { title: "How you can prepare", items: ["Ask your child what they’d build if they could build anything", "Note any questions about time, cost or college credit", "If you can, have them join for the first minutes. It’s their residency."] },
    explore: { title: "While you wait, see what students have built", body: "Every product below was designed, built and shipped by the student who made it.",
      links: [{ label: "Browse the student marketplace", href: LINKS.marketplace }, { label: "Watch a Demo Day pitch", href: LINKS.demoDay }] },
  },
};
