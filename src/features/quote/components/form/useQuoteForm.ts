"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { ADMIN_ROUTES } from "@/constants";

import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";
import { ApiError } from "@/lib/api/error";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";

import { QUOTE_EDIT_LOCK_MESSAGE, quoteErrorMessage } from "@/features/quote/errors";
import { EMPTY_LINE, emptyQuoteForm, toQuoteFormValues } from "@/features/quote/form-body";
import { quoteFormSchema } from "@/features/quote/form-schemas";
import { formFreightReadiness, formSendBlockReason } from "@/features/quote/freight-selectors";
import { useCreateQuote, useUpdateQuote } from "@/features/quote/mutations";
import { useQuoteProjects } from "@/features/quote/project-options";

import { useQuoteShippingBudget } from "../shipping-estimate/useQuoteShippingBudget";
import { cartonPriceRefusal } from "./carton-price-refusal";
import { focusFieldById, focusFirstInvalid } from "./focus-first-invalid";
import { projectLineRefusal } from "./project-refusal";
import { bodyFieldPath, FIELD_BY_CODE, toFormPath } from "./quote-form-fields";
import { useBatchSplitReset } from "./useBatchSplitReset";

import type { Quote, QuoteFormOutput, QuoteFormValues } from "@/features/quote/types";
import type { QuickQuote } from "@/lib/domain/quick-quote";
import type { Path } from "react-hook-form";
/** Tham số URL của trang báo giá: mở sẵn hộp xác nhận gửi sau khi "Lưu và gửi" trên form. */
export const QUOTE_SEND_PARAM = "send";

/** Ô của điều kiện gửi còn thiếu đầu tiên (kế hoạch 2 bước 5): "Lưu và gửi" đưa con trỏ tới đó. */
const SEND_FIELD_ID = {
  address: "quote-delivery-address",
  warehouse: "quote-origin-warehouse",
} as const;

export function useQuoteForm({
  quote,
  initialCustomerId,
  initialQuickQuote,
}: {
  quote?: Quote;
  initialCustomerId?: string;
  initialQuickQuote?: QuickQuote;
}) {
  const router = useRouter();
  // Giữ nguyên khi bấm lại → BE trả cùng báo giá (idempotent theo requestId).
  const [requestId] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<QuoteFormValues, unknown, QuoteFormOutput>({
    resolver: zodResolver(quoteFormSchema),
    // Ô lỗi đầu tiên THEO MÀN HÌNH do `focusFirstInvalid` chọn; để RHF tự focus thì nó lấy theo thứ tự đăng ký ô (ô
    // Controller như Dự án không có) và đè lên sau một nhịp — con trỏ nhảy xuống bảng dòng hàng.
    shouldFocusError: false,
    defaultValues: quote
      ? toQuoteFormValues(quote)
      : initialQuickQuote
        ? {
            ...emptyQuoteForm(initialQuickQuote.customerId, initialQuickQuote.projectId),
            lines: initialQuickQuote.lines.map((line) => ({
              ...EMPTY_LINE,
              sku: line.sku,
              cartons: String(line.cartons),
            })),
          }
        : emptyQuoteForm(initialCustomerId),
    mode: "onTouched",
  });
  const lines = useFieldArray({ control: form.control, name: "lines" });
  useBatchSplitReset(form);
  // VC-4 / §1.8: the budget run of this form (shared by the box and the summary's "before sending" list).
  const budget = useQuoteShippingBudget(form, quote);
  const customerId = useWatch({ control: form.control, name: "customerId" });
  const projectId = useWatch({ control: form.control, name: "projectId" }) ?? "";
  // Flow audit 2026-12-03 §2: dự án của khách và SKU được chọn theo dự án (`projects.scope`).
  const projects = useQuoteProjects(customerId ?? "", projectId, quote);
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
    // Kế hoạch 2 bước 5: lỗi BE gắn ô → con trỏ tới ô lỗi đầu tiên.
    focusFirstInvalid();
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
    if (cartonPriceRefusal(error, form) || projectLineRefusal(error, form)) return;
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
    form.handleSubmit(
      (values) => {
        setFormError(null);
        // §1.8: kiểm ước tính theo dữ liệu đang nhập trước mọi request lưu / gửi.
        // BE luôn đòi một ước tính khớp báo giá khi gửi (`requireBudgetMatches`): báo trước, không lưu rồi mới báo.
        // Vòng kiểm 3 (S2): báo điều kiện thiếu ĐẦU TIÊN theo danh sách "Đủ điều kiện gửi khách" (địa chỉ → kho → ước
        // tính → phụ phí), không bảo bấm "Ước tính ngân sách" khi chưa có địa chỉ / kho để ước tính.
        const blocked =
          after === "send"
            ? formSendBlockReason(
                {
                  ...form.getValues(),
                  estimateReady: budget.estimateReady,
                  unmeasuredSkus: budget.unmeasuredSkus,
                },
                budget.result !== null || !!quote?.freight,
              )
            : null;
        if (blocked) {
          setFormError(blocked);
          const first = formFreightReadiness({
            ...form.getValues(),
            estimateReady: budget.estimateReady,
            unmeasuredSkus: budget.unmeasuredSkus,
          }).find((item) => !item.ok)?.key;
          if (first === "address" || first === "warehouse") focusFieldById(SEND_FIELD_ID[first]);
          return;
        }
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
      },
      () => focusFirstInvalid(),
    );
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
    projects,
  };
}
