"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { DESIGN_REASON_MAX, DESIGN_REVIEW_LABELS } from "@/constants";

import { useCustomerSkuStates, usePlateOptions } from "@/features/design-review/queries";
import {
  customerSkuPrefix,
  customerSkuSchema,
  designApproveInputSchema,
} from "@/features/design-review/schemas";
import {
  EMPTY_PLATE_FIELDS,
  initialPlateFields,
  toPlateChoice,
} from "@/features/design-review/schemas-plate";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { ApprovePreflight, usePreflightGate } from "./ApprovePreflight";
import { useApprovePrint } from "./ApprovePrintFields";
import { CustomerSkuField } from "./CustomerSkuField";
import { PlateChoiceFields } from "./PlateChoiceFields";

import type { ApproveConfirm } from "@/features/design-review/schemas-approve";
import type { DesignPlateChoice, DesignPlateFields } from "@/features/design-review/schemas-plate";
import type {
  DesignApproveFormOutput,
  DesignApproveFormValues,
  DesignPrint,
} from "@/features/design-review/types";

/**
 * Duyệt — SKU riêng của khách bắt buộc (kltn-docs 12 §4.5, chốt lại 2026-12-05: Điều phối nhập, điền sẵn
 * `<SKU quy cách>-`, kiểm luật ở FE + kiểm trùng ở BE; chỉ bấm Duyệt được khi BE báo dùng được) và ghi chú tuỳ chọn
 * ≤ 2000 ký tự (react-hook-form + `designApproveInputSchema`, 12 BR-11). Đóng hộp thì bỏ những gì đã gõ.
 */
export function ApproveDialog({
  designId,
  sourceSku,
  printFileId,
  print,
  fieldErrors,
  open,
  onOpenChange,
  pending,
  error,
  onConfirm,
}: {
  designId: string;
  /** SKU quy cách gốc của thiết kế — phần đầu bắt buộc của SKU riêng. */
  sourceSku: string | null;
  /** File mô tả thiết kế (`PRINT_READY`) đang chờ duyệt: hộp Duyệt chạy kiểm tra nó khi mở (BO-UX-8). */
  printFileId: string | undefined;
  /** Thông tin in của bản (số màu máy đếm, giới hạn, chính sách vượt) — để xác nhận số màu / số bản (FE-02 §B8). */
  print?: DesignPrint | null;
  /** Lỗi theo trường BE trả (`colourCount`, `plateCount`, `overLimitReason`). */
  fieldErrors?: Readonly<Record<string, string>>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  error: string | null;
  onConfirm: (
    notes: string,
    customerSku: string,
    confirm: ApproveConfirm & { plateChoice: DesignPlateChoice },
  ) => void;
}) {
  const inputId = useId();
  const skuId = useId();
  const prefix = sourceSku ? customerSkuPrefix(sourceSku) : "";
  const form = useForm<DesignApproveFormValues, unknown, DesignApproveFormOutput>({
    resolver: zodResolver(
      sourceSku
        ? designApproveInputSchema.extend({ customerSku: customerSkuSchema(sourceSku) })
        : designApproveInputSchema,
    ),
    defaultValues: { approved: true, notes: "", customerSku: prefix },
  });
  const notes = useWatch({ control: form.control, name: "notes" }) ?? "";
  const customerSku = useWatch({ control: form.control, name: "customerSku" }) ?? "";
  const [skuState] = useCustomerSkuStates([{ designId, sourceSku, value: customerSku }]);
  const message = form.formState.errors.notes?.message;
  const gate = usePreflightGate(designId, printFileId, open);
  const [acknowledged, setAcknowledged] = useState(false);
  const printConfirm = useApprovePrint(print, open, fieldErrors, pending);
  // The plates (KE-HOACH 3.11.4): required by the BE; the one kind offered is chosen already.
  const plateOptions = usePlateOptions(designId, open);
  const [typedPlates, setTypedPlates] = useState<DesignPlateFields>(EMPTY_PLATE_FIELDS);
  const plates: DesignPlateFields = {
    ...typedPlates,
    kind: typedPlates.kind ?? initialPlateFields(plateOptions.data).kind,
  };
  const plateChoice = toPlateChoice(plateOptions.data, plates);
  // A new opening asks again: reset the tick while rendering on the open → closed change (react.dev "adjusting state
  // when a prop changes"), not in an effect.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setAcknowledged(false);
      setTypedPlates(EMPTY_PLATE_FIELDS);
    }
  }
  // The parent closes the dialog itself after a decision: whatever closed it, the next opening starts empty.
  useEffect(() => {
    if (!open) form.reset();
  }, [open, form]);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={DESIGN_REVIEW_LABELS.approveTitle}
      description={DESIGN_REVIEW_LABELS.approveDescription}
      confirmLabel={DESIGN_REVIEW_LABELS.approve}
      variant="default"
      loading={pending}
      closeOnConfirm={false}
      error={error}
      confirmDisabled={
        (gate.blocking && !acknowledged) ||
        skuState?.status !== "ok" ||
        printConfirm.invalid ||
        plateChoice == null
      }
      onConfirm={() =>
        void form.handleSubmit((values) => {
          if (!plateChoice) return;
          onConfirm(values.notes ?? "", values.customerSku ?? "", {
            ...printConfirm.confirm(),
            plateChoice,
          });
        })()
      }
    >
      <ApprovePreflight
        printFileId={printFileId}
        gate={gate}
        acknowledged={acknowledged}
        onAcknowledge={setAcknowledged}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={skuId} className={FIELD_LABEL_CLASS}>
          {DESIGN_REVIEW_LABELS.customerSkuLabel}
        </Label>
        <CustomerSkuField
          id={skuId}
          prefix={prefix}
          value={customerSku}
          onChange={(value) => form.setValue("customerSku", value)}
          state={skuState}
          disabled={pending || !sourceSku}
        />
      </div>
      {printConfirm.node}
      <PlateChoiceFields
        query={plateOptions}
        fields={plates}
        onChange={setTypedPlates}
        disabled={pending}
        designPlates={printConfirm.plateCount}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={inputId} className={FIELD_LABEL_CLASS}>
          {DESIGN_REVIEW_LABELS.approveNotesLabel}
        </Label>
        <Textarea
          id={inputId}
          {...form.register("notes")}
          maxLength={DESIGN_REASON_MAX}
          rows={3}
          disabled={pending}
          aria-invalid={message ? true : undefined}
          className={`${FORM_TEXTAREA_CLASS} max-h-40 min-h-20 resize-none`}
        />
        <span className="text-ink-tertiary self-end text-xs tabular-nums">
          {notes.length}/{DESIGN_REASON_MAX}
        </span>
        {message && (
          <p role="alert" className="text-danger text-xs">
            {message}
          </p>
        )}
      </div>
      {pending && (
        <p role="status" className="text-ink-secondary text-[0.8125rem]">
          {DESIGN_REVIEW_LABELS.deciding}
        </p>
      )}
    </ConfirmDialog>
  );
}
