import type { Analysis, Item } from "./schema";
import { slotsFor } from "./slotRules";

export type CopyFormat = "plain" | "markdown";

function confirmedBySlot(items: Item[]): Map<string, Item> {
  const values = new Map<string, Item>();
  for (const item of items) {
    if (item.label === "confirmed" && !values.has(item.slot)) values.set(item.slot, item);
  }
  return values;
}

function legacyBrief(analysis: Analysis): string {
  const title = analysis.projectType.replaceAll("_", " ");
  const confirmed = analysis.items.filter((item) => item.label === "confirmed");
  const unclear = analysis.items.filter((item) => item.label === "unclear");
  const missing = analysis.items.filter((item) => item.label === "missing");
  const notChecked = analysis.items.filter((item) => item.label === "not_checked");
  const lines = [`Project type: ${title}`, "", "Confirmed"];
  lines.push(...(confirmed.length ? confirmed.map((item) => `• ${item.slot}: ${item.text}`) : ["• To be confirmed"]));
  lines.push("", "Unclear");
  lines.push(...(unclear.length ? unclear.map((item) => `• ${item.slot}: To be confirmed${item.whyUnclear ? ` (${item.whyUnclear})` : ""}`) : ["• None identified"]));
  lines.push("", "Missing");
  lines.push(...(missing.length ? missing.map((item) => `• ${item.slot}: To be confirmed`) : ["• None identified"]));
  if (notChecked.length) {
    lines.push("", "Not checked in limited mode");
    lines.push(...notChecked.map((item) => `• ${item.slot}: Not checked in limited mode`));
  }
  return lines.join("\n");
}

export function buildBrief(analysis: Analysis, format: CopyFormat = "plain", schemaSlotsEnabled = true): string {
  if (!schemaSlotsEnabled) return legacyBrief(analysis);
  const title = analysis.projectType.replaceAll("_", " ");
  const confirmed = confirmedBySlot(analysis.items);
  const rows = slotsFor(analysis.projectType).map((definition) => ({
    label: definition.label,
    value: confirmed.get(definition.slot)?.text ?? "To be confirmed",
  }));
  if (format === "markdown") {
    return [`# Project brief: ${title}`, "", "## Project details", ...rows.map((row) => `- **${row.label}:** ${row.value}`)].join("\n");
  }
  return [`PROJECT BRIEF · ${title}`, "", "PROJECT DETAILS", ...rows.map((row) => `${row.label}: ${row.value}`)].join("\n");
}

/**
 * A friendly, ready-to-send message for the client: what we captured, and the
 * open questions worth confirming before work starts. Plain language, no jargon.
 */
export function buildClientMessage(analysis: Analysis, questions: string[], schemaSlotsEnabled = true): string {
  const confirmed = confirmedBySlot(analysis.items);
  const captured = schemaSlotsEnabled
    ? slotsFor(analysis.projectType)
        .map((definition) => ({ label: definition.label, value: confirmed.get(definition.slot)?.text }))
        .filter((row): row is { label: string; value: string } => Boolean(row.value))
    : analysis.items
        .filter((item) => item.label === "confirmed")
        .map((item) => ({ label: item.slot, value: item.text }));

  const asked = questions.slice(0, 7);
  const lines: string[] = ["Hi there,", ""];

  if (captured.length) {
    lines.push("Thanks for sharing the details. Here is what I have captured so far:", "");
    lines.push(...captured.map((row) => `- ${row.label}: ${row.value}`));
  } else {
    lines.push("Thanks for sharing the details. I am still gathering the specifics, so I have a few questions first.");
  }

  if (asked.length) {
    lines.push("", "Before we start, I would love to confirm a few things:", "");
    lines.push(...asked.map((question, index) => `${index + 1}. ${question}`));
  }

  lines.push("", "Once these are settled I can put together a full plan. Looking forward to it.");
  return lines.join("\n");
}

export function buildChecklist(analysis: Analysis, format: CopyFormat = "plain", schemaSlotsEnabled = true): string {
  if (!schemaSlotsEnabled) {
    return analysis.items.map((item) => {
      const checked = item.label === "confirmed";
      const value = item.label === "missing" ? "To be confirmed" : item.text;
      return format === "markdown"
        ? `- [${checked ? "x" : " "}] **${item.slot}:** ${value}`
        : `[${checked ? "x" : " "}] ${item.slot}: ${value}`;
    }).join("\n");
  }

  const confirmed = confirmedBySlot(analysis.items);
  const rows = slotsFor(analysis.projectType).map((definition) => {
    const value = confirmed.get(definition.slot)?.text;
    return { label: definition.label, value: value ?? "To be confirmed", checked: value !== undefined };
  });
  const title = analysis.projectType.replaceAll("_", " ");
  if (format === "markdown") {
    return [`# Project checklist: ${title}`, "", ...rows.map((row) => `- [${row.checked ? "x" : " "}] **${row.label}:** ${row.value}`)].join("\n");
  }
  return [`PROJECT CHECKLIST · ${title}`, "", ...rows.map((row) => `[${row.checked ? "x" : " "}] ${row.label}: ${row.value}`)].join("\n");
}

