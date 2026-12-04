"use client";

import { useEffect } from "react";

import { sectionOfPath } from "../../contract-draft";

import { contractFieldPath } from "./contract-field-path";

import type { Path, UseFormReturn } from "react-hook-form";
import type { ContractDraftSection } from "../../contract-draft";
import type { ContractFormValues } from "../../sales-contract-form";
import type { ContractFieldError } from "./useContractEditor";

/**
 * "Còn thiếu n" của từng phần soạn, theo đúng các ô mà "Còn thiếu để gửi" (BE `send-readiness`) chỉ vào — một logic với ô
 * đó, không tự kiểm lại ở FE. Các ô ấy được tô như ô lỗi (kiểu `readiness`) ngay khi form mở, để mắt thấy ô cần điền; gõ
 * lại rồi lưu thì lỗi đó đi theo kết quả kiểm của form như mọi lỗi khác. BE chưa trả lời → `null` (không ghi gì).
 */
export function useSectionMissing(
  form: UseFormReturn<ContractFormValues>,
  fields: readonly ContractFieldError[] | null,
): (section: ContractDraftSection) => number | null {
  const key = fields?.map((entry) => entry.field).join("|") ?? null;
  useEffect(() => {
    if (!fields) return;
    const values = form.getValues();
    for (const { field, message } of fields) {
      const path = contractFieldPath(field, values) as Path<ContractFormValues>;
      if (!form.getFieldState(path).error) form.setError(path, { type: "readiness", message });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!fields) return () => null;
  const values = form.getValues();
  const sections = fields.map(({ field }) => sectionOfPath(contractFieldPath(field, values)));
  return (section) => sections.filter((entry) => entry === section).length;
}
