export type ProjectStage =
  | "discovery"
  | "feasibility"
  | "design"
  | "estimation"
  | "quotation"
  | "manufacturing"
  | "logistics"
  | "local_assembly"
  | "construction";

export interface ProjectState {
  project: { status: ProjectStage; type: string | null; purpose: string | null };
  location: {
    country: string | null;
    province_state: string | null;
    city: string | null;
    address: string | null;
  };
  land: {
    area: number | null;
    area_unit: string | null;
    width: number | null;
    depth: number | null;
    shape: string | null;
    slope: string | null;
    access: string | null;
  };
  building: {
    type: string | null;
    floors: number | null;
    bedrooms: number | null;
    bathrooms: number | null;
    approx_area: number | null;
    area_unit: string | null;
    style: string | null;
  };
  requirements: {
    parking: string | null;
    garage: boolean | null;
    terrace: boolean | null;
    balcony: boolean | null;
    pool: boolean | null;
    basement: boolean | null;
    roof: string | null;
    special_requirements: string[];
  };
  documents: {
    site_plan: boolean | null;
    survey: boolean | null;
    architectural_drawings: string[];
    floor_plans: string[];
    photos: string[];
    zoning_documents: string[];
    other: string[];
  };
  financial: { budget: number | null; currency: string | null; budget_type: string | null };
  timeline: { desired_start: string | null; desired_completion: string | null };
  design_preferences: {
    style: string | null;
    materials: string[];
    interior_preferences: string[];
    exterior_preferences: string[];
  };
  feasibility: {
    zoning_status: string;
    setbacks: string | null;
    lot_coverage: string | null;
    buildable_area: string | null;
    height_limit: string | null;
    estimated_building_area: string | null;
    confidence: string | null;
  };
}

export function createEmptyProject(): ProjectState {
  return {
    project: { status: "discovery", type: null, purpose: null },
    location: { country: null, province_state: null, city: null, address: null },
    land: { area: null, area_unit: null, width: null, depth: null, shape: null, slope: null, access: null },
    building: { type: null, floors: null, bedrooms: null, bathrooms: null, approx_area: null, area_unit: null, style: null },
    requirements: {
      parking: null, garage: null, terrace: null, balcony: null, pool: null, basement: null, roof: null,
      special_requirements: [],
    },
    documents: {
      site_plan: null, survey: null, architectural_drawings: [], floor_plans: [], photos: [],
      zoning_documents: [], other: [],
    },
    financial: { budget: null, currency: null, budget_type: null },
    timeline: { desired_start: null, desired_completion: null },
    design_preferences: { style: null, materials: [], interior_preferences: [], exterior_preferences: [] },
    feasibility: {
      zoning_status: "unknown", setbacks: null, lot_coverage: null, buildable_area: null,
      height_limit: null, estimated_building_area: null, confidence: null,
    },
  };
}
