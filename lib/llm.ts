import { generateObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { analysisSchema, modelAnalysisSchema, proposedChangeSchema, type Analysis, type Item, type ProposedChange } from "./schema";
import { z } from "zod";

function getModel() {
  if (process.env.OPENAI_API_KEY) {
    return createOpenAI({ apiKey: process.env.OPENAI_API_KEY })("gpt-4o-mini");
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const model = process.env.GOOGLE_GENERATIVE_AI_MODEL || "gemini-3.8-flash";
    return createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY })(model);
  }
  throw new Error("Add an OpenAI or Google Generative AI API key to enable analysis.");
}

const system = `Extract only what the client request explicitly states. Do not infer, assume, or invent pages, dates, budgets, features, audience, or technology. Every confirmed or unclear item must include an exact quote copied character for character from the request. Missing items must have no quote. Use unclear when wording is vague and explain why. Use a concise slot name for each requirement. Return only the requested schema.`;

export async function analyze(text: string, slotContext?: string, signal?: AbortSignal): Promise<Analysis> {
  const { object } = await generateObject({
    model: getModel(),
    schema: modelAnalysisSchema,
    system: slotContext
      ? `${system}\n\nUse only these slot identifiers, matching each stated requirement to its closest slot. Do not create missing items; the application checks any slot not covered by a confirmed or unclear item. If two items cover the same slot, prefer a single clear item.\n\nConfigured slots:\n${slotContext}`
      : system,
    prompt: `Client request:\n${text}`,
    temperature: 0,
    abortSignal: signal,
  });
  return analysisSchema.parse(object);
}

export async function analyzeReply(text: string, items: Item[], reply: string, signal?: AbortSignal): Promise<ProposedChange[]> {
  const proposalSchema = z.object({ proposedChanges: z.array(proposedChangeSchema) }).strict();
  const { object } = await generateObject({
    model: getModel(),
    schema: proposalSchema,
    system: `Review the client's reply against the unresolved project items. Return proposedChanges only for items currently labelled unclear or missing. Use the supplied itemId and slot, and include only the fields in the requested schema. A confirmed or unclear proposal needs an exact quote copied character for character from the client reply. Never infer a value that the reply does not state. Return no change for an item the reply does not resolve.`,
    prompt: JSON.stringify({ request: text, existingItems: items, clientReply: reply }),
    temperature: 0,
    abortSignal: signal,
  });
  return proposalSchema.parse(object).proposedChanges;
}
