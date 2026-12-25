import { describe, expect, it } from "vitest";

import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { ApiError } from "@/lib/api/error";

import { contractDraft, contractOrderDto } from "../__fixtures__/contract";
import { useContractAmendment } from "../contract-amendment";
import { contractCreditReviewDtoSchema } from "../contract-credit-review-schemas";
import { orderNextStep } from "../next-step";
import { toOrder } from "../order-mapper";
import { releasableBatchDtoSchema } from "../releasable-batch-api";
import { contractErrorMessage } from "../sales-contract-mutations";
import { allowedContractActions } from "../sales-contract-rules";
import { salesContractDtoSchema } from "../sales-contract-schemas";

describe("final contract and order backend facts", () => {
  it("reads new contract flags and keeps omitted flags compatible", () => {
    expect(salesContractDtoSchema.parse(contractDraft)).toMatchObject({
      mergeAskPending: false,
      supplementInPreparation: false,
    });
    expect(
      salesContractDtoSchema.parse({
        ...contractDraft,
        mergeAskPending: true,
        supplementInPreparation: true,
      }),
    ).toMatchObject({ mergeAskPending: true, supplementInPreparation: true });
  });

  it("pending merge blocks the contract and points to the source quote", () => {
    const state = useContractAmendment(
      { sourceQuoteId: "base", sourceQuoteNumber: "QT-1" },
      { mergeAskPending: true },
    );
    expect(state.blocked).toBe(F.mergePending("QT-1"));
    expect(state.mergeHref).toBe("/admin/quotes/base#merge-asks");
    const error = new ApiError(
      409,
      "CONTRACT_MERGE_ASK_PENDING",
      "English",
      undefined,
      undefined,
      undefined,
      undefined,
      { count: 1, quoteNumber: "QT-1" },
    );
    expect(contractErrorMessage(error)).toBe(F.mergePending("QT-1"));
  });

  it("a merge refusal without a quote number names the base quote, never a placeholder twice", () => {
    expect(F.mergePending()).toBe(
      "Khách đang xin gộp thêm hàng vào báo giá gốc — trả lời yêu cầu gộp trước",
    );
    const error = new ApiError(409, "CONTRACT_MERGE_ASK_PENDING", "English");
    expect(contractErrorMessage(error)).toBe(F.mergePending());
  });

  it("SENT waits for the customer without a Sales action; CUSTOMER_SIGNED goes to the manager", () => {
    const order = { ...toOrder(contractOrderDto), status: "Pending Contract" as const };
    expect(
      orderNextStep(order, () => true, false, { status: "SENT", creditReview: "NONE" }),
    ).toEqual({
      actor: "customer",
      text: "Ký hợp đồng đã gửi",
      // Chỉ là đường xuống khối Hợp đồng, không phải thao tác của Sale
      action: { kind: "anchor", href: "#contract" },
    });
    expect(
      orderNextStep(order, () => true, false, { status: "CUSTOMER_SIGNED", creditReview: "NONE" }),
    ).toMatchObject({ actor: "salesManager", text: "Ký thay công ty" });
    expect(
      allowedContractActions({ status: "CUSTOMER_SIGNED" }, order.status, () => true),
    ).not.toContain("sign");
    expect(allowedContractActions({ status: "SENT" }, order.status, () => false)).not.toContain(
      "sign",
    );
  });

  it("preserves false, null and omitted signing installment readiness", () => {
    for (const signingInstallmentsPaid of [false, true, null, undefined]) {
      const model = toOrder({
        ...contractOrderDto,
        signingInstallmentsPaid: signingInstallmentsPaid ?? null,
      });
      expect(model.signingInstallmentsPaid).toBe(signingInstallmentsPaid ?? null);
    }
  });

  it("releasable rows accept both redelivery kinds and future kinds", () => {
    for (const kind of ["REDELIVERY", "REDELIVERY_WITH_NEXT_BATCH", "FUTURE_KIND"])
      expect(releasableBatchDtoSchema.parse({ orderId: "o", kind }).kind).toBe(kind);
  });

  it("credit queue reads optional+nullable supplement and future check outcomes", () => {
    const row = {
      reviewId: "r",
      orderId: "o",
      orderNumber: "SO-1",
      contractId: "c",
      contractNumber: "HD-1",
      contractVersion: 2,
      customerId: "customer",
      checkOutcome: "FUTURE",
      submittedAt: "2026-12-04T00:00:00Z",
    };
    expect(contractCreditReviewDtoSchema.parse(row).openSupplement).toBeNull();
    expect(
      contractCreditReviewDtoSchema.parse({ ...row, openSupplement: null }).openSupplement,
    ).toBeNull();
    expect(
      contractCreditReviewDtoSchema.parse({
        ...row,
        openSupplement: { quoteId: "q", quoteNumber: "QT-2", visibleToCustomer: false },
      }).openSupplement?.quoteNumber,
    ).toBe("QT-2");
  });
});
