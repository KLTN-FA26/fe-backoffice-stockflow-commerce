"use client";

import { useState } from "react";
import { Download, FileText, Undo2 } from "lucide-react";

import { LOAD_PLAN_RIDE_LABELS, UI_LABELS } from "@/constants";
import { saveFile } from "@/lib/api/file-download";
import { openFile } from "@/lib/files/open-blob";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { useDownloadIssueVoucher } from "@/features/shipping/handover-docs-mutations";
import { Alert } from "@/components/shared/Alert";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";
import { Button } from "@/components/ui/button";

import { ShipmentIdentity } from "./ShipmentIdentity";
import { ShipmentParcels } from "./ShipmentParcels";

import type { HandoverRefusal } from "@/features/shipping/errors";
import type { LoadShipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.load;
const P = UI_LABELS.shipping.pack;

interface ShipmentCardProps {
  loadId: string;
  loadCode: string;
  shipment: LoadShipment;
  /**
   * D58 §2.H: mã các lô trên chuyến mà lô này phải đi cùng (hàng giao lại ↔ lô của đợt) — để kho biết khi bàn giao. Lô đi cùng
   * không nằm trên chuyến này thì không có mã ở đây (BE vẫn chặn bàn giao nếu sai).
   */
  ridesWithCodes?: readonly string[];
  /** Lô này chặn việc bàn giao (BE nêu tên lô) → viền đỏ + lý do. */
  refusal?: HandoverRefusal | null;
  /** Có bộ chứng từ để tải phiếu xuất kho của đơn (xe đã đặt hoặc đã bàn giao). */
  showVoucher: boolean;
  /** "Gỡ lô khỏi xe" có trong thao tác được phép (quyền + xe đã đặt); `undefined` = không hiện. */
  onRemove?: () => void;
  onDismissRefusal: () => void;
}

/**
 * Một lô trên chuyến: các kiện, thao tác của lô (nút split: "Phiếu xuất kho" của đơn + "Gỡ lô khỏi xe" đỏ cuối danh sách) và —
 * khi BE từ chối bàn giao vì lô này (đợt thanh toán chưa thu, đơn tạm giữ…) — lý do ngay tại lô.
 */
export function ShipmentCard({
  loadId,
  loadCode,
  shipment,
  ridesWithCodes = [],
  refusal,
  showVoucher,
  onRemove,
  onDismissRefusal,
}: ShipmentCardProps) {
  const voucher = useDownloadIssueVoucher();
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const getVoucher = (onSuccess: typeof openFile) => {
    setVoucherError(null);
    voucher.mutate(
      {
        loadId,
        orderId: shipment.orderId,
        fallbackName: P.issueVoucherFileName(loadCode, shipment.orderNumber ?? shipment.orderId),
      },
      { onSuccess, onError: (failure) => setVoucherError(shippingErrorMessage(failure)) },
    );
  };
  // "Phiếu xuất kho" mở PDF ở tab mới (nút chính); "Tải PDF phiếu xuất kho" lưu về máy (trong "▾")
  const voucherItem = showVoucher && (
    <ActionTrigger
      icon={FileText}
      label={P.issueVoucher}
      loading={voucher.isPending}
      onClick={() => getVoucher(openFile)}
    />
  );
  const voucherDownloadItem = showVoucher && (
    <ActionTrigger
      icon={Download}
      label={P.downloadIssueVoucher}
      loading={voucher.isPending}
      onClick={() => getVoucher(saveFile)}
    />
  );
  const removeItem = onRemove && (
    <ActionTrigger icon={Undo2} label={P.removeShipment} danger onClick={onRemove} />
  );
  return (
    <section
      aria-label={`${UI_LABELS.shipping.shipments.title} ${shipment.code}`}
      className={`bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] ${
        refusal ? "border-danger" : "border-border-default"
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <ShipmentIdentity shipment={shipment} />
          {ridesWithCodes.length > 0 && (
            <span className="bg-bg-muted text-ink-secondary rounded-[var(--r-sm)] px-1.5 py-0.5 text-xs font-medium">
              {LOAD_PLAN_RIDE_LABELS.ridesWith(ridesWithCodes.join(", "))}
            </span>
          )}
        </div>
        {(voucherItem || removeItem) && (
          // Chỉ có "Gỡ lô khỏi xe" (không phiếu xuất kho) → vẫn là nút chính; có cả hai → phiếu xuất kho chính, tải PDF + gỡ lô trong "▾"
          <SplitActions
            primary={voucherItem || removeItem}
            menuLabel={`${P.moreActions} ${shipment.code}`}
            hasMenu={!!voucherItem}
          >
            {voucherDownloadItem}
            {voucherItem && removeItem}
          </SplitActions>
        )}
      </div>
      {voucherError && (
        <p role="alert" className="text-danger mb-2 text-[0.8125rem]">
          {voucherError}
        </p>
      )}
      {refusal && (
        <Alert tone="danger" title={L.refusalTitle} className="mb-3">
          <p>{refusal.message}</p>
          <p className="mt-1">{L.refusalHint}</p>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={onDismissRefusal}
          >
            {L.dismissRefusal}
          </Button>
        </Alert>
      )}
      <ShipmentParcels shipment={shipment} />
    </section>
  );
}
