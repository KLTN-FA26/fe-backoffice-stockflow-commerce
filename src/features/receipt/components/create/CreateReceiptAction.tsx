"use client";

import { useId, useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { Plus } from "lucide-react";

import { RECEIPT_COUNT_LABELS, RECEIVING_LABELS } from "@/constants";
import { cn } from "@/lib/utils";
import { usePermissionChecker } from "@/lib/auth";
import { productionReceiptCreateGate } from "@/features/receipt/lifecycle";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import { CreateProductionReceiptDialog } from "./CreateProductionReceiptDialog";

/**
 * Nút "Lập phiếu nhập" trong `ListToolbar actions` (data-table-mode-a §1), hoặc `header`: nút "Tạo mới" trên thanh
 * breadcrumb (backoffice-erp-ui A1). Gate qua `productionReceiptCreateGate`:
 * không có quyền lập phiếu → không hiện; thiếu quyền đọc Đơn sản xuất → hiện nút khoá, lý do ở tooltip + sr-only.
 */
export function CreateReceiptAction({
  handleLink = true,
  detailHref,
  warehouseId,
  header = false,
}: {
  /** Nút "Tạo mới" trên thanh breadcrumb (`HeaderCreateButton`) thay cho nút trong toolbar / trạng thái trống. */
  header?: boolean;
  /** Chỉ một nút trên màn đọc `?createFor=` — nút thứ hai (trạng thái trống) đặt `false` để không mở hai hộp. */
  handleLink?: boolean;
  /** Đường dẫn trang phiếu vừa lập (mặc định nhóm Nhập kho; màn nhận hàng của kho ở lại trong tab kho). */
  detailHref?: (receiptId: string) => string;
  /** Màn nhận hàng của một kho: chỉ chọn / chọn sẵn Đơn sản xuất về kho này. */
  warehouseId?: string;
} = {}) {
  const can = usePermissionChecker();
  const gate = productionReceiptCreateGate(can);
  const [clicked, setClicked] = useState(false);
  const reasonId = useId();
  // `?createFor=` (khác `?productionOrder=` là bộ lọc danh sách) — mở từ một Đơn sản xuất: hộp Lập mở sẵn với đơn đó đã chọn (bỏ tham số khi đóng)
  const [linked, setLinked] = useQueryState("createFor", parseAsString);
  const open = clicked || (handleLink && !!linked && !!gate && !gate.disabledReason);
  const close = () => {
    setClicked(false);
    if (handleLink && linked) void setLinked(null);
  };
  if (!gate) return null;
  const reason = gate.disabledReason;

  const button = header ? (
    <HeaderActions>
      <HeaderCreateButton
        disabled={!!reason}
        aria-label={RECEIVING_LABELS.createAria}
        aria-describedby={reason ? reasonId : undefined}
        tooltip={reason ?? RECEIPT_COUNT_LABELS.create.title}
        onClick={() => setClicked(true)}
      />
    </HeaderActions>
  ) : (
    <span title={reason} className="inline-flex">
      <Button
        type="button"
        disabled={!!reason}
        aria-describedby={reason ? reasonId : undefined}
        onClick={() => setClicked(true)}
        className={cn(
          "bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse",
          TOOLBAR_ACTION_CLASS,
        )}
      >
        <Plus className="size-3.5" />
        {RECEIPT_COUNT_LABELS.create.button}
      </Button>
    </span>
  );
  return (
    <>
      {button}
      {/* Lý do khoá cho trình đọc màn hình — tooltip không đọc được khi nút bị khoá */}
      {reason && (
        <span id={reasonId} className="sr-only">
          {reason}
        </span>
      )}
      <CreateProductionReceiptDialog
        open={open}
        onClose={close}
        productionOrderId={handleLink ? (linked ?? undefined) : undefined}
        detailHref={detailHref}
        warehouseId={warehouseId}
      />
    </>
  );
}
