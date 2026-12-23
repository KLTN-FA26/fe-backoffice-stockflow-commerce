/** The plate work column of a pricing request's lines (`lines[].plates`, plate price list contract §3.4). */

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { PricingRequestLines } from "../components/detail/PricingRequestLines";
import { pricingRequestSchema } from "../schemas";
import { pricingRequest } from "./fixtures";

const withPlates = (plates: unknown) => {
  const request = pricingRequest();
  return pricingRequestSchema.parse({
    ...request,
    lines: request.lines.map((line) => ({ ...line, plates })),
  });
};
const show = (plates: unknown) => {
  mockApi("SALES_STAFF", { get: {} });
  renderScreen(<PricingRequestLines request={withPlates(plates)} />, "SALES_STAFF");
};

describe("cột Khuôn trên yêu cầu xin giá", () => {
  it("làm mới: số bản, giá một bản và thành tiền", async () => {
    show({
      decision: "REQUIRED",
      reason: "FIRST_MAKING",
      methodCode: "FLEXO",
      methodName: "In flexo",
      totalPlates: 3,
      makings: [
        {
          plateSetId: "ps-1",
          cause: "NEW_DESIGN",
          plateCount: 3,
          unitPrice: 500_000,
          amount: 1_500_000,
        },
      ],
    });
    expect((await screen.findAllByText("Khuôn")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Làm mới 3 bản × 500.000 ₫ = 1.500.000 ₫").length).toBeGreaterThan(
      0,
    );
  });

  it("chưa ai quyết làm lại: nói còn chờ", async () => {
    show({ decision: "NOT_READY", reason: "PLATE_REMAKE_COST_MISSING", makings: [] });
    expect((await screen.findAllByText("Chờ quyết làm lại")).length).toBeGreaterThan(0);
  });

  it("không có phần việc khuôn (BE cũ hoặc SKU không khuôn): không có cột", () => {
    show(undefined);
    expect(screen.queryByText("Khuôn")).not.toBeInTheDocument();
  });
});
