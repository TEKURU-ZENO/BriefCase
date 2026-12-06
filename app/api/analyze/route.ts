import { NextResponse } from "next/server";
import { analyzeRequest } from "@/lib/pipeline";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Please send your project request as text." }, { status: 400 });
  }
  const text = typeof body === "object" && body !== null && "text" in body && typeof body.text === "string" ? body.text : "";
  if (!text.trim()) return NextResponse.json({ error: "Add a little detail about the project to get started." }, { status: 400 });
  if (text.length > 6000) return NextResponse.json({ error: "Please keep your request under 6,000 characters." }, { status: 413 });

  const result = await analyzeRequest(text);
  return NextResponse.json(result.analysis, { headers: { "x-analysis-mode": result.mode } });
}
