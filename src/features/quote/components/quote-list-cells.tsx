"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";
import { parseSupplementNumber } from "@/constants/quote-amendments";

import { quoteProjectLabel } from "@/features/quote/project-selectors";

import { CELL } from "@/components/shared/column-helpers";

import { QUOTE_LIST_LABELS as L, MONO } from "./copy";

import type { QuoteRow } from "@/features/quote/types";

export function QuoteNumberCell({ row }: { row: QuoteRow }) {
  const more = row.lineCount != null && row.lineCount > 1 ? row.lineCount - 1 : 0;
  return (
    <div className="flex min-w-0 flex-col">
      <Link
        href={ADMIN_ROUTES.quotes.detail(row.id)}
        className={`${CELL.code} hover:underline`}
        onClick={(event) => event.stopPropagation()}
      >
        {row.quoteNumber}
        {row.revision > 1 && (
          <span className="text-ink-secondary font-normal"> · {L.revision(row.revision)}</span>
        )}
      </Link>
      <SupplementOf row={row} />
      {row.firstItemName && (
        <span className="text-ink-tertiary max-w-40 truncate text-xs" title={row.firstItemName}>
          {row.firstItemName}
          {more > 0 && ` ${L.moreLines(more)}`}
        </span>
      )}
    </div>
  );
}

/** Backend provides explicit metadata. */
function SupplementOf({ row }: { row: QuoteRow }) {
  if (row.kind !== "SUPPLEMENT" || !row.baseQuoteId) return null;
  const parsed = parseSupplementNumber(row.quoteNumber);
  return (
    <span className="text-ink-tertiary block max-w-40 truncate text-xs">
      {QUOTE_SUPPLEMENT_LABELS.badge} ·{" "}
      <Link
        href={ADMIN_ROUTES.quotes.detail(row.baseQuoteId)}
        className={`hover:underline ${MONO}`}
        onClick={(event) => event.stopPropagation()}
      >
        {QUOTE_SUPPLEMENT_LABELS.baseOf(parsed?.baseNumber ?? "—")}
      </Link>
    </span>
  );
}

/** Dự án thiết kế của báo giá (flow audit 2026-12-03 §2); báo giá lập trước khi có dự án ghi nhãn báo giá cũ. */
export function QuoteProjectCell({ row }: { row: QuoteRow }) {
  const label = quoteProjectLabel(row, QUOTE_PROJECT_LABELS);
  return (
    <span
      className={`block max-w-28 truncate ${row.projectId ? CELL.text : CELL.sub}`}
      title={label}
    >
      {label}
    </span>
  );
}
