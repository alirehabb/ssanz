# Flintolabs acquisition funnels

Two focused booking-funnel landing pages built on one shared engine (Next.js 15, TypeScript, Tailwind v4, Motion).

| Funnel | Route | Confirmation |
|---|---|---|
| B2C, parents | `/parents` | `/parents/confirmed` |
| B2B, schools | `/schools` | `/schools/confirmed` |

Each is a short landing page (opening statement, VSL, journey strip, student products, proof, CTA) that opens a full-screen,
one-question-at-a-time application, then booking, then a personalised confirmation. `/` redirects to `/parents`.

```bash
npm i
cp .env.example .env.local   # fill in real values
npm run dev                  # http://localhost:3000/parents?cid=test&utm_source=ssanz
npm test                     # validation + conditional-logic tests
npm run build && npm start
```

## Where things live
- `src/config/b2c.ts`, `b2b.ts`: all copy, questions, conditional rules, confirmation content, VSL source.
- `src/config/shared.ts`: verified Flintolabs facts (price, guarantee terms, college credit, founders, products, quotes). **One edit updates both funnels.**
- `src/app/globals.css` (`@theme`): design tokens. Fonts are set in `src/app/layout.tsx` (Instrument Serif, Inter, Caveat).
- `src/components/funnel/`: `Application.tsx` (shared engine), `Booking.tsx`, `Vsl.tsx`, `Journey.tsx`, `Products.tsx`, `Sections.tsx`, `Confirmation.tsx`.
- `src/lib/`: `validate.ts` (shared by client and server), `attribution.ts`, `analytics.ts`, `calendar.ts`.
- `src/app/api/lead/route.ts`: server-side submission endpoint.

To port into Flintolabs' site: copy `src/config`, `src/lib`, `src/components`, `src/app/api/lead`, the tokens in `globals.css`, `public/work`, and the two route folders. Dependencies: `next`, `react`, `motion`, Tailwind v4.

## Integration requirements (nothing below is invented; all values are yours to supply)
| Need | Variable | Notes |
|---|---|---|
| Lead webhook | `LEAD_WEBHOOK_URL` (or `_B2C` / `_B2B`) | Server-only. Receives `flintolabs.lead.v1` JSON. In production the API returns 503 if unset, so leads are never silently dropped. |
| Webhook signing | `LEAD_WEBHOOK_SECRET` | Optional HMAC-SHA256 in `x-flintolabs-signature: sha256=<hex>`. `LEAD_WEBHOOK_TOKEN` adds a Bearer header. |
| Calendars | `NEXT_PUBLIC_CALENDAR_URL_B2C` / `_B2B` | **Inlined at build time**, so set before `npm run build`. Calendly auto-detects bookings; other tools use the "I've booked my time" button. Unset → visitor sees "we'll email you" and the booking status is `requested`. |
| Analytics | `NEXT_PUBLIC_GTM_ID` | Optional. Events are pushed to `dataLayer` as `flinto_*` and also dispatched as a `flinto:event` DOM event. |
| VSL | `vsl.src` (+ `captionsSrc`) in each funnel config | Until set, Play shows a clearly labelled **VSL placeholder**. No footage is fabricated. |

### Lead payload
Sent twice per lead with the same `leadId`: `stage: "qualified"` (after the contact step) and `stage: "booking_update"` (booking status `booked` or `requested`).
Contains: funnel (`B2C`/`B2B`), lead details, labelled answers, consent text and timestamp, attribution
(`campaign`, `utm_*`, `referrer`, `landingPath`, `firstTouchAt`), booking status, `submittedAt`. B2B adds `institution`, `website`, `personalEmailDomain`.

### Attribution
First-touch, kept in `sessionStorage`. Pass the SSANZ campaign ID as `?cid=` (or `?campaign=`) plus standard `utm_*` params.

### Analytics privacy
Events: `funnel_visit`, `vsl_started`, `vsl_completed`, `application_started`, `qualification_step_completed`, `application_submitted`,
`booking_initiated`, `booking_completed`. `lib/analytics.ts` only forwards an allowlist (funnel, step id/index/count, booking status, campaign, utm_*).
Names, emails, phone numbers and free-text answers never reach analytics.

## Known limits / decisions for Flintolabs
- Rate limiting is in-memory per instance (`route.ts`); use a shared store if you run several instances.
- The booking update is best-effort: if the webhook is down at that moment the visitor still reaches confirmation (the qualified lead is already captured).
- Imagery: product stills are frames from the demo clips Flintolabs already publishes (`public/work`). Confirm you are authorised to reuse them, and replace the placeholders with VSL poster art, real student and mentor photography when available. The `hero.webp` on flintolabs.com looks AI-generated, so it is deliberately not used.
- Quotes are verbatim excerpts of published Google reviews; the guarantee wording is the published pricing-page text. Re-confirm before launch.
- B2B shows no pricing and makes no claims of existing school partnerships.
- Pages are `noindex` (outbound-campaign traffic only).
