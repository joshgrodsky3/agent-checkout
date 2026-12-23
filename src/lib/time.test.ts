import { expect, it } from "vitest";
import { formatTime } from "@/lib/time";

it.each([
  [-5, "0:00.0"],
  [99, "0:00.0"],
  [12_499, "0:12.4"],
  [59_999, "0:59.9"],
  [60_000, "1:00.0"],
  [600_000, "10:00.0"],
])("%i ms shows as %s", (ms, text) => expect(formatTime(ms)).toBe(text));
