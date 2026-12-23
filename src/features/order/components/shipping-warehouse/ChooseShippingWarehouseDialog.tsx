"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { isWarehouseSelectable, recommendedStockSkipped } from "../../shipping-warehouse-rules";
import { chooseShippingWarehouseSchema } from "../../shipping-warehouse-schemas";
import { useShippingWarehouseOptions } from "../../shipping-warehouse-queries";

import { WarehouseOptionsBody } from "./WarehouseOptionsBody";

import type {
  ChooseShippingWarehouseValues,
  ShippingWarehouseOption,
} from "../../shipping-warehouse-schemas";
import type { Order } from "../../types";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog;

interface ChooseShippingWarehouseDialogProps {
  order: Pick<Order, "orderId" | "orderNumber">;
  isPending: boolean;
  /** Lỗi BE đã dịch sang tiếng Việt (giữ hộp thoại và lựa chọn). */
  error: string | null;
  onSubmit: (values: ChooseShippingWarehouseValues) => void;
  onClose: () => void;
}

/**
 * Điều phối chọn kho xuất của đơn (docs 17 §4.2 bước 2-3, BR-22, BR-25, KE-HOACH §5.1, HOP-DONG-API-1 §E5): danh sách kho
 * theo gợi ý của hệ thống; chọn một kho rồi bấm "Chọn kho và giữ hàng" — hệ thống giữ ở kho này phần đang có sẵn (nguyên
 * thùng). Kho vừa in vừa giao (ADR-0023) nên kho không in được mọi dòng thì hiện lý do và không chọn được. BE `changeLock`
 * ≠ NONE → nói lý do, khoá nút. Chọn kho khác kho gợi ý khi kho gợi ý đang có hàng của đơn → hỏi xác nhận trước khi gửi
 * (trừ khi đó là kho của báo giá). Đơn từ báo giá (quyết định chủ dự án 2026-12-06): chọn sẵn kho của báo giá; chọn kho
 * khác thì nhắc phí đã tính theo kho báo giá — không cần lý do, phí không đổi. Hộp thoại chỉ mount khi mở nên mỗi lần mở
 * là một lần thử mới (form sạch, số liệu kho tải lại).
 * UI-only — Backend phải re-check (`PUT /orders/{id}/shipping-warehouse`: 409 khi khoá hoặc kho không in được).
 */
export function ChooseShippingWarehouseDialog({
  order,
  isPending,
  error,
  onSubmit,
  onClose,
}: ChooseShippingWarehouseDialogProps) {
  const options = useShippingWarehouseOptions(order.orderId);
  const form = useForm<ChooseShippingWarehouseValues>({
    resolver: zodResolver(chooseShippingWarehouseSchema),
    mode: "onChange",
    defaultValues: { warehouseId: "" },
  });
  const warehouseId = useWatch({ control: form.control, name: "warehouseId" });
  const [skipped, setSkipped] = useState<{
    recommended: ShippingWarehouseOption;
    values: ChooseShippingWarehouseValues;
  } | null>(null);
  const locked = options.data ? options.data.changeLock !== "NONE" : false;
  const selected = options.data?.warehouses.find((w) => w.warehouseId === warehouseId);
  const selectable = !!selected && isWarehouseSelectable(selected, options.data?.chosenWarehouseId);
  const submit = (values: ChooseShippingWarehouseValues) => {
    const recommended = recommendedStockSkipped(
      options.data?.warehouses ?? [],
      values.warehouseId,
      options.data?.quotedWarehouse?.warehouseId,
    );
    if (recommended) setSkipped({ recommended, values });
    else onSubmit(values);
  };
  const chosenName =
    options.data?.warehouses.find((w) => w.warehouseId === skipped?.values.warehouseId)
      ?.warehouseName ?? "";
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      className="sm:max-w-[600px]"
    >
      <FormDialogBody
        title={L.title}
        description={L.description(order.orderNumber)}
        submitLabel={L.submit}
        canSubmit={form.formState.isValid && selectable && !locked}
        isPending={isPending}
        error={error}
        onSubmit={() => void form.handleSubmit(submit)()}
        onCancel={onClose}
      >
        <DialogScrollArea>
          <WarehouseOptionsBody
            options={options}
            value={warehouseId}
            onChange={(value) => form.setValue("warehouseId", value, { shouldValidate: true })}
            error={form.formState.errors.warehouseId?.message}
          />
        </DialogScrollArea>
      </FormDialogBody>
      <ConfirmDialog
        open={skipped !== null}
        onOpenChange={(open) => !open && setSkipped(null)}
        title={L.confirmOther.title}
        description={
          skipped
            ? L.confirmOther.description(
                skipped.recommended.warehouseName,
                skipped.recommended.availableCartons,
                chosenName,
              )
            : ""
        }
        confirmLabel={L.confirmOther.confirm}
        cancelLabel={L.confirmOther.cancel}
        variant="default"
        onConfirm={() => {
          if (skipped) onSubmit(skipped.values);
          setSkipped(null);
        }}
      />
    </FormDialog>
  );
}
