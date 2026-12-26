/**
 * HOP-DONG-API-1 §E2: link của một hàng "Việc của bạn" mở màn gửi ĐÚNG tham số BE mà hàng đã đếm — số trên thẻ bằng số
 * dòng màn mở ra. `work-queues.test.ts` chỉ kiểm chuỗi link; ở đây render thật màn đích với query của link, bằng người
 * dùng của đúng hồ sơ công việc có hàng đó (mặc định của hồ sơ — vd "Khách tôi phụ trách" của Sale — cũng phải khớp), và
 * so lần gọi danh sách ĐẦU TIÊN với tham số đếm. Mỗi màn đích khai ở `TARGETS`; hàng nào trỏ tới màn chưa khai thì test
 * "mọi hàng có màn đích" báo.
 */
import { screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import {
  ADMIN_ROUTES,
  CANCELLATION_REQUEST_PERMISSIONS,
  CHAT_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  DESIGN_SALES_REVIEW_PERMISSIONS,
  ORDER_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { INVENTORY_ROUTES } from "@/constants/inventory";
import {
  COST_SHEET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  DESIGN_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants/permissions";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import {
  PAYMENT_REFUND_PERMISSIONS,
  PAYMENT_SCHEDULE_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants/permissions";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";
import {
  SALES_OWNER_PERMISSIONS,
  SALES_ROUTES,
  SALES_WORKLOAD_PERMISSIONS,
} from "@/constants/sales-owner";
import { BankTransactionList } from "@/features/bank-transaction/components/BankTransactionList";
import { ChatInbox } from "@/features/chat/__fixtures__/workspace";
import { workQueueCards, workQueueHref } from "@/features/dashboard";
import { ReviewRoundList, SalesReviewList } from "@/features/design-review";
import { EInvoiceList } from "@/features/einvoice";
import { ProjectQuoteRequestList } from "@/features/design-quote-request";
import { AdjustmentList } from "@/features/inventory";
import {
  CancellationRequestList,
  DeliveryFailureList,
  OrderList,
  ReleasableBatchList,
} from "@/features/order";
import { CostSheetList } from "@/features/cost-sheet";
import { PricingRequestList } from "@/features/pricing-request";
import { ContractList } from "@/features/order/components/contract/ContractList";
import { OrderProgressPage } from "@/features/order-progress";
import { InstallmentList, RefundList } from "@/features/payment";
import { PaymentScheduleQueue } from "@/features/payment-schedule";
import { ProductionWorkspace } from "@/features/production-order/components/ProductionWorkspace";
import { QuoteList } from "@/features/quote";
import { ReceiptList } from "@/features/receipt/components/ReceiptList";
import { ReturnList, ReturnReceiptList } from "@/features/return";
import { AssignmentPage } from "@/features/sales-owner";
import { PlateSetList } from "@/features/plate-set";
import { LoadList } from "@/features/shipping/components/LoadList";
import { ShipmentList } from "@/features/shipping/components/ShipmentList";
import { api } from "@/lib/api/client";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import type { ReactElement } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { WorkHomeProfile, WorkQueueRow } from "@/features/dashboard";
import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Người dùng của mỗi hồ sơ công việc: quyền đặc trưng khớp đúng một hồ sơ (§E1); kho và sản xuất: Quản lý kho. */
const PROFILE_ROLE: Record<WorkHomeProfile, TestRole> = {
  sales: "SALES_STAFF",
  "sales-lead": "SALES_MANAGER",
  finance: "ACCOUNTANT",
  operations: "WAREHOUSE_MANAGER",
};

interface Target {
  ui: () => ReactElement;
  /**
   * Quyền mở màn + đọc danh sách mà bộ quyền test của vai trò còn thiếu (`ROLE_PERMISSIONS` không chép mọi mã của BE).
   * Không bao giờ thêm quyền đặc trưng của hồ sơ (lập báo giá, duyệt giá, lập phiếu thu): hồ sơ phải giữ nguyên.
   */
  extra?: readonly PermissionCode[];
  /** Endpoint danh sách của màn — vắng = endpoint hàng đếm (khác khi hàng đọc endpoint đếm riêng, Q-7). */
  endpoint?: string;
  /** Câu trả lời rỗng của endpoint đó (mặc định một trang rỗng). */
  empty?: () => unknown;
  /** Các lệnh khác màn phải đọc xong rồi mới vẽ danh sách. */
  also?: Record<string, () => unknown>;
  /** Lần gọi của bảng — bỏ lần đếm phụ của màn (vd số trên tab, `size=1`). */
  isTableCall?: (params: Record<string, string>) => boolean;
  /** Màn gọi BE bằng `api.request({ url, params })` thay vì `api.get` (vd tồn kho, `inventoryRequest`). */
  viaRequest?: boolean;
}

const notCountCall = (params: Record<string, string>) => params.size !== "1";

const TARGETS: Record<string, Target> = {
  [BANK_TRANSACTION_ROUTES.list]: {
    ui: () => <BankTransactionList />,
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.chat.list]: {
    ui: () => <ChatInbox />,
    // Hàng chat của quản lý cần quyền giám sát (bộ quyền test của SALES_MANAGER chưa có); hàng "Khách đang chờ trả lời"
    // của Sale gửi đúng `awaitingReply=true`, không cờ phạm vi
    extra: [CHAT_PERMISSIONS.superviseRead],
  },
  [ADMIN_ROUTES.quotes.list]: { ui: () => <QuoteList />, isTableCall: notCountCall },
  [CONTRACT_ESIGN_PATHS.route]: {
    ui: () => <ContractList />,
    extra: [SALES_CONTRACT_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.orderProgress]: {
    ui: () => <OrderProgressPage />,
    extra: [PRODUCTION_SCHEDULE_PERMISSIONS.viewPage, PRODUCTION_SCHEDULE_PERMISSIONS.read],
    empty: () => ({ rows: bePage([]), orderCount: 0 }),
  },
  [ADMIN_ROUTES.designProjectQuoteRequests.list]: {
    ui: () => <ProjectQuoteRequestList />,
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.designSalesReviews.list]: {
    ui: () => <SalesReviewList />,
    extra: [DESIGN_SALES_REVIEW_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  // Khối "Cần giao người phụ trách" ở đầu trang; hai lần đếm cỡ 1 là số cạnh tên nhóm
  [SALES_ROUTES.assignment]: {
    ui: () => <AssignmentPage />,
    extra: [SALES_WORKLOAD_PERMISSIONS.read, SALES_OWNER_PERMISSIONS.update],
    also: { "/sales/workload": () => [], "/customers/sales-agents": () => [] },
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.orders.cancellationRequests]: {
    ui: () => <CancellationRequestList />,
    extra: [CANCELLATION_REQUEST_PERMISSIONS.read],
  },
  // Hàng đọc số đếm Q-7; màn đọc danh sách Q-6 với cùng `status` + `responsibleToMe` (danh sách không phân trang)
  [ADMIN_ROUTES.orders.deliveryFailures]: {
    ui: () => <DeliveryFailureList />,
    extra: [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read],
    endpoint: "/orders/delivery-failures",
    empty: () => [],
  },
  [RETURN_ROUTES.list]: {
    ui: () => <ReturnList />,
    extra: [RMA_PERMISSIONS.viewPage, RMA_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [PAYMENT_ROUTES.installments.list]: {
    ui: () => <InstallmentList />,
    extra: [PAYMENT_INSTALLMENT_PERMISSIONS.viewPage, PAYMENT_INSTALLMENT_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [PAYMENT_ROUTES.refunds.list]: {
    ui: () => <RefundList />,
    extra: [PAYMENT_REFUND_PERMISSIONS.viewPage, PAYMENT_REFUND_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [EINVOICE_ROUTES.list]: {
    ui: () => <EInvoiceList />,
    extra: [EINVOICE_PERMISSIONS.viewPage, EINVOICE_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.paymentSchedules]: {
    ui: () => <PaymentScheduleQueue />,
    extra: [PAYMENT_SCHEDULE_PERMISSIONS.read, PAYMENT_SCHEDULE_PERMISSIONS.approve],
  },
  // Kho và sản xuất — bộ quyền test của Quản lý kho chưa chép các mã kho / vận chuyển của BE
  [ADMIN_ROUTES.receipts.list]: {
    ui: () => <ReceiptList />,
    extra: [GOODS_RECEIPT_PERMISSIONS.viewPage, GOODS_RECEIPT_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [RETURN_ROUTES.receipts.list]: {
    ui: () => <ReturnReceiptList />,
    extra: [GOODS_RECEIPT_PERMISSIONS.viewPage, GOODS_RECEIPT_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [INVENTORY_ROUTES.adjustments]: {
    ui: () => <AdjustmentList />,
    extra: [INVENTORY_PERMISSIONS.adjustmentViewPage, INVENTORY_PERMISSIONS.adjustmentRead],
    isTableCall: notCountCall,
    viaRequest: true,
  },
  [ADMIN_ROUTES.shipments.list]: {
    ui: () => <ShipmentList />,
    extra: [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.loads.list]: {
    ui: () => <LoadList />,
    extra: [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  [ADMIN_ROUTES.productionOrders.list]: {
    ui: () => <ProductionWorkspace />,
    isTableCall: notCountCall,
  },
  // Soát luồng L4 (BE-API): danh sách đơn đọc `responsibleToMe` + `awaitingShippingWarehouse` từ URL
  [ADMIN_ROUTES.orders.list]: {
    ui: () => <OrderList />,
    extra: [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read],
    isTableCall: notCountCall,
  },
  // Soát luồng L7: hàng đọc `total` của cùng lệnh mà màn đọc (không phân trang, chỉ `limit`)
  [ADMIN_ROUTES.orders.releasableBatches]: {
    ui: () => <ReleasableBatchList />,
    extra: [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.release],
    empty: () => ({ total: 0, truncated: false, items: [] }),
  },
  [ADMIN_ROUTES.designReviewRounds.list]: {
    ui: () => <ReviewRoundList />,
    extra: [DESIGN_PERMISSIONS.viewPage, DESIGN_PERMISSIONS.read, DESIGN_PERMISSIONS.approve],
    isTableCall: notCountCall,
  },
  // Yêu cầu xin giá (HOP-DONG-API §2.1): `status` / `step` / `overdue` / `responsibleToMe` trên URL = tham số BE
  [ADMIN_ROUTES.pricingRequests.list]: {
    ui: () => <PricingRequestList />,
    extra: [PRICING_REQUEST_PERMISSIONS.viewPage, PRICING_REQUEST_PERMISSIONS.read],
  },
  [ADMIN_ROUTES.pricingRoutes.list]: {
    ui: () => <PricingRequestList mode="routing" />,
    extra: [
      PRICING_REQUEST_PERMISSIONS.read,
      PRICING_ROUTE_PERMISSIONS.viewPage,
      PRICING_ROUTE_PERMISSIONS.read,
    ],
  },
  // Giá vốn & khung giá: khoá URL `expiring` → BE `expiringWithinDays` (tab "Bảng giá vốn", mặc định)
  [ADMIN_ROUTES.costSheets.list]: {
    ui: () => <CostSheetList />,
    extra: [COST_SHEET_PERMISSIONS.viewPage, COST_SHEET_PERMISSIONS.read],
  },
  // Bộ khuôn: khoá URL `expiring` → BE `expiringWithinDays` (hàng "Khuôn sắp hết hạn" của Điều phối sản xuất)
  [ADMIN_ROUTES.plateSets.list]: {
    ui: () => <PlateSetList />,
    extra: [PLATE_SET_PERMISSIONS.viewPage, PLATE_SET_PERMISSIONS.read],
  },
};

/**
 * Quyền thêm cho một hàng của bộ "kho và sản xuất": các ô của dải cũ (chat, yêu cầu báo giá, báo giá) chỉ hiện với người
 * "Tất cả chức năng" còn giữ quyền đó — Quản lý kho trong bộ quyền test không có, nên thêm đúng quyền mở màn + đọc.
 */
const ROW_EXTRA: Record<string, readonly PermissionCode[]> = {
  "operations:awaiting-reply": [CHAT_PERMISSIONS.viewPage, CHAT_PERMISSIONS.read],
  "operations:quote-requests-open": [
    DESIGN_QUOTE_REQUEST_PERMISSIONS.viewPage,
    DESIGN_QUOTE_REQUEST_PERMISSIONS.read,
  ],
  "operations:quote-expiring": [QUOTE_PERMISSIONS.viewPage, QUOTE_PERMISSIONS.read],
  // Điều phối sản xuất: mở lịch (tab "Cần lập") + lập đơn sản xuất
  "operations:po-needed": [
    PRODUCTION_SCHEDULE_PERMISSIONS.viewPage,
    PRODUCTION_SCHEDULE_PERMISSIONS.read,
    PRODUCTION_ORDER_PERMISSIONS.viewPage,
    PRODUCTION_ORDER_PERMISSIONS.read,
    PRODUCTION_ORDER_PERMISSIONS.create,
  ],
};

/**
 * Hàng mà màn đích đọc endpoint khác lệnh đếm nhưng cùng tập dòng: "Cần lập đơn sản xuất" đếm bằng bản tóm tắt
 * `/production-schedule/short-batches` (BE-API L5: "items are exactly the schedule's shortBatches rows"), tab "Cần lập"
 * đọc `shortBatches` của `/production-schedule` — cùng (không) bộ lọc.
 */
const ROW_TARGET: Record<string, Partial<Target>> = {
  "operations:po-needed": {
    endpoint: "/production-schedule",
    empty: () => ({ productionOrders: [], shortBatches: [], truncated: false }),
  },
};

/** Tham số không phải bộ lọc: trang, cỡ trang, trần danh sách không phân trang. */
const PAGING = new Set(["page", "size", "limit"]);

/**
 * Tham số một lần gọi như BE nhận: `URLSearchParams` hay object đều thành `{tên: chuỗi}`; giá trị lặp (`status=A&status=B`)
 * hoặc mảng gộp bằng dấu phẩy — Spring gắn cả hai dạng vào cùng một `List` (hàng trả hàng đếm `status=A,B,…`).
 */
function sentParams(config: unknown): Record<string, string> {
  const raw = (config as { params?: unknown } | undefined)?.params;
  const pairs: [string, string][] = [];
  if (raw instanceof URLSearchParams) pairs.push(...raw.entries());
  else if (raw && typeof raw === "object")
    for (const [key, value] of Object.entries(raw)) {
      if (value === undefined || value === null || value === "") continue;
      for (const item of Array.isArray(value) ? value : [value]) pairs.push([key, String(item)]);
    }
  const out: Record<string, string> = {};
  for (const [key, value] of pairs) out[key] = key in out ? `${out[key]},${value}` : value;
  return out;
}

const TODAY = "2026-11-29";
const PROFILES = ["sales", "sales-lead", "finance", "operations"] as const;
const allRows = PROFILES.flatMap((profile) =>
  workQueueCards(profile, TODAY).flatMap((card) => card.rows.map((row) => ({ profile, row }))),
);
const rows = allRows.filter(({ row }) => row.route in TARGETS);

describe("§E2 — màn mở từ link gửi đúng tham số BE của lệnh đếm", () => {
  it("phủ các hàng của mọi màn đích có lệnh đếm theo bộ lọc", () => {
    const keys = rows.map(({ row }) => row.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "bank-received",
        "bank-needs-review",
        "awaiting-reply",
        "chats-escalated",
        "quote-changes-requested",
        "quote-accepted",
        "quote-expiring",
        "contract-draft-rejected",
        "contract-awaiting-customer",
        "contract-awaiting-company",
        "samples-awaiting-customer",
        "orders-with-delay-alert",
        "orders-awaiting-warehouse",
        "orders-draft",
        "designs-to-review",
        "customers-need-assignment",
        "customers-unassigned",
        "project-ready",
        "project-waiting-design",
        "cancellations-pending",
        "deliveries-to-decide",
        "returns-open",
        "installments-owing",
        "installments-overdue",
        "refunds-outstanding",
        "payment-schedules-awaiting",
        "invoices-buyer-incomplete",
        "invoices-email-missing",
        "receipts-draft",
        "return-receipts-draft",
        "adjustments-pending",
        "shipments-ready",
        "loads-planned",
        "loads-assigned",
        "production-drafts",
        "design-review-rounds",
        "po-needed",
        "batches-releasable",
        "plate-sets-expiring",
        "pricing-awaiting-cost",
        "pricing-cost-overdue",
        "pricing-awaiting-route",
        "pricing-costed",
        "cost-sheets-expiring",
      ]),
    );
  });

  it.each(rows.map(({ profile, row }) => [`${profile} · ${row.key}`, profile, row] as const))(
    "%s",
    async (_name, profile, row: WorkQueueRow) => {
      const target = { ...TARGETS[row.route]!, ...ROW_TARGET[`${profile}:${row.key}`] };
      const role = PROFILE_ROLE[profile];
      const endpoint = target.endpoint ?? row.path;
      const { get } = mockApi(
        role,
        { get: { ...target.also, [endpoint]: target.empty ?? (() => bePage([])) } },
        { extra: [...(target.extra ?? []), ...(ROW_EXTRA[`${profile}:${row.key}`] ?? [])] },
      );
      const request = vi
        .spyOn(api, "request")
        .mockImplementation(async () => ({ status: 200, data: bePage([]) }));
      const href = workQueueHref(row);
      renderScreen(target.ui(), role, new URL(href, "http://bo.test").search);
      const first = await vi.waitFor(
        () => {
          const calls: [unknown, unknown][] = target.viaRequest
            ? request.mock.calls.map(([config]) => [config.url, config])
            : get.mock.calls.map(([url, config]) => [url, config]);
          const call = calls
            .filter(([url]) => url === endpoint)
            .map(([, config]) => sentParams(config))
            .find(target.isTableCall ?? (() => true));
          if (!call) throw new Error(`chưa gọi ${endpoint}`);
          return call;
        },
        { timeout: 4000 },
      );
      const sent = Object.fromEntries(Object.entries(first).filter(([key]) => !PAGING.has(key)));
      expect(sent).toEqual(
        endpoint === "/chat/conversations" ? { ...row.params, sort: "UPDATED" } : row.params,
      );
      // Màn không gọi trước một lần với mặc định khác rồi mới gọi đúng (§E2 "không hiện số sai")
      expect(screen.queryByText("Không có mock")).toBeNull();
    },
  );
});
