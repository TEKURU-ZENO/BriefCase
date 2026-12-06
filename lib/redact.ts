/** Removes common secrets before text is sent to an external model provider. */
export function redact(text: string): string {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted email]")
    .replace(/\b(?:\+?\d[\d ().-]{7,}\d)\b/g, "[redacted phone]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|AIza[\w-]{20,})\b/g, "[redacted key]");
}
