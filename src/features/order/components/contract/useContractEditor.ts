"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ApiError } from "@/lib/api/error";

import { prefillDeadlines } from "../../contract-draft";
import { getPaymentPlanSuggestion } from "../../sales-contract-api";
import {
  contractFormSchema,
  toContractDraftBody,
  toContractForm,
  toInstallmentForm,
} from "../../sales-contract-form";
import {
  CONTRACT_EDIT_LOCK_MESSAGE,
  contractErrorMessage,
  useEditSalesContract,
} from "../../sales-contract-mutations";

import { contractFieldPath, focusContractPath } from "./contract-field-path";

import type { BaseSyntheticEvent } from "react";
import type { Path } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";

export { contractFieldPath } from "./contract-field-path";

/** Một lỗi gắn ô của BE (`fieldErrors[]`) — lưu hoặc gửi bị từ chối. */
export interface ContractFieldError {
  field: string;
  message: string;
}

export const NEEDS_CREDIT_HINT = " Đổi đợt Sau giao sang Trước giao, hoặc cấp hạn mức cho khách.";

/** Gợi ý tính theo lịch giao ĐÃ LƯU (BE đọc hợp đồng đang lưu) — lịch giao đang sửa thì lưu trước. */
export const SUGGEST_NEEDS_SAVED_SCHEDULE =
  "Lịch giao đang sửa chưa lưu. Lưu hợp đồng trước rồi bấm Gợi ý: số tiền gợi ý tính theo lịch giao đã lưu.";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function useContractEditor({
  contract,
  orderLineIds,
  onSaved,
}: {
  contract: SalesContract;
  orderLineIds: readonly string[];
  onSaved: () => void;
}) {
  const form = useForm<ContractFormValues, unknown, ContractFormOutput>({
    resolver: zodResolver(contractFormSchema),
    defaultValues: toContractForm(contract, orderLineIds),
    mode: "onTouched",
  });
  const edit = useEditSalesContract();
  const [formError, setFormError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  /** Hỏi lại trước khi gợi ý thay lịch thanh toán Sale đã sửa (WF-02 audit, mục 7). */
  const [confirmingSuggest, setConfirmingSuggest] = useState(false);
  // Mốc so sánh: lịch giao / lịch thanh toán như đã lưu, và lịch thanh toán lần gợi ý gần nhất. Luôn giữ BẢN SAO:
  // `getValues` trả về chính mảng form đang giữ, và sửa một ô đổi mảng đó tại chỗ — giữ tham chiếu thì mốc so sánh đổi
  // theo, lần "Gợi ý" sau không còn thấy Sale đã sửa và ghi đè không hỏi.
  const [initial] = useState(() => ({
    schedule: structuredClone(form.getValues("deliverySchedule")),
    plan: structuredClone(form.getValues("paymentPlan")),
  }));
  const savedSchedule = useRef(initial.schedule);
  const untouchedPlan = useRef(initial.plan);
  // Kế hoạch 2 §C: đợt còn trống ngày lấy ngày khách gợi ý cùng thứ tự — điền như Sale gõ (form "đã sửa", Lưu mới ghi),
  // hàng "Hạn giao" ghi sẵn ngày khách muốn để so, ô vừa điền ghi "Theo khách muốn". Chỉ một lần khi mở form.
  const [prefilled] = useState(() => {
    const { filled } = prefillDeadlines(initial.schedule, contract.suggestedDeliveryDates);
    return new Set(filled);
  });
  const { setValue } = form;
  const suggestedDates = contract.suggestedDeliveryDates;
  useEffect(() => {
    for (const index of prefilled) {
      const day = suggestedDates[index] ?? "";
      setValue(`deliverySchedule.${index}.windowStart`, day, { shouldDirty: true });
      setValue(`deliverySchedule.${index}.windowEnd`, day, { shouldDirty: true });
    }
  }, [prefilled, suggestedDates, setValue]);
  // Version của bản mà các ô đang hiển thị. `contract` là prop sống: đổi tab thì query tải lại và `contract.version` đổi,
  // còn các ô vẫn là bản cũ. Gửi version sống kèm giá trị cũ sẽ ghi đè bản mới mà BE không báo 409 (WF-02 mục 7),
  // nên chỉ gửi `baseVersion` và chờ Sale bấm "Tải lại theo bản mới".
  const [baseVersion, setBaseVersion] = useState(contract.version);
  const stale = contract.version !== baseVersion;

  const reload = () => {
    form.reset(toContractForm(contract, orderLineIds));
    savedSchedule.current = structuredClone(form.getValues("deliverySchedule"));
    untouchedPlan.current = structuredClone(form.getValues("paymentPlan"));
    setBaseVersion(contract.version);
    setFormError(null);
  };

  /** Ô của một `field` BE: đặt con trỏ và cuộn tới (bấm một lý do "Còn thiếu để gửi"). */
  const focusField = (field: string) =>
    focusContractPath(form, contractFieldPath(field, form.getValues()));

  /** Gắn lỗi của BE vào từng ô, rồi đặt con trỏ + cuộn tới ô lỗi đầu tiên (kế hoạch 2 bước 4). */
  const applyFieldErrors = (list: readonly ContractFieldError[]) => {
    const values = form.getValues();
    const paths = list.map((entry) => contractFieldPath(entry.field, values));
    list.forEach((entry, index) =>
      form.setError(paths[index] as Path<ContractFormValues>, {
        type: "server",
        message: entry.message,
      }),
    );
    if (paths[0]) focusContractPath(form, paths[0]);
  };

  const onError = (error: unknown) => {
    applyFieldErrors(error instanceof ApiError ? (error.fieldErrorList ?? []) : []);
    const needsCredit = error instanceof ApiError && error.code === "PAYMENT_SCHEDULE_NEEDS_CREDIT";
    if (error instanceof ApiError && error.code === "OPTIMISTIC_LOCK") {
      setFormError(CONTRACT_EDIT_LOCK_MESSAGE);
      return;
    }
    setFormError(contractErrorMessage(error) + (needsCredit ? NEEDS_CREDIT_HINT : ""));
  };

  // Batch dates still showing typed text the form did not take (the form holds "" for them, which saves as "no date
  // yet"): saving then would drop what Sales see, so the save goes to the first such field instead.
  const rejectedDates = useRef(new Map<string, () => void>());
  const markDateRejected = (key: string, focus: (() => void) | null) => {
    if (focus) rejectedDates.current.set(key, focus);
    else rejectedDates.current.delete(key);
  };

  const save = form.handleSubmit((values) => {
    setFormError(null);
    edit.mutate(
      {
        orderId: contract.orderId,
        version: baseVersion,
        body: toContractDraftBody(values, contract.standardTerms),
      },
      { onSuccess: onSaved, onError },
    );
  });
  const submit = (event?: BaseSyntheticEvent) => {
    const focusRejected = rejectedDates.current.values().next().value;
    if (!focusRejected) return save(event);
    event?.preventDefault();
    focusRejected();
    return Promise.resolve();
  };

  /**
   * Gợi ý số tiền theo đợt giao (`GET …/payment-plan-suggestion`) — điền bảng, Sale vẫn sửa được. BE tính theo lịch
   * giao đã lưu, nên lịch giao đang sửa phải lưu trước; lịch thanh toán Sale đã sửa thì hỏi trước khi thay
   * (`confirmed` = Sale đã đồng ý thay).
   */
  const suggest = async (confirmed = false) => {
    if (!same(form.getValues("deliverySchedule"), savedSchedule.current)) {
      setFormError(SUGGEST_NEEDS_SAVED_SCHEDULE);
      return;
    }
    if (!confirmed && !same(form.getValues("paymentPlan"), untouchedPlan.current)) {
      setConfirmingSuggest(true);
      return;
    }
    setConfirmingSuggest(false);
    setFormError(null);
    setSuggesting(true);
    try {
      const suggestion = await getPaymentPlanSuggestion(contract.orderId);
      form.setValue(
        "paymentPlan",
        suggestion.paymentPlan.map((entry) => ({
          ...toInstallmentForm(entry),
          mode: "amount",
          value: String(entry.amount),
        })),
        { shouldDirty: true, shouldValidate: true },
      );
      untouchedPlan.current = structuredClone(form.getValues("paymentPlan"));
    } catch (error) {
      setFormError(contractErrorMessage(error));
    } finally {
      setSuggesting(false);
    }
  };

  return {
    form,
    submit,
    prefilled,
    markDateRejected,
    focusField,
    applyFieldErrors,
    formError,
    stale,
    reload,
    pending: edit.isPending,
    suggest,
    suggesting,
    confirmingSuggest,
    cancelSuggest: () => setConfirmingSuggest(false),
  };
}
