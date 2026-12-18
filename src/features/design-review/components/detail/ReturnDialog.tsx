"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { DESIGN_REASON_MAX, DESIGN_REVIEW_LABELS } from "@/constants";

import { designReturnFormSchema, toReturnBody } from "@/features/design-review/schemas-return";

import { ConfirmReasonField } from "@/components/shared/ConfirmReasonField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";

import { ReturnIssuesField } from "./ReturnIssuesField";
import { ReturnSuggestionField } from "./ReturnSuggestionField";

import type { FieldPath } from "react-hook-form";
import type { z } from "zod";
import type {
  DesignReturnExtras,
  DesignReturnForm,
} from "@/features/design-review/schemas-return";

export type ReturnBody = { notes: string } & DesignReturnExtras;

interface ReturnFormProps {
  /** Tiêu đề riêng (Sale trả lại); vắng = của Điều phối. */
  title?: string;
  /** Gợi ý vì sao nên trả lại (vd file khách gửi không còn khớp bố cục). */
  hint: string | null;
  pending: boolean;
  error: string | null;
  /** Lỗi theo trường BE trả (`notes`, `issues[0].rule`, `suggestedPrintLayout`…) — đặt về đúng ô. */
  fieldErrors?: Readonly<Record<string, string>>;
  /** Quy cách + mẫu của bản, để đọc các cách in được đề xuất. */
  sku: string | null | undefined;
  templateCode: string | null | undefined;
  onSubmit: (body: ReturnBody) => void;
  onCancel: () => void;
}

/** `issues[2].rule` → `issues.2.rule`; cặp cách in đề xuất → ô `suggestion`. */
function formPath(field: string): FieldPath<DesignReturnForm> | null {
  if (field === "notes") return "notes";
  if (field.startsWith("suggested")) return "suggestion";
  const issue = /^issues\[(\d+)\]\.(rule|surfaceCode|note)$/.exec(field);
  if (issue) return `issues.${Number(issue[1])}.${issue[2] as "rule" | "surfaceCode" | "note"}`;
  return field === "issues" ? "issues" : null;
}

function ReturnForm(props: ReturnFormProps) {
  const { title, hint, pending, error, fieldErrors, sku, templateCode, onSubmit, onCancel } = props;
  const form = useForm<DesignReturnForm, unknown, z.output<typeof designReturnFormSchema>>({
    resolver: zodResolver(designReturnFormSchema),
    defaultValues: { notes: "", issues: [], suggestion: "" },
  });
  const { errors } = form.formState;
  useEffect(() => {
    for (const [field, message] of Object.entries(fieldErrors ?? {})) {
      const path = formPath(field);
      if (path) form.setError(path, { type: "server", message });
    }
  }, [fieldErrors, form]);
  const submit = form.handleSubmit((values) => onSubmit(toReturnBody(values)));

  return (
    <FormDialogBody
      title={title ?? DESIGN_REVIEW_LABELS.returnTitle}
      description={DESIGN_REVIEW_LABELS.returnDescription}
      submitLabel={DESIGN_REVIEW_LABELS.return}
      canSubmit
      isPending={pending}
      error={error}
      danger
      onSubmit={() => void submit()}
      onCancel={onCancel}
    >
      {hint && <Notice tone="warning">{hint}</Notice>}
      <Controller
        control={form.control}
        name="notes"
        render={({ field }) => (
          <ConfirmReasonField
            label={DESIGN_REVIEW_LABELS.returnReasonLabel}
            value={field.value}
            onChange={field.onChange}
            maxLength={DESIGN_REASON_MAX}
          />
        )}
      />
      {errors.notes?.message && (
        <p role="alert" className="text-danger text-xs">
          {errors.notes.message}
        </p>
      )}
      <ReturnSuggestionField control={form.control} sku={sku} templateCode={templateCode} />
      {errors.suggestion?.message && (
        <p role="alert" className="text-danger text-xs">
          {errors.suggestion.message}
        </p>
      )}
      <ReturnIssuesField
        control={form.control}
        register={form.register}
        errors={errors}
        disabled={pending}
      />
      {pending && (
        <p role="status" className="text-ink-secondary text-[0.8125rem]">
          {DESIGN_REVIEW_LABELS.deciding}
        </p>
      )}
    </FormDialogBody>
  );
}

/**
 * Trả lại — dùng chung Sale và Điều phối (FE-02 §B6, §B8): ghi chú bắt buộc 1–2000 ký tự (FE-01 luật 9), lỗi theo mặt
 * in và cách in đề xuất là tuỳ chọn (luật 2: chỉ đề xuất). Form unmount khi đóng nên lần mở sau trống.
 */
export function ReturnDialog({
  open,
  onOpenChange,
  ...form
}: ReturnFormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (form.pending ? undefined : onOpenChange(next))}
    >
      {open && <ReturnForm {...form} />}
    </FormDialog>
  );
}
