/**
 * Menu theo hồ sơ công việc (HOP-DONG-API-1 §E1) tính trên ảnh chụp quyền thật của VPS ngày 29/11
 * (`grants-vps-20261129.txt`, ba vai trò kinh doanh / quản lý kinh doanh / kế toán) đã áp migration
 * V20270130000100 (§B2: cấp + thu + bỏ `customer-customers:APPROVE`). Fixture nằm trong file test nên không bị
 * `no-role-gating.test.ts` quét; khoá theo tên công việc, không theo tên vai trò.
 */
import { describe, expect, it } from "vitest";

import { NAV_GROUPS, navItemVisibility, resolveNav } from "./BackofficeShell";
import { navRows } from "./nav-sections";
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
    "workshops:READ",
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

/** Menu thành bảng chữ: [tên nhóm, ["hàng", "khu: tab · tab", …]] — đúng như người dùng đọc trên sidebar và đầu trang. */
const layout = (groups: readonly NavGroup[]) =>
  groups.map((group) => [
    group.title,
    navRows(group.items).map(({ label, pages }) =>
      pages.length > 1 ? `${label}: ${pages.map((page) => page.label).join(" · ")}` : label,
    ),
  ]);

/**
 * `catalog-customer-prices` (V20270420002200) và `sales-pricing-settings` (V20270420002110) đã bỏ khỏi seed.
 * Quyền 29/11 cộng migration V20270203000130 (HOP-DONG-API §2.1) sau BE #569: Sale đọc % dự phòng của ước tính báo giá;
 * Quản lý kinh doanh đọc / sửa % dự phòng và đọc công tắc ghép đơn; các mã duyệt vượt / lãi lỗ đã bỏ.
 */
const GRANTS: typeof GRANTS_20261129 = {
  sale: [
    ...GRANTS_20261129.sale,
    // V20270210000300, V20270411000400, V20270410000300: câu hỏi nội bộ, xem thiết kế trước Điều phối, tra cấu hình in
    "chat-internal-requests:VIEW_PAGE",
    "design-sales-reviews:VIEW_PAGE",
    "product-print-methods:VIEW_PAGE",
    "sales-freight-budget-settings:READ",
    // Đợt xin giá 18/12 (HOP-DONG-API §11): Sale lập yêu cầu xin giá, xem lịch sử khách — không giá vốn
    "sales-pricing-requests:VIEW_PAGE",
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
    "chat-internal-requests:VIEW_PAGE",
    "design-sales-reviews:VIEW_PAGE",
    "product-print-methods:VIEW_PAGE",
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
    "sales-pricing-requests:VIEW_PAGE",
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
    // V20270210000300, V20270421000700, V20270421006100, V20270421006200, V20270421009800
    "chat-internal-requests:VIEW_PAGE",
    "production-pricing-routes:VIEW_PAGE",
    "production-pricing-routes:READ",
    "sales-pricing-requests:VIEW_PAGE",
    "sales-redelivery-fees:READ",
    "sales-redelivery-fees:CREATE",
    "sales-address-change-fees:READ",
    "sales-address-change-fees:CREATE",
    "sales-tax-rate-periods:VIEW_PAGE",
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

describe("menu tính cho từng hồ sơ (bảng §E1)", () => {
  it("Kinh doanh: bán hàng theo đường đi của một đơn → tiền của khách → tra cứu", () => {
    expect(layout(menuOf(GRANTS.sale, "sales").groups)).toEqual([
      ["Bắt đầu ngày", ["Việc của bạn", "Chat với khách", "Câu hỏi nội bộ"]],
      [
        "Bán hàng",
        [
          "Khách hàng: Khách hàng · SKU khách · Khách tiềm năng · Lịch người thay",
          "Thiết kế & xin giá: Khách xin báo giá · Thiết kế chờ Sale xem · Yêu cầu xin giá",
          "Báo giá",
          "Hợp đồng",
          "Đơn hàng: Đơn hàng · Tiến độ đơn của khách · Ca giao thất bại · Thẻ giao thiếu",
          "Huỷ, trả hàng, hoàn tiền: Yêu cầu huỷ đơn · Trả hàng · Hoàn tiền",
        ],
      ],
      [
        "Tiền của khách",
        [
          "Công nợ & hoá đơn: Đợt thanh toán · Công nợ phải thu · Hoá đơn điện tử",
          "Hạn mức công nợ: Đề nghị cấp hạn mức · Đơn & hợp đồng chờ duyệt công nợ",
        ],
      ],
      [
        "Tra cứu",
        [
          "Sản phẩm & giá: Sản phẩm & SKU · Quy cách · Giá chuẩn · Bảng giá khuôn",
          "Cấu hình in: Cách in · Loại sản phẩm in · Chất liệu in · Tra quy cách in · Lịch sử quy tắc in",
          "Truy xuất lô",
          "Câu trả lời mẫu",
        ],
      ],
    ]);
  });

  it("Quản lý kinh doanh: cùng thứ tự với Sale, thêm phân công khách, giá và báo cáo; đơn SX, xưởng, sức chứa không lên menu", () => {
    expect(layout(menuOf(GRANTS.salesManager, "sales-lead").groups)).toEqual([
      ["Bắt đầu ngày", ["Việc của bạn", "Chat với khách", "Câu hỏi nội bộ"]],
      [
        "Bán hàng",
        [
          "Khách hàng: Khách hàng · SKU khách",
          "Phân công khách: Phân công khách · Khách tiềm năng · Yêu cầu đổi Sale · Lịch người thay",
          "Thiết kế & xin giá: Khách xin báo giá · Thiết kế chờ Sale xem · Yêu cầu xin giá",
          "Báo giá",
          "Hợp đồng",
          "Đơn hàng: Đơn hàng · Tiến độ đơn của khách · Ca giao thất bại · Ghép đơn trên xe",
        ],
      ],
      [
        "Sản phẩm & giá",
        [
          "Giá & giá vốn: Giá vốn & khung giá · Chính sách biên · Giá chuẩn · Bảng giá khuôn · Bộ khuôn",
          "Sản phẩm: Sản phẩm & SKU · Quy cách · Thương hiệu · Từ điển thuộc tính",
          "Cấu hình in: Cách in · Loại sản phẩm in · Chất liệu in · Tra quy cách in · Lịch sử quy tắc in",
        ],
      ],
      [
        "Báo cáo & tra cứu",
        [
          "Báo cáo: Báo cáo biên · Tổng quan tài chính · Thanh toán theo hợp đồng · Xuất nhập tồn · Báo cáo chat",
          "Tiền của khách: Công nợ phải thu · Đợt thanh toán · Đề nghị cấp hạn mức · Hoàn tiền · Hoá đơn điện tử",
          "Câu trả lời mẫu",
        ],
      ],
    ]);
  });

  it("Kế toán: thu tiền → hoá đơn và hoàn tiền → giá → đối chiếu; không còn tab Kho", () => {
    expect(layout(menuOf(GRANTS.accountant, "finance").groups)).toEqual([
      ["Bắt đầu ngày", ["Việc của bạn", "Câu hỏi nội bộ"]],
      [
        "Thu tiền & công nợ",
        [
          "Giao dịch & phiếu thu: Giao dịch ngân hàng · Phiếu thu · Sổ dòng tiền",
          "Đợt thanh toán",
          "Công nợ phải thu",
          "Duyệt công nợ: Đơn & hợp đồng chờ duyệt công nợ · Đề nghị cấp hạn mức · Lịch thanh toán chờ duyệt",
        ],
      ],
      [
        "Hoá đơn & hoàn tiền",
        [
          "Hoá đơn: Hoá đơn điện tử · Bảng kê hoá đơn · Thuế suất GTGT · Cấu hình hoá đơn",
          "Trả hàng & hoàn tiền: Trả hàng · Hoàn tiền · Phí giao lại phải hoàn",
          "Phí chờ nhập: Phí giao lại chờ nhập · Phụ phí đổi địa chỉ chờ nhập",
        ],
      ],
      [
        "Giá",
        [
          "Yêu cầu xin giá: Yêu cầu xin giá · Xác nhận đáp ứng",
          "Giá vốn & khung giá: Giá vốn & khung giá · Bộ khuôn · Bảng giá khuôn · Chính sách biên",
        ],
      ],
      [
        "Đối chiếu",
        [
          "Khách, hợp đồng, đơn: Khách hàng · Hợp đồng · Đơn hàng",
          "Chứng từ kho: Phiếu nhận · Nhập hàng hoàn · Điều chỉnh tồn",
          "Báo cáo: Tổng quan tài chính · Thanh toán theo hợp đồng · Xuất nhập tồn · Báo cáo biên",
        ],
      ],
    ]);
  });

  // The whole menu stands on a screen 768 px high: nothing to scroll for, nothing hidden (measured in the browser)
  it.each([
    ["sale", "sales"],
    ["salesManager", "sales-lead"],
    ["accountant", "finance"],
  ] as const)(
    "%s: tối đa 15 hàng, mỗi khu tối đa 5 tab, không có gì rơi vào 'Khác'",
    (who, key) => {
      const { groups } = menuOf(GRANTS[who], key);
      const rows = groups.flatMap((group) => navRows(group.items));
      expect(rows.length).toBeLessThanOrEqual(15);
      expect(Math.max(...rows.map((row) => row.pages.length))).toBeLessThanOrEqual(5);
      expect(groups.map((group) => group.title)).not.toContain("Khác");
    },
  );

  it("một trang một tên: hồ sơ không đổi tên trang của danh mục", () => {
    const names = new Map(
      NAV_GROUPS.flatMap((group) => group.items).map((item) => [item.id, item.label]),
    );
    for (const [who, key] of [
      ["sale", "sales"],
      ["salesManager", "sales-lead"],
      ["accountant", "finance"],
    ] as const)
      for (const item of menuOf(GRANTS[who], key).groups.flatMap((group) => group.items))
        expect(item.label).toBe(names.get(item.id));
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

describe("hàng của menu: mỗi hàng một hình, một khu ở đúng một nhóm", () => {
  const cases = (["sales", "sales-lead", "finance"] as const).flatMap(
    (key) =>
      [
        [key, false],
        [key, true],
      ] as const,
  );
  /** Rows of the groups the profile lays out itself, for someone who may open everything it lists. */
  const ownGroups = (key: WorkProfileKey, assistantUi: boolean) => {
    const titles = new Set(WORK_PROFILES[key].groups.map((group) => group.title));
    const visible = navItemVisibility(() => true, assistantUi);
    return resolveNav(key, visible, [key], assistantUi)
      .filter((group) => titles.has(group.title))
      .map((group) => navRows(group.items));
  };

  it.each(cases)("%s, trợ lý %s: không hai hàng nào chung một hình", (key, assistantUi) => {
    const byIcon = new Map<unknown, string[]>();
    for (const row of ownGroups(key, assistantUi).flat())
      byIcon.set(row.icon, [...(byIcon.get(row.icon) ?? []), row.label]);
    expect([...byIcon.values()].filter((labels) => labels.length > 1)).toEqual([]);
  });

  it.each(cases)("%s, trợ lý %s: không hai hàng nào chung một tên", (key, assistantUi) => {
    const labels = ownGroups(key, assistantUi)
      .flat()
      .map((row) => row.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it.each(cases)("%s, trợ lý %s: các trang của một khu đứng trong một nhóm", (key, assistantUi) => {
    const keys = ownGroups(key, assistantUi)
      .flat()
      .map((row) => row.key);
    expect(new Set(keys).size).toBe(keys.length);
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
      "payment-receipts",
      "bank-ledger",
      "installments",
      "assistant-collections",
      "receivables",
      "credit-holds",
      "credit-requests",
      "payment-schedule-queue",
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
