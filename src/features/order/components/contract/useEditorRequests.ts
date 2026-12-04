"use client";

import { useEffect } from "react";

import type { ContractFieldError } from "./useContractEditor";

/** Một lần yêu cầu từ khối Hợp đồng (bấm lý do "Còn thiếu", gửi bị từ chối) — `nonce` để bấm lại cùng ô vẫn chạy. */
export interface EditorRequest<T> {
  value: T;
  nonce: number;
}

/**
 * Chạy theo từng lần yêu cầu (`nonce`) từ khối Hợp đồng — bấm một lý do "Còn thiếu để gửi", gửi bị từ chối kèm lỗi gắn ô —
 * không theo hàm của hook (mới mỗi lần vẽ). Hoãn một nhịp: form vừa mở thì ô ngày (`DatePicker`) mới trao input thật
 * cho `field.ref` ở lần vẽ sau.
 */
export function useEditorRequests(
  focus: EditorRequest<string> | null,
  fieldErrors: EditorRequest<readonly ContractFieldError[]> | null,
  focusField: (field: string) => void,
  applyFieldErrors: (list: readonly ContractFieldError[]) => void,
): void {
  const focusNonce = focus?.nonce;
  const errorsNonce = fieldErrors?.nonce;
  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => focusField(focus.value), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce]);
  useEffect(() => {
    if (!fieldErrors) return;
    const timer = setTimeout(() => applyFieldErrors(fieldErrors.value), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorsNonce]);
}
