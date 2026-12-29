"use client";

import { useMemo } from "react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { PAYMENT_ROUTES } from "@/constants/payment";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { addDays } from "@/lib/date-range";
import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";

import {
  COLLECT_DAYS,
  COLLECT_KINDS,
  collectKind,
  collectSums,
  groupByCustomer,
  type CollectKind,
} from "../collect";
import { todayInVietnam } from "../input-schemas";
import { useInstallments } from "../queries";

/** The BE's largest page: every installment to collect at once, so that a customer's lines are never split by a page. */
const PAGE = { page: 0, size: 200, owing: true } as const;

/**
 * The installments to collect now: reached, still owing, and either due before the end of the week (the late ones with
 * them) or due before a delivery, which has no day (`GET /installments`, the same filters the list offers).
 */
export function useCollectState(canRead: boolean) {
  const [search, setSearch] = useQueryState("q", parseAsString.withDefault(""));
  const [kind, setKind] = useQueryState("due", parseAsStringLiteral(COLLECT_KINDS));
  const mine = useResponsibleToMeFilter({ defaultForSales: false });
  const debounced = useDebouncedValue(search, 300).trim();
  const scope = {
    ...PAGE,
    search: debounced || undefined,
    responsibleToMe: mine.value || undefined,
  };
  const options = { enabled: canRead && mine.value !== undefined };
  const dated = useInstallments(
    { ...scope, dueBefore: addDays(todayInVietnam(), COLLECT_DAYS), sort: "dueDate,asc" },
    options,
  );
  const beforeDelivery = useInstallments(
    { ...scope, milestone: "BEFORE_DELIVERY", sort: "createdAt,asc" },
    options,
  );
  const datedPage = dated.data;
  const beforePage = beforeDelivery.data;
  const all = useMemo(
    () => groupByCustomer([...(datedPage?.items ?? []), ...(beforePage?.items ?? [])]),
    [datedPage, beforePage],
  );
  const rows = useMemo(
    () =>
      kind
        ? groupByCustomer(
            all.map((row) => row.installment).filter((row) => collectKind(row) === kind),
          )
        : all,
    [all, kind],
  );
  const pages = [dated, beforeDelivery];
  const currencies =
    all.length > 0 ? [...new Set(all.map((row) => row.installment.currency))] : ["VND"];

  return {
    search,
    setSearch: (value: string) => void setSearch(value || null),
    kind,
    setKind: (value: CollectKind | null) => void setKind(value),
    /** The address with only the group changed: pressing the group on show again shows everything. */
    hrefOf: (value: CollectKind) => {
      const query = new URLSearchParams();
      if (value !== kind) query.set("due", value);
      if (debounced) query.set("q", debounced);
      if (!mine.isDefault) query.set("responsibleToMe", String(mine.value === true));
      const text = query.toString();
      return text
        ? `${PAYMENT_ROUTES.installments.list}?${text}`
        : PAYMENT_ROUTES.installments.list;
    },
    responsibleToMe: mine.value === true,
    responsibleToMeChanged: !mine.isDefault,
    setResponsibleToMe: mine.set,
    resetResponsibleToMe: mine.reset,
    hasFilters: !!search.trim() || kind !== null || !mine.isDefault,
    clearFilters: () => {
      void setSearch(null);
      void setKind(null);
      mine.reset();
    },
    rows,
    /** One per currency: amounts in two currencies never add up. */
    totals: currencies.map((currency) => {
      const installments = all
        .map((row) => row.installment)
        .filter((row) => row.currency === currency);
      return {
        currency,
        sums: collectSums(installments),
        dueToday: installments.filter((row) => row.dueDate?.slice(0, 10) === todayInVietnam())
          .length,
      };
    }),
    isPending: pages.some((page) => page.isPending),
    isPaused: pages.some((page) => page.isPending && page.fetchStatus === "paused"),
    isFetching: pages.some((page) => page.isFetching),
    error: pages.find((page) => page.isError)?.error ?? null,
    refetch: () => pages.forEach((page) => void page.refetch()),
    /** More than one page of them: the rest is only in the full list. */
    truncated: pages.some((page) => page.data?.hasNext),
  };
}

export type CollectState = ReturnType<typeof useCollectState>;
