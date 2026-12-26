/**
 * Selector thuần của hộp yêu cầu báo giá — không React, không gọi API.
 */

import {
  DESIGN_QUOTE_REQUEST_LABELS as COPY,
  DESIGN_QUOTE_REQUEST_STATUS_LABELS,
} from "@/constants/labels-design";
import { PRICING_REQUEST_STATUS_LABELS } from "@/constants/labels-pricing-request";
import { QUOTE_REQUEST_WAIT_HOURS } from "@/constants/numbers";
import { PRICING_REQUEST_STATUSES, PRICING_REQUEST_STATUS_TONES } from "@/constants/quote-costing";

import type { ProjectQuoteRequest } from "./types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type WaitLevel = "normal" | "warn" | "long";

export interface Waiting {
  /** "Đã chờ 2 ngày", "Đã chờ 3 giờ", "Đã chờ 5 phút", "Vừa gửi". */
  label: string;
  level: WaitLevel;
}

/**
 * Yêu cầu đang mở đã chờ Sale bao lâu, tính từ `requestedAt` (BE trả) — để Sale biết yêu cầu nào làm trước (bo-01).
 * Yêu cầu đã đóng thì không còn chờ → `null`.
 */
export function waitingOf(
  row: Pick<ProjectQuoteRequest, "status" | "requestedAt">,
  now: Date,
): Waiting | null {
  if (row.status !== "OPEN") return null;
  const waited = Math.max(0, now.getTime() - new Date(row.requestedAt).getTime());
  if (!Number.isFinite(waited)) return null;
  const level: WaitLevel =
    waited >= QUOTE_REQUEST_WAIT_HOURS.long * HOUR
      ? "long"
      : waited >= QUOTE_REQUEST_WAIT_HOURS.warn * HOUR
        ? "warn"
        : "normal";
  const label =
    waited >= DAY
      ? `Đã chờ ${Math.floor(waited / DAY)} ngày`
      : waited >= HOUR
        ? `Đã chờ ${Math.floor(waited / HOUR)} giờ`
        : waited >= MINUTE
          ? `Đã chờ ${Math.floor(waited / MINUTE)} phút`
          : "Vừa gửi";
  return { label, level };
}

export interface RequestState {
  tone: "positive" | "warning" | "danger" | "neutral" | "muted";
  label: string;
}

/**
 * Where a request stands. The BE closes it the moment Sales confirms it for pricing (`closedOutcome` QUOTED with no
 * quote yet), so "closed" alone would hide that the work goes on: until a quote is drawn, it stands where its pricing
 * request stands, in that request's own words.
 */
export function requestState(
  row: Pick<ProjectQuoteRequest, "status" | "closedOutcome" | "quoteId" | "pricingRequest">,
): RequestState {
  const label = DESIGN_QUOTE_REQUEST_STATUS_LABELS[row.status] ?? row.status;
  if (row.status === "OPEN") return { tone: "warning", label };
  if (row.closedOutcome === "CLOSED_BY_STAFF") return { tone: "muted", label: COPY.closedByStaff };
  if (row.closedOutcome === "QUOTED") {
    if (row.quoteId) return { tone: "positive", label: COPY.quotedAs };
    const pricing = PRICING_REQUEST_STATUSES.find(
      (status) => status === row.pricingRequest?.status,
    );
    if (pricing)
      return {
        tone: PRICING_REQUEST_STATUS_TONES[pricing],
        label: PRICING_REQUEST_STATUS_LABELS[pricing],
      };
  }
  return { tone: "muted", label };
}

/** The quote drawn from the request. A merged request names the quote it went into on its merge line instead. */
export function drawnQuote(
  row: Pick<ProjectQuoteRequest, "closedOutcome" | "quoteId" | "quoteNumber">,
): { id: string; number: string | null } | null {
  return row.closedOutcome === "QUOTED" && row.quoteId
    ? { id: row.quoteId, number: row.quoteNumber ?? null }
    : null;
}
