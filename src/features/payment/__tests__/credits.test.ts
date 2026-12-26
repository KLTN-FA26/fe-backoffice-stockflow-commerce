import { describe, expect, it } from "vitest";

import { CUSTOMER_MONEY_PERMISSIONS, PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { ApiError } from "@/lib/api/error";

import {
  buildOffsetReceiptInputSchema,
  creditRefundConversionInputSchema,
} from "../credit-input-schemas";
import { creditErrorMessage } from "../credit-errors";
import {
  CUSTOMER_CREDIT_TRANSITIONS,
  allowedCreditActions,
  allowedPayableActions,
  canRecordOffset,
  payableChoiceDisabled,
} from "../credit-lifecycle";
import {
  customerCreditDtoSchema,
  customerPayableDtoSchema,
  orderPayablesDtoSchema,
} from "../credit-schemas";
import {
  creditUseTitle,
  offsetCreditsFor,
  offsetInstallmentsFor,
  offsetMax,
  payableChoiceLabel,
  payableSourceLabel,
  receiptReferenceLabel,
} from "../credit-selectors";
import { displaySeq, remainderNoDueLabel, withRemaindersAfterParents } from "../installment-split";
import { installmentDtoSchema, orderRefundDtoSchema, receiptDtoSchema } from "../schemas";
import { installmentRef, installmentTitle } from "../selectors";

import type { PermissionCode } from "@/lib/auth";

const payableJson = (over: Record<string, unknown> = {}) => ({
  payableId: "pay-1",
  orderId: "ord-1",
  orderNumber: "SO-1",
  sourceKind: "REDUCTION",
  sourceLabel: "REDUCTION",
  sourceId: "red-1",
  amount: 2_000_000,
  cancelled: false,
  createdAt: "2026-12-10T03:00:00Z",
  canChooseCredit: true,
  version: 3,
  ...over,
});

const creditJson = (over: Record<string, unknown> = {}) => ({
  creditId: "cr-1",
  code: "KT-000123",
  customerId: "cust-1",
  sourceOrderId: "ord-1",
  sourceOrderNumber: "SO-1",
  sourceKind: "REDUCTION",
  payableId: "pay-1",
  currency: "VND",
  amount: 2_000_000,
  usedAmount: 500_000,
  refundedAmount: 0,
  remaining: 1_500_000,
  status: "OPEN",
  createdAt: "2026-12-10T03:00:00Z",
  version: 0,
  ...over,
});

const grants =
  (...codes: string[]) =>
  (code: PermissionCode) =>
    codes.includes(code);
const SALES = grants(CUSTOMER_MONEY_PERMISSIONS.read, CUSTOMER_MONEY_PERMISSIONS.recordChoice);
const ACCOUNTANT = grants(CUSTOMER_MONEY_PERMISSIONS.read, PAYMENT_RECEIPT_PERMISSIONS.create);
const SALES_MANAGER = grants(CUSTOMER_MONEY_PERMISSIONS.read);

describe("DTO P8 (hợp đồng API P8 §A, §C, §D, §E)", () => {
  it("parses an order's payables: choice null = not chosen, unknown source label → UNKNOWN", () => {
    const owed = orderPayablesDtoSchema.parse({
      orderId: "ord-1",
      orderNumber: "SO-1",
      currency: "VND",
      refundable: 2_000_000,
      refunded: 0,
      credited: 0,
      remaining: 2_000_000,
      payables: [payableJson({ sourceLabel: "SOMETHING_NEW" })],
      credits: [],
    });
    expect(owed.payables[0]?.choice).toBeUndefined();
    expect(owed.payables[0]?.sourceLabel).toBe("UNKNOWN");
  });

  it("an offset receipt has no reference and reads kind OFFSET; a BE without kind reads BANK", () => {
    const base = {
      receiptId: "rcp-1",
      customerId: "cust-1",
      receivedOn: "2026-12-14",
      amount: 1_000_000,
      currency: "VND",
      status: "RECORDED",
      recordedAt: "2026-12-14T03:00:00Z",
      lines: [{ installmentId: "inst-1", amount: 1_000_000 }],
    };
    const offset = receiptDtoSchema.parse({ ...base, kind: "OFFSET", customerCreditId: "cr-1" });
    expect(offset.kind).toBe("OFFSET");
    expect(receiptReferenceLabel(offset)).toBe("Phiếu đối trừ");
    const old = receiptDtoSchema.parse({ ...base, reference: "FT1" });
    expect(old.kind).toBe("BANK");
    expect(receiptReferenceLabel(old)).toBe("FT1");
  });

  it("refund response carries credited, payables and credits; BE before P8 leaves them out", () => {
    const refund = orderRefundDtoSchema.parse({
      orderId: "ord-1",
      orderNumber: "SO-1",
      currency: "VND",
      refundStatus: "PARTIALLY_REFUNDED",
      refundable: 3_000_000,
      refunded: 1_000_000,
      credited: 1_500_000,
      remaining: 500_000,
      payables: [payableJson({ choice: "CREDIT", creditId: "cr-1", creditCode: "KT-000123" })],
      credits: [creditJson()],
    });
    expect(refund.credited).toBe(1_500_000);
    expect(refund.payables?.[0]?.creditCode).toBe("KT-000123");
    expect(customerCreditDtoSchema.parse(creditJson()).remaining).toBe(1_500_000);
  });
});

describe("đợt tách đợt gốc / phần còn lại (docs 15 BR-38, TT-10, TT-21)", () => {
  const original = installmentDtoSchema.parse({
    installmentId: "inst-2",
    contractId: "con-1",
    contractNumber: "HD-1",
    orderId: "ord-1",
    orderNumber: "SO-1",
    customerId: "cust-1",
    seq: 2,
    name: "Sau giao",
    milestone: "AFTER_DELIVERY",
    deliveryBatchSeq: 1,
    amount: 6_000_000,
    paidAmount: 0,
    reducedAmount: 0,
    outstanding: 6_000_000,
    currency: "VND",
    status: "DUE",
    overdue: false,
    transferReference: "HD-1 DOT2",
    dueDate: "2026-12-30",
    splitRole: "ORIGINAL",
  });
  const remainder = installmentDtoSchema.parse({
    ...original,
    installmentId: "inst-42",
    seq: 42,
    name: "Sau giao - phần còn lại",
    amount: 4_000_000,
    outstanding: 4_000_000,
    status: "NOT_DUE",
    dueDate: null,
    splitRole: "REMAINDER",
    parentInstallmentId: "inst-2",
    parentSeq: 2,
  });

  it("the remainder carries the original's number and has no due day until the make-up is delivered", () => {
    expect(displaySeq(remainder)).toBe(2);
    expect(installmentTitle(remainder)).toBe("Đợt 2 · Sau giao - phần còn lại");
    expect(installmentRef(remainder)).toBe("phần còn lại của đợt 2");
    expect(remainderNoDueLabel(remainder)).toBe("Chưa có hạn, chờ giao bù đợt giao 1");
    expect(remainderNoDueLabel(original)).toBeNull();
    expect(remainderNoDueLabel({ ...remainder, dueDate: "2027-01-10" })).toBeNull();
  });

  it("an unknown split role reads as not split", () => {
    expect(installmentDtoSchema.parse({ ...original, splitRole: "WHATEVER" }).splitRole).toBeNull();
  });

  it("puts each remainder right after its original; one whose original is not listed stays put", () => {
    const fee = { ...original, installmentId: "fee-21", seq: 21, splitRole: null };
    const orphan = { ...remainder, installmentId: "inst-43", parentInstallmentId: "missing" };
    const ordered = withRemaindersAfterParents([original, fee, remainder, orphan]);
    expect(ordered.map((i) => i.installmentId)).toEqual(["inst-2", "inst-42", "fee-21", "inst-43"]);
  });
});

describe("CUSTOMER_CREDIT_TRANSITIONS (docs 15 §5.6)", () => {
  it("Open → Used / Refunded; a void restores Used / Refunded → Open; UNKNOWN has none", () => {
    expect(CUSTOMER_CREDIT_TRANSITIONS.OPEN).toEqual(["USED", "REFUNDED"]);
    expect(CUSTOMER_CREDIT_TRANSITIONS.USED).toEqual(["OPEN"]);
    expect(CUSTOMER_CREDIT_TRANSITIONS.REFUNDED).toEqual(["OPEN"]);
    expect(CUSTOMER_CREDIT_TRANSITIONS.UNKNOWN).toEqual([]);
  });
});

describe("action gating — số phải trả khách, khoản trừ, phiếu đối trừ (TT-11, BR-36)", () => {
  const payable = customerPayableDtoSchema.parse(payableJson());
  const credit = customerCreditDtoSchema.parse(creditJson());

  it("Sale records the customer's choice on a sum not chosen yet; Kế toán and QLKD only read", () => {
    expect(allowedPayableActions({ ...payable, choice: null }, [], SALES)).toEqual([
      "recordChoice",
    ]);
    expect(allowedPayableActions({ ...payable, choice: null }, [], ACCOUNTANT)).toEqual([]);
    expect(allowedPayableActions({ ...payable, choice: null }, [], SALES_MANAGER)).toEqual([]);
  });

  it("a cancelled sum (reduction reversed) and REFUND with nothing left to credit offer nothing", () => {
    expect(allowedPayableActions({ ...payable, cancelled: true, choice: null }, [], SALES)).toEqual(
      [],
    );
    expect(
      allowedPayableActions({ ...payable, choice: "REFUND", canChooseCredit: false }, [], SALES),
    ).toEqual([]);
    expect(
      allowedPayableActions({ ...payable, choice: "REFUND", canChooseCredit: true }, [], SALES),
    ).toEqual(["recordChoice"]);
  });

  it("CREDIT is final: only 'khách đổi ý' while its credit is still open", () => {
    const kept = { ...payable, choice: "CREDIT" as const, creditId: "cr-1" };
    expect(allowedPayableActions(kept, [credit], SALES)).toEqual(["changeMind"]);
    expect(
      allowedPayableActions(kept, [{ ...credit, status: "USED", remaining: 0 }], SALES),
    ).toEqual([]);
  });

  it("the dialog disables REFUND when it is already the choice, CREDIT when the BE refuses it", () => {
    expect(payableChoiceDisabled({ choice: "REFUND", canChooseCredit: true }, "REFUND")).toBe(true);
    expect(payableChoiceDisabled({ choice: null, canChooseCredit: false }, "CREDIT")).toBe(true);
    expect(payableChoiceDisabled({ choice: null, canChooseCredit: true }, "CREDIT")).toBe(false);
  });

  it("credit conversion is Sales' on an open credit; an offset receipt is Kế toán's", () => {
    expect(allowedCreditActions(credit, SALES)).toEqual(["convertToRefund"]);
    expect(allowedCreditActions(credit, ACCOUNTANT)).toEqual([]);
    expect(allowedCreditActions({ ...credit, status: "REFUNDED", remaining: 0 }, SALES)).toEqual(
      [],
    );
    expect(canRecordOffset(ACCOUNTANT)).toBe(true);
    expect(canRecordOffset(SALES)).toBe(false);
  });
});

describe("GT-44 / TT-22 — nhãn số phải trả và lần dùng khoản trừ", () => {
  it("FEE_CANCELLED đọc được và có nhãn tiếng Việt; failureCaseId giữ lại", () => {
    const parsed = customerPayableDtoSchema.parse(
      payableJson({
        sourceKind: "FEE_CANCELLED",
        sourceLabel: "FEE_CANCELLED",
        failureCaseId: "case-1",
      }),
    );
    expect(parsed.sourceKind).toBe("FEE_CANCELLED");
    expect(parsed.failureCaseId).toBe("case-1");
    expect(payableSourceLabel(parsed)).toBe("Phí giao lại đã huỷ (rút quyết định)");
  });
  it("lần dùng trỏ khoản phí (seq 21–40) → tên khoản phí, không 'Đợt 21'", () => {
    expect(creditUseTitle({ installmentSeq: 22, installmentName: "Phí giao lại hàng" })).toBe(
      "Phí giao lại hàng",
    );
    expect(creditUseTitle({ installmentSeq: 2, installmentName: null })).toBe("Đợt 2");
  });
});

describe("phiếu thu đối trừ — nguồn chọn và trần số tiền (BR-36)", () => {
  const credit = customerCreditDtoSchema.parse(creditJson());
  const own = {
    installmentId: "i-own",
    orderId: "ord-1",
    status: "DUE" as const,
    outstanding: 3_000_000,
    milestone: "AFTER_DELIVERY" as const,
    currency: "VND",
  };
  const other = { ...own, installmentId: "i-other", orderId: "ord-2", outstanding: 1_000_000 };
  const fee = { ...other, installmentId: "i-fee", milestone: "FAILED_TRIP_FEE" as const };
  const paid = { ...other, installmentId: "i-paid", status: "PAID" as const, outstanding: 0 };

  it("TT-22: offsets an installment or a fee item of another order, never its own order or a paid one", () => {
    expect(
      offsetInstallmentsFor([own, other, fee, paid], credit).map((i) => i.installmentId),
    ).toEqual(["i-other", "i-fee"]);
    const ownFee = { ...fee, installmentId: "i-own-fee", orderId: "ord-1" };
    expect(offsetInstallmentsFor([ownFee], credit)).toEqual([]);
    expect(offsetCreditsFor([credit], own)).toEqual([]);
    expect(offsetCreditsFor([credit], other)).toEqual([credit]);
    expect(offsetCreditsFor([{ ...credit, status: "USED", remaining: 0 }], other)).toEqual([]);
  });

  it("caps the amount at min(credit left, installment owed) and the form refuses more", () => {
    expect(offsetMax(credit, other)).toBe(1_000_000);
    expect(offsetMax(credit, own)).toBe(1_500_000);
    const schema = buildOffsetReceiptInputSchema(() => 1_000_000);
    const base = {
      customerId: "cust-1",
      customerCreditId: "cr-1",
      installmentId: "i-other",
      note: "",
    };
    expect(schema.safeParse({ ...base, amount: "1000000" }).success).toBe(true);
    expect(schema.safeParse({ ...base, amount: "1000001" }).success).toBe(false);
    expect(schema.safeParse({ ...base, customerCreditId: "", amount: "1" }).success).toBe(false);
  });
});

describe("nhãn và lỗi", () => {
  it("names the choice: not chosen reads as a refund; a credit shows its code and amount", () => {
    expect(payableChoiceLabel({ choice: null }, "VND")).toBe("Chưa chọn, coi như hoàn");
    expect(payableChoiceLabel({ choice: null }, "VND", true)).toBe("Đã hoàn");
    expect(
      payableChoiceLabel(
        { choice: "CREDIT", creditCode: "KT-000123", creditedAmount: 1_000_000 },
        "VND",
      ),
    ).toMatch(/^Giữ làm khoản trừ KT-000123 \(1\.000\.000/);
  });

  it("the change of mind needs a reason", () => {
    expect(creditRefundConversionInputSchema.safeParse({ reason: "  " }).success).toBe(false);
    expect(
      creditRefundConversionInputSchema.safeParse({ reason: "Khách muốn nhận tiền" }).success,
    ).toBe(true);
  });

  it("409 CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED says why from details.reason", () => {
    const error = new ApiError(
      409,
      "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED",
      "",
      undefined,
      undefined,
      undefined,
      undefined,
      { reason: "NOTHING_TO_REFUND" },
    );
    expect(creditErrorMessage(error)).toMatch(/không còn tiền phải hoàn/);
  });
});
