import { MARGIN_PRICE_STEPS } from "@/constants/margin-policy";

import { fail } from "./mock-route-utils";

/** The refusals of the mock margin policy, as the BE domain words them (`MarginPair`, `PricingPolicy`). */

/** `PricingRefusals.refused`: MARGIN_POLICY_INVALID naming the request field. */
export const refused = (field: string, message: string) =>
  fail(400, "MARGIN_POLICY_INVALID", message, [{ field, message, code: "MARGIN_POLICY_INVALID" }]);

const isPercent = (v: unknown): v is number =>
  typeof v === "number" && v >= 0 && Number(v.toFixed(2)) === v;

/** `MarginPair`: 0 <= min <= target <= 1000, two decimals; null = valid. */
export function pairRefusal(min: unknown, target: unknown) {
  if (!isPercent(min))
    return refused("minMarkupPercent", "minMarkupPercent is 0 or more, two decimals");
  if (!isPercent(target) || target > 1000)
    return refused("targetMarkupPercent", "The target markup is at most 1000 %");
  if (min > target)
    return refused("minMarkupPercent", "The minimum markup is at most the target markup");
  return null;
}

const between = (v: unknown, min: number, max: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** `PricingPolicy`: the settings' bounds; null = valid. */
export function settingsRefusal(b: Record<string, unknown>) {
  if (!(MARGIN_PRICE_STEPS as readonly unknown[]).includes(b.suggestedPriceStep))
    return refused(
      "suggestedPriceStep",
      "The price step is one of [1, 10, 50, 100, 500, 1000] VND",
    );
  const ranges: [string, number, number][] = [
    ["costValidityDays", 1, 365],
    ["costExpiryNoticeDays", 1, 60],
    ["costRequestDueHours", 1, 240],
    ["priceReviewDueHours", 1, 240],
  ];
  for (const [field, min, max] of ranges)
    if (!between(b[field], min, max)) return refused(field, `${field} is from ${min} to ${max}`);
  if (typeof b.costDigestTime !== "string" || !/^\d{2}:\d{2}(:\d{2})?$/.test(b.costDigestTime))
    return refused("costDigestTime", "costDigestTime is required");
  return null;
}
