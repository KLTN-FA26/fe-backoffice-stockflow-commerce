/**
 * Báo cáo biên — dữ liệu mẫu đúng hình `MarginReportResponses` của BE (trường null bị bỏ như `non_null`). Số tự tính tay:
 * dòng A bán 1.000 ₫ / cái × 2 thùng × 100 cái, vốn 800 → biên 40.000 ₫, 25 % trên vốn; dòng B bán dưới vốn (900 / 1.000).
 */

import { bePage } from "@/test/api-screen";

export const tierA = {
  minCartons: 1,
  unitPrice: 1000,
  unitCost: 800,
  floorUnitPrice: 880,
  suggestedUnitPrice: 1000,
  minMarkupPercent: 10,
  targetMarkupPercent: 25,
  layer: "DEFAULT",
  zone: "AT_OR_ABOVE_SUGGESTED",
  applied: true,
  marginAmount: 200,
  marginOnCostPercent: 25,
};

export const tierB = {
  ...tierA,
  unitPrice: 900,
  unitCost: 1000,
  floorUnitPrice: 1100,
  suggestedUnitPrice: 1250,
  zone: "BELOW_COST",
  marginAmount: -100,
  marginOnCostPercent: -10,
  approval: {
    approvedBy: "u-sm",
    approvedByName: "Trần Quản Lý",
    approvedAt: "2026-12-10T03:00:00Z",
    reason: "Giữ khách lớn",
  },
};

const line = (sku: string, lineNo: number, tier: typeof tierA) => ({
  quoteId: "q-1",
  quoteNumber: "QT-20261210-0001",
  lineNo,
  sku,
  cartons: 2,
  unitsPerCarton: 100,
  units: 200,
  unitPrice: tier.unitPrice,
  unitCost: tier.unitCost,
  zone: tier.zone,
  reversal: false,
  revenue: tier.unitPrice * 200,
  cost: tier.unitCost * 200,
  marginAmount: tier.marginAmount * 200,
  marginOnCostPercent: tier.marginOnCostPercent,
  tiers: [tier],
});

export const quoteRow = {
  rowId: "q-1",
  kind: "STANDARD",
  rowAt: "2026-12-10T02:00:00Z",
  quoteId: "q-1",
  quoteNumber: "QT-20261210-0001",
  revision: 1,
  quoteStatus: "SENT",
  customerId: "cus-1",
  customerName: "Công ty An Phát",
  salesUserId: "u-sale",
  salesName: "Nguyễn Sale",
  sentAt: "2026-12-10T02:00:00Z",
  belowCost: true,
  totals: {
    rows: 1,
    lines: 2,
    revenue: 380000,
    cost: 360000,
    marginAmount: 20000,
    marginOnCostPercent: 5.56,
  },
  lines: [line("LY-500", 1, tierA), line("LY-700", 2, tierB)],
  reviews: [
    {
      reviewId: "r-1",
      outcome: "APPROVED",
      submittedBy: "u-sale",
      submittedByName: "Nguyễn Sale",
      submittedAt: "2026-12-09T02:00:00Z",
      decidedBy: "u-sm",
      decidedByName: "Trần Quản Lý",
      decidedAt: "2026-12-10T01:00:00Z",
      belowCost: true,
      reason: "Giữ khách lớn",
    },
  ],
};

/** Đơn bán dưới vốn cả dòng: biên âm. */
export const orderRow = {
  ...quoteRow,
  orderId: "o-1",
  orderNumber: "SO-20261211-0001",
  orderStatus: "CONFIRMED",
  convertedAt: "2026-12-11T02:00:00Z",
  rowAt: "2026-12-11T02:00:00Z",
  totals: {
    rows: 1,
    lines: 1,
    revenue: 180000,
    cost: 200000,
    marginAmount: -20000,
    marginOnCostPercent: -10,
  },
  lines: [line("LY-700", 1, tierB)],
};

export const plateRow = {
  rowId: "h-1",
  kind: "PLATE",
  rowAt: "2026-12-12T02:00:00Z",
  quoteId: "q-1",
  quoteNumber: "QT-20261210-0001",
  customerId: "cus-1",
  customerName: "Công ty An Phát",
  orderId: "o-1",
  orderNumber: "SO-20261211-0001",
  belowCost: false,
  totals: { rows: 0, lines: 0, revenue: 0, cost: 0, marginAmount: 0 },
  lines: [],
  reviews: [],
  plateSetId: "ps-1",
  plateCostBorneByCompany: 900000,
};

export const rowsReport = (basis: "QUOTES" | "ORDERS", rows: unknown[]) => ({
  basis,
  from: "2026-12-01",
  to: "2026-12-18",
  rows: bePage(rows),
});

const figures = (revenue: number, cost: number, percent?: number) => ({
  rows: 1,
  lines: 1,
  revenue,
  cost,
  marginAmount: revenue - cost,
  ...(percent === undefined ? {} : { marginOnCostPercent: percent }),
});

export const summary = (basis: "QUOTES" | "ORDERS") => ({
  basis,
  from: "2026-12-01",
  to: "2026-12-18",
  total: { ...figures(380000, 360000, 5.56), lines: 2 },
  byZone: [
    { zone: "AT_OR_ABOVE_SUGGESTED", figures: figures(200000, 160000, 25) },
    { zone: "BELOW_COST", figures: figures(180000, 200000, -10) },
  ],
  tiersByZone: [
    { zone: "AT_OR_ABOVE_SUGGESTED", tiers: 1, rows: 1 },
    { zone: "BELOW_COST", tiers: 1, rows: 1 },
  ],
  bySales: [
    { salesUserId: "u-sale", salesName: "Nguyễn Sale", figures: figures(380000, 360000, 5.56) },
  ],
  byProductType: [
    {
      printProductTypeId: "pt-1",
      productTypeName: "Ly giấy",
      figures: figures(200000, 160000, 25),
    },
    { figures: figures(180000, 200000, -10) },
  ],
  ...(basis === "ORDERS" ? { plateCostBorneByCompany: 900000 } : {}),
});
