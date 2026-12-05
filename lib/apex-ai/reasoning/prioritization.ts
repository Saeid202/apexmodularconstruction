import type { ProjectState } from "../project/projectSchema";

export type Priority = "critical" | "high" | "medium" | "low";

export interface MissingField {
  path: string;
  label: string;
  priority: Priority;
}

const FIELDS: { path: string; label: string; priority: Priority }[] = [
  { path: "location.city", label: "property location (city/region and country)", priority: "critical" },
  { path: "land.area", label: "land area or lot dimensions", priority: "critical" },
  { path: "project.type", label: "project type", priority: "critical" },
  { path: "building.floors", label: "number of floors", priority: "critical" },
  { path: "building.approx_area", label: "desired building area", priority: "high" },
  { path: "building.bedrooms", label: "number of bedrooms", priority: "high" },
  { path: "building.bathrooms", label: "number of bathrooms", priority: "high" },
  { path: "financial.budget", label: "budget", priority: "high" },
  { path: "project.purpose", label: "purpose (living, rental, investment, ...)", priority: "high" },
  { path: "land.access", label: "site access", priority: "high" },
  { path: "requirements.parking", label: "parking requirements", priority: "high" },
  { path: "design_preferences.style", label: "architectural style", priority: "medium" },
  { path: "requirements.garage", label: "garage", priority: "medium" },
  { path: "requirements.terrace", label: "terrace", priority: "medium" },
  { path: "requirements.balcony", label: "balcony", priority: "medium" },
  { path: "timeline.desired_start", label: "desired start date", priority: "medium" },
];

const RANK: Record<Priority, number> = { critical: 0, high: 1, medium: 2, low: 3 };

function read(project: ProjectState, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, k) => (acc as Record<string, unknown> | null)?.[k], project);
}

/** Missing project fields, ranked most important first. */
export function getMissingFields(project: ProjectState): MissingField[] {
  return FIELDS.filter((f) => read(project, f.path) == null).sort(
    (a, b) => RANK[a.priority] - RANK[b.priority]
  );
}

/** Known fields flattened to readable lines for prompt context. */
export function summarizeKnown(project: ProjectState): string[] {
  const lines: string[] = [];
  const walk = (obj: unknown, prefix: string) => {
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) walk(v, prefix ? `${prefix}.${k}` : k);
    } else if (Array.isArray(obj)) {
      if (obj.length) lines.push(`${prefix}: ${obj.join(", ")}`);
    } else if (obj !== null && obj !== undefined && obj !== "unknown") {
      lines.push(`${prefix}: ${obj}`);
    }
  };
  walk(project, "");
  return lines;
}
