"use client";

import { useState } from "react";

import { ApiError } from "@/lib/api/error";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";
import { toast } from "@/components/shared/Toast";

import { contractErrorMessage, useCreateSalesContract } from "../../sales-contract-mutations";
import { scrollToSection } from "../scroll-to-section";

import type { EditorRequest } from "./useEditorRequests";
import type { ContractFieldError } from "./useContractEditor";

/**
 * Trạng thái soạn của khối Hợp đồng (kế hoạch 2, 04/12): "Lập hợp đồng" gọi BE lập bản nháp như cũ rồi MỞ THẲNG form soạn
 * (không còn hộp xác nhận, không còn bước tóm tắt); bấm một lý do "Còn thiếu để gửi" hay gửi bị từ chối kèm `fieldErrors`
 * thì mở form và đưa con trỏ tới ô.
 */
export function useContractDrafting({
  orderId,
  ownerName,
  onOwnerError,
}: {
  orderId: string;
  ownerName: string | null | undefined;
  onOwnerError: () => void;
}) {
  const create = useCreateSalesContract();
  const [editing, setEditing] = useState(false);
  /** Vừa lập trong phiên này: giá trị trong form còn là mặc định của BE → "gợi ý, kiểm lại". */
  const [draftDefaults, setDraftDefaults] = useState(false);
  const [legalMissing, setLegalMissing] = useState<string | null>(null);
  const [focus, setFocus] = useState<EditorRequest<string> | null>(null);
  const [fieldErrors, setFieldErrors] = useState<EditorRequest<
    readonly ContractFieldError[]
  > | null>(null);

  const start = () => {
    setLegalMissing(null);
    create.mutate(
      { orderId },
      {
        onSuccess: () => {
          setDraftDefaults(true);
          setEditing(true);
        },
        onError: (error) => {
          // Khách chưa có hồ sơ pháp lý: không chỉ toast, dẫn Sale tới nơi nhập (không import `features/customer`).
          if (error instanceof ApiError && error.code === "CUSTOMER_LEGAL_PROFILE_MISSING")
            setLegalMissing(contractErrorMessage(error));
          else toast.error(contractErrorMessage(error, ownerName));
          if (isSalesOwnerError(error)) onOwnerError();
        },
      },
    );
  };

  return {
    creating: create.isPending,
    start,
    editing,
    draftDefaults,
    legalMissing,
    focus,
    fieldErrors,
    // "Sửa" stands well down the order's page: the form that takes its place is read from its top.
    open: () => {
      setEditing(true);
      scrollToSection("contract");
    },
    close: () => {
      setEditing(false);
      setDraftDefaults(false);
      setFocus(null);
      setFieldErrors(null);
    },
    /** Bấm một lý do gắn ô: mở form (nếu đang đóng) rồi đặt con trỏ vào ô đó. */
    pick: (field: string) => {
      setEditing(true);
      setFocus((prev) => ({ value: field, nonce: (prev?.nonce ?? 0) + 1 }));
    },
    /** Gửi bị từ chối kèm lỗi gắn ô: mở form, tô đỏ các ô, con trỏ tới ô đầu tiên. */
    showFieldErrors: (list: readonly ContractFieldError[]) => {
      setEditing(true);
      setFieldErrors((prev) => ({ value: list, nonce: (prev?.nonce ?? 0) + 1 }));
    },
  };
}
