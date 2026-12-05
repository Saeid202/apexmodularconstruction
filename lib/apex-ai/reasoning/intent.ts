export const INTENTS = [
  "NEW_PROJECT", "PROJECT_FEASIBILITY", "DESIGN_REQUEST", "COST_ESTIMATE", "PRODUCT_SEARCH",
  "PRODUCT_CONFIGURATION", "MANUFACTURING_REQUEST", "DOCUMENT_ANALYSIS", "PERMIT_QUESTION",
  "ZONING_QUESTION", "MATERIAL_QUESTION", "FACTORY_QUESTION", "CONTRACTOR_QUESTION",
  "TIMELINE_QUESTION", "GENERAL_INFORMATION", "PROJECT_UPDATE", "HUMAN_HANDOFF",
] as const;

export type Intent = (typeof INTENTS)[number];

export const STAGES = [
  "discovery", "feasibility", "design", "estimation", "quotation",
  "manufacturing", "logistics", "local_assembly", "construction",
] as const;

export function normalizeIntent(value: unknown): Intent {
  return INTENTS.includes(value as Intent) ? (value as Intent) : "GENERAL_INFORMATION";
}

export function normalizeStage(value: unknown, fallback: string): string {
  return STAGES.includes(value as (typeof STAGES)[number]) ? (value as string) : fallback;
}
