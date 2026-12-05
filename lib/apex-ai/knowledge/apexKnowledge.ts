/**
 * Verified Apex facts the assistant may state. Anything not listed here must not be
 * invented (prices, factory capabilities, specifications) — add real data here.
 */
export const APEX_KNOWLEDGE = `
- Apex Modular Construction is a technology-enabled modular/prefab construction platform.
- Apex offers standard modular models (for example foldable houses such as "Foldable House 735" and "Foldable House Vera 2222"), customizable configurations, and a custom design/manufacturing pathway for projects that do not fit a standard model.
- Apex can evaluate existing architectural drawings for modular manufacturing.
- Do not send users to any external "property feasibility" page or tool; handle feasibility discussion within the conversation and hand off to the Apex team when expert review is needed.
- The site has a kitchen design studio and product catalog pages.
- Manufacturing route (local vs international) is a recommendation based on location, size, transport, code requirements and lead time — never an automatic decision.
`.trim();

export const CONSTRUCTION_RULES = `
- Never guarantee a project can be built from limited information; feasibility depends on zoning, setbacks, lot coverage, height limits and site conditions.
- Never invent zoning rules, factory capabilities, prices or product specifications.
- Never promise permit approval, construction approval or engineering approval.
- Cost is always a preliminary range with stated confidence and the factors that affect it (location, floor area, materials, site conditions, foundation, transportation, labor, permits).
- Legal interpretation, structural engineering, permit submission, contract negotiation, final quotation, complex sites and high-value commercial projects require human experts.
`.trim();
