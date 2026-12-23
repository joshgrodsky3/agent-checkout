import { describe, expect, it, vi } from "vitest";
import { networkOf } from "@/lib/runs";

vi.mock("server-only", () => ({}));

describe("network for the daily limit", () => {
  it.each([
    ["203.0.113.9", "203.0.113.9"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:db8::1:1:1:1", "2001:db8:0:0"],
    ["2001:DB8::9", "2001:db8:0:0"],
    ["::1", "0:0:0:0"],
  ])("%s counts as %s", (ip, network) => expect(networkOf(ip)).toBe(network));
});
