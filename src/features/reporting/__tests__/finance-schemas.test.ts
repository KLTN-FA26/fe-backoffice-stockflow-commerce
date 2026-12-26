import { describe, expect, it } from "vitest";

import {
  contractPaymentsDto,
  customerReceiptsDto,
  customerReceivablesDto,
  financeInstallmentsDto,
  financeOverviewDto,
  vehicleCostsDto,
} from "../finance-schemas";

/** Hợp đồng của BE-1 (`API.md`): ví dụ nguyên văn, số 0 giữ nguyên. */
const OVERVIEW = {
  asOf: "2026-12-05",
  from: "2026-12-01",
  to: "2026-12-05",
  currency: "VND",
  overdue: { amount: 0, items: 0, customers: 0 },
  dueSoon: { amount: 0, items: 0, customers: 0, days: 7 },
  open: { amount: 0, items: 0, customers: 0 },
  overdueReceivable: { amount: 0, items: 0, customers: 0 },
  aging: {
    notYetDue: 0,
    overdue1To30: 0,
    overdue31To60: 0,
    overdue61To90: 0,
    overdueOver90: 0,
  },
  unmatched: { amount: 0, count: 0 },
  received: { amount: 0, count: 0 },
  receivedByDay: [{ date: "2026-12-01", amount: 0, count: 0 }],
  revenue: { amountExcludingTax: 0, count: 0 },
  einvoices: {
    issued: 0,
    stuck: 0,
    stuckSince: "2026-12-05T02:30:00Z",
    rejected: 0,
    issuedLate: 0,
    signatureInvalid: 0,
  },
  vehicleCost: { amount: 0, trips: 0 },
};

const PAGE = {
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
};

describe("GET /reports/finance/overview", () => {
  it("đọc đủ payload của API.md", () => {
    const parsed = financeOverviewDto.parse(OVERVIEW);
    expect(parsed.dueSoon.days).toBe(7);
    expect(parsed.aging.overdueOver90).toBe(0);
    expect(parsed.receivedByDay).toHaveLength(1);
    expect(parsed.einvoices.stuckSince).toBe("2026-12-05T02:30:00Z");
  });

  it("stuckSince vắng (BE bỏ trường null) vẫn đọc được", () => {
    const { stuckSince: _stuckSince, ...rest } = OVERVIEW.einvoices;
    expect(
      financeOverviewDto.parse({ ...OVERVIEW, einvoices: rest }).einvoices.stuckSince,
    ).toBeUndefined();
  });

  it("thiếu một khối số (hợp đồng đổi) → lỗi, không đọc thành 0", () => {
    const { open: _open, ...rest } = OVERVIEW;
    expect(financeOverviewDto.safeParse(rest).success).toBe(false);
  });
});

describe("GET /reports/finance/installments", () => {
  it("trang + tổng; dòng khớp API.md", () => {
    const parsed = financeInstallmentsDto.parse({
      rows: {
        items: [
          {
            id: "i-1",
            customerId: "c-1",
            customerName: "Công ty TNHH Lẩu Thái Phố",
            contractId: "k-1",
            contractNumber: "HD-2026-0377",
            orderId: "o-1",
            orderNumber: "SO-20261102-000014",
            name: "Đợt 2 · sau giao",
            milestone: "AFTER_DELIVERY",
            status: "DUE",
            amount: 30_833_000,
            outstanding: 30_833_000,
            dueDate: "2026-10-03",
            daysOverdue: 63,
            blocksHandover: false,
          },
        ],
        ...PAGE,
      },
      totals: { amount: 30_833_000, items: 1, customers: 1 },
    });
    expect(parsed.items[0]?.daysOverdue).toBe(63);
    expect(parsed.totals.amount).toBe(30_833_000);
    expect(parsed.totalElements).toBe(1);
  });
});

describe("GET /reports/finance/vehicle-costs", () => {
  it("chuyến + đơn trên chuyến + tổng", () => {
    const parsed = vehicleCostsDto.parse({
      rows: {
        items: [
          {
            loadId: "l-1",
            code: "LD-20261201-0001",
            dispatchedAt: "2026-12-01T03:10:00Z",
            vehiclePlate: "51C-482.17",
            driverName: "Nguyễn Văn Hậu",
            driverPhone: "0903118452",
            price: 1_850_000,
            result: "DELIVERED",
            orders: [
              { orderId: "o-1", orderNumber: "SO-1", customerId: "c-1", customerName: "Khách A" },
            ],
          },
        ],
        ...PAGE,
      },
      totals: { amount: 1_850_000, trips: 1 },
    });
    expect(parsed.items[0]?.orders[0]?.orderNumber).toBe("SO-1");
    expect(parsed.totals.trips).toBe(1);
  });

  it("chuyến không có giá thuê (BE bỏ trường) không làm hỏng cả danh sách", () => {
    const parsed = vehicleCostsDto.parse({
      rows: {
        items: [
          {
            loadId: "l-2",
            code: "LD-20261202-0001",
            dispatchedAt: "2026-12-02T03:10:00Z",
            result: "DELIVERED",
            orders: [],
          },
        ],
        ...PAGE,
      },
      totals: { amount: 0, trips: 1 },
    });
    expect(parsed.items[0]?.price).toBeUndefined();
  });

  it("kết quả lạ (BE thêm sau) vẫn đọc được như chuỗi", () => {
    const result = vehicleCostsDto.safeParse({
      rows: {
        items: [
          {
            loadId: "l",
            code: "LD",
            dispatchedAt: "2026-12-01T03:10:00Z",
            price: 1,
            result: "RETURNED",
            orders: [],
          },
        ],
        ...PAGE,
      },
      totals: { amount: 1, trips: 1 },
    });
    expect(result.success).toBe(true);
  });
});

describe("GET /reports/finance/contracts", () => {
  it("giá trị · đã thanh toán · còn nợ · quá hạn · chưa đến hạn · giảm trừ", () => {
    const parsed = contractPaymentsDto.parse({
      rows: {
        items: [
          {
            contractId: "k-1",
            contractNumber: "HD-2026-0412",
            orderId: "o-1",
            orderNumber: "SO-20261201-000003",
            customerId: "c-1",
            customerName: "Công ty TNHH Lẩu Thái Phố",
            signedOn: "2026-11-20",
            status: "SIGNED",
            currency: "VND",
            value: 69_000_000,
            paid: 23_000_000,
            owed: 46_000_000,
            overdue: 7_570_800,
            notYetDue: 38_429_200,
            reduced: 0,
          },
        ],
        ...PAGE,
      },
      totals: {
        contracts: 1,
        value: 69_000_000,
        paid: 23_000_000,
        owed: 46_000_000,
        overdue: 7_570_800,
        notYetDue: 38_429_200,
        reduced: 0,
      },
    });
    expect(parsed.items[0]?.notYetDue).toBe(38_429_200);
    expect(parsed.totals.owed).toBe(46_000_000);
  });
});

describe("GET /reports/receivables (một khách / top khách) và phiếu thu kèm SePay", () => {
  it("hạn mức vắng → null; đủ 5 nhóm tuổi nợ", () => {
    const rows = customerReceivablesDto.parse({
      rows: {
        items: [
          {
            customerId: "c-1",
            customerCode: "0318800259",
            customerName: "Công ty TNHH Lẩu Thái Phố",
            receivable: 50_000_000,
            notYetDue: 0,
            overdue1To30: 30_000_000,
            overdue31To60: 15_000_000,
            overdue61To90: 3_000_000,
            overdueOver90: 2_000_000,
            exposure: 60_000_000,
          },
        ],
        ...PAGE,
      },
    });
    expect(rows.items[0]?.creditLimit).toBeUndefined();
    expect(rows.items[0]?.overdue61To90).toBe(3_000_000);
    expect(rows.items[0]?.overdueOver90).toBe(2_000_000);
  });

  it("phiếu thu có / không có bankTransaction", () => {
    const parsed = customerReceiptsDto.parse({
      items: [
        {
          receiptId: "r-1",
          reference: "FT2633870021",
          receivedOn: "2026-12-04",
          amount: 13_000_000,
          status: "RECORDED",
          bankTransaction: {
            id: "b-1",
            providerTransactionId: "92704537",
            bankReference: "FT2633870021",
            gateway: "MBBank",
            transactionAt: "2026-12-04T01:40:00Z",
          },
        },
        {
          receiptId: "r-2",
          reference: "TM-1",
          receivedOn: "2026-11-28",
          amount: 10_000_000,
          status: "RECORDED",
          bankTransaction: null,
        },
      ],
      ...PAGE,
    });
    expect(parsed.items[0]?.bankTransaction?.providerTransactionId).toBe("92704537");
    expect(parsed.items[1]?.bankTransaction).toBeNull();
  });
});
