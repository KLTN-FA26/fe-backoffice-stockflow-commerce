/**
 * Mutations trả hàng + invalidation map (docs 17 §4.10, 15 §4.5, 03 §4.2). Yêu cầu trả hàng đổi trạng thái đơn
 * (`Return Requested` → `Returned` → `Refunded`), duyệt hoàn tiền sinh số phải hoàn và cấn trừ đợt còn nợ, phiếu nhập
 * hàng hoàn đưa thùng về tồn cách ly → làm mới qua root dùng chung (không import chéo feature).
 */

import { RETURN_LABELS, RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";
import { usePermissionChecker } from "@/lib/auth";
import { toast } from "@/components/shared/Toast";

import {
  addCustody,
  approveReturn,
  approveSettlement,
  attachReturnEvidence,
  cancelReturn,
  closeWithoutRefund,
  markGoodsComplete,
  openReturnForCustomer,
  proposeRefund,
  recordCustodyChoice,
  rejectReturn,
  rejectSettlement,
} from "./api";
import { chooseForCustodyNote, endCustodyNote, endCustomerCustody } from "./custody-api";
import { RETURN_STALE_CODES } from "./errors";
import {
  approvedSettlementAction,
  confirmedReturnReceiptAction,
  returnReceiptConfirmedToastId,
} from "./next-step";
import { custodyNoteKeys, customerCustodyKeys, returnKeys, returnReceiptKeys } from "./queries";
import {
  cancelReturnReceipt,
  confirmReturnReceipt,
  createReturnReceipt,
  quarantineReturnCarton,
  recordLooseLine,
  removeLooseLine,
  removeReturnCarton,
  scanReturnCarton,
} from "./receipt-api";

const S = RETURN_LABELS.success;
const R = RETURN_RECEIPT_LABELS.success;

/** Yêu cầu trả hàng + trạng thái đơn. */
const RETURN_INVALIDATION = [returnKeys.all, QUERY_ROOTS.orders] as const;
/** Duyệt / trả lại hoàn tiền: thêm số phải hoàn và các đợt bị cấn trừ. */
const SETTLEMENT_INVALIDATION = [
  ...RETURN_INVALIDATION,
  QUERY_ROOTS.paymentRefunds,
  QUERY_ROOTS.paymentInstallments,
] as const;
/** Phiếu nhập hàng hoàn: phiếu, yêu cầu (RECEIVED), đơn (Returned) và tồn cách ly. */
const RECEIPT_INVALIDATION = [
  returnReceiptKeys.all,
  ...RETURN_INVALIDATION,
  QUERY_ROOTS.inventoryStock,
] as const;

function returnMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  successMessage: string | undefined,
  invalidate: readonly (readonly string[])[],
) {
  return withStaleRefetch(
    createMutation<TInput, TResult>(fn, { invalidate, successMessage, showErrorToast: false }),
    invalidate,
    RETURN_STALE_CODES,
  );
}

export const useApproveReturn = returnMutation(approveReturn, S.approved, RETURN_INVALIDATION);
export const useRejectReturn = returnMutation(rejectReturn, S.rejected, RETURN_INVALIDATION);
export const useCancelReturn = returnMutation(cancelReturn, S.cancelled, RETURN_INVALIDATION);
export const useOpenReturnForCustomer = returnMutation(
  openReturnForCustomer,
  S.opened,
  RETURN_INVALIDATION,
);
export const useProposeRefund = returnMutation(proposeRefund, S.proposed, RETURN_INVALIDATION);
const useApproveSettlementBase = returnMutation(
  approveSettlement,
  undefined,
  SETTLEMENT_INVALIDATION,
);
/** Duyệt hoàn tiền; còn tiền phải chuyển trả thì toast mở thẳng màn hoàn tiền của đơn (`approvedSettlementAction`). */
export function useApproveSettlement(options?: Parameters<typeof useApproveSettlementBase>[0]) {
  const can = usePermissionChecker();
  return useApproveSettlementBase({
    ...options,
    onSuccess: (ret, ...rest) => {
      toast.success(S.settlementApproved, undefined, {
        action: approvedSettlementAction(ret, can),
      });
      options?.onSuccess?.(ret, ...rest);
    },
  });
}
export const useRejectSettlement = returnMutation(
  rejectSettlement,
  S.settlementRejected,
  RETURN_INVALIDATION,
);
/** WF-05 TH-3: AWAITING_RETURN → RECEIVED theo số đã về — đơn đổi trạng thái theo. */
export const useMarkGoodsComplete = returnMutation(
  markGoodsComplete,
  S.goodsComplete,
  RETURN_INVALIDATION,
);
/** WF-05 TH-4: RECEIVED → RESOLVED không hoàn tiền — không đụng số phải hoàn / các đợt. */
export const useCloseWithoutRefund = returnMutation(
  closeWithoutRefund,
  S.closedWithoutRefund,
  RETURN_INVALIDATION,
);
/** Ảnh bằng chứng chỉ thuộc yêu cầu. */
export const useAttachReturnEvidence = returnMutation(attachReturnEvidence, S.evidenceAdded, [
  returnKeys.all,
]);
/**
 * Lựa chọn của khách cho hàng giữ hộ (WF-05 Q-4): ghi trên yêu cầu và chuyển xuống các thùng đang giữ hộ — làm mới cả
 * danh sách thùng giữ hộ.
 */
export const useRecordCustodyChoice = returnMutation(recordCustodyChoice, S.custodyChoiceRecorded, [
  returnKeys.all,
  customerCustodyKeys.all,
]);
/** Quản lý kho đã giao trả / huỷ hộ một thùng giữ hộ — thùng ngoài sổ, không đổi tồn. */
export const useEndCustomerCustody = returnMutation(endCustomerCustody, S.custodyEnded, [
  customerCustodyKeys.all,
  // Audit r3 RAD-3: chi tiết yêu cầu liệt kê thùng giữ hộ (`custodyCartons`) — làm mới cả nó
  returnKeys.all,
]);
/** Audit r3 RAD-3: Sale ghi lựa chọn của khách cho hàng trên một biên nhận giữ hộ. */
export const useChooseForCustodyNote = returnMutation(
  chooseForCustodyNote,
  S.custodyChoiceRecorded,
  [returnKeys.all, custodyNoteKeys.all],
);
/** Audit r3 RAD-3: Quản lý kho ghi hàng trên biên nhận đã rời kho — không bút toán kho (hàng chưa từng nhập). */
export const useEndCustodyNote = returnMutation(endCustodyNote, S.custodyNoteEnded, [
  returnKeys.all,
  custodyNoteKeys.all,
]);
/** Biên nhận giữ hộ (WF-05 Q-11): chỉ ghi trên yêu cầu — không tồn kho, không tiền. */
export const useAddCustody = returnMutation(addCustody, S.custodyAdded, [returnKeys.all]);

export const useCreateReturnReceipt = returnMutation(
  createReturnReceipt,
  R.created,
  RECEIPT_INVALIDATION,
);
/** Quét thùng: không toast (thao tác lặp trên máy quét) — màn hiện phản hồi ngay ở ô quét. */
export const useScanReturnCarton = returnMutation(scanReturnCarton, undefined, [
  returnReceiptKeys.all,
]);
export const useRemoveReturnCarton = returnMutation(removeReturnCarton, R.removed, [
  returnReceiptKeys.all,
]);
/** Đổi nơi nhập thùng: khu xuất (chờ giao lại) hay khu cách ly (WF-05, 03/12/2026). */
export const useQuarantineReturnCarton = returnMutation(
  quarantineReturnCarton,
  R.destinationChanged,
  [returnReceiptKeys.all],
);
/** Hàng lẻ chỉ ghi trên phiếu (không nhập tồn) — yêu cầu trả hàng đổi lúc xác nhận phiếu. */
export const useRecordLooseLine = returnMutation(recordLooseLine, R.looseRecorded, [
  returnReceiptKeys.all,
]);
export const useRemoveLooseLine = returnMutation(removeLooseLine, R.looseRemoved, [
  returnReceiptKeys.all,
]);
const useConfirmReturnReceiptBase = returnMutation(
  confirmReturnReceipt,
  undefined,
  RECEIPT_INVALIDATION,
);

/**
 * Xác nhận phiếu nhập hàng hoàn. Toast có nút sang bước sau theo docs 17 (`confirmedReturnReceiptAction`): "Trả hàng →"
 * cho phiếu của yêu cầu trả hàng, "Ca giao thất bại →" cho phiếu của lô hãng hoàn về.
 */
export function useConfirmReturnReceipt(
  options?: Parameters<typeof useConfirmReturnReceiptBase>[0],
) {
  const can = usePermissionChecker();
  return useConfirmReturnReceiptBase({
    ...options,
    onSuccess: (receipt, ...rest) => {
      toast.success(R.confirmed, undefined, {
        id: returnReceiptConfirmedToastId(receipt.id),
        action: confirmedReturnReceiptAction(receipt, can),
      });
      options?.onSuccess?.(receipt, ...rest);
    },
  });
}
export const useCancelReturnReceipt = returnMutation(
  cancelReturnReceipt,
  R.cancelled,
  RECEIPT_INVALIDATION,
);
