import { NextResponse } from "next/server";
import { itemSchema } from "@/lib/schema";
import { proposeReplyChanges } from "@/lib/replyPipeline";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Please send the project reply as text." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Please include the request, items, and client reply." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const text = typeof input.text === "string" ? input.text : "";
  const reply = typeof input.reply === "string" ? input.reply : "";
  const parsedItems = Array.isArray(input.items) ? itemSchema.array().safeParse(input.items) : null;
  if (!text.trim() || !reply.trim() || !parsedItems?.success) {
    return NextResponse.json({ error: "Please include the request, its items, and the client's reply." }, { status: 400 });
  }
  if (text.length > 6000 || reply.length > 6000) {
    return NextResponse.json({ error: "Please keep the request and reply under 6,000 characters each." }, { status: 413 });
  }

  try {
    const result = await proposeReplyChanges(text, parsedItems.data, reply);
    return NextResponse.json({ proposedChanges: result.proposedChanges }, { headers: { "x-reply-mode": result.mode } });
  } catch {
    return NextResponse.json({ proposedChanges: [] }, { headers: { "x-reply-mode": "limited" } });
  }
}
