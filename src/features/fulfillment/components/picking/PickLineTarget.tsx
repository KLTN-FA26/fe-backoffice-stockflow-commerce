import { CheckCircle2, Circle } from "lucide-react";

import { PICK_LINE_LABELS } from "@/constants";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";

import { MONO } from "../primitives";

import type { PickLine } from "@/features/fulfillment/types";

const L = PICK_LINE_LABELS;

/**
 * Đầu thẻ xác nhận: đi đâu (vị trí), lấy thùng nào (LPN + SKU). Không có số lượng (mỗi dòng một thùng, BR-04). Nhiều
 * thùng cùng bin (`binLines`) → liệt kê mọi thùng của bin, thùng đã lấy có dấu tích — quét thùng nào trước cũng được.
 */
export function PickLineTarget({
  line,
  binLines,
}: {
  line: PickLine;
  binLines?: readonly PickLine[];
}) {
  const many = binLines && binLines.length > 1;
  const done = binLines?.filter((other) => !isConfirmableLine(other)).length ?? 0;
  return (
    <div>
      <h2 className="text-ink-primary text-sm font-semibold">
        {many
          ? L.binProgress(done, binLines.length, line.locationCode)
          : L.confirmTitle(line.sequenceNo)}
      </h2>
      <dl className="mt-1.5 space-y-1 text-[0.8125rem]">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-ink-secondary">{L.targetLocation}</dt>
          <dd className={`text-ink-primary text-base font-semibold ${MONO}`}>
            {line.locationCode}
          </dd>
        </div>
        {!many && (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-ink-secondary">{L.targetLpn}</dt>
            {/* SKU ngay cạnh LPN — đối chiếu nhãn thùng một lần nhìn; không số lượng / lô (lấy nguyên thùng) */}
            <dd className={`flex min-w-0 items-baseline gap-2 ${MONO}`}>
              <span className="text-ink-primary font-medium">{line.lpn ?? "—"}</span>
              <span className="text-ink-secondary text-xs">· {line.sku}</span>
            </dd>
          </div>
        )}
      </dl>
      {many && (
        <ul aria-label={L.targetLpn} className="mt-2 space-y-1">
          {binLines.map((other) => {
            const taken = !isConfirmableLine(other);
            return (
              <li
                key={other.lineId}
                className={`flex items-center gap-2 text-[0.8125rem] ${MONO} ${taken ? "text-ink-tertiary line-through" : "text-ink-primary"}`}
              >
                {taken ? (
                  <CheckCircle2 className="text-positive size-4 shrink-0" aria-hidden />
                ) : (
                  <Circle className="text-ink-tertiary size-4 shrink-0" aria-hidden />
                )}
                <span className="font-medium">{other.lpn ?? "—"}</span>
                <span className="text-ink-secondary text-xs">· {other.sku}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
