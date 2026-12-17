"use client";

import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { StatusDot } from "@/components/shared/StatusDot";

import { COST_REQUEST_STATUS_BADGE, COST_SHEET_STATE_BADGE } from "../pending-shared";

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

export function CostSheetStateDot({ state }: { state: CostSheetState }) {
  const badge = COST_SHEET_STATE_BADGE[state];
  return <StatusDot domain="order" status={badge.tone} label={badge.label} size="sm" />;
}

export function CostRequestStatusDot({ status }: { status: CostRequestStatus }) {
  const badge = COST_REQUEST_STATUS_BADGE[status];
  return <StatusDot domain="order" status={badge.tone} label={badge.label} size="sm" />;
}
