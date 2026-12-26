import { describe, expect, it } from "vitest";

import {
  agingRows,
  contractBarSegments,
  contractInstallmentsHref,
  customerAgingHref,
  customerDebtHref,
  debtSegments,
  installmentsHref,
  issuedInvoicesHref,
  lateInvoicesHref,
  limitPercent,
  overdueOnSigning,
  paidPercent,
  receiptsHref,
  receiptsOfDayHref,
  rejectedInvoicesHref,
  salesReportHref,
  signatureInvoicesHref,
  stuckInvoicesHref,
  taxCodeOf,
  unmatchedBankHref,
  vehicleCostsHref,
} from "../finance-selectors";

const RANGE = { from: "2026-12-01", to: "2026-12-05" };
const params = (href: string) => new URL(href, "http://x").searchParams;

describe("địa chỉ drill-down: mỗi con số mở đúng danh sách các dòng tạo nên nó", () => {
  it("đợt theo tập: Phải thu còn lại, Quá hạn, Đến hạn 7 ngày, công nợ quá hạn", () => {
    expect(installmentsHref("OPEN")).toBe("/admin/reports/finance/installments?set=OPEN");
    expect(installmentsHref("OVERDUE")).toBe("/admin/reports/finance/installments?set=OVERDUE");
    expect(installmentsHref("DUE_SOON")).toBe("/admin/reports/finance/installments?set=DUE_SOON");
    expect(installmentsHref("OVERDUE_RECEIVABLE")).toContain("set=OVERDUE_RECEIVABLE");
  });

  it("một khách / một hợp đồng thêm customerId / contractId", () => {
    expect(params(installmentsHref("OVERDUE_31_60", { customerId: "c-1" })).get("customerId")).toBe(
      "c-1",
    );
    expect(contractInstallmentsHref("k-9")).toBe(
      "/admin/reports/finance/installments?set=OPEN&contractId=k-9",
    );
  });

  it("sales figures: the same period on Tổng quan tài chính, straight to its Doanh số block", () => {
    const range = { from: "2026-11-01", to: "2026-11-30" };
    expect(salesReportHref({ preset: "month", range: RANGE })).toBe("/admin/reports/finance#sales");
    expect(salesReportHref({ preset: "quarter", range: RANGE })).toBe(
      "/admin/reports/finance?period=quarter#sales",
    );
    expect(salesReportHref({ preset: "custom", range })).toBe(
      "/admin/reports/finance?period=custom&from=2026-11-01&to=2026-11-30#sales",
    );
  });

  it("phiếu thu trong kỳ và phiếu thu của một ngày (cột biểu đồ) dùng danh sách phiếu thu có sẵn", () => {
    const href = receiptsHref(RANGE);
    expect(href.startsWith("/admin/payment/receipts?")).toBe(true);
    expect(Object.fromEntries(params(href))).toEqual({
      status: "RECORDED",
      receivedFrom: "2026-12-01",
      receivedTo: "2026-12-05",
    });
    expect(Object.fromEntries(params(receiptsOfDayHref("2026-12-03")))).toEqual({
      status: "RECORDED",
      receivedFrom: "2026-12-03",
      receivedTo: "2026-12-03",
    });
  });

  it("tiền về chưa khớp = giao dịch ngân hàng RECEIVED + NEEDS_REVIEW", () => {
    const href = unmatchedBankHref();
    expect(href.startsWith("/admin/payment/bank-transactions?")).toBe(true);
    expect(params(href).get("status")).toBe("RECEIVED,NEEDS_REVIEW");
  });

  it("chi trả mở danh sách chuyến theo kỳ", () => {
    expect(params(vehicleCostsHref(RANGE)).get("from")).toBe("2026-12-01");
    expect(vehicleCostsHref(RANGE).startsWith("/admin/reports/finance/vehicle-costs?")).toBe(true);
  });

  it("hoá đơn: phát hành theo kỳ · đang gửi quá 30 phút · bị từ chối · phát hành trễ · lỗi chữ ký", () => {
    expect(Object.fromEntries(params(issuedInvoicesHref(RANGE)))).toEqual({
      status: "ISSUED",
      issuedFrom: "2026-12-01",
      issuedTo: "2026-12-05",
    });
    expect(Object.fromEntries(params(stuckInvoicesHref("2026-12-05T02:30:00Z")))).toEqual({
      status: "SUBMITTING",
      submittedBefore: "2026-12-05T02:30:00Z",
    });
    expect(Object.fromEntries(params(rejectedInvoicesHref()))).toEqual({ status: "REJECTED" });
    expect(
      Object.fromEntries(params(lateInvoicesHref({ from: "2026-12-01", to: "2026-12-05" }))),
    ).toEqual({
      warning: "ISSUED_LATE",
      issuedFrom: "2026-12-01",
      issuedTo: "2026-12-05",
    });
    expect(Object.fromEntries(params(signatureInvoicesHref()))).toEqual({
      warning: "SIGNATURE_INVALID",
    });
  });

  it("khách → trang công nợ của khách", () => {
    expect(customerDebtHref("c-1")).toBe("/admin/payment/receivables/c-1");
  });
});

describe("tuổi nợ của một khách: nhóm nào mở danh sách nào, cho ai", () => {
  const group = { key: "overdue1To30", set: "OVERDUE_1_30" } as const;
  const signing = { key: "signingOverdue", set: "OVERDUE" } as const;

  it("nhóm của BE mở danh sách của báo cáo tài chính, lọc theo khách", () => {
    const href = customerAgingHref(group, "c-1", { openReport: true, openInstallments: true });
    expect(href).toBe("/admin/reports/finance/installments?set=OVERDUE_1_30&customerId=c-1");
  });

  it("Sale không mở được báo cáo → nhóm là số thường, đợt ký quá hạn vẫn mở danh sách đợt", () => {
    const sales = { openReport: false, openInstallments: true };
    expect(customerAgingHref(group, "c-1", sales)).toBeNull();
    expect(customerAgingHref(signing, "c-1", sales)).toBe(
      "/admin/payment/installments?milestone=ON_SIGNING&owing=true&overdue=true&customerId=c-1",
    );
  });

  it("không mở được danh sách nào → không có đường dẫn chết", () => {
    const none = { openReport: false, openInstallments: false };
    expect(customerAgingHref(group, "c-1", none)).toBeNull();
    expect(customerAgingHref(signing, "c-1", none)).toBeNull();
  });
});

describe("tuổi nợ 5 nhóm (không gộp nhóm nào)", () => {
  const aging = {
    notYetDue: 100,
    overdue1To30: 50,
    overdue31To60: 25,
    overdue61To90: 10,
    overdueOver90: 5,
  };

  it("đủ năm dòng theo thứ tự, mỗi dòng mang tập đợt của nó", () => {
    const rows = agingRows(aging);
    expect(rows.map((row) => row.set)).toEqual([
      "NOT_YET_DUE",
      "OVERDUE_1_30",
      "OVERDUE_31_60",
      "OVERDUE_61_90",
      "OVERDUE_OVER_90",
    ]);
    expect(rows.map((row) => row.amount)).toEqual([100, 50, 25, 10, 5]);
    expect(rows[4]?.amount).toBe(5); // "trên 90 ngày" tách khỏi 61–90
  });

  it("thanh dài theo nhóm lớn nhất; không có nợ → 0%", () => {
    expect(agingRows(aging).map((row) => row.percent)).toEqual([100, 50, 25, 10, 5]);
    expect(
      agingRows({
        ...aging,
        notYetDue: 0,
        overdue1To30: 0,
        overdue31To60: 0,
        overdue61To90: 0,
        overdueOver90: 0,
      }).every((row) => row.percent === 0),
    ).toBe(true);
  });
});

describe("% hạn mức = dư nợ tính hạn mức / hạn mức", () => {
  it("làm tròn; vượt 100% vẫn hiện số thật", () => {
    expect(limitPercent(60_000_000, 120_000_000)).toBe(50);
    expect(limitPercent(150_000_000, 120_000_000)).toBe(125);
    expect(limitPercent(1, 300)).toBe(0);
  });

  it("để trống khi khách chưa có hạn mức hoặc BE không gửi dư nợ", () => {
    expect(limitPercent(60_000_000, null)).toBeNull();
    expect(limitPercent(60_000_000, undefined)).toBeNull();
    expect(limitPercent(60_000_000, 0)).toBeNull();
    expect(limitPercent(null, 120_000_000)).toBeNull();
  });
});

describe("MST và số quá hạn", () => {
  const TAX = /^(\d{10}(-\d{3})?|\d{12})$/;
  it("mã khách là MST chỉ khi đúng dạng MST", () => {
    expect(taxCodeOf("0318800259", TAX)).toBe("0318800259");
    expect(taxCodeOf("0318800259-001", TAX)).toBe("0318800259-001");
    expect(taxCodeOf("KH-007", TAX)).toBeNull();
    expect(taxCodeOf(null, TAX)).toBeNull();
  });

  it("hai số quá hạn khác nhau đúng phần đợt trả khi ký; bằng nhau thì không nói gì", () => {
    const figure = (amount: number) => ({ amount, items: 1, customers: 1 });
    expect(
      overdueOnSigning({ overdue: figure(159_568_750), overdueReceivable: figure(146_203_750) }),
    ).toBe(13_365_000);
    expect(
      overdueOnSigning({ overdue: figure(85_700_000), overdueReceivable: figure(85_700_000) }),
    ).toBeNull();
  });
});

describe("thanh cơ cấu", () => {
  it("dư nợ khách: hai phần chồng nhau không vượt 100%", () => {
    const [overdue, dueSoon] = debtSegments(100, 70, 60);
    expect(overdue?.percent).toBe(70);
    expect((overdue?.percent ?? 0) + (dueSoon?.percent ?? 0)).toBeLessThanOrEqual(100);
  });

  it("không còn nợ → thanh trống", () => {
    expect(debtSegments(0, 0, 0).every((segment) => segment.percent === 0)).toBe(true);
  });

  it("hợp đồng: đã thanh toán · quá hạn · chưa đến hạn · giảm trừ cộng đủ giá trị", () => {
    const segments = contractBarSegments({
      value: 69_000_000,
      paid: 23_000_000,
      overdue: 7_570_800,
      notYetDue: 38_429_200,
      reduced: 0,
    });
    expect(segments.map((segment) => segment.key)).toEqual([
      "paid",
      "overdue",
      "notYetDue",
      "reduced",
    ]);
    expect(segments.reduce((sum, segment) => sum + segment.percent, 0)).toBeCloseTo(100, 5);
  });

  it("tiến độ thanh toán 0–100%", () => {
    expect(paidPercent(23_000_000, 69_000_000)).toBe(33);
    expect(paidPercent(80, 70)).toBe(100);
    expect(paidPercent(10, 0)).toBe(0);
  });
});
