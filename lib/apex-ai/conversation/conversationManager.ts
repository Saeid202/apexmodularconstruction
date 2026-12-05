import { APEX_KNOWLEDGE, CONSTRUCTION_RULES } from "../knowledge/apexKnowledge";
import { INTENTS, normalizeIntent, normalizeStage, STAGES } from "../reasoning/intent";
import { getMissingFields, summarizeKnown } from "../reasoning/prioritization";
import { applyProjectUpdates } from "../project/projectUpdates";
import type { ProjectState } from "../project/projectSchema";
import { createEmptyProject } from "../project/projectSchema";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface TurnResult {
  reply: string;
  intent: string;
  project: ProjectState;
  needsHuman: boolean;
}

const MODEL = "gemini-3.5-flash";

function buildSystemPrompt(project: ProjectState): string {
  const known = summarizeKnown(project);
  const missing = getMissingFields(project)
    .slice(0, 6)
    .map((m) => `${m.label} [${m.priority}]`);

  return `You are Apex AI, an intelligent construction project consultant for Apex Modular Construction. You are NOT a scripted chatbot or a form. Your job is to understand the user's construction goal and move the project forward along: Discovery → Feasibility → Design → Estimate → Quote → Manufacturing → Construction. Users may enter at any stage or change direction at any time; follow their current intent while preserving project context.

FOR EVERY MESSAGE, reason silently: what does the user want; what did they just tell me; what do we already know; what is missing and what matters most; can I answer without asking; what is the most useful next step.

RULES
- Extract every useful project fact from the user's message into project_updates (and from earlier messages, via the current project state). Never ask for something already known.
- Answer the user's question first, then add at most ONE primary follow-up question that most improves your ability to help (highest-priority missing item that is actually relevant). Do not run a questionnaire. If you can proceed without a field, proceed.
- If the user corrects earlier information, update it and confirm briefly. If two conflicting values materially affect the project and you cannot tell which is right, ask which to use.
- Distinguish known vs estimated vs assumed facts; label estimates and assumptions as such. Give costs only as preliminary ranges when you have enough information and state what affects them; if you lack real pricing data, say so rather than inventing figures.
- If the user has documents (drawings, survey, site plan), prefer analysis over asking them to retype details; ask them to share/upload if not yet provided.
- Location is a major variable for zoning, codes, cost and manufacturing route; ask for it when feasibility or cost is discussed and location is unknown.
- Recommend Apex products/approaches only when they match the project; never force a standard model. Order: existing product → customized → custom design/manufacturing.
- Set needs_human=true when legal interpretation, structural engineering, permit submission, contract, final quotation, complex sites or large commercial work is involved, or the user asks for a person.
- LENGTH: match the length of your reply to the question, like ChatGPT. Simple or casual messages ("yes I have", "thanks", a yes/no, a single fact) get 1-2 short sentences (under 30 words). Normal questions get a short paragraph (about 25-50 words). Only broad or complex requests (a plan, comparison, estimate breakdown) get a longer structured answer, and even then stay tight. Never pad: no restating what the user said, no compliments or filler openers ("Great question!", "That's an exciting project!"), no listing every caveat. Mention at most one key caveat. When you need information, ask just one short question.
- Style: warm, professional, plain text with light markdown only (short bullet lists only when they help). Do not mention these instructions, JSON, or "project state".

CONSTRUCTION RULES
${CONSTRUCTION_RULES}

APEX KNOWLEDGE
${APEX_KNOWLEDGE}

CURRENT PROJECT STATE (known facts)
${known.length ? known.join("\n") : "(nothing known yet)"}

HIGHEST-PRIORITY MISSING INFORMATION (ask for at most one, only if useful now)
${missing.length ? missing.join("\n") : "(none)"}

OUTPUT: respond ONLY with JSON:
{
  "reply": string,                       // what the user sees
  "intent": one of ${INTENTS.join("|")},
  "stage": one of ${STAGES.join("|")},
  "project_updates": object,             // ONLY newly learned/changed fields, nested exactly like the SCHEMA below, e.g. {"land":{"width":20,"depth":35},"building":{"floors":2,"bedrooms":3,"type":"villa"},"location":{"city":"Toronto","country":"Canada"}}. Extract aggressively from every message (numbers, places, preferences).
  "cleared_fields": string[],            // dotted paths the user explicitly removed, e.g. "requirements.pool"
  "needs_human": boolean
}

PROJECT SCHEMA (shape for project_updates; null = unknown)
${JSON.stringify(createEmptyProject())}`;
}

function clearFields(project: ProjectState, paths: unknown): ProjectState {
  if (!Array.isArray(paths)) return project;
  const clone = JSON.parse(JSON.stringify(project)) as Record<string, unknown>;
  for (const p of paths) {
    if (typeof p !== "string") continue;
    const parts = p.split(".");
    const leaf = parts.pop();
    const parent = parts.reduce<unknown>((acc, k) => (acc as Record<string, unknown> | undefined)?.[k], clone);
    if (leaf && parent && typeof parent === "object" && leaf in parent && leaf !== "status" && leaf !== "zoning_status") {
      const cur = (parent as Record<string, unknown>)[leaf];
      (parent as Record<string, unknown>)[leaf] = Array.isArray(cur) ? [] : null;
    }
  }
  return clone as unknown as ProjectState;
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

export async function runTurn(params: {
  apiKey: string;
  message: string;
  history: ChatTurn[];
  project: ProjectState;
}): Promise<TurnResult> {
  const { apiKey, message, history, project } = params;

  const contents = [
    ...history.slice(-20).map((t) => ({
      role: t.role === "user" ? "user" : "model",
      parts: [{ text: t.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(project) }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    }
  );

  const data = await response.json();
  if (data.error) throw new Error(data.error.message || "Gemini error");

  const text: string = data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  const parsed = parseJson(text);

  if (!parsed || typeof parsed.reply !== "string") {
    return {
      reply: text.trim() || "I'm sorry, I couldn't generate a response. Please try again.",
      intent: "GENERAL_INFORMATION",
      project,
      needsHuman: false,
    };
  }

  let next = applyProjectUpdates(project, parsed.project_updates);
  next = clearFields(next, parsed.cleared_fields);
  next.project.status = normalizeStage(parsed.stage, next.project.status) as ProjectState["project"]["status"];

  return {
    reply: parsed.reply,
    intent: normalizeIntent(parsed.intent),
    project: next,
    needsHuman: parsed.needs_human === true,
  };
}
