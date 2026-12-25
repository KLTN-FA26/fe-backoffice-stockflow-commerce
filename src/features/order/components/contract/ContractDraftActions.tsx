"use client";

import { useState } from "react";
import { FileDown, Pencil, Send, XCircle } from "lucide-react";

import { CONTRACT_ACTION_LABELS as L } from "@/constants/labels-contract-actions";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { openContractPreview } from "./contract-preview";
import { SEND_READINESS_ID } from "./ContractSendReadinessPanel";

import type { ContractAction } from "../../sales-contract-rules";
import type { SalesContract } from "../../sales-contract-schemas";

const R = CONTRACT_DRAFTING_LABELS.readiness;

/**
 * Hợp đồng nháp đang soạn: một nút chính "Gửi hợp đồng", các việc khác trong nút mũi tên (backoffice-erp-ui mục 24, như
 * trang báo giá). CHỈ câu trả lời của BE (`send-readiness`, `sendBlockedCount`) khoá nút Gửi, kèm "còn N mục"; đang tải /
 * lỗi thì vẫn bấm được — BE kiểm lần cuối lúc gửi. Nhắc do FE tự tính không khoá nút.
 */
export function ContractDraftActions({
  contract,
  actions,
  ownerBlocked,
  sendBlockedCount,
  onEdit,
  onSend,
  onCancel,
  onError,
}: {
  contract: SalesContract;
  actions: readonly ContractAction[];
  /** BR-S12: lý do người xem không được làm (khách của Sale khác) — tắt Gửi / Sửa / Huỷ. */
  ownerBlocked: string | null;
  /** Số mục còn thiếu theo BE; null = không khoá. */
  sendBlockedCount: number | null;
  onEdit: () => void;
  onSend: () => void;
  onCancel: () => void;
  onError: (error: unknown) => void;
}) {
  const ownerTitle = ownerBlocked ?? undefined;
  const missing = sendBlockedCount != null ? R.sendBlockedTitle(sendBlockedCount) : null;
  return (
    <ObjectActions
      split
      menuLabel={L.more}
      hasMenu={actions.some((action) => action !== "send")}
      primary={
        <ActionTrigger
          icon={Send}
          label={
            sendBlockedCount != null ? `${L.send} (${R.sendBlocked(sendBlockedCount)})` : L.send
          }
          disabled={!!missing || !!ownerBlocked}
          title={ownerTitle ?? missing ?? undefined}
          describedBy={
            ownerBlocked ? "contract-owner-blocked" : missing ? SEND_READINESS_ID : undefined
          }
          onClick={onSend}
        />
      }
    >
      {actions.includes("edit") && (
        <ActionTrigger
          icon={Pencil}
          label={L.edit}
          disabled={!!ownerBlocked}
          title={ownerTitle}
          onClick={onEdit}
        />
      )}
      {actions.includes("preview") && <PreviewAction contract={contract} onError={onError} />}
      {actions.includes("cancel") && (
        <ActionTrigger
          icon={XCircle}
          label={L.cancel}
          danger
          disabled={!!ownerBlocked}
          title={ownerTitle}
          onClick={onCancel}
        />
      )}
    </ObjectActions>
  );
}

function PreviewAction({
  contract,
  onError,
}: {
  contract: SalesContract;
  onError: (error: unknown) => void;
}) {
  const [loading, setLoading] = useState(false);
  const open = async () => {
    setLoading(true);
    try {
      await openContractPreview(contract);
    } catch (error) {
      onError(error);
    } finally {
      setLoading(false);
    }
  };
  return (
    <ActionTrigger
      icon={FileDown}
      label={CONTRACT_DRAFTING_LABELS.preview}
      loading={loading}
      onClick={() => void open()}
    />
  );
}
