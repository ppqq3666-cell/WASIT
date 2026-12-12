import { describe, expect, it } from "vitest";
import { calcCommission, sellerNet } from "@/lib/format";

describe("app commission", () => {
  it("takes the commission percent of the price and leaves the rest to the seller", () => {
    expect(calcCommission(100_000, 5)).toBe(5_000);
    expect(sellerNet(100_000, 5_000)).toBe(95_000);
    expect(calcCommission(25_000, 0)).toBe(0);
  });
});
