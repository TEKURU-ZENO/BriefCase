import { NextResponse } from "next/server";
import { analyzeRequest } from "@/lib/pipeline";
import { checkRateLimit, clientKey } from "@/lib/rateLimit";

export async function POST(request: Request) {
  const limit = checkRateLimit(`analyze:${clientKey(request)}`);
  if (!limit.allowed) return NextResponse.json({ error: "Please wait a moment before trying again." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Please send your project request as text." }, { status: 400 });
  }
  const text = typeof body === "object" && body !== null && "text" in body && typeof body.text === "string" ? body.text : "";
  if (!text.trim()) return NextResponse.json({ error: "Add a little detail about the project to get started." }, { status: 400 });
  if (text.length > 6000) return NextResponse.json({ error: "Please keep your request under 6,000 characters." }, { status: 413 });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Analysis timed out")), 20_000);
  try {
    const result = await analyzeRequest(text, undefined, controller.signal);
    return NextResponse.json(result.analysis, { headers: { "x-analysis-mode": result.mode } });
  } catch {
    if (controller.signal.aborted) return NextResponse.json({ error: "Analysis took too long. Please try again with a shorter request." }, { status: 504 });
    return NextResponse.json({ error: "We couldn't analyze that request just now. Please try again." }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
