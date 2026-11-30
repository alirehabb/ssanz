import type { Product, Quote } from "./types";

/** Verified facts, taken from flintolabs.com (pricing, college-credit, mentors pages). Edit here once; both funnels update. */
export const FACTS = {
  price: "$1,250",
  priceUnit: "per semester",
  priceNote: "Enroll one semester at a time. Cancel after any semester.",
  guarantee: {
    title: "Ship something, or the semester is free.",
    // Approved terms, verbatim from the published pricing page.
    terms: "If your child finishes Semester 1 without a working app they built, even after attending the weekly sessions, we refund the tuition in full.",
  },
  college: "College credits for a STEM course from CU Denver, through the LivedX partnership. Eligible after successful completion of Semester 2; registration and credit fees are covered. Students must be at least 13 to enroll on LivedX.",
  cohorts: "Cohorts start in January, April, July and October. Twenty seats each.",
  credibility: ["Rated 5.0 on Google", "Featured in VoyageDenver", "TiE Women Colorado 2025 Finalist", "College credit through CU Denver"],
  founders: [
    { name: "Janani Vasudevan", role: "CEO & Co-founder", bio: "Led engineering teams at Microsoft and Twilio, building AI products used by millions. Twenty years across engineering and product." },
    { name: "Ayesha Hameed", role: "CTO & Co-founder", bio: "CTO of an insurtech startup, with deep workforce-technology experience from ADP, GEP and workforce startups. She has spent her career on the hiring side." },
  ],
  advisors: "Problem statements come from engineering and product leaders at Meta, Google and other Fortune 500 companies, startup founders, and area experts.",
  semesters: [
    { n: "01", name: "Innovator Track", line: "Building with AI from a blank page. Their first working app." },
    { n: "02", name: "Startup School", line: "Their own idea, taken all the way to a pitch. Unlocks college credit." },
    { n: "03", name: "Residency", line: "A real problem from an industry leader, presented at Demo Day." },
    { n: "04", name: "Residency II", line: "A second domain: research, analytics, product or code." },
  ],
} as const;

/** Stills are frames from the demo clips Flintolabs publishes for each student's product. */
export const PRODUCTS: Product[] = [
  { name: "College Buddy", by: "Mithra · Grade 8", line: "An AI college guidance app that cuts through the overwhelm of finding a school that fits.", img: "/work/Collegebuddy.jpg" },
  { name: "Folio", by: "Arav · Grade 10", line: "A stock portfolio tracker designed for teenagers.", img: "/work/folio.jpg" },
  { name: "ClefShift", by: "Mathumitaa · Grade 10", line: "Transposes sheet music between clefs, for any instrument.", img: "/work/Clefshift.jpg" },
  { name: "Puppy Speak", by: "Hamsavardini · Grade 7", line: "A dog training and care app that answers the questions new owners actually ask.", img: "/work/puppy-speak.jpg" },
  { name: "StyleAI", by: "Grade 10 · New Jersey", line: "An AI stylist that recommends outfits from the clothes already in your closet.", img: "/work/style-ai.jpg" },
  { name: "CarGenie", by: "Grade 11 · North Carolina", line: "A car-buying assistant that surfaces the hidden fees.", img: "/work/car-genie.jpg" },
  { name: "MorningBoost", by: "Grade 6 · New York", line: "An accountability app for students who want to start the day with momentum.", img: "/work/morning-boost.jpg" },
];

/** Reproduced verbatim from Flintolabs' Google reviews (excerpts joined with an ellipsis). */
export const PARENT_QUOTES: Quote[] = [
  { text: "Flintolabs is hands-down one of the best educational investments we have made for our daughter who is a freshman.", who: "Rahul Verma", role: "Parent · Google review" },
  { text: "In one short week, my daughter learned different AI tools (beyond ChatGPT), the process of business cycle from concept, to pitch, and even participated in a live pitch. We’ve done a lot of camps and classes, in-person and virtual, and this is by far the best one.", who: "Alvina Lo", role: "Parent · Google review" },
  { text: "We feel very lucky to have worked with the founders, they have been wonderful role models for the students and a great help to parents navigating this journey for the first time.", who: "Namita Bajoria", role: "Parent · Google review" },
];

export const STUDENT_QUOTE: Quote = {
  text: "It wasn’t just AI. It was the fact that I was applying it, not just reading about it. I came out saying this is something I can genuinely put toward my college apps, and mean it.",
  who: "Tanish Pai",
  role: "Admitted to UNC Chapel Hill",
};

export const LINKS = {
  marketplace: "https://www.flintolabs.com/marketplace",
  demoDay: "https://www.flintolabs.com/demo-day",
  mentors: "https://www.flintolabs.com/mentors",
  pricing: "https://www.flintolabs.com/pricing",
  collegeCredit: "https://www.flintolabs.com/college-credit",
};
