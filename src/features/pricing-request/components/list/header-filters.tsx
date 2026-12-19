"use client";

import { PRICING_REQUEST_LABELS } from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_STEPS } from "@/constants/quote-costing";

import { HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { STATUS_OPTIONS } from "./PricingRequestToolbar";

import type { ReactNode } from "react";
import type { PricingRequestStatus, PricingRequestStep } from "../../types";
import type { PricingRequestListState } from "./usePricingRequestListState";

const L = PRICING_REQUEST_LABELS;
const F = L.filter;
const common = { searchPlaceholder: F.statusSearch, emptyLabel: F.empty };
const STEP_OPTIONS = PRICING_REQUEST_STEPS.map((value) => ({ value, label: L.steps[value] }));
const OVERDUE_OPTIONS = [
  { value: "true", label: F.overdueOnly },
  { value: "false", label: F.notOverdue },
];

/** Lọc trên header cột: trạng thái, bước đang giữ, hạn. */
export function pricingRequestHeaderFilters(
  s: PricingRequestListState,
): Partial<Record<string, ReactNode>> {
  return {
    status: (
      <HeaderOptionFilter
        {...common}
        label={F.status}
        value={s.status}
        options={STATUS_OPTIONS}
        onChange={(next) => s.setStatus((next as PricingRequestStatus | null) ?? null)}
      />
    ),
    holder: (
      <HeaderOptionFilter
        {...common}
        label={F.step}
        value={s.step}
        options={STEP_OPTIONS}
        onChange={(next) => s.setStep((next as PricingRequestStep | null) ?? null)}
      />
    ),
    dueAt: (
      <HeaderOptionFilter
        {...common}
        label={F.overdue}
        value={s.overdue == null ? null : String(s.overdue)}
        options={OVERDUE_OPTIONS}
        onChange={(next) => s.setOverdue(next == null ? null : next === "true")}
      />
    ),
  };
}
