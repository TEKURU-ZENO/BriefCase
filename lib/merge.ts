import type { Item } from "./schema";
import type { ProjectType, SlotDefinition } from "./slotRules";
import { slotDefinition } from "./slotRules";

/** Applies only a verified proposal; callers must verify its quote first. */
export function mergeItems(items: Item[], proposals: Item[]): Item[] {
  const byId = new Map(proposals.map((item) => [item.id, item]));
  return items.map((item) => byId.get(item.id) ?? item);
}

/** Completes only configured slots. Call after quote verification so invalid claims cannot fill a slot. */
export function completeSlotItems(items: Item[], projectType: ProjectType, definitions: SlotDefinition[]): Item[] {
  const canonicalItems: Item[] = [];
  for (const item of items) {
    const definition = slotDefinition(projectType, item.slot);
    if (!definition || item.label === "missing") continue;
    canonicalItems.push({
      ...item,
      slot: definition.slot,
      whyItMatters: item.whyItMatters ?? definition.whyItMatters,
    });
  }

  for (const [index, definition] of definitions.entries()) {
    const represented = canonicalItems.some((item) => item.slot === definition.slot && (item.label === "confirmed" || item.label === "unclear"));
    if (!represented) {
      canonicalItems.push({
        id: `missing-${definition.slot}-${index}`,
        slot: definition.slot,
        label: "missing",
        text: "To be confirmed",
        whyItMatters: definition.whyItMatters,
        question: definition.questionTemplate,
      });
    }
  }
  return canonicalItems;
}
