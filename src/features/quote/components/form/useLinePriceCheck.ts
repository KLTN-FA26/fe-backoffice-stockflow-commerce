"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useWatch } from "react-hook-form";

import { QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { useCan } from "@/lib/auth";

import { usePricingRequest } from "@/features/pricing-request/queries";

import { formLinePrice, lineVerdictOf } from "../../carton-price";
import { checkLinePrices } from "../../line-price-check-api";

import type { UseFormReturn } from "react-hook-form";
import type { PriceCheckFormLine } from "../../carton-price";
import type { LinePriceVerdict } from "../../selectors";
import type { PriceCheckTierResponse, Quote, QuoteFormValues } from "../../types";

/**
 * Under the quotes root (`QUERY_ROOTS.quotes`): a saved quote, cost sheet, margin override or margin policy invalidates
 * that root, so a draft's check is asked again with the new band.
 */
export const linePriceCheckKeys = {
  draft: (signature: string) =>
    [...QUERY_ROOTS.quotes, QUOTE_PRICE_CHECK.queryKey, signature] as const,
};

/**
 * Where the check of the draft stands: `idle` nothing to ask (no pricing request, or no `sales-quotes:READ`); `checking` the first answer is on its way; `stale` an answer is shown while a newer draft (typed
 * since, or being asked) waits; `error` the check itself failed; `ready` the answer is the draft as typed.
 */
export type PriceCheckStatus = "idle" | "checking" | "stale" | "error" | "ready";

/** One form line's part of the answer (`null` tiers: the line was not asked, or no answer yet). */
export interface LinePriceCheck {
  status: PriceCheckStatus;
  tiers: readonly PriceCheckTierResponse[] | null;
  /** The suggested carton price of the line's own break (the one a blank price is saved at), when there is a band. */
  suggested: number | null;
  verdict: LinePriceVerdict;
  error: unknown;
  retry: () => void;
}

export interface DraftPriceCheck {
  status: PriceCheckStatus;
  lineAt: (index: number) => LinePriceCheck;
  needsApproval: boolean;
}

const keyOf = (sku: string) => sku.trim().toUpperCase();

/**
 * The BE's price check of the whole draft in ONE call (`POST /quotes/price-check`, ADR-0021, `sales-quotes:READ`),
 * debounced: every line by its pricing request line with the carton price typed (HOP-DONG-API 2026-12-18 §6.8). The
 * answer is matched to form lines by SKU (one line per SKU on a request), so an answer kept while the next one loads still
 * lands on the right line. The BE alone works the band out; nothing here computes a floor or a suggestion. A quote with no
 * pricing request (an old one) is not checked live: its saved check stands.
 */
export function useDraftPriceCheck(
  form: UseFormReturn<QuoteFormValues>,
  quote: Pick<Quote, "pricingRequest" | "lines">,
): DraftPriceCheck {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const lines = useWatch({ control: form.control, name: "lines" }) ?? [];
  const pricingRequestId = quote.pricingRequest?.id ?? "";
  // The check names the REQUEST's lines; the quote response does not carry them (HOP-DONG-API §6), so each form line is
  // matched to its request line by SKU (one line per SKU on a request). A quote line id would answer 422.
  const request = usePricingRequest(pricingRequestId, { enabled: canRead });
  const requestLineBySku = new Map(
    (request.data?.lines ?? []).map((line) => [keyOf(line.sku), line.id]),
  );
  const ownRequestLine = new Map(
    quote.lines.map((line) => [line.id, line.pricingRequestLineId ?? null]),
  );
  const requestLineOf = (line: (typeof lines)[number]) =>
    ownRequestLine.get(line.lineId ?? "") ?? requestLineBySku.get(keyOf(line.sku ?? "")) ?? null;
  const asked: PriceCheckFormLine[] = lines.flatMap((line) => {
    const requestLineId = requestLineOf(line);
    return requestLineId ? [formLinePrice(requestLineId, line)] : [];
  });
  const signature = JSON.stringify([pricingRequestId, asked]);
  const stable = useDebouncedValue(signature, QUOTE_PRICE_CHECK.debounceMs);
  const enabled =
    canRead &&
    !!pricingRequestId &&
    asked.length > 0 &&
    asked.length === lines.length &&
    asked.length <= QUOTE_PRICE_CHECK.maxLines;
  const query = useQuery({
    queryKey: linePriceCheckKeys.draft(stable),
    queryFn: ({ signal }) => {
      const [id, body] = JSON.parse(stable) as [string, PriceCheckFormLine[]];
      return checkLinePrices({ pricingRequestId: id, lines: body }, signal);
    },
    enabled: enabled && stable === signature,
    placeholderData: keepPreviousData,
    staleTime: 0,
    retry: false,
  });
  const settled = stable === signature && !query.isPlaceholderData && !query.isFetching;
  const status: PriceCheckStatus = !enabled
    ? "idle"
    : query.isError && settled
      ? "error"
      : !query.data
        ? "checking"
        : settled
          ? "ready"
          : "stale";
  const data = enabled ? query.data : undefined;
  const retry = () => void query.refetch();
  const lineAt = (index: number): LinePriceCheck => {
    const line = lines[index];
    const sku = keyOf(line?.sku ?? "");
    const found = sku && data ? data.tiers.filter((tier) => keyOf(tier.sku) === sku) : [];
    const tiers = found.length > 0 ? found : null;
    const cartons = Number(line?.cartons);
    const own = tiers?.find((tier) => tier.cartons === cartons) ?? tiers?.[0];
    return {
      status: sku ? status : "idle",
      tiers,
      suggested: own?.suggestedCartonPrice ?? null,
      verdict: tiers ? lineVerdictOf(tiers) : "unknown",
      error: query.error,
      retry,
    };
  };
  return { status, lineAt, needsApproval: !!data?.needsApproval };
}
