/**
 * Mock dữ liệu báo cáo lãi / lỗ vận chuyển (`GET /reports/freight-pnl`): 18 đơn trải ba tháng gần nhất tính từ hôm nay
 * (để kỳ mặc định "tháng này" có dòng), khách lấy từ mock khách. Đủ các trường hợp: lãi, lỗ, hoà, chưa ra giá (mọi lý do)
 * và gửi báo giá khi chưa có ngân sách xe. Ngân sách xe = chi phí xe × (1 + 10 % dự phòng), như mock thẻ lãi / lỗ của đơn.
 * `day` chỉ để mock lọc theo kỳ — không gửi ra (ASSUMPTION: BE lọc theo ngày ký hợp đồng của đơn).
 */

import { FREIGHT_NOT_PRICED_REASONS } from "@/constants/statuses";
import { addDays, todayIso } from "@/lib/date-range";

import { allMockCustomers } from "./mock-customer-store";

const CONTINGENCY = 10;

export interface MockFreightPnlRow {
  /** The day the order's first contract was signed (BE `Row.contractSignedOn`): the period is read against it. */
  contractSignedOn: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  quoteRevision: number;
  budgetStatus: "PRICED" | "NOT_PRICED" | null;
  notPricedReason: string | null;
  contingencyPercent: number | null;
  shippingFeeCharged: number;
  vehicleCost: number | null;
  vehicleBudget: number | null;
  distanceFee: number | null;
  margin: number | null;
  marginPercent: number | null;
}

/** Phí thu khách và chi phí xe của các đơn đã ra giá (lãi, lỗ, hoà). */
const PRICED: readonly (readonly [charged: number, vehicleCost: number])[] = [
  [3_200_000, 2_600_000],
  [1_800_000, 1_900_000],
  [5_400_000, 4_100_000],
  [2_200_000, 2_000_000],
  [4_000_000, 4_200_000],
  [2_750_000, 2_500_000],
  [6_100_000, 4_900_000],
  [1_500_000, 1_550_000],
  [3_900_000, 3_100_000],
  [2_600_000, 2_100_000],
  [3_300_000, 3_000_000],
];

const percent = (margin: number, budget: number) => Math.round((margin * 10_000) / budget) / 100;

function seed(today: string): MockFreightPnlRow[] {
  const customers = allMockCustomers().slice(0, 6);
  const base = (i: number) => {
    const customer = customers[i % customers.length];
    return {
      contractSignedOn: addDays(today, -i * 5),
      orderId: `f7e10000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      orderNumber: `SO-PNL-${String(i + 1).padStart(4, "0")}`,
      customerId: customer?.customerId ?? "",
      customerName: customer?.fullName ?? "",
      quoteRevision: 1 + (i % 3),
    };
  };
  const priced = PRICED.map(([charged, cost], i): MockFreightPnlRow => {
    const vehicleBudget = Math.round((cost * (100 + CONTINGENCY)) / 100);
    const margin = charged - vehicleBudget;
    return {
      ...base(i),
      budgetStatus: "PRICED",
      notPricedReason: null,
      contingencyPercent: CONTINGENCY,
      shippingFeeCharged: charged,
      vehicleCost: cost,
      vehicleBudget,
      distanceFee: charged + 50_000,
      margin,
      marginPercent: percent(margin, vehicleBudget),
    };
  });
  const notPriced = FREIGHT_NOT_PRICED_REASONS.map((reason, k): MockFreightPnlRow => ({
    ...base(PRICED.length + k),
    budgetStatus: "NOT_PRICED",
    notPricedReason: reason,
    contingencyPercent: CONTINGENCY,
    shippingFeeCharged: 2_000_000 + k * 100_000,
    vehicleCost: null,
    vehicleBudget: null,
    distanceFee: 2_000_000 + k * 100_000,
    margin: null,
    marginPercent: null,
  }));
  const noBudget: MockFreightPnlRow = {
    ...base(PRICED.length + notPriced.length),
    budgetStatus: null,
    notPricedReason: null,
    contingencyPercent: null,
    shippingFeeCharged: 1_200_000,
    vehicleCost: null,
    vehicleBudget: null,
    distanceFee: null,
    margin: null,
    marginPercent: null,
  };
  return [...priced, ...notPriced, noBudget];
}

let rows: MockFreightPnlRow[] | null = null;

export function resetFreightPnlMockStore(): void {
  rows = null;
}

export function mockFreightPnlRows(today: string = todayIso()): readonly MockFreightPnlRow[] {
  rows ??= seed(today);
  return rows;
}

/**
 * Tổng của bộ lọc (BE `FreightPnlReportResponse.Totals`): "thu khách" và "chi phí xe" cộng mọi đơn có số; ngân sách xe,
 * chênh lệch và % chỉ cộng đơn đã ra giá (% = chênh lệch × 100 ÷ ngân sách xe), vắng khi không đơn nào ra giá.
 */
export function freightPnlTotals(list: readonly MockFreightPnlRow[]) {
  const sum = (pick: (row: MockFreightPnlRow) => number | null) =>
    list.reduce((total, row) => total + (pick(row) ?? 0), 0);
  const priced = list.filter((row) => row.margin !== null);
  const vehicleBudget = priced.reduce((total, row) => total + (row.vehicleBudget ?? 0), 0);
  const margin = priced.reduce((total, row) => total + (row.margin ?? 0), 0);
  return {
    shippingFeeCharged: sum((row) => row.shippingFeeCharged),
    vehicleCost: sum((row) => row.vehicleCost),
    vehicleBudget: priced.length > 0 ? vehicleBudget : null,
    margin: priced.length > 0 ? margin : null,
    marginPercent: vehicleBudget > 0 ? percent(margin, vehicleBudget) : null,
    orders: list.length,
  };
}
