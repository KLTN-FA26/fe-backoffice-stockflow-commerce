"use client";

import { Pencil, Send, Signature, XCircle } from "lucide-react";

import { CONTRACT_ACTION_LABELS as L } from "@/constants/labels-contract-actions";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { isSalesOwnerError } from "@/lib/references/sales-owner-access";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { contractErrorMessage } from "../../sales-contract-mutations";
import { ContractActionDialogs } from "./ContractActionDialogs";
import { ContractDownloads } from "./ContractDownloads";
import { SEND_READINESS_ID } from "./ContractSendReadinessPanel";

import type { ContractAction } from "../../sales-contract-rules";
import type { SalesContract } from "../../sales-contract-schemas";
import type { SalesOwnerAccessState } from "@/lib/references/sales-owner-queries";
import type { ContractFieldError } from "./useContractEditor";

export type ContractDialog = "send" | "sign" | "cancel" | null;

const R = CONTRACT_DRAFTING_LABELS.readiness;

/**
 * Nút hợp đồng theo trạng thái (`allowedContractActions`) + tải PDF / bản đã gửi / bản đã ký. Thứ tự soạn (kế hoạch 2):
 * Sửa → "Xem bản hợp đồng" → Gửi. CHỈ câu trả lời của BE (`send-readiness`, `sendBlockedCount`) khoá nút Gửi, kèm "còn N
 * mục"; đang tải / lỗi thì vẫn bấm được — BE kiểm lần cuối lúc gửi. Nhắc do FE tự tính không khoá nút.
 */
export function ContractActions({
  contract,
  actions,
  onEdit,
  onSigned,
  dialog,
  setDialog,
  papers = { appendix: false, liquidation: false },
  owner,
  amendmentBlocked = null,
  sendBlockedCount = null,
  onSendFieldErrors,
}: {
  contract: SalesContract;
  actions: readonly ContractAction[];
  onEdit: () => void;
  onSigned: () => void;
  /** Hộp thoại đang mở — do khối cha giữ để banner cảnh báo mở được "Gửi Kế toán duyệt". */
  dialog: ContractDialog;
  setDialog: (dialog: ContractDialog) => void;
  /** Phụ lục / biên bản thanh lý mở được chưa (`contractPapers`). */
  papers?: { appendix: boolean; liquidation: boolean };
  /** BR-S12: người phụ trách của khách — tắt Sửa / Gửi / Huỷ khi người xem không được làm. */
  owner?: Pick<SalesOwnerAccessState, "blockedReason" | "ownerName" | "refresh">;
  /** Flow audit 2026-12-03 §6.4: báo giá bổ sung đang mở / hợp đồng lệch đơn đã sửa — tắt Ghi nhận đã ký. */
  amendmentBlocked?: string | null;
  /** Số mục còn thiếu theo BE (`ready = false`); null = không khoá (gửi được, đang tải hoặc API lỗi). */
  sendBlockedCount?: number | null;
  /** Gửi bị từ chối kèm lỗi gắn ô → mở form soạn và chỉ vào ô. */
  onSendFieldErrors?: (errors: readonly ContractFieldError[]) => void;
}) {
  amendmentBlocked = amendmentBlocked ?? (contract.mergeAskPending ? F.mergePending() : null);
  const ownerBlocked = owner?.blockedReason ?? null;
  const ownerTitle = ownerBlocked ?? undefined;
  const onError = (error: unknown) => {
    toast.error(contractErrorMessage(error, owner?.ownerName));
    if (isSalesOwnerError(error)) owner?.refresh();
  };
  const blocked = sendBlockedCount != null ? R.sendBlockedTitle(sendBlockedCount) : null;
  const sendButton = actions.includes("send") && (
    <Button
      size="sm"
      disabled={!!blocked || !!ownerBlocked}
      title={ownerTitle ?? blocked ?? undefined}
      aria-describedby={
        ownerBlocked ? "contract-owner-blocked" : blocked ? SEND_READINESS_ID : undefined
      }
      onClick={() => setDialog("send")}
    >
      <Send className="size-3.5" /> {L.send}
      {sendBlockedCount != null && ` (${R.sendBlocked(sendBlockedCount)})`}
    </Button>
  );

  return (
    // Lý do chưa gửi được nằm ở dải thông báo của khối (`ContractNotice`, GIAO-DIEN §3.2), không dưới nút.
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        {actions.includes("sign") && (
          <Button
            size="sm"
            disabled={!!amendmentBlocked}
            title={amendmentBlocked ?? undefined}
            aria-describedby={amendmentBlocked ? "contract-send-blocked" : undefined}
            onClick={() => setDialog("sign")}
          >
            <Signature className="size-3.5" /> {L.sign}
          </Button>
        )}
        {actions.includes("edit") && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!ownerBlocked}
            title={ownerTitle}
            onClick={onEdit}
          >
            <Pencil className="size-3.5" /> {L.edit}
          </Button>
        )}
        <ContractDownloads
          contract={contract}
          canPreview={actions.includes("preview")}
          onError={onError}
          papers={papers}
        />
        {sendButton}
        {actions.includes("cancel") && (
          <Button
            size="sm"
            variant="ghost"
            className="text-danger hover:text-danger border-border-default ml-auto border-l pl-3"
            disabled={!!ownerBlocked}
            title={ownerTitle}
            onClick={() => setDialog("cancel")}
          >
            <XCircle className="size-3.5" /> {L.cancel}
          </Button>
        )}
      </div>
      <ContractActionDialogs
        contract={contract}
        dialog={dialog}
        setDialog={setDialog}
        onSigned={onSigned}
        owner={owner}
        onSendFieldErrors={onSendFieldErrors}
      />
    </div>
  );
}
