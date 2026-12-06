import { describe, expect, it } from "vitest";
import { completeSlotItems } from "../lib/merge";
import { slotsFor } from "../lib/slotRules";
import type { Item } from "../lib/schema";

describe("completeSlotItems", () => {
  it("adds missing records only for configured slots with importance and question", () => {
    const [item] = completeSlotItems([], "website", slotsFor("website"));
    expect(item).toMatchObject({
      slot: "goal_audience", label: "missing", text: "To be confirmed",
      whyItMatters: expect.any(String), question: expect.any(String),
    });
  });

  it("keeps a confirmed or unclear slot and does not mark it missing", () => {
    const input: Item[] = [
      { id: "g", slot: "goal_audience", label: "confirmed", text: "Reach local families", quote: "local families" },
      { id: "d", slot: "Deadline", label: "unclear", text: "Soon", quote: "soon" },
    ];
    const output = completeSlotItems(input, "website", slotsFor("website"));
    expect(output.filter((item) => item.slot === "goal_audience")).toHaveLength(1);
    expect(output.find((item) => item.id === "d")?.slot).toBe("deadline");
    expect(output.some((item) => item.slot === "deadline" && item.label === "missing")).toBe(false);
  });

  it("never adds a missing item outside the configured project slots", () => {
    const input: Item[] = [{ id: "x", slot: "Invented feature", label: "missing", text: "Surprise" }];
    const output = completeSlotItems(input, "brand", slotsFor("brand"));
    expect(output.some((item) => item.slot === "Invented feature")).toBe(false);
  });

  it("adds few missing items to a detailed request represented across its slots", () => {
    const represented = slotsFor("website").slice(0, 14).map((definition, index): Item => ({
      id: "item-" + index, slot: definition.slot, label: "confirmed", text: "Stated detail", quote: "Stated",
    }));
    const output = completeSlotItems(represented, "website", slotsFor("website"));
    expect(output.filter((item) => item.label === "missing")).toHaveLength(2);
  });
});
