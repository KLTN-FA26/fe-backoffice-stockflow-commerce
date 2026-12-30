"use client";

import { useState } from "react";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { CONTRACT_ACTION_LABELS as L } from "@/constants/labels-contract-actions";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { isSalesOwnerError } from "@/lib/references/sales-owner-access";

import { ObjectActions } from "@/components/shared/ObjectActions";
import { toast } from "@/components/shared/Toast";

import { contractEsignActions } from "../../sales-contract-esign-rules";
import { contractErrorMessage } from "../../sales-contract-mutations";

import { contractActionTrigger } from "./contract-action-triggers";
import { mainContractAction } from "./contract-main-action";
import { ContractActionDialogs } from "./ContractActionDialogs";
import { ContractEsignDialog } from "./ContractEsignDialog";
import { useContractFiles } from "./useContractFiles";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { SalesOwnerAccessState } from "@/lib/references/sales-owner-queries";
import type { ContractEsignAction } from "../../sales-contract-esign-api";
import type { ContractAction } from "../../sales-contract-rules";
import type { SalesContract } from "../../sales-contract-schemas";
import type { ContractHeaderAction } from "./contract-main-action";
import type { ContractFieldError } from "./useContractEditor";

export type ContractDialog = "send" | "sign" | "cancel" | null;

/** The arrow's list, in this order: the work, the papers, then taking something back (red, last). */
const MENU_ORDER: readonly ContractHeaderAction[] = [
  ...(["approve", "companySign", "review", "send", "sign", "edit", "extend", "upload"] as const),
  ...(["preview", "signingCopy", "document", "signed", "original"] as const),
  ...(["appendix", "liquidation", "withdraw", "reject", "cancel"] as const),
];

/**
 * Every action of a contract in one button and its arrow (backoffice-erp-ui mục 24), whatever its state: by the lifecycle
 * (`allowedContractActions`), the terms review and the e-signing (`contractEsignActions`), and its papers. Which one
 * stands in front: `mainContractAction`. Why it cannot be sent yet is the section's strip to say, not a line under here.
 */
export function ContractActions({
  contract,
  can,
  actions,
  quiet = false,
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
  can: (code: PermissionCode) => boolean;
  actions: readonly ContractAction[];
  /** Outlined: the filled button of the page is somewhere else. */
  quiet?: boolean;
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
  const [esignDialog, setEsignDialog] = useState<ContractEsignAction | null>(null);
  // The BE has no such endpoint for this contract or this viewer: the action goes, the contract stays as it is
  const [unavailable, setUnavailable] = useState<readonly ContractEsignAction[]>([]);
  const esign = contractEsignActions(contract, can).filter(
    (action) => !unavailable.includes(action),
  );
  const papersOf = useContractFiles({
    contract,
    canPreview: actions.includes("preview"),
    forSigning: esign.includes("companySign"),
    papers,
    onError: (error) => {
      toast.error(contractErrorMessage(error, owner?.ownerName));
      if (isSalesOwnerError(error)) owner?.refresh();
    },
  });
  const offered = MENU_ORDER.filter(
    (action) =>
      (actions as readonly string[]).includes(action) ||
      (esign as readonly string[]).includes(action) ||
      papersOf.files.some((file) => file.key === action),
  );
  const main = mainContractAction(offered, contract);
  const context = {
    files: papersOf.files,
    filesBusy: papersOf.busy,
    ownerBlocked: owner?.blockedReason ?? null,
    amendmentBlocked,
    signBlocked: amendmentBlocked ?? (contract.mergeAskPending ? F.mergePending() : null),
    sendBlockedCount,
    onEdit,
    openDialog: setDialog,
    openEsign: setEsignDialog,
  };
  const others = offered.filter((action) => action !== main?.action);

  return (
    <div className="flex min-w-0 flex-col items-end gap-1">
      <ObjectActions
        split
        quiet={quiet || main?.quiet}
        busy={papersOf.busy}
        menuLabel={L.more}
        hasMenu={others.length > 0}
        primary={main && contractActionTrigger(main.action, context)}
      >
        {others.map((action) => contractActionTrigger(action, context))}
      </ObjectActions>
      {papersOf.errors.map((error) => (
        <p key={error} role="alert" className="text-danger max-w-[28rem] text-right text-xs">
          {error}
        </p>
      ))}
      <ContractActionDialogs
        contract={contract}
        dialog={dialog}
        setDialog={setDialog}
        onSigned={onSigned}
        owner={owner}
        onSendFieldErrors={onSendFieldErrors}
      />
      {esignDialog && (
        <ContractEsignDialog
          key={esignDialog}
          action={esignDialog}
          contract={contract}
          onClose={() => setEsignDialog(null)}
          onUnavailable={() => {
            setUnavailable((gone) => [...gone, esignDialog]);
            setEsignDialog(null);
            toast.warning(CONTRACT_ESIGN_LABELS.unavailable);
          }}
        />
      )}
    </div>
  );
}
