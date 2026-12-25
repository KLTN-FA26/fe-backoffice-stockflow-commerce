/**
 * Flow audit 2026-12-03 §4: a quote request that asks to be merged into a quote — its merge state on the inbox / detail,
 * and no separate quote while the merge is pending (BE 409 `DESIGN_QUOTE_REQUEST_CLOSED`, reason MERGE_PENDING).
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { RequestStatus } from "../components/RequestStatus";
import { quoteBlocker, quoteRequestActions } from "../lifecycle";
import { projectQuoteRequestDtoSchema } from "../schemas";

const QUOTE_ID = "6f3b5c1e-2d4a-4b8f-9c0d-1e2f3a4b5c6d";
const SUPPLEMENT_ID = "5b000000-0000-4000-8000-000000000001";

const request = (merge: unknown) =>
  projectQuoteRequestDtoSchema.parse({
    id: "f2000000-0000-4000-8000-000000000009",
    projectId: "p1",
    projectName: "Ly logo xanh 2026",
    customerId: "c1",
    requestedBy: "u1",
    requestedAt: "2026-11-19T02:00:00Z",
    status: "OPEN",
    lines: [
      {
        designId: "d1",
        designName: "Mặt chính",
        designStatus: "APPROVED",
        customerSku: "LY-XANH",
        cartons: 20,
      },
    ],
    merge,
  });

/** The number opens the quote for whoever may open quotes (`sales-quotes:VIEW_PAGE`). */
const renderStatus = (merge: unknown) => {
  mockApi("SALES_STAFF", {});
  renderScreen(<RequestStatus row={request(merge)} />, "SALES_STAFF");
};

afterEach(() => vi.restoreAllMocks());

describe("Trạng thái gộp của yêu cầu báo giá", () => {
  it("chờ gộp: dòng 'Chờ gộp vào QT-…' dẫn tới báo giá; không lập báo giá riêng được", async () => {
    const merge = { quoteId: QUOTE_ID, quoteNumber: "QT-0001", state: "PENDING" };
    const row = request(merge);
    renderStatus(merge);
    expect(await screen.findByRole("link", { name: "Chờ gộp vào QT-0001" })).toHaveAttribute(
      "href",
      expect.stringContaining(QUOTE_ID),
    );
    expect(quoteBlocker(row)).toBe(
      "Yêu cầu này xin gộp vào một báo giá: hãy gộp hoặc từ chối ở báo giá đó.",
    );
  });

  it("chờ gộp: 'Đóng yêu cầu' tắt kèm gợi ý từ chối gộp; trạng thái gộp khác → đóng được", () => {
    const allowAll = () => true;
    const closeOf = (merge: unknown) =>
      quoteRequestActions(request(merge), allowAll).find((action) => action.id === "close");
    expect(closeOf({ quoteId: QUOTE_ID, quoteNumber: "QT-0001", state: "PENDING" })).toMatchObject({
      enabled: false,
      hint: expect.stringContaining("từ chối yêu cầu gộp"),
    });
    expect(closeOf({ quoteId: QUOTE_ID, quoteNumber: "QT-0001", state: "DECLINED" })).toMatchObject(
      {
        enabled: true,
        hint: undefined,
      },
    );
    expect(closeOf(null)?.enabled).toBe(true);
  });

  it("đã gộp vào báo giá bổ sung của đơn: link tới báo giá nhận phần thêm", async () => {
    const merge = {
      quoteId: QUOTE_ID,
      quoteNumber: "QT-0001",
      state: "ABSORBED",
      mergedIntoQuoteId: SUPPLEMENT_ID,
      mergedIntoQuoteNumber: "QT-0001-BS1",
    };
    renderStatus(merge);
    expect(await screen.findByRole("link", { name: "Đã gộp vào QT-0001-BS1" })).toHaveAttribute(
      "href",
      expect.stringContaining(SUPPLEMENT_ID),
    );
    expect(quoteBlocker(request(merge))).toBeNull();
  });

  it("bị từ chối: kèm lý do Sale ghi", async () => {
    renderStatus({
      quoteId: QUOTE_ID,
      quoteNumber: "QT-0001",
      state: "DECLINED",
      declineReason: "Khách đặt đơn riêng",
    });
    expect(
      await screen.findByRole("link", { name: "Bị từ chối gộp vào QT-0001" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Lý do: Khách đặt đơn riêng")).toBeInTheDocument();
  });

  it("yêu cầu thường hoặc trạng thái gộp lạ → không có dòng gộp", async () => {
    const plain = request(null);
    const odd = request({ quoteId: QUOTE_ID, state: "SOMETHING_NEW" });
    expect([plain.merge, odd.merge]).toEqual([null, null]);
    renderStatus(null);
    expect(await screen.findByText("Đang mở")).toBeInTheDocument();
    expect(screen.queryByText(/gộp/)).toBeNull();
  });
});
