/**
 * Ngày làm việc mẫu cho trang "Việc của bạn" — CHỈ chế độ mock (USE_MOCK=true), chỉ khi URL có `?mockDay=busy` hoặc
 * `?mockDay=empty`. Mặc định (không có tham số) không làm gì: số trên thẻ đến từ đúng danh sách mock như mọi màn khác
 * (số trên thẻ = số dòng danh sách).
 *
 * Khi bật, chỉ trả lời các lệnh ĐẾM của trang (trang cỡ 1 của endpoint hàng việc, hoặc endpoint đếm riêng) — danh sách
 * mở từ thẻ vẫn là dữ liệu mock thường, nên số có thể khác số dòng: đây là bản trình diễn bố cục ngày bận / ngày trống,
 * không phải dữ liệu nghiệp vụ. `busy` dùng bảng số dưới (khớp đúng đường dẫn + tham số của từng hàng); `empty` trả 0.
 */
import { WORK_QUEUE_API as API } from "@/constants/dashboard";

import type { MockResponse } from "./mock-adapter";

export const MOCK_WORK_DAY_PARAM = "mockDay";
type WorkDay = "busy" | "empty";

const MINE = { responsibleToMe: "true" };
/** Tham số không thuộc định danh hàng: phân trang và mốc ngày tính theo hôm nay. */
const IGNORED = new Set(["page", "size", "validUntilTo"]);

/** Một ngày bận tiêu biểu (ASSUMPTION: số trình diễn, không lấy từ nghiệp vụ). Vài đầu việc để 0 cho thấy thẻ "Không có việc". */
const BUSY: readonly (readonly [string, Record<string, string>, number])[] = [
  // Kinh doanh — đếm theo khách mình phụ trách
  [API.chatConversations, { awaitingReply: "true" }, 3],
  [API.leads, { status: "ASSIGNED" }, 0],
  [API.designSalesReviews, { status: "WAITING" }, 2],
  [API.projectQuoteRequests, { status: "OPEN", ready: "true", ...MINE }, 2],
  [API.projectQuoteRequests, { status: "OPEN", ready: "false", ...MINE }, 1],
  [API.quotes, { status: "CHANGES_REQUESTED", ...MINE }, 1],
  [API.quotes, { status: "ACCEPTED", ...MINE }, 1],
  [API.quotes, { status: "SENT", ...MINE }, 2],
  [API.orders, { status: "DRAFT", ...MINE }, 2],
  [API.salesContracts, { status: "DRAFT", termsReview: "REJECTED", ...MINE }, 1],
  [API.salesContracts, { status: "SENT", ...MINE }, 3],
  [API.salesContracts, { status: "CUSTOMER_SIGNED", ...MINE }, 1],
  [API.productionProgress, { view: "AWAITING_SAMPLE", ...MINE }, 2],
  [API.productionProgress, { view: "AT_RISK", ...MINE }, 1],
  [API.cancellationRequests, { status: "PENDING", ...MINE }, 1],
  [API.deliveryFailureCount, { status: "OPEN", ...MINE }, 2],
  [API.deliveryFailureCount, { status: "OPEN", overdue: "true", ...MINE }, 1],
  [API.installments, { owing: "true", ...MINE }, 5],
  [API.installments, { owing: "true", overdue: "true", ...MINE }, 2],
  [API.einvoices, { warning: "BUYER_PROFILE_INCOMPLETE", ...MINE }, 0],
  [API.einvoices, { warning: "BUYER_EMAIL_MISSING", ...MINE }, 1],
  // Quản lý kinh doanh — toàn bộ hàng chờ
  [API.quotes, { priceReview: "PENDING" }, 3],
  [API.salesContracts, { termsReview: "PENDING" }, 2],
  [API.salesContracts, { status: "CUSTOMER_SIGNED" }, 1],
  [API.products, { status: "PENDING_APPROVAL" }, 1],
  [API.customers, { salesOwnerState: "NEEDS_ASSIGNMENT" }, 2],
  [API.customers, { salesOwnerState: "UNASSIGNED" }, 4],
  [API.leads, { status: "NEW" }, 3],
  [API.ownerChangeRequests, { status: "PENDING" }, 1],
  [API.chatConversations, { overdue: "true" }, 2],
  [API.chatConversations, { unassigned: "true" }, 3],
  [API.chatConversations, { status: "ESCALATED" }, 1],
  [API.productionProgress, { view: "AT_RISK" }, 2],
  // Kế toán — toàn bộ hàng chờ
  [API.bankTransactions, { status: "RECEIVED" }, 6],
  [API.bankTransactions, { status: "NEEDS_REVIEW" }, 2],
  [API.installments, { owing: "true" }, 18],
  [API.installments, { owing: "true", overdue: "true" }, 7],
  [API.contractCreditReviews, {}, 2],
  [API.creditHolds, {}, 1],
  [API.creditRequests, { status: "PENDING_APPROVAL" }, 1],
  [API.paymentScheduleQueue, { awaitingApproval: "true" }, 0],
  [API.einvoices, { status: "DRAFT" }, 4],
  [API.einvoices, { status: "REJECTED" }, 1],
  [API.einvoices, { status: "SUBMITTING" }, 0],
  [API.einvoices, { warning: "BUYER_PROFILE_INCOMPLETE" }, 2],
  [API.refunds, { outstanding: "true" }, 3],
  [API.returns, { status: "SETTLEMENT_PENDING" }, 0],
  [API.returns, { vatAdjustment: "true" }, 0],
  // Kho và sản xuất — theo phạm vi kho của người xem
  [API.goodsReceipts, { status: "DRAFT" }, 2],
  [API.returnReceipts, { status: "DRAFT" }, 1],
  [API.stockAdjustments, { status: "PENDING_APPROVAL" }, 2],
  [API.shipments, { status: "READY_TO_DISPATCH" }, 4],
  [API.loads, { status: "PLANNED" }, 1],
  [API.loads, { status: "ASSIGNED" }, 2],
  [API.productionOrders, { status: "DRAFT" }, 1],
  [API.designReviewRounds, {}, 2],
];

function keyOf(path: string, params: Iterable<[string, string]>): string {
  const kept = [...params]
    .filter(([name]) => !IGNORED.has(name))
    .sort(([a], [b]) => a.localeCompare(b));
  return `${path}?${new URLSearchParams(kept).toString()}`;
}

const BUSY_COUNTS = new Map(
  BUSY.map(([path, params, count]) => [keyOf(path, Object.entries(params)), count]),
);
const PATHS = new Set<string>(Object.values(API));

/** Ngày mẫu đang bật trên URL (`?mockDay=`), `null` khi tắt. */
export function mockWorkDay(): WorkDay | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get(MOCK_WORK_DAY_PARAM);
  return value === "busy" || value === "empty" ? value : null;
}

function countBody(path: string, count: number): unknown {
  if (path === API.deliveryFailureCount) return { count };
  const page = {
    items: [],
    totalElements: count,
    page: 0,
    size: 1,
    totalPages: count,
    hasNext: count > 1,
    hasPrevious: false,
  };
  return path === API.productionProgress ? { rows: page, orderCount: count } : page;
}

/** Trả lời lệnh đếm của trang theo ngày mẫu đang bật; `null` = để route mock thường xử lý. */
export function mockWorkDayResponse(method: string, url: string): MockResponse | null {
  const day = mockWorkDay();
  if (!day || method !== "GET") return null;
  const [path = "", query = ""] = url.split("?");
  if (!PATHS.has(path)) return null;
  const params = new URLSearchParams(query);
  const isCount =
    path === API.deliveryFailureCount || (params.get("page") === "0" && params.get("size") === "1");
  if (!isCount) return null;
  const count = day === "empty" ? 0 : BUSY_COUNTS.get(keyOf(path, params.entries()));
  if (count === undefined) return null;
  return { status: 200, data: countBody(path, count), headers: {} };
}
