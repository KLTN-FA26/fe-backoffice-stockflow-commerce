"use client";

import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileDown,
  FileUp,
  Pencil,
  Send,
  Signature,
  Undo2,
  XCircle,
} from "lucide-react";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { CONTRACT_ACTION_LABELS as L } from "@/constants/labels-contract-actions";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { ActionTrigger } from "@/components/shared/ObjectActions";

import { contractEsignBlocker } from "../../sales-contract-esign-rules";

import { SEND_READINESS_ID } from "./ContractSendReadinessPanel";

import type { LucideIcon } from "lucide-react";
import type { ContractEsignAction } from "../../sales-contract-esign-api";
import type { ContractHeaderAction } from "./contract-main-action";
import type { ContractFile } from "./useContractFiles";

const R = CONTRACT_DRAFTING_LABELS.readiness;

const ESIGN_ICONS: Record<ContractEsignAction, LucideIcon> = {
  review: Send,
  approve: CheckCircle2,
  reject: XCircle,
  withdraw: Undo2,
  extend: CalendarClock,
  companySign: Signature,
  upload: FileUp,
};

export interface ContractActionContext {
  files: readonly ContractFile[];
  /** A paper is being drawn: the others wait for it. */
  filesBusy: boolean;
  /** BR-S12: lý do người xem không được làm (khách của Sale khác) — tắt Gửi / Sửa / Huỷ và việc của Sale trên điều khoản. */
  ownerBlocked: string | null;
  /** Báo giá bổ sung đang mở / hợp đồng lệch đơn đã sửa (flow audit 2026-12-03 §6.4) — tắt Gửi duyệt điều khoản. */
  amendmentBlocked: string | null;
  /** Lý do tắt Ghi nhận đã ký: như trên, hoặc khách chưa trả lời câu hỏi gộp đơn. */
  signBlocked: string | null;
  /** Số mục còn thiếu theo BE; null = không khoá nút Gửi. */
  sendBlockedCount: number | null;
  onEdit: () => void;
  openDialog: (dialog: "send" | "sign" | "cancel") => void;
  openEsign: (action: ContractEsignAction) => void;
}

/**
 * One action of the contract's header. The same trigger stands in front or in the arrow's list (`ActionTrigger` changes
 * its look), so which one leads is `mainContractAction`'s to say. Only the BE's own answer (`send-readiness`) locks "Gửi
 * hợp đồng", with how many things are missing; what the FE reckons never does.
 */
export function contractActionTrigger(action: ContractHeaderAction, ctx: ContractActionContext) {
  const ownerTitle = ctx.ownerBlocked ?? undefined;
  switch (action) {
    case "send": {
      const count = ctx.sendBlockedCount;
      const missing = count != null ? R.sendBlockedTitle(count) : null;
      return (
        <ActionTrigger
          key={action}
          icon={Send}
          label={count != null ? `${L.send} (${R.sendBlocked(count)})` : L.send}
          disabled={!!missing || !!ctx.ownerBlocked}
          title={ownerTitle ?? missing ?? undefined}
          describedBy={
            ctx.ownerBlocked ? "contract-owner-blocked" : missing ? SEND_READINESS_ID : undefined
          }
          onClick={() => ctx.openDialog("send")}
        />
      );
    }
    case "edit":
      return (
        <ActionTrigger
          key={action}
          icon={Pencil}
          label={L.edit}
          disabled={!!ctx.ownerBlocked}
          title={ownerTitle}
          onClick={ctx.onEdit}
        />
      );
    case "sign":
      return (
        <ActionTrigger
          key={action}
          icon={Signature}
          label={L.sign}
          disabled={!!ctx.signBlocked}
          title={ctx.signBlocked ?? undefined}
          describedBy={ctx.signBlocked ? "contract-send-blocked" : undefined}
          onClick={() => ctx.openDialog("sign")}
        />
      );
    case "cancel":
      return (
        <ActionTrigger
          key={action}
          icon={Ban}
          label={L.cancel}
          danger
          disabled={!!ctx.ownerBlocked}
          title={ownerTitle}
          onClick={() => ctx.openDialog("cancel")}
        />
      );
    case "review":
    case "approve":
    case "reject":
    case "withdraw":
    case "extend":
    case "companySign":
    case "upload": {
      const blocker = contractEsignBlocker(action, ctx.ownerBlocked, ctx.amendmentBlocked);
      return (
        <ActionTrigger
          key={action}
          icon={ESIGN_ICONS[action]}
          label={CONTRACT_ESIGN_LABELS[action]}
          danger={action === "reject"}
          disabled={!!blocker}
          title={blocker ?? undefined}
          describedBy={
            blocker
              ? blocker === ctx.ownerBlocked
                ? "contract-owner-blocked"
                : "contract-send-blocked"
              : undefined
          }
          onClick={() => ctx.openEsign(action)}
        />
      );
    }
    default: {
      const file = ctx.files.find((one) => one.key === action);
      return (
        file && (
          <ActionTrigger
            key={action}
            icon={action === "preview" ? Eye : FileDown}
            label={file.label}
            loading={file.busy}
            disabled={ctx.filesBusy}
            onClick={file.run}
          />
        )
      );
    }
  }
}
