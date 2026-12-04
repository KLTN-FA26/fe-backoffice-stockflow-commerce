import {
  RETURN_OPEN_STATUSES,
  RMA_CUSTODY_PERMISSIONS,
  RMA_PERMISSIONS,
} from "@/constants/returns";

import type { CustodyOutcome, ReturnRequest } from "./types";
import type { ReturnReadStatus } from "@/constants/returns";
import type { PermissionCode } from "@/lib/auth/me-permissions";

type Can = (code: PermissionCode) => boolean;
const CUSTOMER_HELD_OWNERSHIP = "CUSTOMER_HELD";

/**
 * Sale thêm ảnh của khiếu nại khi yêu cầu còn chờ duyệt hoặc chờ hàng về (BE `requireEvidenceAllowed`, stage CLAIM;
 * quyền `sales-rmas:CREATE`). Tách khỏi `allowedReturnActions` vì không phải nút đổi trạng thái.
 */
export function canAddReturnEvidence(ret: Pick<ReturnRequest, "status">, can: Can): boolean {
  return (
    (ret.status === "REQUESTED" || ret.status === "AWAITING_RETURN") && can(RMA_PERMISSIONS.create)
  );
}

/**
 * Biên nhận giữ hộ (WF-05 Q-11; BE G4 `ReturnRequest.requireEvidenceAllowed` CUSTODY): ghi được ở MỌI trạng thái — hàng
 * không được nhận có thể về bất cứ lúc nào (kèm khiếu nại, vượt số duyệt, sau khi đã chốt tiền hay bị từ chối). Quyền riêng
 * `sales-rma-custody:CREATE` (audit r2 returns M4: kho ở cửa nhận hàng và Sale; trước đây `sales-rmas:CREATE` — mọi vai kho
 * bị 403). UI-only — BE kiểm lại.
 */
export function canAddCustody(_ret: Pick<ReturnRequest, "status">, can: Can): boolean {
  return can(RMA_CUSTODY_PERMISSIONS.create);
}

/**
 * Sale ghi lựa chọn của khách cho thùng giữ hộ (WF-05 Q-4; BE `ReturnRequest.recordCustodyChoice`): yêu cầu RESOLVED có
 * thùng giữ hộ (`custodyCartons`, BE r3c) và MỌI thùng vẫn đang giữ hộ chưa xử lý. Audit r3 CF-6: BE
 * `CartonReturnService.instructCustody` từ chối (409 `INVALID_STOCK_PACKAGE_TRANSITION`) ngay khi một thùng của yêu cầu đã
 * được xử lý theo lựa chọn trước (gửi trả, huỷ…) — lựa chọn ghi cho cả yêu cầu, không cho từng thùng; điều kiện cũ "còn ít
 * nhất một thùng giữ hộ" mở nút mà BE luôn từ chối. Audit r3 RAD-1: thùng tính theo từng SKU — một yêu cầu CÓ hoàn tiền vẫn
 * có thể giữ hộ thùng của SKU không hoàn, hay thùng nguyên vượt số đơn vị được hoàn. `custodyCartons` vắng (BE cũ) → không
 * mở. Quyền `sales-rmas:UPDATE`. UI-only — BE kiểm lại.
 */
export function canRecordCustodyChoice(
  ret: Pick<ReturnRequest, "status" | "custodyCartons">,
  can: Can,
): boolean {
  return (
    ret.status === "RESOLVED" &&
    (ret.custodyCartons ?? []).length > 0 &&
    (ret.custodyCartons ?? []).every(
      (carton) => carton.ownership === CUSTOMER_HELD_OWNERSHIP && !carton.endedAt,
    ) &&
    can(RMA_PERMISSIONS.update)
  );
}

/**
 * Audit r3 RAD-3 (Q-11 hỏi thêm; BE `ReturnRequest.chooseForCustody`): Sale ghi / đổi lựa chọn của khách cho hàng trên một
 * biên nhận giữ hộ — ở mọi trạng thái của yêu cầu, khi hàng chưa rời kho. `sales-rmas:UPDATE` (chỉ back office). UI-only.
 */
export function canChooseForCustodyNote(
  outcome: Pick<CustodyOutcome, "endedAt"> | null | undefined,
  can: Can,
): boolean {
  return !outcome?.endedAt && can(RMA_PERMISSIONS.update);
}

/**
 * Audit r3 RAD-3 (TH-6; BE `ReturnRequest.endCustody`): Quản lý kho ghi hàng trên biên nhận đã rời kho — chỉ khi Sale đã ghi
 * lựa chọn (không có → BE 409 RETURN_CUSTODY_CHOICE_REQUIRED) và chưa ghi rời kho. `sales-rma-custody:UPDATE`. UI-only.
 */
export function canEndCustodyNote(
  outcome: Pick<CustodyOutcome, "endedAt"> | null | undefined,
  can: Can,
): boolean {
  return !!outcome && !outcome.endedAt && can(RMA_CUSTODY_PERMISSIONS.update);
}

/** BE `ReturnStatus.isOpen`. Trạng thái lạ (UNKNOWN) không coi là đang mở — BE vẫn kiểm lại mọi thao tác. */
export function isReturnOpen(status: ReturnReadStatus): boolean {
  return (RETURN_OPEN_STATUSES as readonly string[]).includes(status);
}
