import { PRICE_LINE_FLAG_LABELS, PRICE_REFERENCE_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_PRICE_REVIEW_LABELS as L } from "@/constants/labels-assistant-slots";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatDecimal } from "@/lib/format/number";

import { CELL } from "@/components/shared/column-helpers";

import { labelOf } from "../../selectors";
import { AssistantChip } from "../AssistantChip";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PriceReviewLine } from "../../types";

const C = L.columns;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
const DASH = "—";

/** Giá mỗi chiếc; null → "—". Contract §0 "money whole VND numbers" (DTO soát giá không mang tiền tệ) → VND. */
function Price({ value }: { value: number | null | undefined }) {
  return value == null ? (
    <span className="text-ink-tertiary">{DASH}</span>
  ) : (
    <span className={MONO}>{formatMoney(value)}</span>
  );
}

/** Chênh lệch so với giá tham chiếu (giá đề xuất, không có thì giá bán gần nhất — BE `reference`; %, có dấu), âm là thấp hơn. Không tô màu: tín hiệu nằm ở chip của cột "Cờ". */
function Delta({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-ink-tertiary">{DASH}</span>;
  const signed = `${value > 0 ? "+" : ""}${formatDecimal(value, 2)}`;
  return <span className={MONO}>{L.delta(signed)}</span>;
}

export function priceReviewColumns(): ColumnDef<PriceReviewLine>[] {
  return [
    {
      key: "line",
      header: C.line,
      align: "right",
      className: "w-14",
      cell: (row) => <span className={CELL.number}>{row.lineNo}</span>,
    },
    {
      key: "sku",
      header: C.sku,
      className: "min-w-40",
      cell: (row) => <span className={MONO}>{row.sku}</span>,
    },
    {
      key: "quoted",
      header: C.quoted,
      align: "right",
      cell: (row) => <Price value={row.quotedUnitPrice} />,
    },
    {
      key: "floor",
      header: C.floor,
      align: "right",
      cell: (row) => <Price value={row.floorUnitPrice} />,
    },
    {
      key: "suggested",
      header: C.suggested,
      align: "right",
      cell: (row) => <Price value={row.suggestedUnitPrice} />,
    },
    {
      key: "lastSold",
      header: C.lastSold,
      align: "right",
      className: "min-w-44",
      cell: (row) => (
        <div className="flex flex-col items-end">
          <Price value={row.lastSoldUnitPrice} />
          {row.lastSoldOn && (
            <span className="text-ink-tertiary text-xs">
              {formatDate(row.lastSoldOn)}
              {row.lastSoldOrderNumber && (
                <>
                  {" · "}
                  <span className={MONO}>{row.lastSoldOrderNumber}</span>
                </>
              )}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "delta",
      header: C.delta,
      align: "right",
      cell: (row) => (
        <div className="flex flex-col items-end">
          <Delta value={row.deltaVsReference} />
          {row.reference && (
            <span className="text-ink-tertiary text-xs">
              {PRICE_REFERENCE_LABELS[row.reference]}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "flags",
      header: C.flags,
      className: "min-w-52",
      cell: (row) =>
        row.flags.length === 0 ? (
          <span className="text-ink-tertiary">{DASH}</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {row.flags.map((flag, index) => (
              <AssistantChip
                key={`${flag ?? "other"}-${index}`}
                tone="warning"
                label={labelOf(PRICE_LINE_FLAG_LABELS, flag)}
              />
            ))}
          </span>
        ),
    },
  ];
}
