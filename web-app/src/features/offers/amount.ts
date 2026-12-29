// Reading an amount typed in JOD (an offer, a counter). Money is fils from here on (CLAUDE.md).

/** "450", "450.5", "450,5" → fils; anything that isn't a positive amount (empty, "abc", "0", "-3") → undefined. */
export function amountFils(text: string): number | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value * 1000);
}
