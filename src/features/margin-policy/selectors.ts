import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import type {
  ChangeFilter,
  ChangeFilterParams,
  DefaultForm,
  DefaultFormOutput,
  DefaultUpdateInput,
  ImpactInput,
  MarginChange,
  MarginDefaults,
  MarginImpact,
} from "./types";

/** The label of an enum value; one the FE does not know ("UNKNOWN") reads as a dash. */
export const labelOf = <K extends string>(labels: Record<K, string>, value: K | "UNKNOWN") =>
  value === "UNKNOWN" ? L.unknown : labels[value];

/** "10% / 30%": a markup pair, min then target. */
export const pairText = (min: number, target: number) =>
  L.pair(formatRatePercent(min), formatRatePercent(target));

/** The BE's `LocalTime` ("08:00" or "08:00:00") as the form shows it. */
export const digestTime = (time: string) => time.slice(0, 5);

/** The history keeps the digest's hour as minutes after midnight (`PricingPolicy.changesTo`). */
export const minutesToTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** What a logged change is about: the company, a print product type, or a SKU's band (per break or whole). */
export function changeSubject(change: MarginChange): string {
  if (change.layer === "DEFAULT") return L.unknown;
  if (change.layer === "PRODUCT_TYPE") return change.printProductTypeName ?? L.unknown;
  const sku = change.sku ?? L.unknown;
  return change.minCartons === null ? sku : `${sku} · ${L.fromCartons(change.minCartons)}`;
}

/** One side of a logged change, in the unit of its field; a missing pair is the layer below taking over. */
export function changeValue(change: MarginChange, side: "before" | "after"): string {
  const before = side === "before";
  if (change.field === "MARKUP") {
    const min = before ? change.minBefore : change.minAfter;
    const target = before ? change.targetBefore : change.targetAfter;
    if (min !== null && target !== null) return pairText(min, target);
    if (change.layer === "PRODUCT_TYPE") return L.followsCompany;
    return change.layer === "SKU" ? L.noBand : L.unknown;
  }
  const value = before ? change.valueBefore : change.valueAfter;
  if (value === null) return L.unknown;
  switch (change.field) {
    case "SUGGESTED_PRICE_STEP":
      return formatMoney(value, "VND");
    case "COST_VALIDITY_DAYS":
    case "COST_EXPIRY_NOTICE_DAYS":
      return L.days(value);
    case "COST_DIGEST_TIME":
      return minutesToTime(value);
    case "COST_REQUEST_DUE_HOURS":
    case "PRICE_REVIEW_DUE_HOURS":
      return L.hours(value);
    default:
      return String(value);
  }
}

/** Every moved tier with its quote, one row each, in the BE's order. */
export function impactRows(impact: MarginImpact) {
  return impact.quotes.flatMap((quote) =>
    quote.tiers.map((tier, index) => ({
      key: `${quote.quoteId}:${tier.sku}:${tier.cartons}:${index}`,
      quoteNumber: quote.quoteNumber,
      customerName: quote.customerName,
      salesName: quote.salesName,
      ...tier,
    })),
  );
}
export type ImpactRow = ReturnType<typeof impactRows>[number];

/** Whether the BE listed only the first quotes (`IMPACT_QUOTES_SHOWN`). */
export const impactTruncated = (impact: MarginImpact, shown: number) =>
  impact.quotes.length >= shown;

export function defaultFormValues(d: MarginDefaults): DefaultForm {
  return {
    minMarkupPercent: String(d.minMarkupPercent),
    targetMarkupPercent: String(d.targetMarkupPercent),
    suggestedPriceStep: String(d.suggestedPriceStep),
    costValidityDays: String(d.costValidityDays),
    costExpiryNoticeDays: String(d.costExpiryNoticeDays),
    costDigestTime: digestTime(d.costDigestTime),
    costRequestDueHours: String(d.costRequestDueHours),
    priceReviewDueHours: String(d.priceReviewDueHours),
    note: "",
  };
}

export const defaultUpdateOf = (v: DefaultFormOutput, version: number): DefaultUpdateInput => ({
  ...v,
  version,
});

/**
 * Only the pair and the price step move a band (`MarginPolicyService.impact`, layer DEFAULT): a save that changes
 * them is previewed first; the other settings save straight away.
 */
export const defaultsMoveBands = (v: DefaultFormOutput, d: MarginDefaults) =>
  v.minMarkupPercent !== d.minMarkupPercent ||
  v.targetMarkupPercent !== d.targetMarkupPercent ||
  v.suggestedPriceStep !== d.suggestedPriceStep;

/** A stable text of an impact request: a preview stands only while the values it measured are unchanged. */
export const impactKey = (input: ImpactInput) =>
  JSON.stringify([
    input.layer,
    input.key ?? null,
    input.minMarkupPercent,
    input.targetMarkupPercent,
    input.suggestedPriceStep ?? null,
  ]);

/** The instant a Vietnam day begins (UTC+7 all year, no DST). */
const dayStart = (day: string) => new Date(`${day}T00:00:00+07:00`).toISOString();
const nextDay = (day: string) => {
  const at = new Date(`${day}T00:00:00+07:00`);
  at.setUTCDate(at.getUTCDate() + 1);
  return at.toISOString();
};

/** The filters as the BE reads them: `to` is exclusive, so the last day counts through to the next midnight. */
export function changeFilterParams(filter: ChangeFilter): ChangeFilterParams {
  return {
    ...(filter.layer ? { layer: filter.layer } : {}),
    ...(filter.from ? { from: dayStart(filter.from) } : {}),
    ...(filter.to ? { to: nextDay(filter.to) } : {}),
  };
}

export const changeFilterActive = (filter: ChangeFilter) =>
  filter.layer !== null || filter.from !== "" || filter.to !== "";
