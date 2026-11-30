"use client";

import { RECEIPT_STATUS, UI_LABELS } from "@/constants";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { formatDateTime } from "@/lib/format/date";
import { totalReceivedQuantity } from "@/features/receipt/selectors";
import { LifecycleSteps, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import type { ReceiptStatus } from "@/constants";
import type { GoodsReceipt } from "@/features/receipt/types";

const FIELD = UI_LABELS.receipt.field;
const O = UI_LABELS.receipt.object;
const MONO = "font-[family-name:var(--font-mono)]";
const NUM = `${MONO} tabular-nums`;

const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : "—");

/**
 * Phiếu theo Đơn sản xuất đi Nháp → Chờ cất hàng → Đã đóng (docs 03 §5); Huỷ là nhánh rẽ từ Nháp — dừng ở bước 2, không
 * tô xanh như đã xong. Phiếu cũ Confirmed nằm cùng bước với Chờ cất hàng.
 */
function lifecycleOf(status: ReceiptStatus) {
  if (status === RECEIPT_STATUS.CANCELLED) {
    return { steps: [STATUS_LABEL_VI[RECEIPT_STATUS.DRAFT], STATUS_LABEL_VI[status]], current: 1 };
  }
  const steps = [RECEIPT_STATUS.DRAFT, RECEIPT_STATUS.IN_PUTAWAY, RECEIPT_STATUS.CLOSED].map(
    (step) => STATUS_LABEL_VI[step],
  );
  const current =
    status === RECEIPT_STATUS.CLOSED
      ? steps.length
      : status === RECEIPT_STATUS.IN_PUTAWAY || status === RECEIPT_STATUS.CONFIRMED
        ? 1
        : 0;
  return { steps, current };
}

/** Người trong phiếu: tên BE trả kèm (nếu có), tooltip là id. */
function person(id: string | null | undefined, name: string | null | undefined) {
  return <span title={id ?? undefined}>{name ?? id ?? "—"}</span>;
}

/**
 * Khung hồ sơ (backoffice-erp-ui B11): vòng đời → 12 ô thông số (số thùng / tổng SL đếm từ dòng BE trả về) → ghi chú.
 */
export function ReceiptProfile({ receipt }: { receipt: GoodsReceipt }) {
  const { steps, current } = lifecycleOf(receipt.status);
  const cartons = receipt.lines.reduce((sum, line) => sum + line.packages.length, 0);
  return (
    <ProfileFrame
      label={O.profile}
      head={<LifecycleSteps label={O.lifecycle} steps={steps} current={current} />}
      footer={
        receipt.note ? (
          <p className="text-ink-secondary text-[0.8125rem] break-words">
            <span className="text-ink-tertiary">{FIELD.note}: </span>
            {receipt.note}
          </p>
        ) : undefined
      }
    >
      <ProfileFact label={FIELD.receiptType}>
        {UI_LABELS.receipt.receiptType[receipt.receiptType]}
      </ProfileFact>
      <ProfileFact label={FIELD.productionOrder}>
        <span className={MONO}>{receipt.productionOrderCode ?? "—"}</span>
      </ProfileFact>
      <ProfileFact label={FIELD.producer}>{receipt.producerName ?? "—"}</ProfileFact>
      <ProfileFact label={FIELD.warehouse}>
        {receipt.warehouseName ?? receipt.warehouseCode ?? "—"}
      </ProfileFact>
      <ProfileFact label={FIELD.deliveryNote}>
        <span className={MONO}>{receipt.deliveryNote ?? "—"}</span>
      </ProfileFact>
      <ProfileFact label={FIELD.receivedAt}>{dt(receipt.receivedAt)}</ProfileFact>
      <ProfileFact label={FIELD.receivedBy}>
        {person(receipt.receivedBy, receipt.receivedByName)}
      </ProfileFact>
      <ProfileFact label={FIELD.confirmedAt}>{dt(receipt.confirmedAt)}</ProfileFact>
      <ProfileFact label={FIELD.confirmedBy}>
        {person(receipt.confirmedBy, receipt.confirmedByName)}
      </ProfileFact>
      <ProfileFact label={FIELD.closedAt}>{dt(receipt.closedAt)}</ProfileFact>
      <ProfileFact label={FIELD.totalQuantity}>
        <span className={NUM}>{totalReceivedQuantity(receipt)}</span>
      </ProfileFact>
      <ProfileFact label={FIELD.cartons}>
        <span className={NUM}>{cartons}</span>
      </ProfileFact>
    </ProfileFrame>
  );
}
