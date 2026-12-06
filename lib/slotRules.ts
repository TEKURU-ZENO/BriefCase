import slotsJson from "./rules/slots.json";
import type { Analysis } from "./schema";

export type ProjectType = Analysis["projectType"];
export type SlotDefinition = {
  slot: string;
  label: string;
  whyItMatters: string;
  priority: 1 | 2 | 3;
  questionTemplate: string;
};

const slots = slotsJson as unknown as Record<ProjectType, SlotDefinition[]>;
const slotAliases: Record<string, string> = {
  "audience": "goal_audience",
  "primary goal": "goal_audience",
  "goal": "goal_audience",
  "timeline": "deadline",
  "due date": "deadline",
  "pages and content": "page_count",
  "number of pages": "page_count",
  "features": "scope_boundaries",
  "required features": "scope_boundaries",
  "visual direction": "assets_brand",
  "brand references": "assets_brand",
  "integrations": "forms_integrations",
  "platform": "platforms",
};

export function slotsFor(projectType: ProjectType): SlotDefinition[] {
  return slots[projectType] ?? slots.other;
}

export function slotDefinition(projectType: ProjectType, key: string): SlotDefinition | undefined {
  const normalizedKey = key.trim().toLowerCase();
  const canonicalKey = slotAliases[normalizedKey] ?? normalizedKey;
  return slotsFor(projectType).find((entry) => entry.slot.toLowerCase() === canonicalKey || entry.label.toLowerCase() === canonicalKey || entry.label.toLowerCase() === normalizedKey);
}

export function slotLabel(projectType: ProjectType, key: string): string {
  return slotDefinition(projectType, key)?.label ?? key;
}

export function slotPrompt(): string {
  return Object.entries(slots).map(([projectType, definitions]) => {
    const entries = definitions.map((entry) => `- ${entry.slot} (${entry.label}): ${entry.whyItMatters} Ask: ${entry.questionTemplate}`).join("\n");
    return `${projectType}:\n${entries}`;
  }).join("\n\n");
}
