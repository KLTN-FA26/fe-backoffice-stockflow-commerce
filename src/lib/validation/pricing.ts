import { z } from "zod";

import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";
import { PRICING_LIMITS as N } from "@/constants/pricing-settings";

import { vnd } from "./primitives";

export const settingNote = z.string().trim().max(N.note, M.noteLength);
// BE FreightDistancePolicyRequests.Origin (Goong 04/12): a point inside Vietnam's box; NaN (no point yet) → M.point.
export const originLatitude = z
  .number({ error: M.point })
  .min(N.latitudeMin, M.outside)
  .max(N.latitudeMax, M.outside);
export const originLongitude = z
  .number({ error: M.point })
  .min(N.longitudeMin, M.outside)
  .max(N.longitudeMax, M.outside);
export const originAddress = z.string().trim().min(1, M.point).max(N.note, M.addressLength);
// 14 BR-10, pricing plan §1; BE SettingRefusals.threshold: [0,100), at most 2 decimals.
export const pricingPercent = z
  .number({ error: M.percent })
  .min(0, M.percent)
  .lt(N.percent, M.percent)
  .refine((n) => Number(n.toFixed(N.percentDecimals)) === n, M.percent);
export const pricingMoney = vnd(M.money).max(N.wholeDong, M.money);
export const numericText = z
  .string()
  .trim()
  .min(1, M.required)
  .refine((s) => /^-?\d+(?:[.,]\d+)?$/.test(s), M.required)
  .transform((s) => Number(s.replace(",", ".")))
  .pipe(z.number({ error: M.required }));
export const moneyText = numericText.pipe(pricingMoney);
export const nullableMoneyText = z.union([z.literal("").transform(() => null), moneyText]);
export const nullablePercentText = z.union([
  z.literal("").transform(() => null),
  numericText.pipe(pricingPercent),
]);
