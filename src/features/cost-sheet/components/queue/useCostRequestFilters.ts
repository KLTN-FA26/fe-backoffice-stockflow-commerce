"use client";

import { COST_REQUEST_STATUSES } from "@/constants/quote-costing";
import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import type { CostRequestStatus } from "../../types";

/** `ALL` = no status sent; the queue opens on OPEN, what waits for the Accountant (the inbox links here). */
export const ALL = "ALL";
const STATUS_VALUES = [...COST_REQUEST_STATUSES, ALL] as const;

const PARSERS = {
  status: parseAsStringLiteral(STATUS_VALUES).withDefault("OPEN"),
  overdue: parseAsBoolean,
  customer: parseAsString.withDefault(""),
};

/** URL filters of the queue; the BE takes `status`, `overdue`, `customerId`. A change goes back to page 1. */
export function useCostRequestFilters(onChange: () => void) {
  const [values, setValues] = useQueryStates(PARSERS);
  const status: CostRequestStatus | null = values.status === ALL ? null : values.status;
  return {
    status,
    overdue: values.overdue,
    customer: values.customer,
    hasFilters: values.status !== "OPEN" || values.overdue !== null || values.customer !== "",
    /** `status: null` shows every status (OPEN is the default, so null cannot mean "all"). */
    set: (next: {
      status?: CostRequestStatus | null;
      overdue?: boolean | null;
      customer?: string | null;
    }) => {
      const { status: nextStatus, ...rest } = next;
      void setValues({
        ...rest,
        ...(nextStatus === undefined ? {} : { status: nextStatus ?? ALL }),
      });
      onChange();
    },
    clear: () => {
      void setValues(null);
      onChange();
    },
  };
}

export type CostRequestFilters = ReturnType<typeof useCostRequestFilters>;
