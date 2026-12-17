"use client";

import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import {
  COST_REQUEST_STATUS_LABELS,
  COST_SHEET_STATE_LABELS,
} from "@/constants/labels-quote-costing";
import { COST_REQUEST_STATUS_TONES, COST_SHEET_STATE_TONES } from "@/constants/quote-costing";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { StatusTag } from "@/components/shared/StatusTag";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";
import type { CostRequestStatus, CostSheetState } from "../types";

export const COST_SHEET_COPY: LoadErrorCopy = {
  pageTitle: COST_SHEET_LABELS.pageTitle,
  notFoundTitle: COST_SHEET_LABELS.notFoundTitle,
  notFoundDescription: COST_SHEET_LABELS.notFoundDescription,
  forbiddenDescription: COST_SHEET_LABELS.forbiddenDescription,
  noReadDescription: COST_SHEET_LABELS.noReadDescription,
};

export const COST_REQUEST_COPY: LoadErrorCopy = {
  pageTitle: COST_REQUEST_LABELS.pageTitle,
  notFoundTitle: COST_REQUEST_LABELS.notFoundTitle,
  notFoundDescription: COST_REQUEST_LABELS.notFoundDescription,
  forbiddenDescription: COST_REQUEST_LABELS.forbiddenDescription,
  noReadDescription: COST_REQUEST_LABELS.noReadDescription,
};

export const MONO = "font-[family-name:var(--font-mono)]";
export const NOTE = "text-ink-tertiary text-xs";
export const DASH = "—";

export function CostSheetStateTag({ state }: { state: CostSheetState }) {
  return (
    <StatusTag tone={COST_SHEET_STATE_TONES[state]}>{COST_SHEET_STATE_LABELS[state]}</StatusTag>
  );
}

export function CostRequestStatusTag({ status }: { status: CostRequestStatus }) {
  return (
    <StatusTag tone={COST_REQUEST_STATUS_TONES[status]}>
      {COST_REQUEST_STATUS_LABELS[status]}
    </StatusTag>
  );
}
