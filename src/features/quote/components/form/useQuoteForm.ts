"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADMIN_ROUTES } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import { QUOTE_EDIT_LOCK_MESSAGE, quoteErrorMessage } from "@/features/quote/errors";
import { emptyQuoteForm, toQuoteFormValues } from "@/features/quote/form-body";
import { quoteFormSchema } from "@/features/quote/form-schemas";
import { useCreateQuote, useUpdateQuote } from "@/features/quote/mutations";

import { useQuoteShippingBudget } from "../shipping-estimate/useQuoteShippingBudget";
import { useBatchSplitReset } from "./useBatchSplitReset";

import type { Path } from "react-hook-form";
import type { Quote, QuoteFormOutput, QuoteFormValues } from "@/features/quote/types";

/** Tham số URL của trang báo giá: mở sẵn hộp xác nhận gửi sau khi "Lưu và gửi" trên form. */
export const QUOTE_SEND_PARAM = "send";

/** `lines[2].cartons` (BE) → `lines.2.cartons` (react-hook-form). */
export function toFormPath(field: string): string {
  return field.replace(/\[(\d+)\]/g, ".$1");
}

/**
 * A BE field of the body → the form's: `fees[i]` are the plate fees in order (form-body.ts; no shipping fee is sent any
 * more, VC-1); `batches[k]` is a batch left empty (§1.2 rule 3) — shown on the batch count, as the form shows it.
 */
function bodyFieldPath(field: string): string | null {
  const fee = /^fees\[(\d+)\]/.exec(field);
  if (fee) return `plateFees.${fee[1]}.amount`;
  return /^batches\[\d+\]$/.test(field) ? "plannedDeliveryBatches" : null;
}

/** Refusals that belong to one field of the form (HOP-DONG-API shipping-fee §3.3 Q1 for the address / warehouse ones). */
const FIELD_BY_CODE: Readonly<Record<string, Path<QuoteFormValues>>> = {
  CUSTOMER_NOT_ACTIVE: "customerId",
  ADDRESS_NOT_FOUND: "deliveryAddressId",
  QUOTE_DELIVERY_ADDRESS_INCOMPLETE: "deliveryAddressId",
  WAREHOUSE_NOT_FOUND: "originWarehouseId",
  QUOTE_ORIGIN_WAREHOUSE_INACTIVE: "originWarehouseId",
};

export function useQuoteForm({
  quote,
  initialCustomerId,
}: {
  quote?: Quote;
  initialCustomerId?: string;
}) {
  const router = useRouter();
  // Giữ nguyên khi bấm lại → BE trả cùng báo giá (idempotent theo requestId).
  const [requestId] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<QuoteFormValues, unknown, QuoteFormOutput>({
    resolver: zodResolver(quoteFormSchema),
    defaultValues: quote ? toQuoteFormValues(quote) : emptyQuoteForm(initialCustomerId),
    mode: "onTouched",
  });
  const lines = useFieldArray({ control: form.control, name: "lines" });
  useBatchSplitReset(form);
  // VC-4 / §1.8: the budget run of this form (shared by the box and the summary's "before sending" list).
  const budget = useQuoteShippingBudget(form, quote);
  const customerId = useWatch({ control: form.control, name: "customerId" });
  // BR-S12: khách có người phụ trách khác → không lưu / gửi được (BE 409 CUSTOMER_OWNED_BY_OTHER_SALES). UI-only.
  const owner = useSalesOwnerAccess(customerId || undefined);
  const create = useCreateQuote();
  const update = useUpdateQuote();
  // Version của bản mà các ô đang hiển thị. `quote` là prop sống: đổi tab thì query tải lại và `quote.version` đổi, còn các
  // ô vẫn là bản cũ. Gửi version sống kèm giá trị cũ sẽ ghi đè bản mới mà BE không báo 409 (WF-02 N2), nên chỉ gửi
  // `baseVersion` và chờ Sale bấm "Tải lại theo bản mới".
  const [baseVersion, setBaseVersion] = useState(quote?.version);
  const stale = !!quote && quote.version !== baseVersion;
  const reload = () => {
    if (!quote) return;
    form.reset(toQuoteFormValues(quote));
    setBaseVersion(quote.version);
    setFormError(null);
  };
  const pending = create.isPending || update.isPending || budget.pending;
  useUnsavedChangesWarning(form.formState.isDirty && !create.isSuccess && !update.isSuccess);

  const onError = (error: unknown) => {
    const lock = error instanceof ApiError && error.code === "OPTIMISTIC_LOCK";
    const message = lock ? QUOTE_EDIT_LOCK_MESSAGE : quoteErrorMessage(error, owner.ownerName);
    if (isSalesOwnerError(error)) owner.refresh();
    const field = error instanceof ApiError ? FIELD_BY_CODE[error.code] : undefined;
    if (field) form.setError(field, { type: "server", message });
    // 409 QUOTE_BELOW_MOQ: `details.lineNo` (từ 1) → ô số thùng của dòng đó (WF-02 mục 24 / N8).
    const lineNo =
      error instanceof ApiError && error.code === "QUOTE_BELOW_MOQ"
        ? Number(error.details?.lineNo)
        : NaN;
    const belowMoq =
      Number.isInteger(lineNo) && lineNo >= 1 && lineNo <= form.getValues("lines").length;
    if (belowMoq) {
      form.setError(`lines.${lineNo - 1}.cartons`, { type: "server", message });
      return;
    }
    const fieldErrors = error instanceof ApiError ? Object.entries(error.fieldErrors ?? {}) : [];
    for (const [name, fieldMessage] of fieldErrors) {
      const path = bodyFieldPath(name) ?? toFormPath(name);
      form.setError(path as Path<QuoteFormValues>, { type: "server", message: fieldMessage });
    }
    if (!field) setFormError(message);
  };

  /**
   * Lưu nháp rồi mở trang báo giá. `send`: mở luôn hộp xác nhận gửi ở trang báo giá (`?send=true`) — gửi cần bản đã lưu
   * (BE tính tổng, thuế và kiểm tra giá trên bản đó), nên Sale vẫn thấy con số chốt trước khi bấm gửi.
   */
  const submitWith = (after: "detail" | "send") =>
    form.handleSubmit((values) => {
      setFormError(null);
      // §1.8: an estimate run before the quote existed is kept on it before the detail opens, so a send finds it.
      const onSuccess = (saved: Quote) =>
        void budget
          .storeFor(saved.id)
          .finally(() =>
            router.replace(
              after === "send"
                ? `${ADMIN_ROUTES.quotes.detail(saved.id)}?${QUOTE_SEND_PARAM}=true`
                : ADMIN_ROUTES.quotes.detail(saved.id),
            ),
          );
      if (quote)
        update.mutate(
          { id: quote.id, version: baseVersion ?? quote.version, values },
          { onSuccess, onError },
        );
      else create.mutate({ requestId, values }, { onSuccess, onError });
    });
  const submit = submitWith("detail");
  const submitAndSend = submitWith("send");

  return {
    form,
    lines,
    customerId,
    owner,
    pending,
    submit,
    submitAndSend,
    formError,
    stale,
    reload,
    budget,
  };
}
