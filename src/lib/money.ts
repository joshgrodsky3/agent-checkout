export function formatCents(cents: number): string {
  const dollars = Math.floor(cents / 100).toLocaleString("en-US");
  return `$${dollars}.${String(cents % 100).padStart(2, "0")}`;
}

/** Reads "$1,234.50", "27.5" or "30". Returns null for anything else. */
export function parseDollars(text: string): number | null {
  const match = text
    .trim()
    .match(/^\$?\s*(\d{1,3}(?:,\d{3})+|\d{1,7})(?:\.(\d{1,2}))?(?:\s*USD)?$/i);
  if (!match) return null;
  const dollars = Number(match[1].replaceAll(",", ""));
  return dollars * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
