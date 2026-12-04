"use client";

import { Pencil, Send, Signature, XCircle } from "lucide-react";

import { CONTRACT_ESIGN_ERRORS } from "@/constants/contract-esign";
import { CONTRACT_ACTION_LABELS as L } from "@/constants/labels-contract-actions";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { toLocalIsoDate } from "@/lib/format/date";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { contractTermsNeedApproval } from "../../sales-contract-esign-rules";
import { contractErrorMessage } from "../../sales-contract-mutations";
import { sendBlockers, sendBlockersText } from "../../sales-contract-rules";
import { ContractActionDialogs } from "./ContractActionDialogs";
import { ContractDownloads } from "./ContractDownloads";

import type { ContractAction } from "../../sales-contract-rules";
import type { SalesContract } from "../../sales-contract-schemas";
import type { SalesOwnerAccessState } from "@/lib/references/sales-owner-queries";

export type ContractDialog = "send" | "sign" | "cancel" | null;

/**
 * Nút hợp đồng theo trạng thái (`allowedContractActions`) + tải PDF / bản đã gửi / bản đã ký.
 * `reviewFirst` (bo-19, hợp đồng vừa lập): "Sửa" là nút chính, rồi "Xem trước PDF", "Gửi hợp đồng" thành nút phụ — vẫn bấm
 * được, vẫn khoá theo lý do của #304 (`sendBlockers`).
 */
export function ContractActions({
  contract,
  actions,
  onEdit,
  onSigned,
  dialog,
  setDialog,
  papers = { appendix: false, liquidation: false },
  reviewFirst = false,
  onPreviewed,
  owner,
  amendmentBlocked = null,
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
  /** Hợp đồng vừa lập, chưa xem lại: mời xem lại trước, "Gửi hợp đồng" lùi thành nút phụ (bo-19). */
  reviewFirst?: boolean;
  /** Đã mở bản xem trước PDF. */
  onPreviewed?: () => void;
  /** BR-S12: người phụ trách của khách — tắt Sửa / Gửi / Huỷ khi người xem không được làm. */
  owner?: Pick<SalesOwnerAccessState, "blockedReason" | "ownerName" | "refresh">;
  /** Flow audit 2026-12-03 §6.4: báo giá bổ sung đang mở / hợp đồng lệch đơn đã sửa — tắt Gửi và Ghi nhận đã ký. */
  amendmentBlocked?: string | null;
}) {
  amendmentBlocked = amendmentBlocked ?? (contract.mergeAskPending ? F.mergePending() : null);
  const ownerBlocked = owner?.blockedReason ?? null;
  const ownerTitle = ownerBlocked ?? undefined;
  const onError = (error: unknown) => {
    toast.error(contractErrorMessage(error, owner?.ownerName));
    if (isSalesOwnerError(error)) owner?.refresh();
  };
  // R7 (S06-3): thiếu cửa sổ giao thì khoá nút và nói thiếu gì ngay dưới nút, không để lỗi hiện sau khi xác nhận.
  const blocked =
    amendmentBlocked ??
    (contractTermsNeedApproval(contract)
      ? CONTRACT_ESIGN_ERRORS.CONTRACT_TERMS_REVIEW_REQUIRED
      : sendBlockersText(sendBlockers(contract, toLocalIsoDate(new Date().toISOString()))));
  const sendButton = actions.includes("send") && (
    <Button
      size="sm"
      variant={reviewFirst ? "outline" : "default"}
      disabled={!!blocked || !!ownerBlocked}
      title={ownerTitle ?? blocked ?? undefined}
      aria-describedby={
        ownerBlocked ? "contract-owner-blocked" : blocked ? "contract-send-blocked" : undefined
      }
      onClick={() => setDialog("send")}
    >
      <Send className="size-3.5" /> {L.send}
    </Button>
  );

  return (
    // Lý do chưa gửi được nằm ở dải thông báo của khối (`ContractNotice`, GIAO-DIEN §3.2), không dưới nút.
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        {!reviewFirst && sendButton}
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
            variant={reviewFirst ? "default" : "outline"}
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
          onPreviewed={onPreviewed}
        />
        {reviewFirst && sendButton}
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
      />
    </div>
  );
}
