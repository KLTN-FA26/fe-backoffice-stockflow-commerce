"use client";

import { UI_LABELS } from "@/constants";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { CarrierGeneralFields } from "./CarrierGeneralFields";
import { useCarrierForm } from "./useCarrierForm";

import type { Carrier } from "@/features/shipping/types";

const FORM = UI_LABELS.shipping.waybill.carriers.form;

/**
 * Thêm / sửa hãng vận chuyển (BE `POST` / `PUT /fulfillment/carriers`, docs 09 §4.1): mã, tên, liên hệ, điện thoại, trạng
 * thái. Mọi hãng là hãng ghi tay — không còn kiểu kết nối, khoá, mã dịch vụ, điểm lấy hàng (BE #569). Lỗi 409
 * OPTIMISTIC_LOCK / CARRIER_CODE_EXISTS và lỗi từng ô của BE hiện inline.
 */
export function CarrierFormDialog({
  carrier,
  onClose,
}: {
  /** `null` = thêm hãng mới. */
  carrier: Carrier | null;
  onClose: () => void;
}) {
  const state = useCarrierForm(carrier, onClose);
  const { form, pending } = state;
  return (
    <FormDialog
      open
      onOpenChange={(next) => !next && !pending && onClose()}
      className="sm:max-w-[560px]"
    >
      <FormDialogBody
        title={state.isEdit ? FORM.editTitle : FORM.createTitle}
        description={FORM.description}
        submitLabel={state.isEdit ? FORM.save : FORM.create}
        canSubmit={state.canSubmit}
        isPending={pending}
        error={state.serverError}
        onSubmit={state.submit}
        onCancel={() => !pending && onClose()}
      >
        <CarrierGeneralFields form={form} autoFocusCode={!carrier} />
      </FormDialogBody>
    </FormDialog>
  );
}
