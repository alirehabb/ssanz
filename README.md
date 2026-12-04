# Flintolabs acquisition funnels

Two focused booking-funnel landing pages on one shared engine (Next.js 15, TypeScript, Tailwind v4, Motion).

| Funnel | Offer | Route | Confirmation |
|---|---|---|---|
| B2C, parents | Student AI residency (grades 6–12) | `/parents` | `/parents/confirmed` |
| B2B, schools | Hands-on AI professional-development workshops for teachers at private, independent and boarding schools | `/schools` | `/schools/confirmed` |

Each is a short landing page (opening statement, VSL, journey strip, proof, CTA) that opens a full-screen, one-question-at-a-time
application, then booking, then a confirmation. The schools application is three taps plus a phone number; the calendar collects name and email. The school funnel contains no student products and no pricing. `/` redirects to `/parents`.

```bash
npm i
cp .env.example .env.local   # fill in real values
npm run dev                  # http://localhost:3000/parents?cid=test&utm_source=ssanz
npm test                     # validation, conditional logic, calendar URL tests
npm run e2e                  # builds, then drives BOTH funnels end to end (desktop + iPhone profile) against mock integrations
```

## Where things live
- `src/config/b2c.ts`, `b2b.ts`: copy, questions, conditional rules, confirmation content, VSL defaults.
- `src/config/shared.ts`: verified Flintolabs facts (price, guarantee, college credit, founders, products, quotes).
- `src/app/globals.css` (`@theme`): design tokens. Fonts in `src/app/layout.tsx`.
- `src/components/funnel/`: `Application.tsx` (shared engine), `Booking.tsx`, `VslPlayer.tsx` (shared player), **`ParentsVsl.tsx` and `SchoolsVsl.tsx` (one dedicated component per VSL)**, `Journey.tsx`, `Products.tsx` (B2C only), `Sections.tsx`, `Confirmation.tsx`.
- `src/lib/`: `validate.ts` (shared client/server), `attribution.ts`, `analytics.ts`, `calendar.ts`, `vsl.ts`.
- `src/app/api/lead/route.ts`: lead endpoint. `supabase/funnel_leads.sql`: optional storage table. `e2e/`: end-to-end harness.

## Dropping in the two VSLs
Each funnel has its own component (`ParentsVsl`, `SchoolsVsl`). Set these (public, build-time) and rebuild; no code change:

| | B2C | B2B |
|---|---|---|
| MP4 (H.264, 16:9) | `NEXT_PUBLIC_VSL_URL_B2C` | `NEXT_PUBLIC_VSL_URL_B2B` |
| WebM (optional, preferred when present) | `NEXT_PUBLIC_VSL_WEBM_URL_B2C` | `NEXT_PUBLIC_VSL_WEBM_URL_B2B` |
| Poster frame, 1920×1080 (optional) | `NEXT_PUBLIC_VSL_POSTER_B2C` | `NEXT_PUBLIC_VSL_POSTER_B2B` |
| Captions `.vtt` (optional) | `NEXT_PUBLIC_VSL_CAPTIONS_B2C` | `NEXT_PUBLIC_VSL_CAPTIONS_B2B` |

**YouTube instead of a file:** set `NEXT_PUBLIC_VSL_YOUTUBE_B2C` / `_B2B` (a link or the 11-character id) or `vsl.youtube` in the funnel config. It embeds `youtube-nocookie.com` only after the visitor clicks Play, fires the same analytics events through the IFrame API, shows the end-card CTA, and falls back to a "Watch on YouTube" link if embedding fails. A direct MP4 always wins over YouTube. The schools funnel currently uses `SF2ItI9j8N0` ("FlintoLabs - Teacher AI Workshops").

Files can live in `public/vsl/` (then use `/vsl/parents.mp4`) or on a CDN. The player provides play/pause, scrub, mute, captions, fullscreen (incl. iOS),
keyboard (Space/K, M, F, ←/→), buffering and load-failure states, and an end-card that opens the application. Until a file is set, Play shows a labelled **VSL placeholder**; nothing is faked.
Analytics: `vsl_started`, `vsl_progress` (25/50/75), `vsl_completed` (95%).

## Integrations: what is needed from Flintolabs
Nothing below is invented. The funnels run without them (the application and booking steps work), but leads cannot be stored and bookings cannot be taken until they are set.

| Need | Variable | Notes |
|---|---|---|
| **Lead storage** (at least one) | `LEAD_WEBHOOK_URL` (or `_B2C` / `_B2B`) and/or `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Server-only. If neither is set, production **refuses** submissions (503) rather than silently dropping leads. With both set, a lead is stored if either accepts it. Run `supabase/funnel_leads.sql` for the Supabase table (RLS on, no public policies). |
| Webhook signing | `LEAD_WEBHOOK_SECRET`, `LEAD_WEBHOOK_TOKEN` | Optional. HMAC-SHA256 in `x-flintolabs-signature: sha256=<hex>`; Bearer token. |
| **Calendar** | `NEXT_PUBLIC_CALENDAR_URL` (one link for both funnels) or `NEXT_PUBLIC_CALENDAR_URL_B2C` / `_B2B` (these win) | **Inlined at build time**; set before `npm run build`. Calendly: bookings auto-detected, visitor prefilled, campaign + UTM passed through; on a shared link each booking also carries `utm_content=parents|schools`. Other tools: embed works and the visitor confirms with "I've booked my time". Unset → "we'll email you", booking status `requested`. |
| Analytics | `NEXT_PUBLIC_GTM_ID` **or** `NEXT_PUBLIC_GA4_ID` | Pick one. Events are pushed to `dataLayer` as `flinto_*`; ad-platform conversions (Google Ads, Meta, LinkedIn) are mapped in GTM to `flinto_booking_completed`. |
| VSLs | see above | Supplied separately. |

### Lead payload (`flintolabs.lead.v1`)
Sent twice per lead with the same `leadId`: `stage: "qualified"` (after the contact step) and `stage: "booking_update"` (`booked` or `requested`; carries name + email for matching, not the answers).
Fields: `funnel` (`B2C`/`B2B`), `offer` (`student-ai-residency` / `teacher-ai-workshops`), lead details, labelled answers, consent text + timestamp,
attribution (`campaign`, `utm_*`, `gclid`, `fbclid`, `referrer`, `landingPath`, `firstTouchAt`), `submittedAt`. B2B adds `institution`, `website`, `personalEmailDomain`.

### Attribution
Pass the SSANZ campaign id as `?cid=` (or `?campaign=`) plus standard `utm_*`. A landing URL with campaign params starts a new touch; otherwise the stored touch is reused for 30 days. The campaign and UTMs are also passed into the calendar embed so the booking record matches the lead.

### Analytics privacy
Events: `funnel_visit`, `cta_click`, `vsl_started`, `vsl_progress`, `vsl_completed`, `application_started`, `qualification_step_completed` (once per step), `application_submitted`,
`booking_initiated`, `booking_completed` (once). Only an allowlist of keys is forwarded; names, emails, phone numbers and free-text answers never reach analytics.

## Intake data and connecting SSANZ OS

**What the schools intake collects (our form):** school type, number of teachers, timeframe (three taps) and a **phone number** with consent. Nothing is typed except the phone.
**What the calendar collects (Google's booking form):** name, email, and anything extra you add there (see below). The two halves meet in SSANZ OS.

| Where | What | How it reaches SSANZ OS |
|---|---|---|
| This site → `LEAD_WEBHOOK_URL` | Intake lead: phone, three answers, consent, campaign/UTMs, `leadId`, funnel/offer. Sent when the phone step is submitted. | Point `LEAD_WEBHOOK_URL` at an inbound endpoint in SSANZ OS (or at Zapier/Make, which forwards to it). |
| This site → same webhook | Booking update: `leadId` + `booked`/`requested`. | Same endpoint; match on `leadId`. |
| Google Calendar | The booking itself: name, email, time, your custom answers. Lands as an event on the schedule owner's calendar. | SSANZ OS reads the calendar (Google Calendar API `events.list` / push notifications), or Zapier/Make "New Event in Google Calendar" → SSANZ OS. |

**Joining the intake to the booking.** Google's booking form cannot be prefilled and cannot carry our `leadId`, so use the **phone number** as the join key: in Google Calendar → your appointment schedule → **Booking form**, add questions **Mobile number** (required) and **School name**. SSANZ OS then merges the intake (phone, answers, campaign) with the calendar booking (name, email, school) on the normalised phone number.

**Verifying requests in SSANZ OS.** Every webhook body is signed when `LEAD_WEBHOOK_SECRET` is set:
```js
const sig = "sha256=" + crypto.createHmac("sha256", SECRET).update(rawBody).digest("hex");
if (sig !== req.headers["x-flintolabs-signature"]) return res.status(401).end();
```
Payload fields: `leadId`, `stage` (`qualified` | `booking_update`), `funnel` (`B2B`), `offer` (`teacher-ai-workshops`), `lead.phone`, `answers.{type,teachers,timeframe}.{question,value,label}`, `consent.{given,text,at}`, `attribution.{campaign,utm_*,referrer,landingPath,firstTouchAt}`, `booking.status`, `submittedAt`.

**Not built (needs SSANZ OS details):** an adapter in SSANZ OS's own format. Provide its ingestion endpoint, auth scheme and field names and it is a small change in `src/app/api/lead/route.ts`.

## Needs Flintolabs approval before launch
- **B2B copy** is drafted from the brief plus facts Flintolabs already publishes (founders' backgrounds). It states nothing about workshop length, format, price or outcomes; those are "shaped in conversation". Please approve the wording and the five-stage teacher framing in `src/config/b2b.ts`.
- B2C quotes are verbatim excerpts of published Google reviews; the guarantee wording is the published pricing-page text. Product stills are frames from demo clips Flintolabs already publishes (`public/work`): confirm reuse rights.
- Pages are `noindex` (outbound-campaign traffic only).

## Security and limits
- `/api/lead`: same-origin only (plus `LEAD_ALLOWED_ORIGINS`), 20 KB body cap, server-side validation of every answer against the config, honeypot, rate limit.
- The rate limiter is in-memory per instance; use a shared store (Redis/Upstash) if you run several instances.
- The booking update is retried 3× and never blocks the visitor; the qualified lead is already stored by then.
