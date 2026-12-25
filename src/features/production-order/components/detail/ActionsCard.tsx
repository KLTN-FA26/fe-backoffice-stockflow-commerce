"use client";

import { useState } from "react";
import { PackagePlus, Upload } from "lucide-react";

import {
  ADMIN_ROUTES,
  GOODS_RECEIPT_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { isReceivableProductionOrder, openCartonsOf } from "@/lib/references/production-orders";

import { useSampleRounds } from "@/features/production-order/sample-hooks";
import { nextSampleUpload } from "@/features/production-order/sample-lifecycle";

import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { ProductionOrderEditDialog } from "../edit/ProductionOrderEditDialog";
import { SampleMediaDialog } from "../sample/SampleMediaDialog";
import { ACTIONS } from "./action-specs";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { ExpectedDateDialog } from "./ExpectedDateDialog";
import { HandoverDialog } from "./HandoverDialog";

import type { ProductionOrderActions } from "@/features/production-order/lifecycle";
import type { ProductionOrder } from "@/features/production-order/types";
import type { ActionSpec, Dialog } from "./action-specs";

const A = PRODUCTION_LABELS.actions;

/**
 * Thao tác trên header đối tượng (backoffice-erp-ui B10): MỘT nút chính (gửi / ghi nhận nhận đơn / tải mẫu in của vòng
 * đang phải gửi khách / bắt đầu sản xuất / bàn giao thùng đã in; với kho là "Lập phiếu nhận" khi còn thùng chưa bàn
 * giao), mọi việc khác trong menu "▾" — huỷ / đóng chữ đỏ ở cuối. Nút đến từ `productionOrderActions` và
 * `nextSampleUpload` (lifecycle), không rải if/else theo trạng thái. Terminal → không có nút nào (docs 17 §5.3).
 */
export function ActionsCard({
  order,
  actions,
}: {
  order: ProductionOrder;
  actions: ProductionOrderActions;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const can = usePermissionChecker();
  // Nhận được hàng và còn thùng chưa bàn giao, chưa nhập → kho tự lập phiếu nhận từ đây, hộp mở sẵn với đơn này (S12-1).
  // UI-only — Backend phải re-check (docs 03 BR-01, BR-15; goods-receipts:CREATE)
  const canReceive =
    can(GOODS_RECEIPT_PERMISSIONS.create) &&
    isReceivableProductionOrder(order) &&
    openCartonsOf(order) > 0;
  // Cùng lần đọc với tab "Vòng mẫu in"; ai không tải mẫu được thì không đọc ở đây
  const samples = useSampleRounds(
    order.id,
    order.sampleApprovalRequired && can(PRODUCTION_ORDER_PERMISSIONS.update),
  );
  const upload = samples.data ? nextSampleUpload(samples.data, can) : null;
  const visible = ACTIONS.filter((spec) => actions[spec.key]);
  const primary = upload ? undefined : visible.find((spec) => spec.primary);
  const rest = visible.filter((spec) => spec !== primary);
  const receipt = (
    <ActionTrigger
      icon={PackagePlus}
      label={A.createReceipt}
      href={ADMIN_ROUTES.receipts.createFor(order.id)}
    />
  );
  const trigger = (spec: ActionSpec) => (
    <ActionTrigger
      key={spec.key}
      icon={spec.icon}
      label={spec.label}
      danger={spec.danger}
      onClick={() => setDialog(spec.dialog)}
    />
  );
  const close = () => setDialog(null);
  // Nút chính: tải mẫu đang phải gửi khách, rồi việc chuyển trạng thái; không có thì "Lập phiếu nhận" lên làm nút chính
  const receiptIsPrimary = !upload && !primary && canReceive;
  const primaryAction = upload ? (
    <ActionTrigger
      icon={Upload}
      label={PRODUCTION_LABELS.sample.openRound(upload.roundNo)}
      onClick={() => setDialog({ kind: "sample", mode: upload.mode })}
    />
  ) : primary ? (
    trigger(primary)
  ) : receiptIsPrimary ? (
    receipt
  ) : undefined;

  return (
    <section aria-label={A.title} className="flex flex-col items-stretch gap-1.5 lg:items-end">
      <ObjectActions
        split
        menuLabel={PRODUCTION_LABELS.detail.moreActions}
        hasMenu={rest.length > 0 || (canReceive && !receiptIsPrimary)}
        primary={primaryAction}
      >
        {canReceive && !receiptIsPrimary && receipt}
        {rest.map(trigger)}
      </ObjectActions>
      {dialog?.kind === "confirm" && (
        <ConfirmActionDialog kind={dialog.action} order={order} onClose={close} />
      )}
      {dialog?.kind === "date" && (
        <ExpectedDateDialog mode={dialog.mode} order={order} onClose={close} />
      )}
      {dialog?.kind === "handover" && <HandoverDialog order={order} onClose={close} />}
      {dialog?.kind === "edit" && <ProductionOrderEditDialog order={order} onClose={close} />}
      {dialog?.kind === "sample" && samples.data && (
        <SampleMediaDialog mode={dialog.mode} view={samples.data} onClose={close} />
      )}
    </section>
  );
}
