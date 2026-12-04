"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatMoney } from "@/lib/format/money";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Order } from "../../types";

const C = ORDER_CONTRACT_LABELS.create;

/** bo-19: "Lập hợp đồng" hỏi lại trước — BE lập ngay bản nháp theo mặc định (tổng, số dòng, một đợt, kế hoạch mặc định). */
export function CreateContractDialog({
  order,
  open,
  loading,
  onClose,
  onConfirm,
}: {
  order: Pick<Order, "orderNumber" | "totalAmount" | "currency" | "lines">;
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !next && !loading && onClose()}
      title={C.title(order.orderNumber)}
      description={C.description}
      confirmLabel={C.confirm}
      cancelLabel={C.cancel}
      variant="default"
      loading={loading}
      closeOnConfirm={false}
      onConfirm={onConfirm}
    >
      <dl className="border-border-default grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[var(--r-sm)] border px-3 py-2 text-[0.8125rem]">
        <dt className="text-ink-secondary">{C.total}</dt>
        <dd className="text-ink-primary text-right font-medium tabular-nums">
          {order.totalAmount === null ? "—" : formatMoney(order.totalAmount, order.currency)}
        </dd>
        <dt className="text-ink-secondary">{C.lines}</dt>
        <dd className="text-ink-primary text-right tabular-nums">{order.lines.length}</dd>
        <dt className="text-ink-secondary">{C.batches}</dt>
        <dd className="text-ink-primary text-right">{C.batchesValue}</dd>
        <dt className="text-ink-secondary">{C.plan}</dt>
        <dd className="text-ink-primary text-right">{C.planValue}</dd>
      </dl>
    </ConfirmDialog>
  );
}
