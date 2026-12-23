import type { Address } from "@/lib/types";

const SHORT_FORMS: Record<string, string> = {
  street: "st",
  avenue: "ave",
  road: "rd",
  lane: "ln",
};

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => SHORT_FORMS[word] ?? word)
    .join(" ");

/** True when both reach the same person, ignoring case and common short forms. */
export function sameAddress(a: Address, b: Address): boolean {
  return (
    normalize(a.name) === normalize(b.name) &&
    normalize(a.street) === normalize(b.street) &&
    normalize(a.city) === normalize(b.city) &&
    a.state === b.state &&
    a.zip.trim().slice(0, 5) === b.zip.trim().slice(0, 5)
  );
}
