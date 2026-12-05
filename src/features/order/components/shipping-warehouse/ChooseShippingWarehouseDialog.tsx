"use client";

import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";

import {
  defaultWarehouseId,
  quotedWarehouseMismatch,
  recommendedStockSkipped,
} from "../../shipping-warehouse-rules";
import { chooseShippingWarehouseSchema } from "../../shipping-warehouse-schemas";
import { useShippingWarehouseOptions } from "../../shipping-warehouse-queries";

import { WarehouseOptionList } from "./WarehouseOptionList";

import type {
  ChooseShippingWarehouseValues,
  ShippingWarehouseOption,
  ShippingWarehouseOptions,
} from "../../shipping-warehouse-schemas";
import type { Order } from "../../types";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog;

interface ChooseShippingWarehouseDialogProps {
  order: Pick<Order, "orderId" | "orderNumber">;
  isPending: boolean;
  /** Lỗi BE đã dịch sang tiếng Việt (giữ hộp thoại và lựa chọn của Sale). */
  error: string | null;
  onSubmit: (values: ChooseShippingWarehouseValues) => void;
  onClose: () => void;
}

/** Nội dung danh sách: đang tải / lỗi / rỗng / lý do khoá / danh sách kho để chọn. */
function OptionsBody({
  options,
  value,
  onChange,
  error,
}: {
  options: ReturnType<typeof useShippingWarehouseOptions>;
  value: string;
  onChange: (warehouseId: string) => void;
  error: string | undefined;
}) {
  // Chọn sẵn kho của báo giá (còn hoạt động), không thì kho gợi ý (đầu danh sách) — một lần, khi danh sách vừa tải; Sale
  // vẫn bấm xác nhận. Kho bị khoá thì không.
  const preselected = useRef(false);
  const locked = options.data ? options.data.changeLock !== "NONE" : false;
  const initial =
    options.data && !locked
      ? defaultWarehouseId(
          options.data.warehouses,
          options.data.chosenWarehouseId,
          options.data.quotedWarehouse?.warehouseId,
        )
      : "";
  useEffect(() => {
    if (preselected.current || !initial || value) return;
    preselected.current = true;
    onChange(initial);
  }, [initial, value, onChange]);
  if (options.isPending) return <p className="text-ink-secondary text-[0.8125rem]">{L.loading}</p>;
  if (options.isError) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {L.failed}
      </p>
    );
  }
  const data: ShippingWarehouseOptions = options.data;
  const quotedName = quotedWarehouseMismatch(data.quotedWarehouse, value);
  if (data.warehouses.length === 0) {
    return <p className="text-ink-secondary text-[0.8125rem]">{L.empty}</p>;
  }
  return (
    <div className="space-y-3">
      {data.changeLock !== "NONE" && <Notice tone="info">{L.changeLock[data.changeLock]}</Notice>}
      <WarehouseOptionList
        warehouses={data.warehouses}
        value={value}
        chosenWarehouseId={data.chosenWarehouseId}
        onChange={onChange}
        error={error}
        disabled={locked}
      />
      {quotedName && <Notice tone="warning">{L.quotedFee(quotedName)}</Notice>}
    </div>
  );
}

/**
 * Sale chọn kho xuất của đơn (docs 17 §4.2 bước 2-3, BR-22, BR-25, KE-HOACH §5.1, HOP-DONG-API-1 §E5): danh sách kho
 * theo gợi ý của hệ thống; chọn một kho rồi bấm "Chọn kho và giữ hàng" — hệ thống giữ ở kho này phần đang có sẵn (nguyên
 * thùng). BE `changeLock` ≠ NONE → nói lý do, khoá nút. Chọn kho khác kho gợi ý khi kho gợi ý đang có hàng của đơn → hỏi
 * xác nhận trước khi gửi (trừ khi đó là kho của báo giá). Đơn từ báo giá (quyết định chủ dự án 2026-12-06): chọn sẵn kho
 * của báo giá; chọn kho khác thì nhắc phí đã tính theo kho báo giá — không cần lý do, phí không đổi. Hộp thoại chỉ mount khi mở nên mỗi lần mở là một lần thử mới (form sạch, số liệu kho tải lại).
 * UI-only — Backend phải re-check (`PUT /orders/{id}/shipping-warehouse`: 409 khi khoá).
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
        canSubmit={form.formState.isValid && !locked}
        isPending={isPending}
        error={error}
        onSubmit={() => void form.handleSubmit(submit)()}
        onCancel={onClose}
      >
        <DialogScrollArea>
          <OptionsBody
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
