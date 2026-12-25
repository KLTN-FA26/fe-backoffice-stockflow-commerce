import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { formatNumber } from "@/lib/format/number";
import { Card } from "@/components/shared/Card";

import { MONO } from "./primitives";

import type { ReturnReceipt } from "../types";

const D = RETURN_RECEIPT_LABELS.detail;
const R = RETURN_RECEIVING_LABELS;

/**
 * Thùng của nguồn để đối chiếu với thùng đã quét (docs 03 §4.2 bước 11) — P7: kèm nguồn thùng (lô giao thất bại / thùng
 * khách từ chối của lô có ngoại lệ); không có thùng nào thì không hiện.
 */
export function ExpectedCartonsCard({ receipt }: { receipt: ReturnReceipt }) {
  if (receipt.expectedCartons.length === 0) return null;
  return (
    <Card className="space-y-3">
      <h2 className="text-ink-primary text-sm font-semibold">{D.expected}</h2>
      <ul className="divide-y divide-[var(--table-line)] text-[0.8125rem]">
        {receipt.expectedCartons.map((carton) => (
          <li key={carton.lpn} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
            <span className={MONO}>{carton.lpn}</span>
            <span className={MONO}>
              {carton.sku} × {formatNumber(carton.quantity)}
            </span>
            {carton.source && D.cartonSource[carton.source] && (
              <span className="text-ink-secondary text-xs">{D.cartonSource[carton.source]}</span>
            )}
            <span className={carton.scanned ? "text-positive-ink" : "text-ink-tertiary"}>
              {carton.scanned
                ? D.scannedState
                : carton.receivedEarlier
                  ? R.earlier.state
                  : D.notScanned}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
