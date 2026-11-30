export type FunnelId = "b2c" | "b2b";
export type Answers = Record<string, string | string[] | Record<string, string>>;

export interface Option { value: string; label: string; hint?: string }

export interface Field {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "url";
  required?: boolean;
  placeholder?: string;
  autoComplete?: string;
  /** Hint under the field */
  help?: string;
}

interface Base {
  id: string;
  title: string;
  help?: string;
  /** Hide the step unless this returns true. Evaluated against current answers. */
  showIf?: (a: Answers) => boolean;
}
export interface SingleQ extends Base { kind: "single"; options: Option[]; autoAdvance?: boolean }
export interface MultiQ extends Base { kind: "multi"; options: Option[]; max?: number }
export interface TextQ extends Base { kind: "text"; placeholder?: string; optional?: boolean; maxLength?: number }
export interface FieldsQ extends Base {
  kind: "fields";
  fields: Field[];
  /** The lead is sent to the server when this step completes. Exactly one step per funnel. */
  submit?: boolean;
  consent?: { text: string };
}
export type Question = SingleQ | MultiQ | TextQ | FieldsQ;

export interface Stage { key: string; label: string; line: string }
export interface Product { name: string; by: string; line: string; img: string }
export interface Quote { text: string; who: string; role: string }

export interface FunnelConfig {
  id: FunnelId;
  route: string;
  /** Appears in webhook payloads and analytics */
  audience: string;
  brandLabel: string;
  hero: { eyebrow: string; headline: string[]; emphasis: string; tail?: string; supporting: string; cta: string; microcopy: string };
  vsl: { src?: string; captionsSrc?: string; title: string; kicker: string; posterVariant: "warm" | "institutional" };
  journey: { eyebrow: string; title: string; stages: Stage[] };
  application: { intro: { title: string; body: string; cta: string }; questions: Question[]; booking: { title: string; body: string }; calendarUrlEnv: "B2C" | "B2B" };
  confirmation: { eyebrow: string; title: (name: string) => string; steps: { title: string; body: string }[]; agenda: { title: string; items: string[] }; prepare: { title: string; items: string[] }; explore?: { title: string; body: string; links: { label: string; href: string }[] } };
}
