import {
  DELIVERY_RESULT_LABELS,
  OUTCOME_CORRECTION_DIALOG_LABELS as D,
  OUTCOME_STATUS_LABELS,
  SHIPPING_CORRECTION_LABELS,
} from "@/constants";
import { Alert } from "@/components/shared/Alert";

import { MONO } from "../primitives";

import type { DeliveryResult } from "@/constants";

/** Câu về hoá đơn theo chiều số thùng nhận (docs 21 §4.4, BR-19): tăng → điều chỉnh tăng; giảm → lập lại / điều chỉnh giảm. */
function invoiceNote(before: number, after: number, result: DeliveryResult | undefined) {
  if (after > before) return D.invoiceIncrease;
  if (after === before) return null;
  return result === "FAILED" ? SHIPPING_CORRECTION_LABELS.invoiceNote : D.invoiceDecrease;
}

/**
 * Đầu hộp thoại sửa kết quả: kết quả hiện hành → kết quả mới, xem trước "Số thùng nhận: X → Y" (hoá đơn theo số thùng nhận —
 * docs 21 §4.1) và câu hoá đơn sẽ đổi ra sao.
 */
export function CorrectionPreview({
  status,
  result,
  before,
  after,
}: {
  status: string;
  result: DeliveryResult | undefined;
  before: number;
  after: number | null;
}) {
  const note = after == null ? null : invoiceNote(before, after, result);
  return (
    <>
      <dl className="grid grid-cols-[8.75rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-[0.8125rem]">
        <dt className="text-ink-tertiary">{D.current}</dt>
        <dd className="text-ink-primary font-medium">{OUTCOME_STATUS_LABELS[status] ?? status}</dd>
        {result && (
          <>
            <dt className="text-ink-tertiary">{D.result}</dt>
            <dd className="text-ink-primary font-medium">{DELIVERY_RESULT_LABELS[result]}</dd>
          </>
        )}
        <dt className="text-ink-tertiary">{D.received}</dt>
        <dd className={`text-ink-primary ${MONO}`}>
          {after == null ? before : D.receivedChange(before, after)}
        </dd>
      </dl>
      {note && <Alert tone="info">{note}</Alert>}
    </>
  );
}
