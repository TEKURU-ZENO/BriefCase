const SECRET = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:\+?\d[\d ().-]{7,}\d)\b|\b(?:sk-[A-Za-z0-9_-]{12,}|AIza[\w-]{20,})\b/gi;

export type RedactedText = { text: string; starts: number[]; ends: number[] };

/** Removes common secrets and maps each redacted UTF-16 offset to the source span. */
export function redactWithOffsets(source: string): RedactedText {
  let text = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let cursor = 0;
  const appendSource = (from: number, to: number) => {
    text += source.slice(from, to);
    for (let index = from; index < to; index += 1) { starts.push(index); ends.push(index + 1); }
  };
  const appendMask = (mask: string, from: number, to: number) => {
    text += mask;
    for (let index = 0; index < mask.length; index += 1) { starts.push(from); ends.push(to); }
  };

  for (const match of source.matchAll(SECRET)) {
    const index = match.index ?? cursor;
    appendSource(cursor, index);
    const value = match[0];
    const mask = value.includes("@") ? "[redacted email]" : /^(?:sk-|AIza)/i.test(value) ? "[redacted key]" : "[redacted phone]";
    appendMask(mask, index, index + value.length);
    cursor = index + value.length;
  }
  appendSource(cursor, source.length);
  return { text, starts, ends };
}

/** Removes common secrets before text is sent to an external model provider. */
export function redact(text: string): string {
  return redactWithOffsets(text).text;
}
