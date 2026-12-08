import { z } from "zod";

export const modelItemSchema = z.object({
  id: z.string().min(1),
  slot: z.string().min(1),
  label: z.enum(["confirmed", "unclear", "missing"]),
  text: z.string().min(1),
  quote: z.string().optional(),
  whyUnclear: z.string().optional(),
  question: z.string().optional(),
}).strict();

export const itemSchema = modelItemSchema.extend({
  label: z.enum(["confirmed", "unclear", "missing", "not_checked"]),
  quoteMatch: z.object({ start: z.number().int().nonnegative(), end: z.number().int().positive(), kind: z.enum(["exact", "near"]) }).optional(),
  downgraded: z.boolean().optional(),
  whyItMatters: z.string().optional(),
  editedByUser: z.boolean().optional(),
  quoteSource: z.enum(["request", "reply"]).optional(),
}).strict();

export const proposedChangeSchema = z.object({
  itemId: z.string().optional(),
  slot: z.string().min(1),
  newLabel: z.enum(["confirmed", "unclear"]),
  newText: z.string().min(1),
  quote: z.string().min(1),
}).strict();

export const modelAnalysisSchema = z.object({
  projectType: z.enum(["website", "landing_page", "mobile_app", "brand", "dashboard", "other"]),
  items: z.array(modelItemSchema),
}).strict();

export const analysisSchema = z.object({
  projectType: z.enum(["website", "landing_page", "mobile_app", "brand", "dashboard", "other"]),
  items: z.array(itemSchema),
}).strict();

export type Item = z.infer<typeof itemSchema>;
export type Analysis = z.infer<typeof analysisSchema>;
export type ProposedChange = z.infer<typeof proposedChangeSchema>;
