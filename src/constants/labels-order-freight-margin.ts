/**
 * "Lãi / lỗ vận chuyển" of an order (pricing plan 2026-12-03 §5, BE `GET /orders/{id}/freight-margin`): the SHIPPING_FEE
 * charged against the vehicle budget its quote was sent with, whole and per delivery batch, beside the fee by distance.
 * Sales Manager, Accountant and System admin only (`reporting-freight-pnl:READ`, owner decision 2026-12-04). Where the
 * card goes is open (D133): the contract tab for now.
 */

import { QUOTE_SHIPPING_BUDGET_LABELS } from "./labels-quote-shipping";

export const ORDER_FREIGHT_MARGIN_PATH = "/freight-margin";

export const ORDER_FREIGHT_MARGIN_LABELS = {
  title: "Lãi / lỗ vận chuyển",
  internal: "Nội bộ",
  source: (revision: number | null) =>
    revision === null ? "Theo báo giá" : `Theo báo giá bản ${revision}`,
  charged: "Phí vận chuyển thu khách",
  vehicleCost: "Chi phí xe ước tính",
  chargedLessCost: "Thu − chi phí xe ước tính",
  vehicleBudget: (contingency: string | null) =>
    contingency === null ? "Ngân sách xe" : `Ngân sách xe (+${contingency})`,
  distanceFee: "Phí theo khoảng cách",
  /** BE `margin` = thu khách − ngân sách xe: chênh lệch so với ngân sách, không phải lãi thực. */
  margin: "Chênh lệch ngân sách",
  actualCostMissing: "Chưa có chi phí xe thực",
  marginOf: (money: string, percent: string | null) =>
    percent === null ? money : `${money} (${percent})`,
  noBudget: "Chưa có ngân sách xe",
  notPriced: (reason: string) => `Ngân sách xe chưa ra giá: ${reason}.`,
  notPricedReasons: QUOTE_SHIPPING_BUDGET_LABELS.notPriced.reason,
  columns: {
    batch: "Đợt",
    charged: "Thu khách",
    vehicleCost: "Chi phí xe ước tính",
    vehicleBudget: "Ngân sách xe",
    distanceFee: "Theo khoảng cách",
    margin: "Chênh lệch so với ngân sách",
  },
  batch: (no: number) => `Đợt ${no}`,
  loadFailed: "Không tải được lãi / lỗ vận chuyển.",
  notFound: "Chưa có số liệu",
  otherSales: "Khách của Sale khác",
} as const;
