/**
 * Status map — nguồn sự thật: (status string) → semantic tone.
 * Sinh từ object TONE trong components-preview.html (đã auto-gen từ mock-data.ts).
 * 101 giá trị distinct, phủ đủ 26 domain union.
 *
 * Priority: special > danger > positive > warning > info > muted > neutral
 * (CLAUDE.md + FRONTEND-AI-RULES.md §6.1)
 */

import { CARRIER_EVENT_STATUS_KEYS } from "@/constants/carrier-events";
import { FREIGHT_OVERRUN_STATUS_LABELS } from "@/constants/labels-freight";
import { SHIPPING_EVENT_LABELS } from "@/constants/labels-shipping-events";
import { STOCK_ADJUSTMENT_STATUS, USER_STATUS } from "@/constants/statuses";

import type { SemanticTone, StatusDomain } from "@/lib/mock-data";

export type { SemanticTone };

const TONE: Record<SemanticTone, readonly string[]> = {
  positive: [
    // Giao dịch ngân hàng đã lập phiếu thu (BE BankTransactionStatus.APPLIED, 15 §4.4 — SePay)
    "Applied",
    // Sự kiện hãng vận chuyển (BE CarrierEventResult, docs 09 §4.5)
    "APPLIED",
    // Hoá đơn điện tử đã phát hành (BE EInvoiceStatus.ISSUED, docs 21 §5.1)
    "Issued",
    // Thùng đã in và dán nhãn giao hàng (BE PackageStatus.LABELED, docs 08 §5.2)
    "Labeled",
    // Thùng đã vào kho, chưa mở (BE StockPackageStatus.IN_STOCK, SCRUM-473)
    "In Stock",
    // Nhiệm vụ cất hàng đã cất xong (BE PutawayStatus.DONE, docs 05 §5)
    "DONE",
    // Thùng của chuyến cất hàng đã đặt vào bin (BE PutawayTripItemStatus.PLACED)
    "PLACED",
    // Dòng báo giá đã có mẫu khách duyệt (BE QuoteLine.sample.satisfied)
    "Sample Approved",
    // Stock adjustment (BE StockAdjustmentStatus, SCRUM-424)
    STOCK_ADJUSTMENT_STATUS.POSTED,
    "DELIVERED",
    "CONFIRMED",
    "RECEIVED",
    "Confirmed",
    "Approved",
    "APPROVED",
    "Completed",
    "Delivered",
    "Packed",
    // Kiện đã cân, đo, niêm phong (BE PackageStatus.SEALED, PR #136)
    "Sealed",
    "Received",
    "Active",
    // Biến thể (BE VariantStatus, PR #71)
    "ACTIVE",
    "Paid",
    // Phiếu thu đã ghi nhận theo sao kê (docs 15 §5.3)
    "Recorded",
    "Matched",
    "Accepted",
    "Pass",
    "In stock",
    "Reviewed",
    "Converted",
    "Authorized",
    "Captured",
    "Available",
    "Occupied",
    "Resolved",
    "Refund Issued",
    "Exchange Shipped",
    "Item Received",
    "Partially Received",
    "Handed to Shipping",
    "Ready to Dispatch",
    "Staged",
    "Picked",
    "Allocated",
    "ACCEPTED",
    "RECEIVED_COMPLETED",
    // Chuyển kho (BE TransferStatus) + chuyến xe (LoadStatus, BE 03-state-machines §11)
    "COMPLETED",
    "DISPATCHED",
  ],
  info: [
    // Đơn kết thúc bằng trả hàng mà khách còn giữ hàng (BE CustomerOrders.StatusGroup.PARTIALLY_RETURNED, BE-35)
    "Partially Returned",
    // Sự kiện hãng vận chuyển (BE CarrierEventResult, docs 09 §4.5)
    CARRIER_EVENT_STATUS_KEYS.RECEIVED,
    // Hoá đơn điện tử đã gửi nhà cung cấp, chờ kết quả (BE EInvoiceStatus.SUBMITTING)
    "Submitting",
    // Thùng đang được đếm trên phiếu nhận nháp (BE StockPackageStatus.RECEIVING, SCRUM-473)
    "Receiving",
    // Bán hàng B2B & sản xuất (BE d215f6e)
    "Sent",
    "CUSTOMER_SIGNED",
    "Repeat Design",
    "Preparing",
    "Shipping",
    "Submitted",
    "Material Issued",
    "Sent to Customer",
    // Khách hàng chưa kích hoạt tài khoản (BE CustomerStatus.PENDING_ACTIVATION)
    "PENDING_ACTIVATION",
    "QUEUED",
    "SENT",
    "In Progress",
    // Phiếu kiểm kê đã có dòng được đếm (BE CycleCountStatus.IN_PROGRESS, docs 20 §5.2)
    "IN_PROGRESS",
    "In Transit",
    "Picking",
    // Phiên đóng gói đang làm (BE PackStatus.PACKING) và kiện đang mở (PackageStatus.OPEN, PR #136)
    "Packing",
    "Package Open",
    // Thùng đã quét đúng LPN ở trạm kiểm thùng (BE PackageStatus.CHECKED, docs 08 §5.2)
    "Checked",
    "Shipped",
    "Assigned",
    "Released",
    "Published",
    "In Putaway",
    "Partially Completed",
    "IN_PRODUCTION",
    "QC",
    "Out for Delivery",
    "Pending (COD)",
    "Reserved",
    "Ready",
    "Locked",
    "Handed Over",
    "Queued",
    "Approved for Payment",
    "Initiated",
    // Đợt thanh toán đã đến mốc, chờ khách trả (docs 15 §5.1)
    "Due",
    // docs 19 §5.1 — lệnh sản xuất đang tiến hành
    "Material Issued",
    "QC",
    // BE PaymentStatus.ON_CREDIT (order/api/PaymentStatus.java) — đơn công nợ, chưa thu
    "On Credit",
    // Chuyển kho: đang lấy hàng ở kho nguồn / đang trên đường (docs 10 §5)
    "PICKING",
    "IN_TRANSIT",
    // Chuyến xe: đã đặt xe / đang xếp hàng lên xe
    "VEHICLE_BOOKED",
    "LOADING",
    // Thùng còn trên xe cất hàng (BE PutawayTripItemStatus.ON_CART)
    "ON_CART",
  ],
  warning: [
    "Nonstandard",
    // Giao dịch ngân hàng chờ Kế toán gán / bỏ qua (BE BankTransactionStatus.NEEDS_REVIEW)
    "Needs Review",
    // Sự kiện hãng vận chuyển (BE CarrierEventResult, docs 09 §4.5)
    "UNMATCHED",
    "NEEDS_REVIEW",
    "UNVERIFIED",
    // Thùng đã lấy về khu xuất hàng, chưa quét kiểm (BE PackageStatus.TO_CHECK, docs 08 §5.2)
    "To Check",
    // Bán hàng B2B & sản xuất (BE d215f6e)
    "Pending Activation",
    "Sample Required",
    "Subcontractor Late",
    "Not Reconciled",
    "Under Review",
    "RETRYING",
    "PENDING",
    "PARTIALLY_RECEIVED",
    "PENDING_APPROVAL",
    "Pending Approval",
    // Yêu cầu duyệt giá xe vượt ngân sách chuyến đang chờ Quản lý kinh doanh (BE FreightOverrunReviewStatus, VC-12)
    "REQUESTED",
    // Đơn sản xuất chờ khách duyệt mẫu in (docs 17 §5.3)
    "Sample Pending",
    "On Hold",
    "Exception",
    "Short",
    "Discrepancy",
    "Quarantine",
    "Blocked",
    "BLOCKED",
    // Kệ / bin / khu vực đang hỏng, bảo trì (BE LocationStatus.MAINTENANCE, docs 06 §5)
    "MAINTENANCE",
    // Tài khoản bị quản trị viên khoá (BE UserStatus.LOCKED, PR #72)
    USER_STATUS.LOCKED,
    "Low stock",
    "Awaiting Confirmation",
    "Verification Failed",
    "Escalated",
    "Inbound",
    "Reopened",
    "Waiting on Customer",
    "Waiting on Internal",
    "Partially Paid",
    "Warning",
    "Pending Payment",
    // Đơn chờ ký hợp đồng / chờ hàng (BE PENDING_CONTRACT, AWAITING_STOCK — docs 17 §5.2)
    "Pending Contract",
    "Awaiting Stock",
    "Ready to Fulfill",
    // Order giao một phần (BE PARTIALLY_FULFILLED): còn phần chưa tới tay khách, cần nhân viên xử lý
    "Partially Fulfilled",
    "Return Requested",
    // Yêu cầu trả hàng đã duyệt, chờ hàng về / chờ duyệt hoàn tiền (BE ReturnStatus, docs 17 §4.10)
    "Awaiting Return",
    "Settlement Pending",
    "Pending Verification",
    "Draft Proposal",
    "RECEIVED_PARTIAL",
    "Pending Prepress",
    "Hold",
    // Receipt — còn dòng cần QC chưa kết luận, chặn putaway (docs 03 §5.1)
    "In QC",
  ],
  danger: [
    // Sự kiện hãng vận chuyển (BE CarrierEventResult, docs 09 §4.5)
    "INVALID_SIGNATURE",
    // Thùng bị loại khỏi đơn (BE PackageStatus.REMOVED, docs 08 §5.2)
    "Removed",
    // Thùng thất lạc — chỉ ghi qua điều chỉnh tồn đã duyệt (BE StockPackageStatus.LOST)
    "Lost",
    "Blacklisted",
    "FAILED",
    "REJECTED",
    "CANCELLED",
    "Cancelled",
    "Rejected",
    "Failed",
    "Disputed",
    "Delivery Failed",
    "Returned",
    "Returning",
    "Suspended",
    "SUSPENDED",
    "Out of stock",
    "Fail",
    "Obsolete",
    "OBSOLETE",
    "Payment Failed",
    "Unpaid",
    "Timeout",
    "Changes Requested",
    "CHANGES_REQUESTED",
    "EXPIRED",
    // Đợt thanh toán quá hạn chưa trả đủ (docs 15 §5.1)
    "Overdue",
  ],
  neutral: [
    "NOT_SENT",
    "DRAFT",
    "Draft",
    "Created",
    "Pending",
    "Label Created",
    "Suggested",
    "Guest",
    "New",
    "Requested",
    "INVITED",
    // Chuyến xe mới lập kế hoạch, chưa đặt xe
    "PLANNED",
    // Dòng lấy hàng chưa lấy (BE PickLineStatus.OPEN, SCRUM-267)
    "Open",
    // Đợt thanh toán chưa tới mốc (docs 15 §5.1)
    "Not Due",
  ],
  muted: [
    // Đề nghị cấp hạn mức người gửi đã rút (BE CreditRequestStatus.WITHDRAWN, 15 §4.3)
    "Withdrawn",
    // Giao dịch ngân hàng Kế toán bỏ qua kèm lý do (BE BankTransactionStatus.IGNORED)
    "Ignored",
    // Thùng trả về hàng chờ cất khi chuyến cất hàng đóng sớm (BE PutawayTripItemStatus.RETURNED)
    "RETURNED",
    // Sự kiện hãng vận chuyển (BE CarrierEventResult, docs 09 §4.5)
    "DUPLICATE",
    "STALE",
    "IGNORED",
    // Hoá đơn điện tử: nháp đã huỷ / đã bị thay thế — hết hiệu lực (docs 21 §5.1)
    "Voided Draft",
    "Replaced",
    // Thùng đã lấy hết hàng — kết thúc (BE StockPackageStatus.CONSUMED)
    "Consumed",
    // Bán hàng B2B & sản xuất (BE d215f6e)
    "Expired",
    // Yêu cầu trả hàng đã kiểm QC — trạng thái lịch sử, không còn yêu cầu nào tới (BE ReturnStatus.INSPECTED, 4D-3)
    "Inspected",
    // Dòng lấy hàng đã trả về kệ sau khi đơn huỷ — kết thúc (BE PickLineStatus.PUT_BACK, SCRUM-275)
    "Put Back",
    "UNKNOWN",
    "SUPPRESSED",
    // BE #36 cancellationDeliveryStatus: PO huỷ trước khi gửi NCC → không cần báo huỷ.
    "NOT_REQUIRED",
    "CLOSED",
    STOCK_ADJUSTMENT_STATUS.WITHDRAWN,
    "Closed",
    "Inactive",
    "Hidden",
    "Unpublished",
    "Anonymized",
    "Merged",
    "Voided",
    "Superseded",
    "Empty",
    "Full",
    "Disabled",
    // Tài khoản đã vô hiệu hoá, giữ lại cho lịch sử (BE UserStatus.DISABLED, PR #72)
    USER_STATUS.DISABLED,
    "Archived",
    "Discontinued",
    "Abandoned",
    // QC dòng nhận — SKU không bật cờ Yêu cầu QC, đi luồng 2 bước (docs 03 §5.2)
    "Not Required",
  ],
  // Lệnh sản xuất (docs 19 §5.1): in nội bộ / gia công ngoài là sản xuất → special.
  special: [
    "Refunded",
    "Partially Refunded",
    "In Production",
    "Printing",
    "SAMPLE",
    // Gia công ngoài — tách khỏi in tại xưởng (BE d215f6e)
    "Subcontracted",
  ],
};

/** Thứ tự ưu tiên khi status trùng nhiều tone (CLAUDE.md). */
const PRIORITY: readonly SemanticTone[] = [
  "special",
  "danger",
  "positive",
  "warning",
  "info",
  "muted",
  "neutral",
];

/** Tra tone cho một status string. Fallback = neutral. */
export function toneOf(status: string): SemanticTone {
  for (const t of PRIORITY) {
    if ((TONE[t] as readonly string[]).includes(status)) return t;
  }
  return "neutral";
}

/** Nhãn tiếng Việt cho status (song ngữ hiển thị trong tooltip/title). */
export const STATUS_LABEL_VI: Record<string, string> = {
  // Sự kiện hãng vận chuyển (BE CarrierEventResult; RECEIVED trùng khoá với phản hồi NCC nên dùng EVENT_RECEIVED)
  APPLIED: SHIPPING_EVENT_LABELS.result.APPLIED,
  [CARRIER_EVENT_STATUS_KEYS.RECEIVED]: SHIPPING_EVENT_LABELS.result.RECEIVED,
  DUPLICATE: SHIPPING_EVENT_LABELS.result.DUPLICATE,
  STALE: SHIPPING_EVENT_LABELS.result.STALE,
  IGNORED: SHIPPING_EVENT_LABELS.result.IGNORED,
  UNMATCHED: SHIPPING_EVENT_LABELS.result.UNMATCHED,
  INVALID_SIGNATURE: SHIPPING_EVENT_LABELS.result.INVALID_SIGNATURE,
  NEEDS_REVIEW: SHIPPING_EVENT_LABELS.result.NEEDS_REVIEW,
  UNVERIFIED: SHIPPING_EVENT_LABELS.result.UNVERIFIED,
  // Thùng có LPN (BE StockPackageStatus, SCRUM-473)
  Receiving: "Đang nhận",
  "In Stock": "Trong kho",
  Consumed: "Đã dùng hết",
  Lost: "Thất lạc",
  // PO — BE D4 (PR #71). CONFIRMED = đã chốt và gửi NCC; dùng chung nhãn với phản hồi NCC.
  DRAFT: "Nháp",
  PENDING_APPROVAL: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  PARTIALLY_RECEIVED: "Nhận một phần",
  RECEIVED: "Đã nhận đủ",
  CLOSED: "Đã đóng",
  CANCELLED: "Đã huỷ",
  // Lần gửi NCC (DeliveryAttempt.status). Trạng thái PO cũ (SENT, CLOSED_SHORT) BE PR #71 đã
  // chuyển sang D4 cả trong lịch sử — đóng thiếu là CLOSED + closeKind SHORT_CLOSE.
  SENT: "Đã gửi NCC",
  // PO — trạng thái gửi NCC (BE deliveryStatus / DeliveryAttempt.status) + NCC phản hồi
  // (BE supplierConfirmationStatus). PENDING dùng chung cho "chờ gửi" và "chờ NCC phản hồi".
  NOT_SENT: "Chưa gửi",
  QUEUED: "Đang chờ gửi",
  RETRYING: "Đang gửi lại",
  FAILED: "Gửi thất bại",
  DELIVERED: "Đã gửi tới NCC",
  UNKNOWN: "Không rõ",
  SUPPRESSED: "Đã chặn gửi",
  NOT_REQUIRED: "Không cần báo huỷ",
  PENDING: "Đang chờ",
  CONFIRMED: "Đã xác nhận",
  REJECTED: "NCC từ chối",
  // Stock adjustment (SCRUM-424). PENDING_APPROVAL dùng chung nhãn ở trên; REJECTED ghi đè theo
  // domain ở STATUS_LABEL_VI_BY_DOMAIN vì nhãn chung là của phản hồi NCC.
  [STOCK_ADJUSTMENT_STATUS.POSTED]: "Đã ghi sổ",
  [STOCK_ADJUSTMENT_STATUS.WITHDRAWN]: "Đã rút yêu cầu",
  // Chuyển kho liên kho (BE TransferStatus, docs 10 §5)
  PICKING: "Đang lấy hàng",
  IN_TRANSIT: "Đang vận chuyển",
  COMPLETED: "Hoàn tất",
  // Chuyến xe (BE 03-state-machines §11)
  PLANNED: "Đã lập kế hoạch",
  VEHICLE_BOOKED: "Đã đặt xe",
  LOADING: "Đang xếp hàng",
  DISPATCHED: "Đã bàn giao",
  // Positive
  Confirmed: "Đã xác nhận",
  Approved: "Đã duyệt",
  Completed: "Hoàn tất",
  Delivered: "Đã giao",
  Packed: "Đã đóng gói",
  Sealed: "Đã niêm phong",
  Received: "Đã nhận",
  Active: "Hoạt động",
  ACTIVE: "Đang dùng",
  Paid: "Đã thanh toán",
  Matched: "Khớp",
  Accepted: "Chấp nhận",
  Pass: "Đạt",
  "In stock": "Còn hàng",
  Reviewed: "Đã xem xét",
  Converted: "Đã chuyển đổi",
  Authorized: "Đã ủy quyền",
  Captured: "Đã thu tiền",
  Available: "Khả dụng",
  Occupied: "Đang chiếm",
  Resolved: "Đã giải quyết",
  "Refund Issued": "Đã hoàn tiền",
  "Exchange Shipped": "Đã gửi hàng đổi",
  "Item Received": "Đã nhận hàng",
  "Partially Received": "Nhận một phần",
  "Handed to Shipping": "Bàn giao vận chuyển",
  "Ready to Dispatch": "Sẵn sàng xuất",
  Staged: "Tập kết",
  Picked: "Đã lấy",
  Allocated: "Đã phân bổ",
  // Info
  "In Progress": "Đang xử lý",
  "In Transit": "Đang vận chuyển",
  Picking: "Đang lấy hàng",
  Packing: "Đang đóng gói",
  "Package Open": "Đang mở",
  // Thùng giao ở trạm kiểm thùng (docs 08 §5.2)
  "To Check": "Chờ kiểm",
  Checked: "Đã kiểm",
  Labeled: "Đã dán nhãn",
  Removed: "Đã loại",
  Shipped: "Đã gửi",
  Assigned: "Đã gán",
  Released: "Đã release",
  Published: "Đã xuất bản",
  "In Putaway": "Đang cất",
  "In QC": "Đang kiểm QC",
  "Not Required": "Không cần QC",
  "Partially Fulfilled": "Thực hiện một phần",
  "Partially Completed": "Hoàn thành một phần",
  "Out for Delivery": "Đang giao",
  "Pending (COD)": "Chờ COD",
  Reserved: "Đã giữ",
  Ready: "Sẵn sàng",
  Locked: "Đã khóa",
  "Handed Over": "Đã bàn giao",
  Queued: "Trong hàng đợi",
  "Approved for Payment": "Duyệt thanh toán",
  Initiated: "Đã khởi tạo",
  "In Production": "Đang sản xuất",
  // Warning
  "Pending Approval": "Chờ duyệt",
  "Sample Pending": "Chờ duyệt mẫu in",
  "On Hold": "Tạm giữ",
  Exception: "Ngoại lệ",
  Short: "Thiếu",
  Discrepancy: "Chênh lệch",
  Quarantine: "Cách ly",
  Blocked: "Bị chặn",
  BLOCKED: "Tạm chặn",
  "Low stock": "Sắp hết hàng",
  "Awaiting Confirmation": "Chờ xác nhận",
  "Verification Failed": "Xác minh thất bại",
  Escalated: "Đã leo thang",
  Inbound: "Hàng vào",
  Reopened: "Mở lại",
  "Waiting on Customer": "Chờ khách",
  "Waiting on Internal": "Chờ nội bộ",
  "Partially Paid": "Thanh toán một phần",
  Warning: "Cảnh báo",
  "Pending Payment": "Chờ thanh toán",
  // Nhãn theo docs 17 §5.2 (khách thấy "Chờ ký hợp đồng" / "Đang chờ hàng")
  "Pending Contract": "Chờ ký hợp đồng",
  "Awaiting Stock": "Đang chờ hàng",
  "Ready to Fulfill": "Sẵn sàng thực hiện",
  // Quyết định WF-05 §3 HT-1: "Đang yêu cầu trả hàng" (như BE `CustomerOrders` và SF) — không đọc thành "đã trả"
  "Return Requested": "Đang yêu cầu trả hàng",
  // BE-35: như SF — khách giữ một phần hàng, phần còn lại đã trả về / thất lạc
  "Partially Returned": "Giữ một phần hàng",
  "Awaiting Return": "Chờ hàng về",
  "Settlement Pending": "Chờ duyệt hoàn tiền",
  Inspected: "Đã kiểm",
  "Pending Verification": "Chờ xác minh",
  "Draft Proposal": "Đề xuất nháp",
  // Danger
  Cancelled: "Đã huỷ",
  Rejected: "Từ chối",
  Failed: "Thất bại",
  Disputed: "Tranh chấp",
  "Delivery Failed": "Giao thất bại",
  Returned: "Đã trả",
  Returning: "Đang trả",
  Suspended: "Tạm ngưng",
  "Out of stock": "Hết hàng",
  Fail: "Không đạt",
  Obsolete: "Lỗi thời",
  OBSOLETE: "Ngừng dùng",
  "Payment Failed": "Thanh toán thất bại",
  Unpaid: "Chưa thanh toán",
  Timeout: "Hết thời gian",
  // Neutral
  Draft: "Nháp",
  Created: "Đã tạo",
  Pending: "Chờ xử lý",
  "Label Created": "Đã tạo nhãn",
  Suggested: "Gợi ý",
  Guest: "Khách vãng lai",
  New: "Mới",
  Requested: "Đã yêu cầu",
  Open: "Chờ lấy",
  // Muted
  "Put Back": "Đã trả về kệ",
  Closed: "Đã đóng",
  Inactive: "Không hoạt động",
  Blacklisted: "Danh sách đen",
  Hidden: "Ẩn",
  Unpublished: "Chưa xuất bản",
  Anonymized: "Đã ẩn danh",
  Merged: "Đã gộp",
  Voided: "Đã vô hiệu",
  // Print & Packaging Production
  Hold: "Tạm dừng (Hold)",
  "Changes Requested": "Yêu cầu sửa",
  // Bán hàng B2B & sản xuất (BE d215f6e)
  CUSTOMER_SIGNED: "Khách đã ký",
  Nonstandard: "Khác chuẩn",
  Sent: "Đã gửi khách",
  Expired: "Hết hiệu lực",
  Submitted: "Đã gửi sản xuất",
  "Sent to Customer": "Đã gửi mẫu cho khách",
  "Pending Activation": "Chờ kích hoạt",
  // Nhóm trạng thái đơn khách thấy (BE CustomerOrderCardResponse.statusGroup)
  "Under Review": "Đang xem xét",
  Preparing: "Đang chuẩn bị hàng",
  Shipping: "Đang giao",
  "Sample Approved": "Mẫu đã duyệt",
  "Sample Required": "Cần duyệt mẫu",
  "Repeat Design": "In lại thiết kế cũ",
  "Subcontractor Late": "Nhà gia công trễ hạn",
  "Not Reconciled": "Chưa đối soát phôi",
  IN_PRODUCTION: "Đang gia công",
  RECEIVED_PARTIAL: "Nhận một phần",
  RECEIVED_COMPLETED: "Hoàn tất nhận",
  EXPIRED: "Hết hiệu lực",
  ACCEPTED: "Khách đã duyệt",
  CHANGES_REQUESTED: "Yêu cầu sửa giá",
  INVITED: "Đã mời",
  PENDING_ACTIVATION: "Chờ kích hoạt",
  SAMPLE: "Mẫu thử",
  "ĐƠN HÀNG": "Đơn hàng",
  ORDER: "Đơn hàng",
  Superseded: "Đã thay thế",
  Empty: "Trống",
  Full: "Đầy",
  Disabled: "Vô hiệu hóa",
  [USER_STATUS.LOCKED]: "Đã khoá",
  [USER_STATUS.DISABLED]: "Đã vô hiệu hoá",
  Archived: "Lưu trữ",
  Discontinued: "Ngừng kinh doanh",
  Abandoned: "Bỏ dở",
  // Special
  Refunded: "Đã hoàn tiền",
  "Partially Refunded": "Hoàn tiền một phần",
  // Lệnh sản xuất (docs 19 §5.1)
  "Pending Prepress": "Chờ kiểm file in",
  "Material Issued": "Đã cấp phôi",
  Printing: "Đang in",
  QC: "Đang kiểm thành phẩm",
  Subcontracted: "Đang gia công ngoài",
  // Thanh toán đơn (BE PaymentStatus)
  "On Credit": "Ghi công nợ",
  // Đợt thanh toán và phiếu thu (docs 15 §5.1, §5.3)
  "Not Due": "Chưa đến hạn",
  Due: "Đến hạn",
  Overdue: "Quá hạn",
  Recorded: "Đã ghi nhận",
};

/**
 * Nhãn ghi đè theo domain khi cùng một wire value mang nghĩa khác nhau giữa các module
 * (vd REJECTED: PO = "NCC từ chối", điều chỉnh tồn = "Từ chối"). Tone không đổi.
 */
const STATUS_LABEL_VI_BY_DOMAIN: Partial<Record<StatusDomain, Record<string, string>>> = {
  // BE `ProductStatus.INACTIVE` = tạm ngưng (kltn-docs 01 §5.1); NCC cũng có Inactive nhưng là "Không hoạt động".
  product: {
    Inactive: "Tạm ngưng",
  },
  // Điều chỉnh tồn (BE StockAdjustmentStatus) và phiếu kiểm kê (BE CycleCountStatus, docs 20 §5.2): cùng domain
  // `stock`; PLANNED / COMPLETED của chuyến xe / chuyển kho mang nghĩa khác nên ghi đè nhãn theo domain.
  stock: {
    [STOCK_ADJUSTMENT_STATUS.REJECTED]: "Từ chối",
    PLANNED: "Đã lập phiếu",
    IN_PROGRESS: "Đang đếm",
    COMPLETED: "Đã nộp",
  },
  // Nhiệm vụ cất hàng (BE PutawayStatus, docs 05 §5): PENDING mang nghĩa "chờ cất", IN_PROGRESS chỉ còn trên
  // nhiệm vụ lẻ cũ — nhãn chung "Đang chờ" / "Đang xử lý" không nói đúng việc của kho
  putaway: {
    PENDING: "Chờ cất",
    IN_PROGRESS: "Đang cất (cũ)",
    DONE: "Đã cất",
    CANCELLED: "Đã huỷ",
  },
  // Chuyến cất hàng + thùng trên xe (BE PutawayTripStatus / PutawayTripItemStatus, docs 05 §5). Dùng domain `move`
  // (di chuyển hàng trong kho): StatusDomain nằm trong mock-data (bị khoá) nên không thêm domain mới, và domain
  // `putaway` đã gắn IN_PROGRESS = nhiệm vụ lẻ cũ.
  move: {
    LOADING: "Đang xếp lên xe",
    IN_PROGRESS: "Đang đi cất",
    COMPLETED: "Đã cất hết",
    CLOSED: "Đã đóng",
    ON_CART: "Trên xe",
    PLACED: "Đã cất",
    RETURNED: "Trả về chờ cất",
  },
  // Khách hàng (BE CustomerStatus). Domain `customer` còn dùng cho trạng thái tài khoản người dùng
  // (ACTIVE / LOCKED / DISABLED, `UserStatusBadge`) → không ghi đè ACTIVE; INACTIVE giữ tone mặc định
  // vì chuỗi này còn dùng ở module khác
  customer: {
    PENDING_ACTIVATION: "Chờ kích hoạt",
    INACTIVE: "Ngừng hoạt động",
    BLOCKED: "Bị khoá",
  },
  // Kệ / bin / khu vực (BE LocationStatus, docs 06 §5): BLOCKED = khoá kiểm kê / QC, INACTIVE = bỏ khỏi bố cục
  location: {
    ACTIVE: "Đang dùng",
    BLOCKED: "Khoá kiểm kê / QC",
    MAINTENANCE: "Bảo trì",
    INACTIVE: "Ngừng dùng",
  },
  // Hoá đơn điện tử (docs 21 §5.1; tên theo BE EInvoiceStatus)
  invoice: {
    Draft: "Nháp",
    Submitting: "Đang phát hành",
    Issued: "Đã phát hành",
    Rejected: "Bị từ chối",
    "Voided Draft": "Đã huỷ nháp",
    Replaced: "Đã bị thay thế",
  },
  // Phiếu thu bị huỷ vì ghi sai (docs 15 §4.4) — nhãn chung "Đã vô hiệu" là của module khác
  payment: {
    Voided: "Đã huỷ",
    // Đề nghị cấp hạn mức (BE CreditRequestStatus, kltn-docs 15 §4.3 bước 9–11a)
    Submitted: "Chờ ý kiến Sale",
    "Pending Approval": "Chờ Kế toán duyệt",
    Approved: "Đã duyệt",
    Rejected: "Bị từ chối",
    Withdrawn: "Đã rút",
    // Giao dịch ngân hàng SePay (BE BankTransactionStatus)
    Received: "Đang xử lý",
    Applied: "Đã lập phiếu thu",
    "Needs Review": "Chờ xử lý",
    Ignored: "Đã bỏ qua",
  },
  // Yêu cầu trả hàng (BE ReturnStatus — docs 17 §4.10 không có bảng trạng thái RMA riêng)
  rma: {
    Requested: "Chờ duyệt",
    "Awaiting Return": "Chờ hàng về",
    Received: "Hàng đã về",
    Inspected: "Đã kiểm (cũ)",
    "Settlement Pending": "Chờ duyệt hoàn tiền",
    Resolved: "Đã xử lý xong",
    Rejected: "Từ chối",
    Cancelled: "Đã rút",
    Expired: "Quá hạn gửi hàng",
  },
  // Yêu cầu duyệt giá xe vượt ngân sách chuyến (BE FreightOverrunReviewStatus, VC-12): việc của chuyến xe, nên domain
  // `shipment` (StatusDomain nằm trong mock-data, bị khoá). Nhãn chung của REJECTED ("NCC từ chối") / WITHDRAWN là của
  // module khác; REQUESTED không có nhãn chung — chỉ domain này đổi, nhãn lấy từ một nguồn `FREIGHT_OVERRUN_STATUS_LABELS`.
  shipment: {
    REQUESTED: FREIGHT_OVERRUN_STATUS_LABELS.REQUESTED,
    APPROVED: FREIGHT_OVERRUN_STATUS_LABELS.APPROVED,
    REJECTED: FREIGHT_OVERRUN_STATUS_LABELS.REJECTED,
    WITHDRAWN: FREIGHT_OVERRUN_STATUS_LABELS.WITHDRAWN,
  },
  // Đơn hàng (BE OrderStatus, PR #133): nhãn sát nghĩa nghiệp vụ hơn nhãn dùng chung với module khác
  order: {
    "Ready to Fulfill": "Sẵn sàng xuất kho",
    "Partially Fulfilled": "Giao một phần",
    Shipped: "Đang vận chuyển",
    Returned: "Đã nhận hàng trả",
  },
};

/** Nhãn tiếng Việt của status, ưu tiên nhãn riêng của domain nếu có. */
export function statusLabelVi(status: string, domain?: StatusDomain): string | undefined {
  return (domain && STATUS_LABEL_VI_BY_DOMAIN[domain]?.[status]) ?? STATUS_LABEL_VI[status];
}
