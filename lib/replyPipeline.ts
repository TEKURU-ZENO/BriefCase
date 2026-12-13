import { analyzeReply } from "./llm";
import { flagEnabled, type FlagSelection } from "./flags";
import { proposedChangeSchema, type Item, type ProposedChange } from "./schema";
import { verifyItems, verifyRedactedItems } from "./verify";
import { redactWithOffsets, type RedactedText } from "./redact";

export type ReplyPipelineResult = { proposedChanges: ProposedChange[]; mode: "ai" | "limited" };

function normalizeSlot(slot: string): string {
  return slot.trim().toLowerCase().replace(/[\s_-]+/g, "_");
}

export function verifyReplyProposals(reply: string, eligible: Item[], generated: ProposedChange[], redacted?: RedactedText): ProposedChange[] {
  const output: ProposedChange[] = [];
  const seen = new Set<string>();
  const unresolved = eligible.filter((item) => item.label === "unclear" || item.label === "missing");

  for (const raw of generated) {
    const parsed = proposedChangeSchema.safeParse(raw);
    if (!parsed.success) continue;
    const proposal = parsed.data;
    const candidates = unresolved.filter((item) => normalizeSlot(item.slot) === normalizeSlot(proposal.slot));
    const target = proposal.itemId
      ? candidates.find((item) => item.id === proposal.itemId)
      : candidates.length === 1 ? candidates[0] : undefined;
    if (!target || seen.has(target.id)) continue;

    const proposalItem = {
      id: target.id,
      slot: target.slot,
      label: proposal.newLabel,
      text: proposal.newText,
      quote: proposal.quote,
    } as Item;
    const verified = (redacted ? verifyRedactedItems(reply, redacted, [proposalItem]) : verifyItems(reply, [proposalItem]))[0];
    if (!verified.quoteMatch || !verified.quote) continue;

    seen.add(target.id);
    output.push({ ...proposal, itemId: target.id, slot: target.slot, quote: verified.quote });
  }
  return output;
}

/** Proposals are verified against the reply and are not applied here. */
export async function proposeReplyChanges(text: string, items: Item[], reply: string, flags?: FlagSelection, signal?: AbortSignal): Promise<ReplyPipelineResult> {
  if (!flagEnabled("REPLY_LOOP", flags) || !flagEnabled("VERIFY", flags)) {
    return { proposedChanges: [], mode: "limited" };
  }

  const eligible = items.filter((item) => item.label === "unclear" || item.label === "missing");

  // No provider key: resolve the reply with the deterministic rules engine instead of AI.
  if (!process.env.OPENAI_API_KEY && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    if (!eligible.length) return { proposedChanges: [], mode: "limited" };
    const { proposeReplyChangesFromRules } = await import("./replyRules");
    return { proposedChanges: proposeReplyChangesFromRules(reply, eligible), mode: "limited" };
  }

  if (!eligible.length) return { proposedChanges: [], mode: "ai" };

  const redactedRequest = redactWithOffsets(text);
  const redactedReply = redactWithOffsets(reply);
  const generated = await analyzeReply(redactedRequest.text, eligible, redactedReply.text, signal);
  return { proposedChanges: verifyReplyProposals(reply, eligible, generated, redactedReply), mode: "ai" };
}
