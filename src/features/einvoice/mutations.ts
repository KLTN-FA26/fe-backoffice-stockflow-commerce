/**
 * Mutations hoá đơn điện tử + invalidation map (docs 21). Hoá đơn không đổi thanh toán / trạng thái
 * đơn (BR-11) nhưng hoàn tất đơn chờ mọi lần giao có hoá đơn đã phát hành (BE `OrderSettlementService`,
 * WF-05 plan §4) → làm mới cả root `orders`.
 */

import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";
import { usePermissionChecker } from "@/lib/auth";
import { toast } from "@/components/shared/Toast";

import {
  adjustEInvoice,
  attachAgreement,
  checkSignature,
  drawUpEInvoice,
  issueEInvoice,
  reconcileEInvoice,
  recordErrorNotice,
  recordExternalReduction,
  recordPortalResult,
  reduceFailedDelivery,
  refreshBuyer,
  reopenEInvoice,
  replaceEInvoice,
  resendEInvoiceEmail,
  resubmitEInvoice,
  reviseDraft,
  sendErrorNotice,
  voidDraft,
  withdrawEInvoice,
} from "./api";
import { EINVOICE_STALE_CODES } from "./errors";
import { eInvoiceIssuedToastId, issuedEInvoiceAction } from "./next-step";
import { einvoiceKeys, einvoiceSettingsKeys } from "./queries";
import {
  activateProvider,
  changeAutoIssue,
  selectSeries,
  storeProviderAccount,
} from "./settings-api";

const INVOICE_INVALIDATION = [einvoiceKeys.all, QUERY_ROOTS.orders] as const;

function einvoiceMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  successMessage: string | undefined,
  invalidate: readonly (readonly string[])[] = INVOICE_INVALIDATION,
) {
  return withStaleRefetch(
    createMutation<TInput, TResult>(fn, { invalidate, successMessage, showErrorToast: false }),
    invalidate,
    EINVOICE_STALE_CODES,
  );
}

export const useDrawUpEInvoice = einvoiceMutation(drawUpEInvoice, "Đã lập hoá đơn nháp.");
export const useReviseDraft = einvoiceMutation(reviseDraft, "Đã lưu hoá đơn nháp.");
export const useRefreshBuyer = einvoiceMutation(refreshBuyer, "Đã làm mới thông tin bên mua.");
export const useVoidDraft = einvoiceMutation(voidDraft, "Đã huỷ hoá đơn nháp.");
const useIssueEInvoiceBase = einvoiceMutation(issueEInvoice, undefined);
const useReconcileEInvoiceBase = einvoiceMutation(reconcileEInvoice, undefined);

const ISSUE_SENT = "Đã gửi phát hành. Đang chờ kết quả từ nhà cung cấp.";
const ISSUED = "Đã phát hành hoá đơn.";
const RECONCILED = "Đã kiểm tra lại kết quả.";

/**
 * Phát hành. Hoá đơn đã `ISSUED` → toast có nút "Lịch thu của khách →" (`issuedEInvoiceAction`); còn đang chờ nhà cung cấp
 * thì toast thường như trước (chưa phải lúc sang thu tiền).
 */
export function useIssueEInvoice(options?: Parameters<typeof useIssueEInvoiceBase>[0]) {
  const can = usePermissionChecker();
  return useIssueEInvoiceBase({
    ...options,
    onSuccess: (invoice, ...rest) => {
      toast.success(invoice.status === "ISSUED" ? ISSUED : ISSUE_SENT, undefined, {
        id: eInvoiceIssuedToastId(invoice.id),
        action: issuedEInvoiceAction(invoice, can),
      });
      options?.onSuccess?.(invoice, ...rest);
    },
  });
}

/** Tra lại kết quả: nhà cung cấp trả `ISSUED` thì cùng nút "Lịch thu của khách →" như lúc phát hành. */
export function useReconcileEInvoice(options?: Parameters<typeof useReconcileEInvoiceBase>[0]) {
  const can = usePermissionChecker();
  return useReconcileEInvoiceBase({
    ...options,
    onSuccess: (invoice, ...rest) => {
      toast.success(RECONCILED, undefined, {
        id: eInvoiceIssuedToastId(invoice.id),
        action: issuedEInvoiceAction(invoice, can),
      });
      options?.onSuccess?.(invoice, ...rest);
    },
  });
}
export const useReopenEInvoice = einvoiceMutation(reopenEInvoice, "Đã mở lại thành nháp.");
export const useResubmitEInvoice = einvoiceMutation(
  resubmitEInvoice,
  "Đã gửi lại như giao dịch mới.",
);
export const useWithdrawEInvoice = einvoiceMutation(
  withdrawEInvoice,
  "Đã rút hoá đơn khỏi nhà cung cấp. Mở lại thành nháp để phát hành lại.",
);
export const useAdjustEInvoice = einvoiceMutation(adjustEInvoice, "Đã lập nháp điều chỉnh.");
export const useReplaceEInvoice = einvoiceMutation(replaceEInvoice, "Đã lập nháp thay thế.");
export const useAttachAgreement = einvoiceMutation(attachAgreement, "Đã gắn văn bản thoả thuận.");
export const useRecordErrorNotice = einvoiceMutation(
  recordErrorNotice,
  "Đã lập thông báo sai sót.",
);
export const useSendErrorNotice = einvoiceMutation(sendErrorNotice, "Đã gửi thông báo sai sót.");
// WF-05 Q-8 (F-13), BE-11 (F-15)
export const useRecordPortalResult = einvoiceMutation(
  recordPortalResult,
  "Đã ghi kết quả từ cổng nhà cung cấp.",
);
export const useRecordExternalReduction = einvoiceMutation(
  recordExternalReduction,
  "Đã ghi hoá đơn giảm làm trên cổng nhà cung cấp.",
);
export const useReduceFailedDelivery = einvoiceMutation(
  reduceFailedDelivery,
  "Đã lập bản giảm do giao thất bại.",
);
/**
 * Gửi lại hoá đơn qua e-mail (audit r2 einvoice M-1): không đổi hoá đơn nên không làm mới dữ liệu nào; BE nhận ngay, thư
 * đi sau và được gửi lại như thư đầu nếu lỗi.
 */
export const useResendEInvoiceEmail = einvoiceMutation(
  resendEInvoiceEmail,
  "Đã yêu cầu gửi lại hoá đơn qua e-mail.",
  [],
);
/** Kiểm chữ ký một tệp XML (BO-09) — không ghi gì nên không làm mới dữ liệu nào. */
export const useCheckSignature = einvoiceMutation(checkSignature, "Đã kiểm chữ ký số.", []);

const SETTINGS_INVALIDATION = [einvoiceSettingsKeys.all] as const;
export const useChangeAutoIssue = einvoiceMutation(
  changeAutoIssue,
  "Đã lưu cấu hình phát hành.",
  SETTINGS_INVALIDATION,
);
export const useStoreProviderAccount = einvoiceMutation(
  storeProviderAccount,
  "Đã lưu tài khoản nhà cung cấp.",
  SETTINGS_INVALIDATION,
);
export const useSelectSeries = einvoiceMutation(
  selectSeries,
  "Đã lưu ký hiệu hoá đơn.",
  SETTINGS_INVALIDATION,
);
export const useActivateProvider = einvoiceMutation(
  activateProvider,
  "Đã chuyển nhà cung cấp phát hành.",
  SETTINGS_INVALIDATION,
);
