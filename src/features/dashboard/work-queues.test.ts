/**
 * Mỗi hàng việc của "Việc của bạn" (HOP-DONG-API-1 §E2) đếm bằng MỘT lệnh BE và link của nó mở danh sách với đúng tên
 * và giá trị tham số BE đó — số trên thẻ bằng số dòng danh sách mở ra (C-Q "count equals list").
 */
import { describe, expect, it } from "vitest";

import { WORK_QUEUE_LIMITS } from "@/constants/dashboard";

import { isUnpagedRow } from "./work-queue-row";
import { workQueueCards, workQueueHref, workQueueRequestParams } from "./work-queues";

import type { WorkQueueRow } from "./work-queues";

const TODAY = "2026-11-29";
const PROFILES = ["sales", "sales-lead", "finance", "operations"] as const;

const rowsOf = (profile: (typeof PROFILES)[number]) =>
  workQueueCards(profile, TODAY).flatMap((card) => card.rows);
const queryOf = (href: string) =>
  Object.fromEntries(new URL(href, "http://bo.test").searchParams.entries());
const pathOf = (href: string) => new URL(href, "http://bo.test").pathname;

/** Hàng mà màn đích dùng khoá URL riêng (§E2): chat dùng `awaitingReply=1`; hàng chờ công nợ mở đúng tab. */
const OWN_URL_KEYS: Record<string, Record<string, string>> = {
  "awaiting-reply": { awaitingReply: "1" },
  "contract-credit-reviews": { tab: "contracts" },
  "credit-holds": { tab: "orders" },
  // Đơn hàng: `status` trên URL là tên FE ("Draft") → BE `status=DRAFT`
  "orders-draft": { status: "Draft", responsibleToMe: "true" },
  // Phiếu nhận: `status` trên URL là nhãn FE ("Draft") → BE `status=DRAFT`
  "receipts-draft": { status: "Draft" },
  // Phiếu nhập hàng hoàn: tab "Đang nhận" (mặc định) gửi `status=DRAFT`
  "return-receipts-draft": { tab: "draft" },
  // Đơn sản xuất: tab "Tất cả" (không có tab thì mở "Cần lập") + `status=DRAFT`
  "production-drafts": { tab: "all", status: "DRAFT" },
  // Soát luồng L5: tab "Cần lập" của trang Đơn sản xuất (cùng các dòng `shortBatches` mà bản tóm tắt đếm)
  "po-needed": { tab: "batches" },
  // Giá vốn / bộ khuôn: màn giữ `expiringWithinDays` của BE ở khoá URL `expiring`
  "cost-sheets-expiring": { expiring: "7" },
  "plate-sets-expiring": { expiring: "30" },
  // HOP-DONG-API-L6 D, E: danh sách chờ Kế toán nhập phí không phân trang, tự tải `limit` của nó — link không mang tham số
  "redelivery-fees-pending": {},
  "redelivery-refunds-owed": {},
  "address-surcharges-pending": {},
};

describe.each(PROFILES)(
  "hồ sơ %s — link mở danh sách với đúng tham số BE của lệnh đếm",
  (profile) => {
    it.each(rowsOf(profile).map((row) => [row.key, row] as const))(
      "%s",
      (_key, row: WorkQueueRow) => {
        const href = workQueueHref(row);
        expect(pathOf(href)).toBe(row.route);
        expect(queryOf(href)).toEqual(OWN_URL_KEYS[row.key] ?? row.params);
        // Một lệnh BE: trang cỡ 1 (đọc totalElements / rows.totalElements / orderCount) hoặc endpoint đếm riêng
        const request = workQueueRequestParams(row);
        expect(request).toEqual(
          isUnpagedRow(row) ? row.params : { page: "0", size: "1", ...row.params },
        );
      },
    );
  },
);

describe("hàng việc theo bảng §E2", () => {
  it("Kinh doanh: mọi hàng chỉ đếm khách mình phụ trách / đang lo thay (lead, chat, lượt thiết kế: BE tự lọc)", () => {
    const rows = rowsOf("sales");
    expect(rows.map((row) => row.key)).toEqual([
      "awaiting-reply",
      "internal-questions",
      "assigned-leads",
      "designs-to-review",
      "project-ready",
      "project-waiting-design",
      "pricing-costed",
      "pricing-returned",
      "quote-changes-requested",
      "quote-accepted",
      "quote-unanswered",
      "quote-expiring",
      "orders-draft",
      "contract-draft-rejected",
      "contract-awaiting-customer",
      "contract-awaiting-company",
      "samples-awaiting-customer",
      "orders-with-delay-alert",
      "cancellations-pending",
      "deliveries-to-decide",
      "deliveries-overdue",
      "shortfalls-to-choose",
      "shortfalls-to-execute",
      "returns-open",
      "installments-owing",
      "installments-overdue",
      "invoices-buyer-incomplete",
      "invoices-email-missing",
    ]);
    const scopedByServer = [
      "awaiting-reply",
      "internal-questions",
      "assigned-leads",
      "designs-to-review",
    ];
    for (const row of rows.filter((r) => !scopedByServer.includes(r.key)))
      expect(row.params.responsibleToMe, row.key).toBe("true");
    // BE `awaitingReply`: phạm vi riêng (được giao hoặc khách mình lo hôm nay), không đi kèm `mine` / `unread`
    expect(rows.find((row) => row.key === "awaiting-reply")?.params).toEqual({
      awaitingReply: "true",
    });
  });

  it("việc Sale từng phải tự nhớ: lượt thiết kế chờ xem mở trang của nó, đơn nháp mở danh sách đơn", () => {
    const sales = rowsOf("sales");
    const href = (key: string) =>
      workQueueHref(sales.find((row) => row.key === key) as WorkQueueRow);
    expect(href("designs-to-review")).toBe("/admin/design-sales-reviews?status=WAITING");
    expect(href("orders-draft")).toBe("/admin/orders?status=Draft&responsibleToMe=true");
    // Chỉ người đọc được hợp đồng: việc còn lại của đơn nháp là gửi hợp đồng cho khách
    expect(sales.find((row) => row.key === "orders-draft")?.permissions).toContain(
      "sales-contracts:READ",
    );
  });

  it("khách cần giao mở trang Phân công khách, đúng nhóm đã đếm", () => {
    const lead = rowsOf("sales-lead");
    const href = (key: string) =>
      workQueueHref(lead.find((row) => row.key === key) as WorkQueueRow);
    expect(href("customers-need-assignment")).toBe(
      "/admin/sales/assignment?salesOwnerState=NEEDS_ASSIGNMENT",
    );
    expect(href("customers-unassigned")).toBe("/admin/sales/assignment?salesOwnerState=UNASSIGNED");
  });

  it("báo giá sắp hết hạn: `validUntilTo` = ngày làm việc Việt Nam + 3 (thay cách quét 100 báo giá ở FE)", () => {
    const expiring = rowsOf("sales").find((row) => row.key === "quote-expiring");
    expect(expiring?.params).toEqual({
      status: "SENT",
      validUntilTo: "2026-12-02",
      responsibleToMe: "true",
    });
    expect(workQueueHref(expiring as WorkQueueRow)).toBe(
      "/admin/quotes?status=SENT&validUntilTo=2026-12-02&responsibleToMe=true",
    );
  });

  it("trường đếm theo endpoint: G-1 mẫu = rows.totalElements, rủi ro = orderCount; Q-7 = count", () => {
    const sales = rowsOf("sales");
    expect(sales.find((row) => row.key === "samples-awaiting-customer")?.field).toBe(
      "rows.totalElements",
    );
    expect(sales.find((row) => row.key === "orders-with-delay-alert")?.field).toBe("orderCount");
    const failures = sales.find((row) => row.key === "deliveries-to-decide");
    expect(failures?.field).toBe("count");
    expect(failures?.path).toBe("/orders/delivery-failures/count");
    // D58 §2.I: ô quá hạn đếm cùng endpoint với overdue=true, link mở đúng bộ lọc của danh sách
    const overdue = sales.find((row) => row.key === "deliveries-overdue");
    expect(overdue?.field).toBe("count");
    expect(overdue?.params).toEqual({ status: "OPEN", overdue: "true", responsibleToMe: "true" });
    expect(workQueueHref(overdue as WorkQueueRow)).toBe(
      "/admin/orders/delivery-failures?status=OPEN&overdue=true&responsibleToMe=true",
    );
    expect(rowsOf("sales-lead").find((row) => row.key === "orders-at-risk")?.field).toBe(
      "orderCount",
    );
  });

  it("Quản lý kinh doanh, Kế toán, kho và sản xuất không đếm theo khách phụ trách (họ thấy toàn bộ hàng chờ)", () => {
    for (const row of [...rowsOf("sales-lead"), ...rowsOf("finance"), ...rowsOf("operations")])
      expect(row.params.responsibleToMe, row.key).toBeUndefined();
  });

  it("BE #569: không còn hàng 'Chuyến xe chờ duyệt vượt ngân sách' ở hồ sơ nào", () => {
    for (const profile of PROFILES)
      expect(rowsOf(profile).some((row) => row.key === "freight-overrun-pending")).toBe(false);
  });

  it("mỗi hàng có quyền riêng (ẩn khi thiếu), không có hàng nào mở cho mọi người", () => {
    for (const profile of PROFILES)
      for (const row of rowsOf(profile)) expect(row.permissions.length, row.key).toBeGreaterThan(0);
  });
});

describe("kho và sản xuất — chỉ hàng có màn lọc đúng tham số và đếm được bằng trang cỡ 1", () => {
  const ops = rowsOf("operations");

  it("đúng bộ hàng đã kiểm ở BE (origin/develop) và màn đích", () => {
    expect(ops.map((row) => [row.key, row.path, row.params])).toEqual([
      // Ô của dải cũ (RoleKpis) còn áp dụng cho người "Tất cả chức năng"
      ["awaiting-reply", "/chat/conversations", { awaitingReply: "true" }],
      ["quote-requests-open", "/design-project-quote-requests", { status: "OPEN" }],
      ["quote-expiring", "/quotes", { status: "SENT", validUntilTo: "2026-12-02" }],
      ["installments-owing", "/installments", { owing: "true" }],
      ["installments-overdue", "/installments", { owing: "true", overdue: "true" }],
      ["credit-holds", "/orders/credit-holds", {}],
      ["receipts-draft", "/goods-receipts", { status: "DRAFT" }],
      ["return-receipts-draft", "/goods-receipts/returns", { status: "DRAFT" }],
      ["adjustments-pending", "/inventory/adjustments", { status: "PENDING_APPROVAL" }],
      ["batches-releasable", "/orders/releasable-batches", { status: "RELEASABLE" }],
      ["shipments-ready", "/fulfillment/shipments", { status: "READY_TO_DISPATCH" }],
      ["loads-planned", "/fulfillment/loads", { status: "PLANNED" }],
      ["loads-assigned", "/fulfillment/loads", { status: "ASSIGNED" }],
      ["po-needed", "/production-schedule/short-batches", {}],
      ["production-drafts", "/production-orders", { status: "DRAFT" }],
      ["sample-needs-media", "/production-orders/sample-queue", { state: "NEEDS_MEDIA" }],
      ["sample-needs-round", "/production-orders/sample-queue", { state: "NEEDS_ROUND" }],
      ["sample-reprint", "/production-orders/sample-queue", { state: "REPRINT_REQUESTED" }],
      [
        "sample-awaiting-customer",
        "/production-orders/sample-queue",
        { state: "AWAITING_CUSTOMER" },
      ],
      ["design-review-rounds", "/design-review-rounds", { status: "WAITING" }],
      ["pricing-awaiting-route", "/pricing-requests", { step: "ROUTING" }],
      ["pricing-route-overdue", "/pricing-requests", { step: "ROUTING", overdue: "true" }],
      ["orders-awaiting-warehouse", "/orders", { awaitingShippingWarehouse: "true" }],
      ["plate-sets-expiring", "/plate-sets", { expiringWithinDays: "30" }],
    ]);
    // Hai hàng của soát luồng đọc bản tóm tắt của BE (`total`, `total - awaitingShippingWarehouse`), còn lại trang cỡ 1
    const summaries: Record<string, string> = {
      "batches-releasable": "total",
      "po-needed": "drawableTotal",
    };
    for (const row of ops) expect(row.field, row.key).toBe(summaries[row.key] ?? "totalElements");
    expect(ops.map((row) => row.key)).toEqual([...new Set(ops.map((row) => row.key))]);
  });

  it("link: đúng màn và khoá URL của màn", () => {
    const href = (key: string) => {
      const found = ops.find((row) => row.key === key);
      return found ? workQueueHref(found) : "";
    };
    expect(href("receipts-draft")).toBe("/admin/receipts?status=Draft");
    expect(href("return-receipts-draft")).toBe("/admin/receipts/returns?tab=draft");
    expect(href("adjustments-pending")).toBe(
      "/admin/inventory/adjustments?status=PENDING_APPROVAL",
    );
    expect(href("shipments-ready")).toBe("/admin/shipments?status=READY_TO_DISPATCH");
    expect(href("loads-assigned")).toBe("/admin/loads?status=ASSIGNED");
    expect(href("production-drafts")).toBe("/admin/production-orders?tab=all&status=DRAFT");
    // Đếm và mở đúng vòng đang chờ: BE mặc định trả cả vòng đã quyết
    expect(href("design-review-rounds")).toBe("/admin/design-review-rounds?status=WAITING");
    expect(href("po-needed")).toBe("/admin/production-orders?tab=batches");
    // Việc mẫu in (D137): đúng ngăn của màn
    expect(href("sample-needs-round")).toBe(
      "/admin/production-orders/sample-queue?state=NEEDS_ROUND",
    );
    expect(href("sample-awaiting-customer")).toBe(
      "/admin/production-orders/sample-queue?state=AWAITING_CUSTOMER",
    );
    // Màn đích mở ở Tất cả: liên kết mang lọc để tập hiện ra là tập hàng việc đếm
    expect(href("batches-releasable")).toBe("/admin/orders/releasable-batches?status=RELEASABLE");
  });

  it("quyền gồm cả quyền làm việc của hàng (không hứa việc người xem không làm được)", () => {
    const codes = (key: string) => ops.find((row) => row.key === key)?.permissions;
    expect(codes("adjustments-pending")).toContain("inventory-stock-adjustments:APPROVE");
    expect(codes("loads-planned")).toContain("fulfillment-dispatch:UPDATE");
    expect(codes("shipments-ready")).toContain("fulfillment-load-plans:CREATE");
    expect(codes("production-drafts")).toContain("production-orders:UPDATE");
    // Trang "Việc mẫu in" chỉ cần READ (như BE `ProductionSampleQueueController`); hàng việc thêm UPDATE
    expect(codes("sample-reprint")).toEqual(["production-orders:READ", "production-orders:UPDATE"]);
    expect(codes("design-review-rounds")).toEqual(["design-designs:APPROVE"]);
    // Soát luồng: chỉ người lập được đơn sản xuất / ra lệnh xuất kho
    expect(codes("po-needed")).toContain("production-orders:CREATE");
    expect(codes("batches-releasable")).toEqual(["sales-order-releases:UPDATE"]);
  });
});

describe("đợt báo giá theo giá vốn — đếm bằng danh sách của màn đích (BE không có lệnh đếm riêng)", () => {
  const find = (profile: (typeof PROFILES)[number], key: string) =>
    rowsOf(profile).find((row) => row.key === key) as WorkQueueRow;

  it("Kế toán: yêu cầu xin giá chờ giá vốn và phần quá hạn, giá vốn sắp hết hạn", () => {
    const waiting = find("finance", "pricing-awaiting-cost");
    const overdue = find("finance", "pricing-cost-overdue");
    const expiring = find("finance", "cost-sheets-expiring");
    expect([waiting.path, waiting.params]).toEqual(["/pricing-requests", { step: "COSTING" }]);
    expect(overdue.params).toEqual({ step: "COSTING", overdue: "true" });
    expect(workQueueHref(waiting)).toBe("/admin/sales/pricing-requests?step=COSTING");
    expect(find("finance", "route-changes-to-cost")).toBeUndefined();
    expect([expiring.path, expiring.params]).toEqual(["/cost-sheets", { expiringWithinDays: "7" }]);
    expect(workQueueHref(expiring)).toBe("/admin/cost-sheets?expiring=7");
    // Người nhập giá vốn — Sale đọc được yêu cầu nhưng không có CREATE giá vốn
    expect(waiting.permissions).toContain("sales-cost-sheets:CREATE");
    expect(expiring.permissions).toEqual([
      "sales-cost-sheets:VIEW_PAGE",
      "sales-cost-sheets:READ",
      "sales-cost-sheets:CREATE",
    ]);
  });

  it("Quản lý kinh doanh: giá vốn sắp hết hạn với quyền của trang (chỉ theo dõi)", () => {
    const expiring = find("sales-lead", "cost-sheets-expiring");
    expect(expiring.params).toEqual({ expiringWithinDays: "7" });
    expect(expiring.permissions).toEqual(["sales-cost-sheets:VIEW_PAGE", "sales-cost-sheets:READ"]);
  });

  it("Điều phối sản xuất: khuôn sắp hết hạn, đòi cả quyền gia hạn / làm lại", () => {
    const plates = find("operations", "plate-sets-expiring");
    expect(workQueueHref(plates)).toBe("/admin/plate-sets?expiring=30");
    expect(plates.permissions).toEqual([
      "production-plate-sets:VIEW_PAGE",
      "production-plate-sets:READ",
      "production-plate-sets:UPDATE",
    ]);
  });

  it("số ngày trên nhãn khớp số ngày gửi BE", () => {
    expect(find("finance", "cost-sheets-expiring").label).toContain(
      `≤ ${WORK_QUEUE_LIMITS.costSheetExpiringDays} ngày`,
    );
    expect(find("operations", "plate-sets-expiring").label).toContain(
      `≤ ${WORK_QUEUE_LIMITS.plateSetExpiringDays} ngày`,
    );
  });
});
