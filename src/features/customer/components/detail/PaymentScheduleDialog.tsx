"use client";

import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";

import { INSTALLMENT_MILESTONE_LABELS } from "@/constants/labels-payment";
import { CONTRACT_MILESTONES } from "@/constants/orders";
import { formatDecimal } from "@/lib/format/number";
import { paymentScheduleErrorMessage } from "@/features/customer/errors";
import { useSavePaymentSchedule } from "@/features/customer/mutations";
import {
  PAYMENT_SCHEDULE_MAX_INSTALLMENTS,
  PAYMENT_SCHEDULE_NOTE_MAX,
  paymentScheduleInputSchema,
  percentTotal,
} from "@/features/customer/payment-schedule-schemas";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { Notice } from "@/components/shared/Notice";
import { FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { PAYMENT_SCHEDULE_COPY as T } from "./payment-schedule-copy";

import type { ContractMilestone } from "@/constants/orders";
import type { PaymentSchedule, PaymentScheduleValues } from "@/features/customer/types";

/** One grid for the headings and the rows; the milestone column holds its longest name. */
const ROW = "grid grid-cols-[minmax(0,1fr)_4.5rem_11.5rem_5rem_2rem] items-start gap-2";

const isMilestone = (value: string): value is ContractMilestone =>
  CONTRACT_MILESTONES.some((milestone) => milestone === value);

function defaultsOf(schedule: PaymentSchedule): PaymentScheduleValues {
  return {
    installments: schedule.installments.map((line) => ({
      name: line.name,
      percent: String(line.percent),
      milestone: isMilestone(line.milestone) ? line.milestone : "ON_SIGNING",
      dueDays: String(line.dueDays),
    })),
    note: schedule.note ?? "",
  };
}

function PaymentScheduleForm({
  customerId,
  schedule,
  canApprove,
  onClose,
}: {
  customerId: string;
  schedule: PaymentSchedule;
  canApprove: boolean;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  // Bản các ô đang hiện: sau 409 BE tải lại lịch nhưng các ô vẫn là bản cũ — chỉ gửi version đã mở, chờ người dùng tải
  // bản mới thay vì ghi đè thầm lặng lịch người khác vừa lưu.
  const [openedVersion, setOpenedVersion] = useState(schedule.version);
  const stale = schedule.version !== openedVersion;
  const form = useForm<PaymentScheduleValues>({
    resolver: zodResolver(paymentScheduleInputSchema),
    defaultValues: defaultsOf(schedule),
  });
  const lines = useFieldArray({ control: form.control, name: "installments" });
  const watched = useWatch({ control: form.control, name: "installments" }) ?? [];
  const total = percentTotal(watched.map((line) => Number(line.percent) || 0));
  const { errors } = form.formState;
  const save = useSavePaymentSchedule();

  const reloadLatest = () => {
    form.reset(defaultsOf(schedule));
    setOpenedVersion(schedule.version);
    setError(null);
  };
  const submit = form.handleSubmit((values) => {
    setError(null);
    save.mutate(
      { customerId, expectedVersion: openedVersion, values },
      { onSuccess: onClose, onError: (failure) => setError(paymentScheduleErrorMessage(failure)) },
    );
  });

  return (
    <FormDialogBody
      title={T.dialogTitle}
      description={T.dialogDescription}
      submitLabel={canApprove ? T.saveAndApprove : T.saveProposal}
      canSubmit={!stale}
      isPending={save.isPending}
      error={error ?? errors.installments?.root?.message ?? errors.installments?.message ?? null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      {stale && (
        <Notice tone="warning" live>
          <span>
            {T.stale}{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={reloadLatest}
            >
              {T.reloadLatest}
            </Button>
          </span>
        </Notice>
      )}
      {/* Each field already carries its own name ("Tên đợt 1"): the headings are for the eye. `mb-1` replaces the gap the
          form puts under every child, so they sit just above their fields. */}
      <div aria-hidden="true" className={`${ROW} text-ink-secondary mb-1 text-xs font-medium`}>
        <span>{T.fields.name}</span>
        <span className="text-right">{T.fields.percent}</span>
        <span>{T.fields.milestone}</span>
        <span className="text-right">{T.fields.dueDays}</span>
      </div>
      <ol className="space-y-2">
        {lines.fields.map((field, index) => {
          const n = index + 1;
          const lineErrors = errors.installments?.[index];
          // Lỗi từng ô hiện thành chữ dưới dòng, đúng id mà `fieldA11y` trỏ tới (aria-describedby)
          const lineMessages = [
            [`ps-name-${n}`, lineErrors?.name?.message],
            [`ps-percent-${n}`, lineErrors?.percent?.message],
            [`ps-due-${n}`, lineErrors?.dueDays?.message],
          ].filter((entry): entry is [string, string] => !!entry[1]);
          return (
            <li key={field.id} className={ROW}>
              <Input
                {...form.register(`installments.${index}.name`)}
                {...fieldA11y(`ps-name-${n}`, lineErrors?.name?.message)}
                aria-label={T.installmentName(n)}
                className={FORM_INPUT_CLASS}
              />
              <Input
                {...form.register(`installments.${index}.percent`)}
                {...fieldA11y(`ps-percent-${n}`, lineErrors?.percent?.message)}
                aria-label={T.installmentPercent(n)}
                inputMode="decimal"
                className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
              />
              <Controller
                control={form.control}
                name={`installments.${index}.milestone`}
                render={({ field: milestone }) => (
                  <Select
                    value={milestone.value}
                    onValueChange={(value) => isMilestone(value) && milestone.onChange(value)}
                  >
                    <SelectTrigger
                      aria-label={T.installmentMilestone(n)}
                      className={FORM_SELECT_CLASS}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONTRACT_MILESTONES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {INSTALLMENT_MILESTONE_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <Input
                {...form.register(`installments.${index}.dueDays`)}
                {...fieldA11y(`ps-due-${n}`, lineErrors?.dueDays?.message)}
                aria-label={T.installmentDueDays(n)}
                placeholder="—"
                inputMode="numeric"
                className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={T.removeInstallment(n)}
                disabled={lines.fields.length <= 1}
                onClick={() => lines.remove(index)}
              >
                <Trash2 className="size-3.5" />
              </Button>
              {lineMessages.length > 0 && (
                <div className="col-span-full space-y-0.5">
                  {lineMessages.map(([id, message]) => (
                    <p key={id} id={`${id}-error`} className="text-danger text-xs" role="alert">
                      {message}
                    </p>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={lines.fields.length >= PAYMENT_SCHEDULE_MAX_INSTALLMENTS}
          onClick={() =>
            lines.append({ name: "", percent: "", milestone: "ON_SIGNING", dueDays: "" })
          }
        >
          <Plus className="size-3.5" /> {T.addInstallment}
        </Button>
        <span
          className={`text-xs tabular-nums ${total === 100 ? "text-ink-secondary" : "text-danger"}`}
        >
          {T.totalNow(formatDecimal(total, 2))}
        </span>
      </div>
      <Textarea
        {...form.register("note")}
        {...fieldA11y("ps-note", errors.note?.message)}
        aria-label={T.note}
        placeholder={T.note}
        maxLength={PAYMENT_SCHEDULE_NOTE_MAX}
        rows={2}
        className={FORM_TEXTAREA_CLASS}
      />
    </FormDialogBody>
  );
}

/**
 * Sửa / đề xuất lịch thanh toán mặc định (HOP-DONG-API-1 §E4, S-2) — `FormDialog`. Nút lưu theo quyền: "Lưu và duyệt"
 * (`:APPROVE`, BE duyệt luôn) hoặc "Lưu đề xuất". Mở khi đã tải lịch hiện tại (để gửi đúng `expectedVersion`).
 */
export function PaymentScheduleDialog({
  customerId,
  schedule,
  canApprove,
  open,
  onOpenChange,
}: {
  customerId: string;
  schedule: PaymentSchedule | undefined;
  canApprove: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open && schedule != null}
      onOpenChange={onOpenChange}
      className="sm:max-w-[680px]"
    >
      {open && schedule && (
        <PaymentScheduleForm
          customerId={customerId}
          schedule={schedule}
          canApprove={canApprove}
          onClose={() => onOpenChange(false)}
        />
      )}
    </FormDialog>
  );
}
