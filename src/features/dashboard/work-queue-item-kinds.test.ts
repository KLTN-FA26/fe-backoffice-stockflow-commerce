/**
 * Hàng chờ còn đúng một chứng từ thì trang chủ nêu tên và mở thẳng nó: mỗi loại danh sách đọc đúng trường BE trả, tới đúng
 * trang làm việc đó, và chỉ khi người xem mở được trang ấy.
 */
import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { RETURN_ROUTES } from "@/constants/returns";

import { itemReaderOf } from "./work-queue-item-kinds";
import { workQueueCards } from "./work-queues";

import type { WorkHomeProfile } from "./work-queues";

const rowOf = (profile: WorkHomeProfile, key: string) => {
  const found = workQueueCards(profile, "2026-12-25")
    .flatMap((card) => card.rows)
    .find((row) => row.key === key);
  if (!found) throw new Error(key);
  return found;
};
const everything = () => true;

const customerName = "Công ty Ly C";
const pricing = { id: "pr-1", requestNumber: "YCG-0004", revisionNo: 2, customerName };
const order = { orderId: "o-1", orderNumber: "SO-0001", customerName };

type Case = [WorkHomeProfile, string, unknown, string, string];
const CASES: Case[] = [
  [
    "sales-lead",
    "price-review-pending",
    { id: "q-1", quoteNumber: "QT-0001", customerName },
    "QT-0001 · Công ty Ly C",
    ADMIN_ROUTES.quotes.detail("q-1"),
  ],
  [
    "sales-lead",
    "company-signature-pending",
    { ...order, contractNumber: "HD-0001" },
    "HD-0001 · Công ty Ly C",
    ADMIN_ROUTES.orders.contract("o-1"),
  ],
  // Hợp đồng nháp chưa có số thì gọi theo đơn
  [
    "sales-lead",
    "terms-review-pending",
    { ...order, contractNumber: null },
    "SO-0001 · Công ty Ly C",
    ADMIN_ROUTES.orders.contract("o-1"),
  ],
  // Việc của đơn nháp là hợp đồng, nên mở đúng phần đó của đơn
  ["sales", "orders-draft", order, "SO-0001 · Công ty Ly C", ADMIN_ROUTES.orders.contract("o-1")],
  [
    "operations",
    "orders-awaiting-warehouse",
    order,
    "SO-0001 · Công ty Ly C",
    ADMIN_ROUTES.orders.detail("o-1"),
  ],
  // Cùng một yêu cầu xin giá, mở ở trang của người đang giữ bước đó
  [
    "sales",
    "pricing-costed",
    pricing,
    "YCG-0004/2 · Công ty Ly C",
    ADMIN_ROUTES.pricingRequests.detail("pr-1"),
  ],
  [
    "finance",
    "pricing-awaiting-cost",
    pricing,
    "YCG-0004/2 · Công ty Ly C",
    ADMIN_ROUTES.pricingRequests.costs("pr-1"),
  ],
  [
    "operations",
    "pricing-awaiting-route",
    pricing,
    "YCG-0004/2 · Công ty Ly C",
    ADMIN_ROUTES.pricingRoutes.detail("pr-1"),
  ],
  // Cùng một hàng ở cả ba trang chủ: câu hỏi đồng nghiệp gửi mình, mở đúng câu đó
  ...(["sales", "sales-lead", "finance"] as const).map((profile): Case => [
    profile,
    "internal-questions",
    { id: "iq-1", question: "Khách trả đợt 1 chưa?", customerCode: "KH-0101", customerName },
    "Công ty Ly C",
    ADMIN_ROUTES.chat.requests.detail("iq-1"),
  ]),
  [
    "sales",
    "project-ready",
    { id: "r-1", customerId: "c-1", projectName: "Ly hè", customerName },
    "Ly hè · Công ty Ly C",
    ADMIN_ROUTES.designProjectQuoteRequests.detail("r-1", "c-1"),
  ],
  [
    "sales",
    "designs-to-review",
    { id: "d-1", projectName: "Ly hè", customerName },
    "Ly hè · Công ty Ly C",
    ADMIN_ROUTES.designSalesReviews.detail("d-1"),
  ],
  [
    "sales",
    "returns-open",
    { id: "rt-1", rmaNumber: "TH-0001", customerName },
    "TH-0001 · Công ty Ly C",
    RETURN_ROUTES.detail("rt-1"),
  ],
  [
    "finance",
    "installments-overdue",
    { installmentId: "i-1", orderNumber: "SO-0001", customerName },
    "SO-0001 · Công ty Ly C",
    PAYMENT_ROUTES.installments.detail("i-1"),
  ],
  [
    "finance",
    "credit-requests-pending",
    { id: "cr-1", customerName },
    "Công ty Ly C",
    CREDIT_REQUEST_ROUTES.detail("cr-1"),
  ],
  [
    "finance",
    "invoices-draft",
    { id: "e-1", code: "HD-1", orderNumber: "SO-0001", buyerName: customerName },
    "SO-0001 · Công ty Ly C",
    EINVOICE_ROUTES.detail("e-1"),
  ],
  [
    "finance",
    "refunds-outstanding",
    { orderId: "o-1", orderNumber: "SO-0001" },
    "SO-0001",
    PAYMENT_ROUTES.refunds.ofOrder("o-1"),
  ],
];

describe("chứng từ duy nhất của một hàng chờ", () => {
  it.each(CASES)("%s · %s", (profile, key, first, text, href) => {
    expect(itemReaderOf(rowOf(profile, key), everything)?.(first)).toEqual({ text, href });
  });

  it("giao dịch ngân hàng chưa có mã người dùng biết: gọi theo số tiền", () => {
    const read = itemReaderOf(rowOf("finance", "bank-received"), everything);
    expect(read?.({ id: "b-1", amount: 1_200_000, currency: "VND" })).toEqual({
      text: expect.stringMatching(/^1\.200\.000\s₫$/),
      href: BANK_TRANSACTION_ROUTES.detail("b-1"),
    });
  });

  it("dòng thiếu trường cần để gọi tên → không đoán", () => {
    const read = itemReaderOf(rowOf("sales", "quote-accepted"), everything);
    expect(read?.({ id: "q-1" })).toBeNull();
    expect(read?.(undefined)).toBeNull();
  });

  it("người xem không mở được trang của chứng từ → hàng giữ link danh sách", () => {
    const row = rowOf("finance", "pricing-awaiting-cost");
    expect(itemReaderOf(row, (code) => code !== "production-pricing-routes:READ")).toBeUndefined();
  });

  it("danh sách mà dòng không có trang riêng (tiến độ đơn, phí chờ nhập) → không có tên", () => {
    expect(itemReaderOf(rowOf("sales", "orders-with-delay-alert"), everything)).toBeUndefined();
    expect(itemReaderOf(rowOf("finance", "redelivery-fees-pending"), everything)).toBeUndefined();
  });
});
