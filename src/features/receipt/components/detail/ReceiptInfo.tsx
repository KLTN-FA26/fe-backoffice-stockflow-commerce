"use client";

import {
  ADMIN_ROUTES,
  PRODUCTION_ORDER_PERMISSIONS,
  RECEIPT_COUNT_LABELS,
  RECEIPT_STATUS,
  UI_LABELS,
} from "@/constants";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import {
  handoverTotals,
  isHandoverReceipt,
  totalReceivedQuantity,
} from "@/features/receipt/selectors";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { InlineFacts, LifecycleSteps } from "@/components/shared/ObjectPage";

import type { ReactNode } from "react";
import type { ReceiptStatus } from "@/constants";
import type { GoodsReceipt } from "@/features/receipt/types";

const FIELD = UI_LABELS.receipt.field;
const O = UI_LABELS.receipt.object;
const H = RECEIPT_COUNT_LABELS.handover;
const MONO = "font-[family-name:var(--font-mono)]";
/** Số kèm chữ ("45 thùng"): phông chữ thường, chỉ mã mới là mono. */
const NUM = "tabular-nums";

const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : null);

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

/** Ô hai tầng: giá trị chính, dòng phụ nhỏ màu nhạt (thời điểm / đơn vị phụ). Không có gì → bỏ ô. */
function stacked(main: ReactNode, sub: ReactNode) {
  if (!main && !sub) return null;
  return (
    <span className="flex flex-col">
      <span>{main ?? sub}</span>
      {main && sub && <span className="text-ink-tertiary text-xs font-normal">{sub}</span>}
    </span>
  );
}

/** Người trong phiếu: tên BE trả kèm (nếu có), tooltip là id. */
function person(id: string | null | undefined, name: string | null | undefined) {
  return id || name ? <span title={id ?? undefined}>{name ?? id}</span> : null;
}

const mono = (value: string | null | undefined) =>
  value ? <span className={MONO}>{value}</span> : null;

/**
 * Hồ sơ phiếu nhận không khung card (backoffice-erp-ui B11c): một dải thông số — người + thời điểm gộp một ô để vừa
 * một hàng, ô trống bỏ — rồi vòng đời, ghi chú.
 */
export function ReceiptProfile({ receipt }: { receipt: GoodsReceipt }) {
  const { steps, current } = lifecycleOf(receipt.status);
  const cartons = receipt.lines.reduce((sum, line) => sum + line.packages.length, 0);
  const handedOver = isHandoverReceipt(receipt);
  const facts = [
    [FIELD.receiptType, UI_LABELS.receipt.receiptType[receipt.receiptType]],
    [
      FIELD.productionOrder,
      receipt.productionOrderCode && receipt.productionOrderId ? (
        <PermittedLink
          permission={PRODUCTION_ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.productionOrders.detail(receipt.productionOrderId)}
          className={`text-accent-text hover:underline ${MONO}`}
          plainClassName={MONO}
        >
          {receipt.productionOrderCode}
        </PermittedLink>
      ) : (
        mono(receipt.productionOrderCode)
      ),
    ],
    [RECEIPT_COUNT_LABELS.workshop, receipt.workshopName],
    [FIELD.warehouse, receipt.warehouseName ?? receipt.warehouseCode],
    [FIELD.deliveryNote, mono(receipt.deliveryNote)],
    [
      // Phiếu bàn giao do Điều phối sản xuất mở: người và lúc này là của việc bàn giao, chưa phải kho nhận
      handedOver ? H.by : FIELD.received,
      stacked(person(receipt.receivedBy, receipt.receivedByName), dt(receipt.receivedAt)),
    ],
    [
      FIELD.confirmed,
      stacked(person(receipt.confirmedBy, receipt.confirmedByName), dt(receipt.confirmedAt)),
    ],
    [FIELD.closed, dt(receipt.closedAt)],
    [
      H.cartons,
      handedOver ? (
        <span className={NUM}>{H.total(formatNumber(handoverTotals(receipt).handedOver))}</span>
      ) : null,
    ],
    [
      FIELD.totalQuantity,
      // Thùng trước, số cái nhạt bên dưới — kho đếm theo thùng
      stacked(
        <span className={NUM}>{FIELD.cartonCount(formatNumber(cartons))}</span>,
        <span className={NUM}>
          {FIELD.pieceCount(formatNumber(totalReceivedQuantity(receipt)))}
        </span>,
      ),
    ],
  ] as const;
  return (
    <>
      <InlineFacts label={O.profile} facts={facts} />
      <div className="mb-5">
        <LifecycleSteps label={O.lifecycle} steps={steps} current={current} />
      </div>
      {receipt.note && (
        <p className="text-ink-secondary mb-5 max-w-[68ch] text-sm break-words">
          <span className="text-ink-tertiary">{FIELD.note}: </span>
          {receipt.note}
        </p>
      )}
    </>
  );
}
