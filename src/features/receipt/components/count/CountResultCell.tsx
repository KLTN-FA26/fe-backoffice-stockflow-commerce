import { RECEIPT_COUNT_LABELS } from "@/constants";
import { ToneDot } from "@/components/shared/column-helpers";

import type { CountResult } from "@/features/receipt/count-selectors";
import type { CountRow } from "@/features/receipt/types";

const C = RECEIPT_COUNT_LABELS.count;
const RESULT_TONE = {
  full: "positive",
  short: "warning",
  over: "danger",
  none: "muted",
  done: "positive",
} as const satisfies Record<CountResult, "positive" | "warning" | "danger" | "muted">;

/** Ô "Đối chiếu" của dòng kiểm đếm: đủ / thiếu / thừa + "Đã đếm N/M thùng" — kho đếm theo thùng, không hiện số cái. */
export function CountResultCell({
  row,
  total,
  result,
}: {
  row: Pick<CountRow, "maxCartons">;
  total: number;
  result: CountResult;
}) {
  return (
    <td className="px-3 py-2 text-center">
      <ToneDot tone={RESULT_TONE[result]} label={C.result[result]} />
      {total > 0 && (
        <p className="text-ink-tertiary mt-0.5 text-xs whitespace-nowrap tabular-nums">
          {C.countedOfOpen(total, row.maxCartons)}
        </p>
      )}
    </td>
  );
}
