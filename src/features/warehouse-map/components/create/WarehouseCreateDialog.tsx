"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADMIN_ROUTES, TOAST_MESSAGES, UI_LABELS } from "@/constants";
import { FREIGHT_BUDGET_SETTING_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth";

import { fieldOfError, warehouseMapErrorMessage } from "@/features/warehouse-map/errors";
import {
  EMPTY_WAREHOUSE_FORM,
  warehouseCreateSchema,
} from "@/features/warehouse-map/input-schemas";
import { useCreateWarehouse } from "@/features/warehouse-map/mutations";
import { useSetWarehouseOrigin } from "@/features/warehouse-map/warehouse-origin";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { toast } from "@/components/shared/Toast";

import { WarehouseCreateFields } from "./WarehouseCreateFields";

import type { AddressPoint } from "@/lib/references/address-suggestions";
import type { WarehouseCreateBody, WarehouseCreateInput } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;
const T = TOAST_MESSAGES.warehouseMap;

/**
 * Modal khai báo kho mới (docs 06 §4.1 bước 1, BE `POST /warehouses`): prefix, tên, địa chỉ, khung bản
 * đồ + xem trước khung. Mở từ nút "Tạo kho" của danh mục kho — chỉ hiện khi có
 * `warehouse-warehouses:CREATE` (UI-only, Backend phải re-check). Prefix trùng → lỗi ngay ô prefix;
 * tạo xong mở bản đồ của kho mới để bắt đầu vẽ.
 *
 * Điểm kho (hợp đồng Goong 04/12): người có `sales-freight-budget-settings:UPDATE` chọn điểm (gợi ý / ghim); tạo kho xong
 * gọi ngay đặt điểm. Đặt điểm lỗi không chặn: kho đã tạo, "Chưa có điểm", đặt lại ở Cài đặt cước.
 */
export function WarehouseCreateDialog({ onClose }: { onClose: () => void }) {
  return (
    // Hai cột (thông tin + địa chỉ | khung bản đồ + xem trước) → rộng hơn modal form mặc định
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[880px]">
      <WarehouseCreateForm onClose={onClose} />
    </FormDialog>
  );
}

function WarehouseCreateForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateWarehouse();
  const saveOrigin = useSetWarehouseOrigin();
  // UI-only: Backend phải re-check quyền đặt điểm kho. Không có quyền → ẩn phần điểm, vẫn tạo kho được.
  const canSetOrigin = useCan(FREIGHT_BUDGET_SETTING_PERMISSIONS.update);
  const [originText, setOriginText] = useState("");
  const [point, setPoint] = useState<AddressPoint | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<WarehouseCreateInput, unknown, WarehouseCreateBody>({
    resolver: zodResolver(warehouseCreateSchema),
    mode: "onChange",
    defaultValues: EMPTY_WAREHOUSE_FORM,
  });

  const submit = form.handleSubmit((body) => {
    setServerError(null);
    create.mutate(body, {
      // Kho mới có bản đồ rỗng → mở ngay bản đồ để vẽ (docs 06 §4.1 bước 2–7)
      onSuccess: (warehouse) => {
        const open = () => {
          onClose();
          router.push(ADMIN_ROUTES.warehouseMap.of(warehouse.prefix));
        };
        if (!canSetOrigin || !point) return open();
        saveOrigin.mutate(
          {
            warehouseId: warehouse.id,
            body: { version: null, address: originText.trim() || body.address, ...point },
          },
          { onError: () => toast.warning(T.originNotSaved), onSettled: open },
        );
      },
      onError: (error) => {
        const message = warehouseMapErrorMessage(error);
        if (fieldOfError(error) === "prefix") form.setError("prefix", { type: "server", message });
        else setServerError(message);
      },
    });
  });

  return (
    <FormDialogBody
      title={L.createTitle}
      description={L.form.description}
      submitLabel={L.form.submit}
      canSubmit={form.formState.isValid}
      isPending={create.isPending || saveOrigin.isPending}
      error={serverError}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <div className="max-h-[calc(100vh-15rem)] overflow-y-auto pr-1">
        <WarehouseCreateFields
          form={form}
          origin={
            canSetOrigin
              ? { text: originText, point, onText: setOriginText, onPoint: setPoint }
              : undefined
          }
        />
      </div>
    </FormDialogBody>
  );
}
