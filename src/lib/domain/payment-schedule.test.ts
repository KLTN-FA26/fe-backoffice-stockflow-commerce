import { describe, expect, it } from "vitest";

import { afterDeliveryTerms, afterDeliveryText } from "./payment-schedule";

const line = (milestone: string, percent: number, dueDays: number) => ({
  milestone,
  percent,
  dueDays,
});

describe("what a schedule lets a customer pay after delivery (18 BR-03)", () => {
  it("adds only the installments after delivery", () => {
    const terms = afterDeliveryTerms([line("ON_SIGNING", 30, 3), line("AFTER_DELIVERY", 70, 30)]);
    expect(terms).toEqual({ share: 70, minDays: 30, maxDays: 30 });
    expect(terms && afterDeliveryText(terms)).toBe("Trả sau giao 70%, hạn 30 ngày");
  });

  it("several installments: the shares add up exactly, the days read as a range", () => {
    const terms = afterDeliveryTerms([
      line("ON_SIGNING", 33.34, 0),
      line("AFTER_DELIVERY", 33.33, 15),
      line("AFTER_DELIVERY", 33.33, 45),
    ]);
    expect(terms).toEqual({ share: 66.66, minDays: 15, maxDays: 45 });
    expect(terms && afterDeliveryText(terms)).toBe("Trả sau giao 66,66%, hạn 15 đến 45 ngày");
  });

  it("no days to pay in is due on the day of delivery, not in 0 days", () => {
    const terms = afterDeliveryTerms([line("AFTER_DELIVERY", 100, 0)]);
    expect(terms && afterDeliveryText(terms)).toBe("Trả sau giao 100%, hạn ngay ngày giao");
  });

  it("everything paid before the goods go out: nothing to say", () => {
    expect(afterDeliveryTerms([line("ON_SIGNING", 100, 3)])).toBeNull();
  });
});
