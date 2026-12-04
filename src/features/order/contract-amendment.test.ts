/**
 * Flow audit 2026-12-03 §6.4: hợp đồng của đơn đã sửa bằng báo giá bổ sung — lệch nội dung (gương BE
 * `SalesContract.contentMismatches`), nguyên nhân của bản đã gửi, và bước tiếp theo khi hợp đồng bị chặn.
 */
import { describe, expect, it } from "vitest";

import { contractOpenSupplementSchema } from "@/lib/domain/order-amendment-schema";

import { useContractAmendment } from "./contract-amendment";
import { orderNextStep } from "./next-step";
import { supplementOfRevision } from "./revision-cause";

const ORDER_ID = "0b6f7c1e-4c5d-4f1a-9a77-2f3e6f1d2a10";

describe("backend amendment facts", () => {
  it("uses openSupplement without a quote search", () => {
    const openSupplement = {
      quoteId: "q",
      quoteNumber: "QT-BS1",
      status: "DRAFT",
      visibleToCustomer: false,
    };
    expect(useContractAmendment({ amendments: [], openSupplement }, null).supplement).toEqual(
      openSupplement,
    );
  });
  it("prefers the order's view (it has the status) over the contract's, which has none", () => {
    const fromOrder = {
      quoteId: "q",
      quoteNumber: "QT-BS1",
      status: "DRAFT",
      visibleToCustomer: false,
    };
    const fromContract = { quoteId: "q", quoteNumber: "QT-BS1", visibleToCustomer: false };
    expect(
      useContractAmendment({ openSupplement: fromOrder }, { openSupplement: fromContract })
        .supplement,
    ).toEqual(fromOrder);
    expect(useContractAmendment({}, { openSupplement: fromContract }).supplement).toEqual({
      ...fromContract,
      status: null,
    });
  });
  it("parses BE SalesContracts.OpenSupplement, which carries no status", () => {
    expect(
      contractOpenSupplementSchema.parse({
        quoteId: "q",
        quoteNumber: "QT-BS1",
        visibleToCustomer: true,
      }),
    ).toEqual({ quoteId: "q", quoteNumber: "QT-BS1", visibleToCustomer: true });
  });
  it("uses contentStaleSince and server mismatches even without amendments", () => {
    const state = useContractAmendment(
      {},
      { contentStaleSince: "2026-12-03", contentMismatches: ["PLAN_TOTAL_MISMATCH"] },
    );
    expect(state.blocked).toContain("thanh toán");
    expect(state.mismatches).toEqual(["PLAN_TOTAL_MISMATCH"]);
  });
  it("ignores English notes and reads typed revision cause", () => {
    expect(
      supplementOfRevision({ changeCause: "CUSTOMER_REQUEST", supplementNumber: "QT-BS1" }),
    ).toBeNull();
    expect(supplementOfRevision({ changeCause: "SUPPLEMENT", supplementNumber: "QT-BS1" })).toBe(
      "QT-BS1",
    );
  });
});

describe("orderNextStep — hợp đồng bị chặn bởi báo giá bổ sung", () => {
  const step = (
    status: "Draft" | "Pending Contract",
    amendment: { supplementNumber: string | null; stale: boolean },
  ) =>
    orderNextStep({ orderId: ORDER_ID, status, releaseReadiness: null }, () => true, false, {
      status: status === "Draft" ? "DRAFT" : "SENT",
      creditReview: "NONE",
      amendment,
    });

  it.each(["Draft", "Pending Contract"] as const)(
    "%s + báo giá bổ sung đang mở → chờ báo giá bổ sung, không bảo gửi / ghi nhận ký",
    (status) => {
      expect(step(status, { supplementNumber: "QT-1-BS1", stale: false })).toMatchObject({
        actor: "sales",
        text: "Chờ báo giá bổ sung QT-1-BS1 xong",
        action: { kind: "anchor", href: "#contract" },
      });
    },
  );

  it("đơn nháp, hợp đồng lệch đơn đã sửa → cập nhật lịch giao / đợt thanh toán", () => {
    expect(step("Draft", { supplementNumber: null, stale: true })?.text).toBe(
      "Cập nhật lịch giao / đợt thanh toán",
    );
  });

  it("không bị chặn → bước thường", () => {
    expect(step("Draft", { supplementNumber: null, stale: false })?.text).toBe(
      "Hoàn thiện và gửi hợp đồng cho khách",
    );
  });
});
