/**
 * Báo giá bổ sung — dữ kiện màn hình dựng từ `QuoteResponse.supplement` (flow audit 2026-12-03 §6). Thuần.
 * Mỗi dòng báo giá là một dòng đơn sau khi khách chấp nhận (KEEP / CHANGE / ADD), dòng bỏ là `removals` (REMOVE).
 */

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_API_STATUS } from "@/constants/statuses";
import { QUOTE_MERGE_LABELS } from "@/constants/labels-quote-amendment";

import type { Quote } from "./types";
import type { SupplementRowRole } from "@/constants/quote-amendments";

export interface SupplementRow {
  key: string;
  role: SupplementRowRole;
  sku: string;
  designName: string | null;
  cartonsBefore: number | null;
  cartonsAfter: number | null;
  unitPriceBefore: number | null;
  unitPriceAfter: number | null;
  plateFeeRemoved: boolean;
}

export interface SupplementSummary {
  amendsOrderId: string | null;
  amendsOrderNumber: string | null;
  baseQuoteId: string | null;
  baseQuoteNumber: string | null;
  rows: SupplementRow[];
  orderTotalBefore: number | null;
  orderTotalAfter: number | null;
  shippingFeeBefore: number | null;
  shippingFeeAfter: number | null;
  /** The customer's acceptance, which puts the changes into the order, can still come. */
  pending: boolean;
}

/** Statuses a quote never leaves: the supplement is in the order already, or never will be. */
const FINAL = new Set<string>([
  QUOTE_API_STATUS.CONVERTED,
  QUOTE_API_STATUS.EXPIRED,
  QUOTE_API_STATUS.CANCELLED,
]);

/** Loại báo giá đọc trực tiếp từ `supplement.kind` của backend. */
export function isSupplementQuote(quote: Pick<Quote, "quoteNumber" | "supplement">): boolean {
  return quote.supplement?.kind === "SUPPLEMENT";
}

function shippingFee(quote: Quote): number | null {
  const fees = quote.fees.filter((fee) => fee.kind === "SHIPPING_FEE" && fee.amount != null);
  return fees.length ? fees.reduce((sum, fee) => sum + (fee.amount ?? 0), 0) : null;
}

/** Bảng "trước → sau" của báo giá bổ sung; null khi không phải báo giá bổ sung. */
export function supplementSummary(quote: Quote): SupplementSummary | null {
  const view = quote.supplement;
  if (!view || view.kind !== "SUPPLEMENT") return null;
  const roles = new Map(view.lines.map((line) => [line.lineId, line]));
  const rows: SupplementRow[] = quote.lines.map((line) => {
    const role = roles.get(line.id);
    return {
      key: line.id,
      role: role?.role ?? "ADD",
      sku: line.sku,
      designName: line.designName,
      cartonsBefore: role?.cartonsBefore ?? null,
      cartonsAfter: line.cartons,
      unitPriceBefore: role?.unitPriceBefore ?? null,
      unitPriceAfter: line.proposedUnitPrice,
      plateFeeRemoved: false,
    };
  });
  for (const removal of view.removals)
    rows.push({
      key: `removed-${removal.orderLineId}`,
      role: "REMOVE",
      sku: removal.sku,
      designName: null,
      cartonsBefore: removal.cartonsBefore,
      cartonsAfter: null,
      unitPriceBefore: removal.unitPriceBefore,
      unitPriceAfter: null,
      plateFeeRemoved: removal.plateFeeRemoved,
    });
  return {
    amendsOrderId: view.amendsOrderId,
    amendsOrderNumber: view.amendsOrderNumber,
    baseQuoteId: view.baseQuoteId,
    baseQuoteNumber: view.baseQuoteNumber,
    rows,
    orderTotalBefore: view.orderTotalBefore,
    orderTotalAfter: quote.proposed?.total ?? null,
    shippingFeeBefore: view.shippingFeeBefore,
    shippingFeeAfter: shippingFee(quote),
    pending: !FINAL.has(quote.status),
  };
}

/** The statuses BE `QuoteService.absorb` takes a merge ask in (a converted quote takes it into its supplement). */
const ABSORBING = new Set<string>(["DRAFT", "CHANGES_REQUESTED", "CONVERTED"]);

/**
 * Why "Thêm vào báo giá" is unavailable on a quote of `status`, or `null` when BE takes the merge ask (flow audit round 2
 * BO (c)): a SENT quote is withdrawn first, an ACCEPTED one converted first. UI-only; BE answers 409
 * `QUOTE_MERGE_TARGET_INVALID` / `QUOTE_MERGE_CONVERT_FIRST` anyway.
 */
export function mergeAbsorbBlocker(status: string): string | null {
  if (ABSORBING.has(status)) return null;
  return QUOTE_MERGE_LABELS.absorbBlocked[status] ?? QUOTE_MERGE_LABELS.absorbUnavailable;
}

/** Anchor of the merge asks on a quote page (`MergeAskNotices`). */
export const MERGE_ASKS_ANCHOR = "merge-asks";

/** The asks waiting on this quote and, for a supplement, on its base: what `MergeAskNotices` shows with their answers. */
export const mergeAsksOnPage = (
  quote: Pick<Quote, "pendingMergeAsks" | "baseQuotePendingMergeAsks">,
) => quote.pendingMergeAsks.length + quote.baseQuotePendingMergeAsks.length > 0;

/**
 * Owner decision 2026-12-04 (Q7; BE 409 `QUOTE_MERGE_ASK_PENDING`): a DRAFT with a customer merge ask waiting is not
 * sent and its prices are not approved until Sales answer the ask. `pendingMergeAskCount` counts the quote's own asks
 * and, on a supplement, its base quote's — so the way to the ask is this page's section when it has one of its own, else
 * the base quote's page. UI-only: the BE re-checks.
 */
export function mergeAskBlock(
  quote: Pick<Quote, "status" | "pendingMergeAskCount" | "pendingMergeAsks" | "supplement">,
): { reason: string; href: string; label: string } | null {
  if (quote.status !== "DRAFT" || quote.pendingMergeAskCount <= 0) return null;
  const base = quote.supplement?.baseQuoteId;
  const own = quote.pendingMergeAsks.length > 0 || !base;
  return {
    reason: QUOTE_MERGE_LABELS.blocksQuote,
    href: own
      ? `#${MERGE_ASKS_ANCHOR}`
      : `${ADMIN_ROUTES.quotes.detail(base)}#${MERGE_ASKS_ANCHOR}`,
    label: own
      ? QUOTE_MERGE_LABELS.openAsk
      : QUOTE_MERGE_LABELS.openBaseAsk(quote.supplement?.baseQuoteNumber ?? ""),
  };
}
