"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import { fieldOfError, warehouseMapErrorMessage } from "@/features/warehouse-map/errors";
import {
  EMPTY_WAREHOUSE_FORM,
  warehouseCreateSchema,
} from "@/features/warehouse-map/input-schemas";
import { useCreateWarehouse } from "@/features/warehouse-map/mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { WAREHOUSE_ADDRESS_FIELD_ID, WarehouseCreateFields } from "./WarehouseCreateFields";

import type { WarehouseCreateBody, WarehouseCreateInput } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;

/**
 * Modal khai báo kho mới (docs 06 §4.1 bước 1, BE `POST /warehouses`): prefix, tên, địa chỉ, khung bản
 * đồ + xem trước khung. Mở từ nút "Tạo kho" của danh mục kho — chỉ hiện khi có
 * `warehouse-warehouses:CREATE` (UI-only, Backend phải re-check). Prefix trùng → lỗi ngay ô prefix;
 * tạo xong mở bản đồ của kho mới để bắt đầu vẽ.
 *
 * Địa chỉ (gộp địa chỉ kho 05/12): bắt buộc chọn trên Goong (gợi ý / ghim), gửi chữ + toạ độ ngay trong `POST
 * /warehouses`. Địa chỉ đặt một lần rồi không đổi → hỏi lại trước khi tạo.
 */
export function WarehouseCreateDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateWarehouse();
  const [serverError, setServerError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  /** Kho đã hợp lệ, chờ xác nhận tạo (địa chỉ không sửa được sau đó). */
  const [confirming, setConfirming] = useState<WarehouseCreateBody | null>(null);
  const form = useForm<WarehouseCreateInput, unknown, WarehouseCreateBody>({
    resolver: zodResolver(warehouseCreateSchema),
    mode: "onChange",
    defaultValues: EMPTY_WAREHOUSE_FORM,
  });
  // Đọc lúc render để RHF theo dõi `isDirty` (proxy formState chỉ cập nhật trường được đọc khi render).
  const dirty = form.formState.isDirty;
  const requestClose = () => {
    if (create.isPending) return;
    if (dirty) setDiscarding(true);
    else onClose();
  };

  const createWarehouse = (body: WarehouseCreateBody) =>
    create.mutate(body, {
      // Kho mới có bản đồ rỗng → mở ngay bản đồ để vẽ (docs 06 §4.1 bước 2–7)
      onSuccess: (warehouse) => {
        onClose();
        router.push(ADMIN_ROUTES.warehouseMap.of(warehouse.prefix));
      },
      onError: (error) => {
        setConfirming(null);
        const message = warehouseMapErrorMessage(error);
        if (fieldOfError(error) === "prefix") form.setError("prefix", { type: "server", message });
        else setServerError(message);
      },
    });

  const submit = form.handleSubmit(
    (body) => {
      setServerError(null);
      setConfirming(body);
    },
    (errors) => {
      // Ô địa chỉ không đăng ký ref với RHF → tự đưa con trỏ về khi đó là ô thiếu đầu tiên.
      if (!errors.prefix && !errors.name && (errors.address || errors.latitude || errors.longitude))
        document.getElementById(WAREHOUSE_ADDRESS_FIELD_ID)?.focus();
    },
  );

  return (
    <>
      <FormDialog
        open
        onOpenChange={(next) => !next && requestClose()}
        className="sm:max-w-[880px]"
      >
        <FormDialogBody
          title={L.createTitle}
          submitLabel={L.form.submit}
          // Luôn bấm được: thiếu ô bắt buộc thì báo lỗi tại ô và đưa con trỏ tới ô thiếu đầu tiên (RHF shouldFocusError).
          canSubmit
          isPending={create.isPending}
          error={serverError}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          {/* Thân của FormDialogBody tự cuộn — không thêm khung cuộn thứ hai (cuộn lồng trên mobile). */}
          <div>
            <WarehouseCreateFields form={form} />
          </div>
        </FormDialogBody>
      </FormDialog>
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && !create.isPending && setConfirming(null)}
        title={L.form.createConfirmTitle}
        description={L.form.addressConfirmDescription}
        confirmLabel={L.form.submit}
        variant="default"
        loading={create.isPending}
        closeOnConfirm={false}
        onConfirm={() => confirming && createWarehouse(confirming)}
      >
        {confirming && (
          <dl className="text-ink-primary space-y-2 text-sm">
            <div>
              <dt className="text-ink-secondary">{L.field.address}</dt>
              <dd className="break-words">{confirming.address}</dd>
            </div>
          </dl>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={L.form.discardTitle}
        description={L.form.discardDescription}
        confirmLabel={L.form.discard}
        onConfirm={onClose}
      />
    </>
  );
}
