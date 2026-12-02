/**
 * Dữ liệu mock của trợ lý AI (contract BE `docs/assistant-work-features-fe-contract.md`). Phần nào suy được từ store mock
 * có sẵn thì suy (đợt thanh toán → cần thu, gợi ý khớp, hàng việc "đợt quá hạn", vướng mắc thanh toán của đơn); phần không
 * có store (thùng, lệnh sản xuất trễ, soát giá, hội thoại) dựng theo hình DTO và ghi rõ `ASSUMPTION (mock)`.
 * Không import `mock-data.ts`. Chỉ `mock-routes-assistant.ts` dùng file này.
 */
import { findMockCustomer } from "./mock-customer-store";
import {
  mockInstallments,
  mockToday,
  outstandingOf,
  overdueOf,
  statusOf,
} from "./mock-payment-store";

import type { MockInstallment } from "./mock-payment-store";

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)} VND`;
const ddMMyyyy = (iso: string) => iso.split("-").reverse().join("/");

/** Đợt BE đưa vào "Cần thu": còn nợ, đã có hạn, quá hạn hoặc tới hạn trong 7 ngày (contract §2.2). */
function collectable(i: MockInstallment): boolean {
  const status = statusOf(i);
  if (i.dueDate === null || (status !== "DUE" && status !== "PARTIALLY_PAID")) return false;
  return overdueOf(i) || daysBetween(mockToday(), i.dueDate) <= 7;
}

/** Điểm ưu tiên như BE (contract §2.2): quá hạn 20/30/40/50, còn nợ ≥ 200tr 20, ≥ 50tr 10. HIGH từ 50, MEDIUM từ 25. */
function priorityOf(daysOverdue: number, owed: number): "HIGH" | "MEDIUM" | "LOW" {
  const late =
    daysOverdue <= 0
      ? 0
      : daysOverdue <= 7
        ? 20
        : daysOverdue <= 30
          ? 30
          : daysOverdue <= 60
            ? 40
            : 50;
  const size = owed >= 200_000_000 ? 20 : owed >= 50_000_000 ? 10 : 0;
  const points = late + size;
  return points >= 50 ? "HIGH" : points >= 25 ? "MEDIUM" : "LOW";
}

export function mockCollectionItems() {
  return mockInstallments()
    .filter(collectable)
    .map((i) => {
      const due = i.dueDate ?? mockToday();
      const daysOverdue = Math.max(0, daysBetween(due, mockToday()));
      const owed = outstandingOf(i);
      return {
        installmentId: i.installmentId,
        contractNumber: i.contractNumber,
        orderNumber: i.orderNumber,
        customer: { id: i.customerId, name: findMockCustomer(i.customerId)?.fullName ?? null },
        // ASSUMPTION (mock): store đợt không giữ người gửi hợp đồng → BE trả null khi không biết
        salesperson: null,
        label: i.name,
        amountDue: owed,
        dueDate: due,
        daysOverdue,
        priority: priorityOf(daysOverdue, owed),
        why: [
          daysOverdue > 0
            ? `Quá hạn ${daysOverdue} ngày (hạn ${ddMMyyyy(due)})`
            : `Tới hạn ngày ${ddMMyyyy(due)}`,
          `Còn phải thu ${vnd(owed)}`,
        ],
        href: `/admin/payment/installments/${i.installmentId}`,
      };
    });
}

/**
 * Dòng "Cần thu" thêm, tên khách / mã hợp đồng dài cỡ dữ liệu thật trên VPS (vòng sửa 2), để bảng chứng minh vừa 1366px
 * và có hơn 10 dòng (chân bảng, phân trang). Chỉ để hiển thị: không có đợt tương ứng trong store, nên "Soạn nhắc nợ"
 * của các dòng này trả 404 như BE khi đợt không còn. ASSUMPTION (mock): dữ liệu minh hoạ.
 */
const LONG_CUSTOMERS = [
  "Công ty Cổ phần Thương mại Dịch vụ Bao Bì Minh Phát Sài Gòn",
  "Công ty TNHH Bánh Mì Que Hải Phòng",
  "Công ty TNHH Kombucha Lên Men Tự Nhiên Đà Lạt",
] as const;
const LONG_INSTALLMENTS = [
  "Thanh toán sau giao hàng 30 ngày",
  "Đặt cọc 30%",
  "Còn lại sau giao 15 ngày",
];

function mockLongCollectionItems() {
  return Array.from({ length: 10 }, (_, n) => {
    const daysOverdue = (n * 7) % 40;
    const owed = 8_300_000 + n * 2_750_000;
    const due = isoDayFrom(mockToday(), -daysOverdue);
    return {
      installmentId: `c011ec70-0000-7000-8000-${String(n + 1).padStart(12, "0")}`,
      contractNumber: `HD-202611${String(10 + n).padStart(2, "0")}-000123-1`,
      orderNumber: `SO-202611${String(10 + n).padStart(2, "0")}-000123`,
      customer: {
        id: `c0570e70-0000-7000-8000-${String((n % 3) + 1).padStart(12, "0")}`,
        name: LONG_CUSTOMERS[n % LONG_CUSTOMERS.length] ?? null,
      },
      salesperson: null,
      label: LONG_INSTALLMENTS[n % LONG_INSTALLMENTS.length] ?? "",
      amountDue: owed,
      dueDate: due,
      daysOverdue,
      priority: priorityOf(daysOverdue, owed),
      why: [
        daysOverdue > 0
          ? `Quá hạn ${daysOverdue} ngày (hạn ${ddMMyyyy(due)})`
          : `Tới hạn ngày ${ddMMyyyy(due)}`,
      ],
      href: `/admin/payment/installments/c011ec70-0000-7000-8000-${String(n + 1).padStart(12, "0")}`,
    };
  });
}

export function mockCollectionRows() {
  return [...mockCollectionItems(), ...mockLongCollectionItems()];
}

const isoDayFrom = (day: string, offset: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10);

export function findCollectable(installmentId: string): MockInstallment | null {
  return mockInstallments().find((i) => i.installmentId === installmentId) ?? null;
}

export function mockReminderDraft(i: MockInstallment, tone: "GENTLE" | "FIRM") {
  const customer = findMockCustomer(i.customerId)?.fullName ?? "Quý khách";
  const opening = tone === "FIRM" ? "Đề nghị" : "Kính mong";
  return {
    text: `Kính gửi ${customer},\n${opening} Quý khách thanh toán ${i.name.toLowerCase()} của hợp đồng ${i.contractNumber}, còn ${vnd(outstandingOf(i))}${i.dueDate ? `, hạn ${ddMMyyyy(i.dueDate)}` : ""}. Nội dung chuyển khoản: ${i.contractNumber} DOT${i.seq}.`,
    sources: [
      { kind: "CONTRACT", label: i.contractNumber, href: null },
      { kind: "ORDER", label: i.orderNumber, href: `/admin/orders/${i.orderId}` },
      {
        kind: "INSTALLMENT",
        label: i.name,
        href: `/admin/payment/installments/${i.installmentId}`,
      },
    ],
    unverifiedCodes: [],
    model: "mock",
    generatedAt: new Date().toISOString(),
  };
}

/** Gợi ý khớp: giao dịch giả có nội dung đúng tham chiếu của một đợt đang nợ (không có store giao dịch ngân hàng mock). */
export function mockMatchSuggestions(transactionId: string) {
  const target = mockInstallments().find((i) => collectable(i));
  const amount = target ? outstandingOf(target) : 0;
  return {
    transaction: {
      id: transactionId,
      status: "NEEDS_REVIEW",
      amount,
      transactionAt: new Date().toISOString(),
      content: target ? `${target.contractNumber} DOT${target.seq}` : null,
      reviewReason: "SEVERAL_INSTALLMENTS",
    },
    suggestions: target
      ? [
          {
            installmentId: target.installmentId,
            customerId: target.customerId,
            contractNumber: target.contractNumber,
            orderNumber: target.orderNumber,
            customerName: findMockCustomer(target.customerId)?.fullName ?? null,
            label: target.name,
            transferReference: `${target.contractNumber} DOT${target.seq}`,
            amountDue: amount,
            dueDate: target.dueDate,
            score: 100,
            reasons: [
              "CONTRACT_NUMBER_IN_CONTENT",
              "INSTALLMENT_IN_CONTENT",
              "AMOUNT_EXACT",
              ...(overdueOf(target) ? ["OVERDUE"] : ["DUE_SOON"]),
            ],
            href: `/admin/payment/installments/${target.installmentId}`,
          },
        ]
      : [],
    ambiguous: false,
  };
}

/** Vướng mắc của đơn suy từ đợt thanh toán; phần mock không kiểm (lệnh sản xuất, giữ hàng) nằm ở `notChecked`. */
export function mockNextSteps(orderNumber: string) {
  const owing = mockInstallments().filter((i) => i.orderNumber === orderNumber && overdueOf(i));
  const blockers = owing.map((i) => ({
    code: "INSTALLMENT_DUE",
    waitingOn: "CUSTOMER",
    title: `${i.name} chưa thanh toán`,
    detail: `Hạn ${ddMMyyyy(i.dueDate ?? mockToday())}, còn ${vnd(outstandingOf(i))}`,
    nextStep: "Nhắc khách thanh toán trước khi giao đợt tiếp theo",
    batchSeq: i.deliveryBatchSeq,
    amountDue: outstandingOf(i),
    href: `/admin/orders/${i.orderId}`,
  }));
  return {
    orderNumber,
    status: "CONFIRMED",
    statusLabel: "Đã xác nhận",
    blockers,
    // ASSUMPTION (mock): mock không có kiểm lệnh sản xuất / giữ hàng → báo là chưa kiểm, không nói "không vướng"
    notChecked: ["PRODUCTION_ORDERS", "STOCK_HELD"],
    movingNormally: false,
    blockersTruncated: false,
  };
}

export function mockWorkQueue(warehouse: string | null) {
  const overdue = mockInstallments().filter(overdueOf);
  const overdueSection = {
    key: "overdueInstallments",
    title: "Đợt thanh toán quá hạn",
    count: overdue.length,
    severity: overdue.length === 0 ? "INFO" : "WARN",
    href: "/admin/payment/installments?overdue=true",
    items: overdue.slice(0, 5).map((i) => ({
      label: `${i.contractNumber} · ${i.name}`,
      detail: `${vnd(outstandingOf(i))} · ${findMockCustomer(i.customerId)?.fullName ?? ""}`,
      at: null,
      href: `/admin/payment/installments/${i.installmentId}`,
    })),
    failed: false,
  };
  // ASSUMPTION (mock): minh hoạ một section không đọc được (contract §3.1 `failed: true`, `count` null)
  const failedSection = {
    key: "productionOrdersLate",
    title: "Lệnh sản xuất trễ",
    count: null,
    severity: "WARN",
    href: null,
    items: [],
    failed: true,
  };
  // `warehouse` giữ section theo kho, bỏ section toàn công ty (đợt thanh toán không theo kho)
  return {
    generatedAt: new Date().toISOString(),
    warehouse: warehouse ? warehouse.toUpperCase() : null,
    sections: warehouse ? [failedSection] : [overdueSection, failedSection],
  };
}
