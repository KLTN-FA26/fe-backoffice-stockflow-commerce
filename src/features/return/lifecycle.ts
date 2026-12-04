/**
 * Vòng đời yêu cầu trả hàng và phiếu nhập hàng hoàn — chép BE `ReturnStatus.canTransitionTo` (docs 17 §4.10 không
 * có bảng trạng thái riêng cho RMA; code BE là nguồn đúng) và `GoodsReceiptStatus` của phiếu loại RETURN (03 §4.2).
 * UI-only — Backend phải re-check (quyền `sales-rmas`, `sales-rma-resolutions`, `procurement-goods-receipts`;
 * bốn mắt `RETURN_SELF_APPROVAL`).
 */

import { GOODS_RECEIPT_PERMISSIONS } from "@/constants/permissions";
import {
  RETURN_API_STATUSES,
  RMA_PERMISSIONS,
  RMA_RESOLUTION_PERMISSIONS,
} from "@/constants/returns";

import { receiptCreatableNow } from "./receipt-openable";
import { claimEvidence, hasGoodsBack, totalRefundableUnits } from "./selectors";

import type { ReturnRequest } from "./types";
import type { ReturnApiStatus, ReturnReadStatus } from "@/constants/returns";
import type { PermissionCode } from "@/lib/auth/me-permissions";

export { receiptOpenable, receiptCreatableNow } from "./receipt-openable";

export { returnApprovalWait } from "./approval-wait";

/**
 * BE `ReturnStatus.canTransitionTo`. Phiếu nhập mở trước khi hết hạn / bị rút vẫn đưa hàng về (EXPIRED / CANCELLED →
 * RECEIVED) — đó là việc của kho, không phải nút trên màn RMA. RESOLVED / REJECTED / INSPECTED là cuối.
 */
export const RETURN_TRANSITIONS: Readonly<Record<ReturnReadStatus, readonly ReturnApiStatus[]>> = {
  REQUESTED: ["AWAITING_RETURN", "REJECTED", "CANCELLED"],
  AWAITING_RETURN: ["RECEIVED", "CANCELLED", "EXPIRED"],
  // WF-05 TH-4: không còn đơn vị nào hoàn được → kết thúc không hoàn tiền (BE `closeWithoutRefund`)
  RECEIVED: ["SETTLEMENT_PENDING", "RESOLVED"],
  SETTLEMENT_PENDING: ["RESOLVED", "RECEIVED"],
  EXPIRED: ["RECEIVED"],
  CANCELLED: ["RECEIVED"],
  INSPECTED: [],
  RESOLVED: [],
  REJECTED: [],
  // Trạng thái BE thêm sau: FE không đoán — không thao tác (WF-05 BO-11)
  UNKNOWN: [],
};

export type ReturnAction =
  | "approve"
  | "reject"
  | "cancel"
  | "createReceipt"
  | "goodsComplete"
  | "propose"
  | "closeWithoutRefund"
  | "approveSettlement"
  | "rejectSettlement";

type Can = (code: PermissionCode) => boolean;

/**
 * Phần của yêu cầu mà nút cần: trạng thái, hàng đã về (`receipt`), các dòng (số hoàn được) và hai cờ BE tính sẵn
 * (`receiptOpenable`, `receiptDraftOpen` — WF-05 Q-11, BE-23). `receipt` / `lines` vắng mặt = chưa có hàng về, không đơn
 * vị nào hoàn được; cờ vắng mặt = BE cũ (dùng quy tắc dự phòng).
 */
export type ReturnGateInput = Pick<ReturnRequest, "status"> &
  Partial<
    Pick<
      ReturnRequest,
      | "receipt"
      | "lines"
      | "receiptOpenable"
      | "receiptDraftOpen"
      | "evidence"
      | "channel"
      | "requestedBy"
      | "resolution"
    >
  >;

interface ReturnRule {
  from: readonly ReturnApiStatus[];
  needs: PermissionCode;
  /**
   * Điều kiện thêm trên dữ liệu của yêu cầu (ngoài trạng thái + quyền). `userId` = người đang xem (null = chưa biết — không
   * chặn theo bốn mắt; BE vẫn kiểm).
   */
  when?: (ret: ReturnGateInput, userId: string | null) => boolean;
}

const refundable = (ret: ReturnGateInput) => totalRefundableUnits(ret.lines ?? []);

/**
 * WF-05 BE-23: kho đang đếm một kiện của yêu cầu trên phiếu NHÁP — BE từ chối chốt "Đã nhận đủ", đề xuất, duyệt hoàn tiền
 * và kết thúc không hoàn (`RETURN_RECEIPT_DRAFT_OPEN`), và lập phiếu thứ hai (`RETURN_RECEIPT_ALREADY_OPEN`). Cờ vắng = BE
 * cũ: không chặn (BE vẫn kiểm lại).
 */
const noDraftCounting = (ret: ReturnGateInput) => ret.receiptDraftOpen !== true;

/**
 * Audit r2 L15 — BE `ReturnRequest.approve`: cần ít nhất một ảnh khiếu nại (`RETURN_EVIDENCE_REQUIRED`; `evidence` vắng = BE
 * cũ, không chặn), và yêu cầu Sale mở thay khách không do chính người đó duyệt (`RETURN_SELF_APPROVAL`, bốn mắt).
 */
const approvable = (ret: ReturnGateInput, userId: string | null) =>
  (ret.evidence == null || claimEvidence({ evidence: ret.evidence }).length > 0) &&
  !(userId !== null && ret.channel === "BACK_OFFICE" && ret.requestedBy === userId);

/** Audit r2 L15 — BE `requireSettlementApprover`: người đề xuất hoàn tiền không tự duyệt (`RETURN_SELF_APPROVAL`). */
const notProposer = (ret: ReturnGateInput, userId: string | null) =>
  !(userId !== null && ret.resolution?.proposedBy === userId);

const RULES: Readonly<Record<ReturnAction, ReturnRule>> = {
  approve: { from: ["REQUESTED"], needs: RMA_PERMISSIONS.approve, when: approvable },
  reject: { from: ["REQUESTED"], needs: RMA_PERMISSIONS.approve },
  // Rút trước khi hàng về (BE `POST /returns/{id}/cancellation`). WF-05 TH-3: đã có kiện về thì không rút được nữa
  // (`RETURN_GOODS_PARTLY_RECEIVED`) — Sale chốt bằng "Đã nhận đủ hàng". Audit r2 M-3 (BE-23): kho đang đếm một kiện trên
  // phiếu NHÁP thì cũng chưa rút được (`RETURN_RECEIPT_DRAFT_OPEN`) — rút lúc đó, đơn về DELIVERED trước khi phiếu mở lại yêu
  // cầu
  cancel: {
    from: ["REQUESTED", "AWAITING_RETURN"],
    needs: RMA_PERMISSIONS.update,
    when: (ret) => !hasGoodsBack(ret.receipt) && noDraftCounting(ret),
  },
  // 17 BR-18: hàng của yêu cầu đã duyệt luôn về qua phiếu nhập hàng hoàn. WF-05 Q-11: BE quyết trạng thái nào mở được
  // (`receiptOpenable`); trạng thái lạ (UNKNOWN) không bao giờ mở
  createReceipt: {
    from: RETURN_API_STATUSES,
    needs: GOODS_RECEIPT_PERMISSIONS.create,
    when: receiptCreatableNow,
  },
  // WF-05 TH-3 (BE `POST /returns/{id}/goods-complete`): về thiếu, khách không gửi thêm — chỉ khi đã có ≥ 1 kiện về.
  // BE-23: còn phiếu nháp đang đếm thì chưa chốt được (`RETURN_RECEIPT_DRAFT_OPEN`)
  goodsComplete: {
    from: ["AWAITING_RETURN"],
    needs: RMA_RESOLUTION_PERMISSIONS.propose,
    when: (ret) => hasGoodsBack(ret.receipt) && noDraftCounting(ret),
  },
  // Còn đơn vị hoàn được thì Sale đề xuất — kể cả 0 đồng có lý do không hoàn (WF-05 Q-4, BE-12: mọi dòng 0 + lý do cố
  // định, Kế toán duyệt bằng nút "Duyệt hoàn tiền"). Không còn đơn vị nào thì "Kết thúc không hoàn tiền"
  propose: {
    from: ["RECEIVED"],
    needs: RMA_RESOLUTION_PERMISSIONS.propose,
    when: (ret) => refundable(ret) > 0 && noDraftCounting(ret),
  },
  // WF-05 TH-4 (BE `POST /returns/{id}/closure-without-refund`): không đơn vị nào đã duyệt về dùng được
  closeWithoutRefund: {
    from: ["RECEIVED"],
    needs: RMA_RESOLUTION_PERMISSIONS.propose,
    when: (ret) => refundable(ret) === 0 && noDraftCounting(ret),
  },
  approveSettlement: {
    from: ["SETTLEMENT_PENDING"],
    needs: RMA_RESOLUTION_PERMISSIONS.approve,
    when: (ret, userId) => noDraftCounting(ret) && notProposer(ret, userId),
  },
  rejectSettlement: { from: ["SETTLEMENT_PENDING"], needs: RMA_RESOLUTION_PERMISSIONS.approve },
};

const ORDER: readonly ReturnAction[] = [
  "approve",
  "reject",
  "createReceipt",
  "goodsComplete",
  "propose",
  "closeWithoutRefund",
  "approveSettlement",
  "rejectSettlement",
  "cancel",
];

export function allowedReturnActions(
  ret: ReturnGateInput,
  can: Can,
  userId: string | null = null,
): ReturnAction[] {
  return ORDER.filter((action) => {
    const rule = RULES[action];
    return (
      (rule.from as readonly string[]).includes(ret.status) &&
      can(rule.needs) &&
      (rule.when?.(ret, userId) ?? true)
    );
  });
}

export {
  canAddReturnEvidence,
  canAddCustody,
  canRecordCustodyChoice,
  canChooseForCustodyNote,
  canEndCustodyNote,
  isReturnOpen,
} from "./custody-lifecycle";
export {
  RETURN_RECEIPT_TRANSITIONS,
  returnReceiptVoucherReady,
  allowedReturnReceiptActions,
  cartonOpened,
  needsManagerConfirmation,
  returnReceiptConfirmBlock,
} from "./receipt-lifecycle";
export type { ReturnReceiptAction, ReturnReceiptConfirmBlock } from "./receipt-lifecycle";
