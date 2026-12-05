import { createEmptyProject, type ProjectState } from "./projectSchema";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isPrimitive = (v: unknown) => ["string", "number", "boolean"].includes(typeof v);

/**
 * Walks the schema (target) and copies values from `src` only for known keys with
 * compatible types. With `allowClear`, an explicit null empties a field (user correction);
 * otherwise null/undefined never erase data. Arrays append unique strings.
 */
function mergeInto(target: Obj, src: Obj, allowClear: boolean): void {
  for (const key of Object.keys(target)) {
    if (!(key in src)) continue;
    const next = src[key];
    const current = target[key];

    if (isObj(current)) {
      if (isObj(next)) mergeInto(current, next, allowClear);
    } else if (Array.isArray(current)) {
      const items = (Array.isArray(next) ? next : [next]).filter((i) => typeof i === "string");
      for (const item of items) if (!current.includes(item)) current.push(item);
    } else if (next === null) {
      if (allowClear && key !== "status" && key !== "zoning_status") target[key] = null;
    } else if (isPrimitive(next)) {
      if (current === null || typeof current === typeof next) target[key] = next;
    }
  }
}

function clone(project: ProjectState): ProjectState {
  return JSON.parse(JSON.stringify(project)) as ProjectState;
}

export function applyProjectUpdates(project: ProjectState, updates: unknown, allowClear = false): ProjectState {
  const next = clone(project);
  if (isObj(updates)) mergeInto(next as unknown as Obj, updates, allowClear);
  return next;
}

/** Validate untrusted client-supplied state by merging it onto an empty project. */
export function sanitizeProject(raw: unknown): ProjectState {
  return applyProjectUpdates(createEmptyProject(), raw);
}
