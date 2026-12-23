/**
 * Menu theo hồ sơ công việc (HOP-DONG-API-1 §E1) tính trên ảnh chụp quyền thật của VPS ngày 29/11
 * (`grants-vps-20261129.txt`, ba vai trò kinh doanh / quản lý kinh doanh / kế toán) đã áp migration
 * V20270130000100 (§B2: cấp + thu + bỏ `customer-customers:APPROVE`). Fixture nằm trong file test nên không bị
 * `no-role-gating.test.ts` quét; khoá theo tên công việc, không theo tên vai trò.
 */
import { describe, expect, it } from "vitest";

import { NAV_GROUPS, navItemVisibility, resolveNav } from "./BackofficeShell";
import { matchingWorkProfiles, WORK_PROFILES } from "./work-profiles";

import type { NavGroup } from "./BackofficeShell";
import type { WorkProfileChoice, WorkProfileKey } from "./work-profiles";
import type { PermissionCode } from "@/lib/auth/me-permissions";

const GRANTS_20261129: Record<"sale" | "salesManager" | "accountant", readonly PermissionCode[]> = {
  sale: [
    "assistant-conversations:CREATE",
    "assistant-conversations:READ",
    "assistant-conversations:VIEW_PAGE",
    "catalog-standard-prices:READ",
    "catalog-standard-prices:VIEW_PAGE",
    "chat-canned-responses:CREATE",
    "chat-canned-responses:DELETE",
    "chat-canned-responses:READ",
    "chat-canned-responses:UPDATE",
    "chat-canned-responses:VIEW_PAGE",
    "chat-conversations:CREATE",
    "chat-conversations:READ",
    "chat-conversations:UPDATE",
    "chat-conversations:VIEW_PAGE",
    "customer-addresses:CREATE",
    "customer-addresses:DELETE",
    "customer-addresses:READ",
    "customer-addresses:UPDATE",
    "customer-addresses:VIEW_PAGE",
    "customer-credit-profiles:READ",
    "customer-credit-profiles:VIEW_PAGE",
    "customer-credit-requests:CREATE",
    "customer-credit-requests:READ",
    "customer-credit-requests:UPDATE",
    "customer-credit-requests:VIEW_PAGE",
    "customer-customers:CREATE",
    "customer-customers:READ",
    "customer-customers:UPDATE",
    "customer-customers:VIEW_PAGE",
    "customer-legal-profiles:READ",
    "customer-legal-profiles:UPDATE",
    "customer-payment-schedules:READ",
    "customer-payment-schedules:UPDATE",
    "customer-sales-owners:READ",
    "customer-segments:READ",
    "customer-segments:VIEW_PAGE",
    "delay-alerts:READ",
    "delivery-delay-alerts:READ",
    "design-designs:CREATE",
    "design-designs:READ",
    "design-designs:UPDATE",
    "design-designs:VIEW_PAGE",
    "design-quote-requests:READ",
    "design-quote-requests:UPDATE",
    "design-quote-requests:VIEW_PAGE",
    "design-snapshots:READ",
    "einvoice-mails:UPDATE",
    "einvoices:READ",
    "einvoices:VIEW_PAGE",
    "fulfillment-delivery-documents:READ",
    "inventory-lot-traces:READ",
    "inventory-lot-traces:VIEW_PAGE",
    "notification-notifications:READ",
    "notification-notifications:UPDATE",
    "notification-notifications:VIEW_PAGE",
    "payment-installments:READ",
    "payment-installments:VIEW_PAGE",
    "payment-refunds:READ",
    "payment-refunds:VIEW_PAGE",
    "product-attributes:READ",
    "product-attributes:VIEW_PAGE",
    "product-products:CREATE",
    "product-products:READ",
    "product-products:UPDATE",
    "product-products:VIEW_PAGE",
    "product-variants:CREATE",
    "product-variants:READ",
    "product-variants:UPDATE",
    "product-variants:VIEW_PAGE",
    "production-orders:READ",
    "production-orders:VIEW_PAGE",
    "production-schedule:READ",
    "production-schedule:VIEW_PAGE",
    "reporting-receivables:READ",
    "reporting-receivables:VIEW_PAGE",
    "sales-contracts:APPROVE",
    "sales-contracts:CREATE",
    "sales-contracts:READ",
    "sales-contracts:UPDATE",
    "sales-leads:READ",
    "sales-leads:UPDATE",
    "sales-lost-shipment-closures:APPROVE",
    "sales-order-addresses:UPDATE",
    "sales-order-cancellations:READ",
    "sales-order-cancellations:UPDATE",
    "sales-order-credit-holds:READ",
    "sales-order-credit-holds:VIEW_PAGE",
    "sales-order-delivery-batches:READ",
    "sales-order-holds:UPDATE",
    "sales-order-partial-shipments:UPDATE",
    "sales-order-shipping-warehouses:READ",
    "sales-order-shipping-warehouses:UPDATE",
    "sales-orders:CREATE",
    "sales-orders:READ",
    "sales-orders:UPDATE",
    "sales-orders:VIEW_PAGE",
    "sales-quote-conversions:CREATE",
    "sales-quotes:CREATE",
    "sales-quotes:READ",
    "sales-quotes:UPDATE",
    "sales-quotes:VIEW_PAGE",
    "sales-rma-custody:CREATE",
    "sales-rma-custody:READ",
    "sales-rma-resolutions:UPDATE",
    "sales-rmas:APPROVE",
    "sales-rmas:CREATE",
    "sales-rmas:READ",
    "sales-rmas:UPDATE",
    "sales-rmas:VIEW_PAGE",
    "staff-covers:CREATE",
    "staff-covers:READ",
    "staff-covers:UPDATE",
    "warehouse-warehouses:READ",
  ],
  salesManager: [
    "assistant-conversations:CREATE",
    "assistant-conversations:READ",
    "assistant-conversations:VIEW_PAGE",
    "assistant-usage:READ",
    "catalog-listings:UPDATE",
    "catalog-standard-prices:CREATE",
    "catalog-standard-prices:DELETE",
    "catalog-standard-prices:READ",
    "catalog-standard-prices:UPDATE",
    "catalog-standard-prices:VIEW_PAGE",
    "chat-canned-responses:CREATE",
    "chat-canned-responses:DELETE",
    "chat-canned-responses:READ",
    "chat-canned-responses:UPDATE",
    "chat-canned-responses:VIEW_PAGE",
    "chat-conversations:CREATE",
    "chat-conversations:READ",
    "chat-conversations:UPDATE",
    "chat-conversations:VIEW_PAGE",
    "chat-supervision:READ",
    "chat-supervision:UPDATE",
    "chat-supervision:VIEW_PAGE",
    "customer-addresses:CREATE",
    "customer-addresses:DELETE",
    "customer-addresses:READ",
    "customer-addresses:UPDATE",
    "customer-addresses:VIEW_PAGE",
    "customer-credit-profiles:READ",
    "customer-credit-requests:READ",
    "customer-credit-requests:VIEW_PAGE",
    "customer-customers:CREATE",
    "customer-customers:READ",
    "customer-customers:UPDATE",
    "customer-customers:VIEW_PAGE",
    "customer-legal-profiles:READ",
    "customer-legal-profiles:UPDATE",
    "customer-payment-schedules:READ",
    "customer-sales-owners:READ",
    "customer-sales-owners:UPDATE",
    "customer-segments:CREATE",
    "customer-segments:READ",
    "customer-segments:UPDATE",
    "customer-segments:VIEW_PAGE",
    "customer-status:APPROVE",
    "delay-alerts:READ",
    "delivery-delay-alerts:READ",
    "design-designs:READ",
    "design-designs:VIEW_PAGE",
    "design-quote-requests:READ",
    "design-quote-requests:VIEW_PAGE",
    "einvoice-mails:UPDATE",
    "einvoices-all-customers:READ",
    "einvoices:READ",
    "einvoices:VIEW_PAGE",
    "fulfillment-delivery-documents:READ",
    "notification-notifications:READ",
    "notification-notifications:UPDATE",
    "notification-notifications:VIEW_PAGE",
    "payment-installments:READ",
    "payment-installments:VIEW_PAGE",
    "payment-refunds:READ",
    "payment-refunds:VIEW_PAGE",
    "product-attributes:CREATE",
    "product-attributes:DELETE",
    "product-attributes:READ",
    "product-attributes:UPDATE",
    "product-attributes:VIEW_PAGE",
    "product-customization-templates:CREATE",
    "product-customization-templates:DELETE",
    "product-customization-templates:READ",
    "product-customization-templates:UPDATE",
    "product-customization-templates:VIEW_PAGE",
    "product-products:APPROVE",
    "product-products:CREATE",
    "product-products:DELETE",
    "product-products:READ",
    "product-products:UPDATE",
    "product-products:VIEW_PAGE",
    "product-tax-class:UPDATE",
    "product-taxonomy:CREATE",
    "product-taxonomy:UPDATE",
    "product-variants:APPROVE",
    "product-variants:CREATE",
    "product-variants:EXPORT",
    "product-variants:READ",
    "product-variants:UPDATE",
    "product-variants:VIEW_PAGE",
    "production-dispatch:READ",
    "production-order-sends:READ",
    "production-orders:READ",
    "production-orders:VIEW_PAGE",
    "production-schedule:READ",
    "production-schedule:VIEW_PAGE",
    "reporting-receivables:EXPORT",
    "reporting-receivables:READ",
    "reporting-receivables:VIEW_PAGE",
    "reporting-reports:EXPORT",
    "reporting-reports:READ",
    "reporting-reports:VIEW_PAGE",
    "reporting-stock-summary:READ",
    "reporting-stock-summary:VIEW_PAGE",
    "sales-contract-signatures:APPROVE",
    "sales-contract-terms:APPROVE",
    "sales-contracts:READ",
    "sales-leads:READ",
    "sales-leads:UPDATE",
    "sales-order-delivery-batches:READ",
    "sales-order-shipping-warehouses:READ",
    "sales-orders:READ",
    "sales-orders:VIEW_PAGE",
    "sales-owner-change-requests:APPROVE",
    "sales-owner-change-requests:READ",
    "sales-producers:READ",
    "sales-producers:VIEW_PAGE",
    "sales-quote-price-approvals:APPROVE",
    "sales-quotes:READ",
    "sales-quotes:VIEW_PAGE",
    "sales-workload:READ",
    "staff-covers:CREATE",
    "staff-covers:READ",
    "staff-covers:UPDATE",
    "warehouse-capacity:READ",
    "warehouse-capacity:VIEW_PAGE",
    "warehouse-warehouses:READ",
  ],
  accountant: [
    "assistant-conversations:CREATE",
    "assistant-conversations:READ",
    "assistant-conversations:VIEW_PAGE",
    "customer-credit-profiles:APPROVE",
    "customer-credit-profiles:READ",
    "customer-credit-profiles:VIEW_PAGE",
    "customer-credit-requests:APPROVE",
    "customer-credit-requests:READ",
    "customer-credit-requests:VIEW_PAGE",
    "customer-customers:READ",
    "customer-customers:VIEW_PAGE",
    "customer-legal-profiles:READ",
    "customer-payment-schedules:APPROVE",
    "customer-payment-schedules:READ",
    "customer-payment-schedules:UPDATE",
    "customer-sales-owners:READ",
    "einvoice-mails:UPDATE",
    "einvoice-provider-calls:READ",
    "einvoice-settings:READ",
    "einvoices-all-customers:READ",
    "einvoices:APPROVE",
    "einvoices:CREATE",
    "einvoices:EXPORT",
    "einvoices:READ",
    "einvoices:UPDATE",
    "einvoices:VIEW_PAGE",
    "inventory-stock-adjustments:READ",
    "inventory-stock-adjustments:VIEW_PAGE",
    "notification-notifications:READ",
    "notification-notifications:UPDATE",
    "notification-notifications:VIEW_PAGE",
    "payment-bank-transactions:READ",
    "payment-bank-transactions:UPDATE",
    "payment-bank-transactions:VIEW_PAGE",
    "payment-installments:READ",
    "payment-installments:VIEW_PAGE",
    "payment-receipts:CREATE",
    "payment-receipts:EXPORT",
    "payment-receipts:READ",
    "payment-receipts:UPDATE",
    "payment-receipts:VIEW_PAGE",
    "payment-refunds:APPROVE",
    "payment-refunds:CREATE",
    "payment-refunds:READ",
    "payment-refunds:UPDATE",
    "payment-refunds:VIEW_PAGE",
    "procurement-goods-receipts:READ",
    "procurement-goods-receipts:VIEW_PAGE",
    "product-tax-class:UPDATE",
    "reporting-receivables:EXPORT",
    "reporting-receivables:READ",
    "reporting-receivables:VIEW_PAGE",
    "reporting-reports:EXPORT",
    "reporting-reports:READ",
    "reporting-reports:VIEW_PAGE",
    "reporting-stock-summary:EXPORT",
    "reporting-stock-summary:READ",
    "reporting-stock-summary:VIEW_PAGE",
    "sales-contracts:READ",
    "sales-order-credit-holds:APPROVE",
    "sales-order-credit-holds:READ",
    "sales-order-credit-holds:VIEW_PAGE",
    "sales-order-delivery-batches:READ",
    "sales-orders:READ",
    "sales-orders:VIEW_PAGE",
    "sales-rma-resolutions:APPROVE",
    "sales-rmas:READ",
    "sales-rmas:VIEW_PAGE",
  ],
};

function menuOf(grants: readonly PermissionCode[], choice: WorkProfileChoice) {
  const held = new Set<string>(grants);
  const can = (code: PermissionCode) => held.has(code);
  const canSeeItem = navItemVisibility(can);
  return { groups: resolveNav(choice, canSeeItem, matchingWorkProfiles(can)), canSeeItem, can };
}

/** Menu thành bảng chữ: [tên nhóm, ["id:nhãn", …]] — đúng như người dùng đọc trên sidebar. */
const layout = (groups: readonly NavGroup[]) =>
  groups.map((group) => [group.title, group.items.map((item) => `${item.id}:${item.label}`)]);

/**
 * `catalog-customer-prices` (V20270420002200) và `sales-pricing-settings` (V20270420002110) đã bỏ khỏi seed.
 * Quyền 29/11 cộng migration V20270203000130 (HOP-DONG-API §2.1) sau BE #569: Sale đọc % dự phòng của ước tính báo giá;
 * Quản lý kinh doanh đọc / sửa % dự phòng và đọc công tắc ghép đơn; các mã duyệt vượt / lãi lỗ đã bỏ.
 */
const GRANTS: typeof GRANTS_20261129 = {
  sale: [
    ...GRANTS_20261129.sale,
    "sales-freight-budget-settings:READ",
    // Đợt xin giá 18/12 (HOP-DONG-API §11): Sale lập yêu cầu xin giá, xem lịch sử khách — không giá vốn
    "sales-pricing-requests:READ",
    "sales-pricing-requests:CREATE",
    "sales-pricing-requests:UPDATE",
    "sales-customer-history:READ",
    // Bảng giá khuôn (23/12): Sale xem
    "sales-plate-prices:VIEW_PAGE",
    "sales-plate-prices:READ",
  ],
  salesManager: [
    ...GRANTS_20261129.salesManager,
    "fulfillment-consolidation-settings:READ",
    "sales-freight-budget-settings:READ",
    "sales-freight-budget-settings:UPDATE",
    // V20270420000400, V20270420002410: QLKD đặt chính sách biên, xem giá vốn, bộ khuôn, báo cáo biên
    "sales-cost-sheets:VIEW_PAGE",
    "sales-cost-sheets:READ",
    "sales-margin-policies:VIEW_PAGE",
    "sales-margin-policies:READ",
    "sales-margin-policies:UPDATE",
    "sales-plate-prices:VIEW_PAGE",
    "sales-plate-prices:READ",
    "sales-plate-prices:UPDATE",
    "production-plate-sets:VIEW_PAGE",
    "production-plate-sets:READ",
    "sales-pricing-requests:READ",
    "sales-pricing-requests:CREATE",
    "sales-pricing-requests:UPDATE",
    "reporting-margins:VIEW_PAGE",
    "reporting-margins:READ",
    "sales-customer-history:READ",
    "sales-customer-history-margins:READ",
    // V20270325000400 (quyết định 05/12): QLKD xem Tổng quan tài chính của Kế toán; Sổ dòng tiền vẫn không
    "reporting-finance:VIEW_PAGE",
    "reporting-finance:READ",
  ],
  accountant: [
    ...GRANTS_20261129.accountant,
    // Màn tài chính duyệt 05/12/2026: Kế toán, Admin và (V20270325000400) QLKD; Sale không có
    "reporting-finance:VIEW_PAGE",
    "reporting-finance:READ",
    // Sổ dòng tiền duyệt 05/12/2026: Kế toán và Admin
    "payment-bank-ledger:VIEW_PAGE",
    "payment-bank-ledger:READ",
    // V20270420000400, V20270420002410: Kế toán nhập giá vốn, xem chính sách biên, bộ khuôn, báo cáo biên
    "sales-cost-sheets:VIEW_PAGE",
    "sales-cost-sheets:READ",
    "sales-cost-sheets:CREATE",
    "sales-margin-policies:VIEW_PAGE",
    "sales-margin-policies:READ",
    "sales-plate-prices:VIEW_PAGE",
    "sales-plate-prices:READ",
    "production-plate-sets:VIEW_PAGE",
    "production-plate-sets:READ",
    "sales-pricing-requests:READ",
    "reporting-margins:VIEW_PAGE",
    "reporting-margins:READ",
    "sales-customer-history:READ",
    "sales-customer-history-margins:READ",
  ],
};

describe("hồ sơ công việc chọn theo quyền đặc trưng (§E1)", () => {
  it.each([
    ["sale", ["sales"]],
    ["salesManager", ["sales-lead"]],
    ["accountant", ["finance"]],
  ] as const)("%s khớp đúng một hồ sơ", (who, expected) => {
    const { can } = menuOf(GRANTS[who], "all");
    expect(matchingWorkProfiles(can)).toEqual(expected);
  });
});

describe("menu tính cho từng hồ sơ trên quyền 29/11 (bảng §E1)", () => {
  it("Kinh doanh: bắt đầu ngày → chăm sóc khách → bán → theo dõi → sau bán → tiền của khách → tra cứu", () => {
    expect(layout(menuOf(GRANTS.sale, "sales").groups)).toEqual([
      ["Bắt đầu ngày", ["home:Việc của bạn"]],
      ["Chăm sóc khách", ["chat:Chat với khách", "customers:Khách hàng", "leads:Khách tiềm năng"]],
      [
        "Bán hàng",
        [
          "design-quote-requests:Yêu cầu báo giá thiết kế",
          "quotes:Báo giá",
          "contracts:Hợp đồng",
          "orders-sales:Đơn hàng",
        ],
      ],
      ["Theo dõi thực hiện", ["order-progress:Tiến độ đơn của khách"]],
      [
        "Sau bán",
        [
          "cancellations:Yêu cầu huỷ đơn",
          "delivery-failures:Giao hàng cần xử lý",
          "returns:Trả hàng",
        ],
      ],
      [
        "Tiền của khách",
        [
          "installments:Lịch thu của khách",
          "receivables:Công nợ phải thu",
          "credit-requests:Đề nghị cấp hạn mức",
          "credit-holds:Chờ Kế toán",
          "refunds:Tiến độ hoàn tiền",
          "einvoices:Hoá đơn của khách",
        ],
      ],
      [
        "Tra cứu & công cụ",
        [
          "products:Sản phẩm & SKU",
          "variants:Biến thể",
          "standard-prices:Giá chuẩn",
          "plate-prices:Bảng giá khuôn",
          "lot-trace:Truy xuất lô",
          "canned-responses:Câu trả lời mẫu",
          "covers:Lịch người thay",
        ],
      ],
    ]);
  });

  it("Quản lý kinh doanh: duyệt & điều phối lên đầu; lịch SX, đơn SX, đơn vị SX, sức chứa không lên menu", () => {
    expect(layout(menuOf(GRANTS.salesManager, "sales-lead").groups)).toEqual([
      ["Bắt đầu ngày", ["home:Việc của bạn"]],
      [
        "Duyệt & điều phối",
        [
          "quotes:Duyệt giá & báo giá",
          "contracts:Duyệt điều khoản & ký",
          "assignment:Phân công khách",
          "leads:Khách tiềm năng",
          "owner-change-requests:Yêu cầu đổi Sale",
          "covers:Lịch người thay",
        ],
      ],
      [
        "Khách hàng & chất lượng",
        [
          "customers:Khách hàng",
          "chat:Giám sát chat",
          "chat-reports:Báo cáo chat",
          "canned-responses:Câu trả lời mẫu",
        ],
      ],
      [
        "Kinh doanh",
        [
          "orders-sales:Đơn hàng",
          "design-quote-requests:Yêu cầu báo giá thiết kế",
          "order-progress:Tiến độ & rủi ro giao",
          "delivery-failures:Ngoại lệ giao hàng",
        ],
      ],
      [
        "Sản phẩm & giá",
        [
          "products:Sản phẩm & SKU",
          "variants:Biến thể",
          "taxonomy:Thương hiệu",
          "attributes:Từ điển thuộc tính",
          "standard-prices:Giá chuẩn",
          "margin-policy:Chính sách biên",
          "plate-prices:Bảng giá khuôn",
          "cost-sheets:Giá vốn & khung giá",
          "plate-sets:Bộ khuôn",
          "freight-settings:Ghép đơn trên xe",
        ],
      ],
      [
        "Báo cáo & đối chiếu",
        [
          "margin-report:Báo cáo biên",
          "receivables:Công nợ phải thu",
          "finance-overview:Tổng quan tài chính",
          "contract-payments:Thanh toán theo hợp đồng",
          "stock-summary:Xuất nhập tồn",
        ],
      ],
      [
        "Tra cứu ít dùng",
        [
          "installments:Đợt thanh toán",
          "credit-requests:Đề nghị cấp hạn mức",
          "refunds:Hoàn tiền",
          "einvoices:Hoá đơn điện tử",
        ],
      ],
    ]);
  });

  it("Kế toán: thu tiền → duyệt tín dụng → hoá đơn → đối chiếu → chứng từ kho → báo cáo; không còn tab Kho", () => {
    expect(layout(menuOf(GRANTS.accountant, "finance").groups)).toEqual([
      ["Bắt đầu ngày", ["home:Việc của bạn"]],
      [
        "Thu tiền & công nợ",
        [
          "bank-transactions:Giao dịch ngân hàng",
          "installments:Đợt thanh toán",
          "payment-receipts:Phiếu thu",
          "receivables:Công nợ phải thu",
          "bank-ledger:Sổ dòng tiền",
        ],
      ],
      [
        "Duyệt tín dụng",
        [
          "credit-holds:Duyệt công nợ hợp đồng & đơn",
          "credit-requests:Đề nghị cấp hạn mức",
          "payment-schedule-queue:Lịch thanh toán chờ duyệt",
        ],
      ],
      [
        "Hoá đơn & hoàn",
        [
          "einvoices:Hoá đơn điện tử",
          "einvoice-register:Bảng kê hoá đơn",
          "einvoice-settings:Thông tin phát hành",
          "refunds:Hoàn tiền",
          "redelivery-refunds:Phí giao lại phải hoàn",
          "returns:Trả hàng cần xử lý tài chính",
        ],
      ],
      ["Đối chiếu", ["customers:Khách hàng", "contracts:Hợp đồng", "orders:Đơn hàng"]],
      [
        "Chứng từ kho",
        ["receipts:Phiếu nhận", "return-receipts:Nhập hàng hoàn", "adjustments:Điều chỉnh tồn"],
      ],
      [
        "Giá vốn",
        [
          "cost-sheets:Giá vốn & khung giá",
          "margin-policy:Chính sách biên",
          "plate-prices:Bảng giá khuôn",
          "plate-sets:Bộ khuôn",
        ],
      ],
      [
        "Báo cáo",
        [
          "finance-overview:Tổng quan tài chính",
          "contract-payments:Thanh toán theo hợp đồng",
          "stock-summary:Xuất nhập tồn",
          "margin-report:Báo cáo biên",
        ],
      ],
    ]);
  });
});

describe("mỗi mục thấy được nằm đúng một chỗ", () => {
  const cases: [keyof typeof GRANTS, WorkProfileKey][] = [
    ["sale", "sales"],
    ["salesManager", "sales-lead"],
    ["accountant", "finance"],
  ];
  it.each(cases)("%s / %s: thấy được = (các nhóm) ∪ (ẩn), không trùng", (who, key) => {
    const { groups, canSeeItem } = menuOf(GRANTS[who], key);
    const catalogue = NAV_GROUPS.flatMap((group) => group.items);
    const visible = catalogue.filter(canSeeItem).map((item) => item.id);
    const hidden = WORK_PROFILES[key].hidden.filter((id) => visible.includes(id));
    const shown = groups.flatMap((group) => group.items.map((item) => item.id));
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown.filter((id) => hidden.includes(id))).toEqual([]);
    expect([...shown, ...hidden].sort()).toEqual([...visible].sort());
  });

  // QUYET-DINH B7: "Người có nhiều vai trò thấy đủ mọi mục" — `hidden` chỉ áp khi khớp đúng MỘT hồ sơ
  it("System Admin (khớp cả ba hồ sơ) dưới hồ sơ nào cũng thấy đủ mọi mục, kể cả mục hồ sơ ẩn", () => {
    const catalogue = NAV_GROUPS.flatMap((group) => group.items).map((item) => item.id);
    const all = ["sales", "sales-lead", "finance"] as const;
    for (const key of all) {
      const groups = resolveNav(key, () => true, all);
      const shown = groups.flatMap((group) => group.items.map((item) => item.id));
      expect(new Set(shown).size).toBe(shown.length);
      expect([...shown].sort()).toEqual([...catalogue].sort());
      expect(groups.map((group) => group.title)).toContain("Khác");
    }
    const sales = resolveNav("sales", () => true, all);
    const other = sales.find((group) => group.title === "Khác")?.items.map((item) => item.id);
    expect(other).toEqual(expect.arrayContaining(["attributes", "production-orders"]));
  });

  it.each([
    ["finance", ["delivery-failures"]],
    ["sales", ["attributes", "production-orders"]],
  ] as const)(
    "Kinh doanh + Kế toán dưới hồ sơ %s: thấy %j (mục hồ sơ ẩn) và mọi mục thấy được đúng một lần",
    (key, wereHidden) => {
      const { groups, canSeeItem, can } = menuOf([...GRANTS.sale, ...GRANTS.accountant], key);
      expect(matchingWorkProfiles(can)).toEqual(["sales", "finance"]);
      const visible = NAV_GROUPS.flatMap((group) => group.items)
        .filter(canSeeItem)
        .map((item) => item.id);
      const shown = groups.flatMap((group) => group.items.map((item) => item.id));
      expect(new Set(shown).size).toBe(shown.length);
      expect([...shown].sort()).toEqual([...visible].sort());
      for (const id of wereHidden) expect(shown).toContain(id);
    },
  );

  it("nhóm Kho của danh mục giữ panel chọn kho (không bị trải phẳng vào Khác)", () => {
    const all = ["sales", "sales-lead", "finance"] as const;
    const catalogueKho = NAV_GROUPS.find((group) =>
      group.items.some((item) => item.id === "warehouse-workspace"),
    );
    expect(catalogueKho?.panel).toBeDefined();
    for (const key of all) {
      const groups = resolveNav(key, () => true, all);
      const kho = groups.find((group) =>
        group.items.some((item) => item.id === "warehouse-workspace"),
      );
      expect(kho?.title).toBe(catalogueKho?.title);
      expect(kho?.panel).toBe(catalogueKho?.panel);
      expect(kho?.panelTitle).toBe(catalogueKho?.panelTitle);
      expect(kho?.href).toBe(catalogueKho?.href);
      // Đứng sau "Khác"
      const titles = groups.map((group) => group.title);
      expect(titles.indexOf(kho?.title ?? "")).toBeGreaterThan(titles.indexOf("Khác"));
    }
  });

  it("mục hồ sơ liệt kê đều có trong danh mục (id không gõ sai)", () => {
    const ids = new Set(NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id)));
    for (const profile of Object.values(WORK_PROFILES)) {
      const listed = profile.groups.flatMap((group) => group.entries.map((entry) => entry.id));
      for (const id of [...listed, ...profile.hidden])
        expect(ids.has(id), `${profile.key}: ${id}`).toBe(true);
    }
  });

  it("id trong danh mục không trùng, tên nhóm của một hồ sơ không trùng", () => {
    const ids = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const profile of Object.values(WORK_PROFILES)) {
      const titles = profile.groups.map((group) => group.title);
      expect(new Set(titles).size).toBe(titles.length);
    }
  });

  it("Tất cả chức năng giữ bố cục danh mục NAV_GROUPS; quyền chưa tải cũng vậy", () => {
    const titles = NAV_GROUPS.map((group) => group.title);
    expect(resolveNav("all", () => true).map((group) => group.title)).toEqual(titles);
    expect(resolveNav(undefined, () => true).map((group) => group.title)).toEqual(titles);
  });

  it("hồ sơ Kho giữ nguyên bố cục danh mục NAV_GROUPS (không có nhóm riêng, không nhóm Khác)", () => {
    const titles = NAV_GROUPS.map((group) => group.title);
    expect(resolveNav("warehouse", () => true, ["warehouse"]).map((group) => group.title)).toEqual(
      titles,
    );
  });
});

describe("mục trợ lý AI trong hồ sơ Kế toán (kế hoạch v2 FE-2)", () => {
  const collectionsGroup = (flag: boolean) => {
    const held = new Set<string>(GRANTS.accountant);
    const can = (code: PermissionCode) => held.has(code);
    const groups = resolveNav(
      "finance",
      navItemVisibility(can, flag),
      matchingWorkProfiles(can),
      flag,
    );
    return groups.find((group) => group.title === "Thu tiền & công nợ")?.items.map((i) => i.id);
  };

  it("cờ bật: 'Cần thu' đứng ngay sau 'Đợt thanh toán'", () => {
    expect(collectionsGroup(true)).toEqual([
      "bank-transactions",
      "installments",
      "assistant-collections",
      "payment-receipts",
      "receivables",
      "bank-ledger",
    ]);
  });

  it("cờ tắt: không có mục trợ lý", () => {
    expect(collectionsGroup(false)).not.toContain("assistant-collections");
  });
});

describe("mục trợ lý AI trong hồ sơ Kinh doanh (quyết định 5)", () => {
  const moneyGroup = (grants: readonly PermissionCode[], flag: boolean) => {
    const held = new Set<string>(grants);
    const can = (code: PermissionCode) => held.has(code);
    const groups = resolveNav(
      "sales",
      navItemVisibility(can, flag),
      matchingWorkProfiles(can),
      flag,
    );
    return groups.flatMap((group) => group.items.map((item) => item.id));
  };
  const withRead: PermissionCode[] = [...GRANTS.sale, "payment-installments:READ"];

  it("Sale có payment-installments:READ + cờ bật → thấy 'Cần thu' ngay sau 'Đợt thanh toán'", () => {
    const ids = moneyGroup(withRead, true);
    expect(ids).toContain("installments");
    expect(ids[ids.indexOf("installments") + 1]).toBe("assistant-collections");
  });

  it("cờ tắt → không có 'Cần thu', dù đủ quyền", () => {
    expect(moneyGroup(withRead, false)).not.toContain("assistant-collections");
  });

  it("thiếu payment-installments:READ → không thấy, dù cờ bật", () => {
    const without = GRANTS.sale.filter((code) => code !== "payment-installments:READ");
    expect(moneyGroup(without, true)).not.toContain("assistant-collections");
  });
});
