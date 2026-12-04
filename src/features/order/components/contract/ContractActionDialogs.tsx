"use client";

import { useState } from "react";

import {
  CONTRACT_ACTION_LABELS as L,
  CONTRACT_CANCEL_REASON_MAX,
} from "@/constants/labels-contract-actions";

import { formatMoney } from "@/lib/format/money";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";

import { contractBatchPlanMismatch } from "../../sales-contract-batch-plan";
import {
  contractErrorMessage,
  useCancelSalesContract,
  useSendSalesContract,
} from "../../sales-contract-mutations";
import { creditWarningText } from "../../sales-contract-rules";
import { BatchPlanSendNotice } from "./BatchPlanNotice";
import { ContractSendError } from "./ContractSendError";
import { SignContractDialog } from "./SignContractDialog";

import type { SalesContract } from "../../sales-contract-schemas";
import type { ContractDialog } from "./ContractActions";
import type { SalesOwnerAccessState } from "@/lib/references/sales-owner-queries";

export function ContractActionDialogs({
  contract,
  dialog,
  setDialog,
  onSigned,
  owner,
}: {
  contract: SalesContract;
  dialog: ContractDialog;
  setDialog: (dialog: ContractDialog) => void;
  onSigned: () => void;
  owner?: Pick<SalesOwnerAccessState, "blockedReason" | "ownerName" | "refresh">;
}) {
  const send = useSendSalesContract();
  const cancel = useCancelSalesContract();
  const [sendError, setSendError] = useState<unknown>(null);
  const close = () => {
    setSendError(null);
    setDialog(null);
  };
  const onError = (error: unknown) => {
    toast.error(contractErrorMessage(error, owner?.ownerName));
    if (isSalesOwnerError(error)) owner?.refresh();
  };
  const money = (amount: number) => formatMoney(amount, contract.totals.currency);
  const warning = contract.creditWarning;
  const batchPlan = contractBatchPlanMismatch(contract);
  return (
    <>
      <ConfirmDialog
        open={dialog === "send"}
        onOpenChange={(next) => !next && close()}
        title={warning ? L.reviewTitle : L.sendTitle}
        description={
          warning ? L.reviewDescription(creditWarningText(warning, money)) : L.sendDescription
        }
        confirmLabel={warning ? L.reviewConfirm : L.send}
        variant="default"
        loading={send.isPending}
        closeOnConfirm={false}
        error={
          sendError ? (
            <ContractSendError
              orderId={contract.orderId}
              error={sendError}
              ownerName={owner?.ownerName}
            />
          ) : undefined
        }
        onConfirm={() =>
          send.mutate(
            { orderId: contract.orderId, version: contract.version },
            {
              onSuccess: (sent) => {
                close();
                // 15 BR-11 (BE PR #486): 200 nhưng KHÔNG gửi — vẫn DRAFT, creditReview PENDING chờ Kế toán.
                if (sent.creditReview === "PENDING") toast.warning(L.waitingReview);
                else toast.success(L.sent);
              },
              // Giữ hộp thoại mở, hiện lỗi kèm fieldErrors ngay trong đó (dialog modal che phần còn lại).
              onError: (error) => {
                setSendError(error);
                if (isSalesOwnerError(error)) owner?.refresh();
              },
            },
          )
        }
      >
        {/* E-BO5: the quote planned another number of batches — said here, never blocking the send. */}
        {batchPlan && <BatchPlanSendNotice mismatch={batchPlan} />}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "cancel"}
        onOpenChange={(next) => !next && close()}
        title={L.cancelTitle}
        description={L.cancelDescription}
        confirmLabel={L.cancel}
        requireReason
        reasonLabel={L.cancelReason}
        reasonMaxLength={CONTRACT_CANCEL_REASON_MAX}
        loading={cancel.isPending}
        closeOnConfirm={false}
        onConfirm={(reason) =>
          cancel.mutate(
            { orderId: contract.orderId, version: contract.version, reason: reason ?? "" },
            { onSuccess: close, onError },
          )
        }
      />
      <SignContractDialog
        contract={contract}
        open={dialog === "sign"}
        onOpenChange={(next) => !next && close()}
        onSigned={onSigned}
      />
    </>
  );
}
