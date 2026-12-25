import { describe, expect, it } from "vitest";

import {
  bankRow,
  creditRequestRow,
  installmentRow,
  invoiceRow,
  longestWaits,
  requestedAt,
  scheduleRow,
} from "../urgent-rows";

import type {
  FinanceInstallmentRow,
  UrgentBankTransaction,
  UrgentCreditRequest,
  UrgentEInvoice,
} from "../types";

const NOW = Date.parse("2026-12-25T08:00:00Z");

const BANK: UrgentBankTransaction = {
  id: "b-1",
  amount: 45_000_000,
  currency: "VND",
  receivedAt: "2026-12-24T02:12:05Z",
};
const INVOICE: UrgentEInvoice = {
  id: "e-1",
  code: "NHAP-01",
  customerId: "c-1",
  grandTotal: 20_000_000,
};
const REQUEST: UrgentCreditRequest = {
  id: "r-1",
  customerId: "c-1",
  requestedLimit: 200_000_000,
  requestedTermDays: 45,
  currency: "VND",
  submittedAt: "2026-12-20T08:00:00Z",
};

describe("one line of 'Cần xử lý hôm nay'", () => {
  it("a bank transfer: the customer only when the BE knows one, its own time before the time it was recorded", () => {
    expect(bankRow(BANK)).toMatchObject({
      customerName: undefined,
      detail: "",
      time: { text: "Nhận 24/12/2026 09:12" },
    });
    expect(
      bankRow({
        ...BANK,
        customerId: "c-1",
        customerName: "Trà Sữa Mây",
        content: "TT HD 0412",
        transactionAt: "2026-12-24T01:00:00Z",
      }),
    ).toMatchObject({
      customerName: "Trà Sữa Mây",
      detail: "“TT HD 0412”",
      time: { text: "Nhận 24/12/2026 08:00" },
    });
  });

  it("an installment without an order yet shows its contract", () => {
    const row = {
      id: "i-1",
      customerId: "c-1",
      contractNumber: "HD-2026-0377",
      name: "Thanh toán khi ký hợp đồng",
      milestone: "ON_SIGNING",
      status: "DUE",
      amount: 9_000_000,
      outstanding: 9_000_000,
      daysOverdue: 2,
    } as FinanceInstallmentRow;
    expect(installmentRow(row)).toMatchObject({
      detail: "HD-2026-0377 · Khi ký hợp đồng",
      time: { text: "Quá hạn 2 ngày", late: true },
    });
  });

  it("a refused invoice: why in words, and the day it has to be issued by", () => {
    expect(
      invoiceRow({ ...INVOICE, rejectionCode: "MST_SAI", issueDueAt: "2026-12-26T16:59:59Z" }),
    ).toMatchObject({
      detail: "Số NHAP-01 · Nhà cung cấp từ chối (MST_SAI)",
      time: { text: "Hạn phát hành 26/12/2026" },
    });
    expect(invoiceRow({ ...INVOICE, invoiceNumber: 123, overdue: true })).toMatchObject({
      detail: "Số 123 · Nhà cung cấp từ chối",
      time: { text: "Quá hạn phát hành", late: true },
    });
    expect(invoiceRow(INVOICE).time).toBeNull();
  });

  it("a credit request waits since Sales gave their opinion, else since the customer sent it", () => {
    expect(creditRequestRow(REQUEST, NOW).time).toEqual({ text: "Chờ 5 ngày" });
    const recommended = { ...REQUEST, recommendedAt: "2026-12-25T06:00:00Z" };
    expect(creditRequestRow(recommended, NOW).time).toEqual({ text: "Chờ 2 giờ" });
    const justNow = { ...REQUEST, recommendedAt: "2026-12-25T07:59:40Z" };
    expect(creditRequestRow(justNow, NOW).time).toEqual({ text: "Vừa gửi" });
  });

  it("a payment schedule: what it lets the customer pay later, no amount", () => {
    expect(
      scheduleRow(
        {
          customerId: "c-1",
          customerName: "Trà Sữa Mây",
          schedule: {
            setAt: "2026-12-22T08:00:00Z",
            installments: [{ milestone: "AFTER_DELIVERY", percent: 100, dueDays: 15 }],
          },
        },
        NOW,
      ),
    ).toMatchObject({
      href: "/admin/customers/c-1#payment-schedule",
      detail: "Trả sau giao 100%, hạn 15 ngày",
      amount: null,
      time: { text: "Chờ 3 ngày" },
    });
  });
});

describe("longestWaits", () => {
  it("the longest wait first; one without a time comes last, not first", () => {
    const items = ["2026-12-20", null, "2026-12-01", "2026-12-24"].map((at) => ({ at }));
    expect(longestWaits(items, (item) => item.at, 4).map((item) => item.at)).toEqual([
      "2026-12-01",
      "2026-12-20",
      "2026-12-24",
      null,
    ]);
    expect(longestWaits(items, (item) => item.at, 1)).toEqual([{ at: "2026-12-01" }]);
  });

  it("requests are ordered by when they reached accounting", () => {
    const early = { ...REQUEST, id: "early", recommendedAt: "2026-12-21T00:00:00Z" };
    const late = { ...REQUEST, id: "late", submittedAt: "2026-12-01T00:00:00Z" };
    late.recommendedAt = "2026-12-24T00:00:00Z";
    expect(longestWaits([late, early], requestedAt, 2).map((item) => item.id)).toEqual([
      "early",
      "late",
    ]);
  });
});
