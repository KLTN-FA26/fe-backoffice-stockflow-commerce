"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";

import { ADMIN_ROUTES } from "@/constants";

import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import { ApiError } from "@/lib/api/error";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";

import { QUOTE_EDIT_LOCK_MESSAGE, quoteErrorMessage } from "@/features/quote/errors";
import { toQuoteFormValues } from "@/features/quote/form-body";
import { quoteFormSchema } from "@/features/quote/form-schemas";
import { useUpdateQuote } from "@/features/quote/mutations";

import { cartonPriceRefusal } from "./carton-price-refusal";
import { focusFirstInvalid } from "./focus-first-invalid";
import { bodyFieldPath, toFormPath } from "./quote-form-fields";

import type { Quote, QuoteFormOutput, QuoteFormValues } from "@/features/quote/types";
import type { Path } from "react-hook-form";

/** Tham số URL của trang báo giá: mở sẵn hộp xác nhận gửi sau khi "Lưu và gửi" trên form. */
export const QUOTE_SEND_PARAM = "send";

/**
 * Form sửa báo giá nháp (HOP-DONG-API 2026-12-18 §6.2): báo giá luôn có sẵn (lập từ yêu cầu giá, §6.1), Sale sửa giá, phụ
 * phí, phí khuôn, hiệu lực và điều khoản. Lưu → trang báo giá (hoặc mở luôn hộp gửi).
 */
export function useQuoteForm({ quote }: { quote: Quote }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<QuoteFormValues, unknown, QuoteFormOutput>({
    resolver: zodResolver(quoteFormSchema),
    // Ô lỗi đầu tiên THEO MÀN HÌNH do `focusFirstInvalid` chọn.
    shouldFocusError: false,
    defaultValues: toQuoteFormValues(quote),
    mode: "onTouched",
  });
  const lines = useFieldArray({ control: form.control, name: "lines" });
  // BR-S12: khách có người phụ trách khác → không lưu / gửi được (BE 409 CUSTOMER_OWNED_BY_OTHER_SALES). UI-only.
  const owner = useSalesOwnerAccess(quote.customerId);
  const update = useUpdateQuote();
  // Version của bản mà các ô đang hiển thị. `quote` là prop sống: đổi tab thì query tải lại và `quote.version` đổi, còn các
  // ô vẫn là bản cũ. Gửi version sống kèm giá trị cũ sẽ ghi đè bản mới mà BE không báo 409 (WF-02 N2), nên chỉ gửi
  // `baseVersion` và chờ Sale bấm "Tải lại theo bản mới".
  const [baseVersion, setBaseVersion] = useState(quote.version);
  const stale = quote.version !== baseVersion;
  const reload = () => {
    form.reset(toQuoteFormValues(quote));
    setBaseVersion(quote.version);
    setFormError(null);
  };
  useUnsavedChangesWarning(form.formState.isDirty && !update.isSuccess);

  const onError = (error: unknown) => {
    // Kế hoạch 2 bước 5: lỗi BE gắn ô → con trỏ tới ô lỗi đầu tiên.
    focusFirstInvalid();
    const lock = error instanceof ApiError && error.code === "OPTIMISTIC_LOCK";
    const message = lock ? QUOTE_EDIT_LOCK_MESSAGE : quoteErrorMessage(error, owner.ownerName);
    if (isSalesOwnerError(error)) owner.refresh();
    if (cartonPriceRefusal(error, form)) return;
    const fieldErrors = error instanceof ApiError ? Object.entries(error.fieldErrors ?? {}) : [];
    for (const [name, fieldMessage] of fieldErrors) {
      const path = bodyFieldPath(name) ?? toFormPath(name);
      form.setError(path as Path<QuoteFormValues>, { type: "server", message: fieldMessage });
    }
    setFormError(message);
  };

  /**
   * Lưu nháp rồi mở trang báo giá. `send`: mở luôn hộp xác nhận gửi ở trang báo giá (`?send=true`) — gửi cần bản đã lưu
   * (BE tính tổng, thuế và kiểm tra giá trên bản đó), nên Sale vẫn thấy con số chốt trước khi bấm gửi.
   */
  const submitWith = (after: "detail" | "send") =>
    form.handleSubmit(
      (values) => {
        setFormError(null);
        update.mutate(
          { id: quote.id, version: baseVersion, values },
          {
            onSuccess: (saved: Quote) =>
              router.replace(
                after === "send"
                  ? `${ADMIN_ROUTES.quotes.detail(saved.id)}?${QUOTE_SEND_PARAM}=true`
                  : ADMIN_ROUTES.quotes.detail(saved.id),
              ),
            onError,
          },
        );
      },
      () => focusFirstInvalid(),
    );

  return {
    form,
    lines,
    owner,
    pending: update.isPending,
    submit: submitWith("detail"),
    submitAndSend: submitWith("send"),
    formError,
    stale,
    reload,
  };
}
