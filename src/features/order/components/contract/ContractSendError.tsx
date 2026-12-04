"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { ApiError } from "@/lib/api/error";

import { contractErrorMessage } from "../../sales-contract-mutations";
import { contractFieldLabel } from "../../sales-contract-rules";
import {
  ContractMergeBlock,
  contractMergeNumber,
  isContractMergeError,
} from "./ContractMergeBlock";

/**
 * Lỗi gửi hợp đồng TRONG hộp thoại: câu của BE + từng `fieldErrors[]` (vd cửa sổ giao ở quá khứ —
 * `deliverySchedule[0].windowStart`) theo tên đợt, để Sale biết sửa ô nào (WF-02 audit, mục 8).
 */
export function ContractSendError({
  error,
  ownerName,
  orderId,
}: {
  error: unknown;
  orderId?: string;
  ownerName?: string | null;
}) {
  const fields = error instanceof ApiError ? (error.fieldErrorList ?? []) : [];
  // Refused for something the contract does not show beforehand (customer not active, no credit now): say why and who
  // unblocks, in the dialog (R7) — not the bare BE sentence.
  const refusal =
    error instanceof ApiError && error.code in ORDER_CONTRACT_LABELS.sendRefused
      ? ORDER_CONTRACT_LABELS.sendRefused[
          error.code as keyof typeof ORDER_CONTRACT_LABELS.sendRefused
        ]
      : null;
  if (isContractMergeError(error) && orderId)
    return <ContractMergeBlock orderId={orderId} quoteNumber={contractMergeNumber(error)} />;
  if (refusal) return <p>{refusal}</p>;
  return (
    <div className="space-y-1">
      <p>{contractErrorMessage(error, ownerName)}</p>
      {fields.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5">
          {fields.map((entry, index) => (
            <li key={`${entry.field}-${index}`}>
              <span className="font-medium">{contractFieldLabel(entry.field)}:</span>{" "}
              {entry.message}
            </li>
          ))}
        </ul>
      )}
      {fields.length > 0 && <p>{ORDER_CONTRACT_LABELS.sendRefusedFields}</p>}
    </div>
  );
}
