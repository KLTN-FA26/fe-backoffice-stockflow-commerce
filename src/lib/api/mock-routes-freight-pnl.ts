/**
 * Mock `GET /reports/freight-pnl?from&to&customerId&page&size&sort` (VC-15, BE `FreightPnlReportController`): the orders
 * whose first contract was signed in the months asked (`from` / `to` = YYYY-MM, at most 12 months), the shipping fee
 * charged against the vehicle cost / budget, with the totals of the whole filter. Sorted by one of the BE's columns
 * (default `margin,asc`: the worst first), empty values last. 400 for a bad period, 404 CUSTOMER_NOT_FOUND for an
 * unknown customer. Under `reporting-freight-pnl:READ` like the BE.
 */

import { FREIGHT_PNL_API, FREIGHT_PNL_LIMITS } from "@/constants/labels-freight-pnl";
import { FREIGHT_PNL_PERMISSIONS as P } from "@/constants/permissions";
import { todayIso } from "@/lib/date-range";

import { allMockCustomers } from "./mock-customer-store";
import { freightPnlTotals, mockFreightPnlRows } from "./mock-freight-pnl-store";
import { registerMockRoute } from "./mock-adapter";
import { fail, ok, pageOf, queryOf, validationFailed } from "./mock-route-utils";
import { pricingGuard } from "./mock-routes-pricing";

import type { MockFreightPnlRow } from "./mock-freight-pnl-store";

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const PERIOD_MESSAGE = `Kỳ báo cáo đi từ một tháng (YYYY-MM) đến cùng tháng hoặc tháng sau đó, tối đa ${FREIGHT_PNL_LIMITS.maxMonths} tháng.`;
const SORTABLE = [
  "margin",
  "marginPercent",
  "shippingFeeCharged",
  "vehicleBudget",
  "contractSignedOn",
  "orderNumber",
] as const;
type SortKey = (typeof SORTABLE)[number];

const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

/** `key,asc|desc` of the BE's list, else `margin,asc`; empty values always last (BE "empty values last"). */
function comparator(sort: string | null) {
  const [rawKey, rawDir] = (sort ?? "").split(",");
  const key: SortKey = SORTABLE.find((k) => k === rawKey) ?? "margin";
  const sign = rawKey === key && rawDir === "desc" ? -1 : 1;
  return (a: MockFreightPnlRow, b: MockFreightPnlRow): number => {
    const va = a[key];
    const vb = b[key];
    if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
    if (typeof va === "number" && typeof vb === "number") return sign * (va - vb);
    return sign * String(va).localeCompare(String(vb));
  };
}

export function registerFreightPnlMockRoutes(): void {
  registerMockRoute("GET", FREIGHT_PNL_API, (config) =>
    pricingGuard(P.read, () => {
      const q = queryOf(config);
      const current = todayIso().slice(0, 7);
      const from = q.get("from") ?? current;
      const to = q.get("to") ?? current;
      const span = monthIndex(to) - monthIndex(from) + 1;
      if (!MONTH.test(from) || !MONTH.test(to) || span < 1 || span > FREIGHT_PNL_LIMITS.maxMonths)
        return validationFailed("from", PERIOD_MESSAGE);
      const customerId = q.get("customerId");
      if (customerId && !allMockCustomers().some((c) => c.customerId === customerId))
        return fail(404, "CUSTOMER_NOT_FOUND", "Không tìm thấy khách hàng");
      const matched = mockFreightPnlRows()
        .filter((row) => {
          const month = row.contractSignedOn.slice(0, 7);
          return month >= from && month <= to;
        })
        .filter((row) => !customerId || row.customerId === customerId)
        .sort(comparator(q.get("sort")));
      const page = pageOf(matched, Number(q.get("page") ?? 0), Number(q.get("size") ?? 15));
      return ok({ from, to, totals: freightPnlTotals(matched), rows: page });
    }),
  );
}
