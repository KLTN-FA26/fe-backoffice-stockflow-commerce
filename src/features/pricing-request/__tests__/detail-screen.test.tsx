/** The request's own page: each fact once, and every document it names one click away for whoever may open it. */

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICING_ROUTE_PERMISSIONS } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
} from "@/constants/labels-pricing-request";
import { mockApi, renderScreen } from "@/test/api-screen";

import { PricingRequestDetail } from "../components/detail/PricingRequestDetail";
import { pricingRequest } from "./fixtures";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";
import type { PricingRequest } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const COSTED: Partial<PricingRequest> = {
  status: "COSTED",
  costed: {
    at: "2026-12-18T09:00:00Z",
    by: { id: "ac", name: "Kế toán Lê" },
    validUntil: "2027-01-31",
    reusedFromId: "pr-0",
    reusedFromNumber: "YCG-0000",
  },
};

async function show(
  patch: Partial<PricingRequest> = {},
  role: TestRole = "SALES_STAFF",
  extra: readonly PermissionCode[] = [],
) {
  const request = pricingRequest(patch);
  mockApi(role, { get: { [`/pricing-requests/${request.id}`]: () => request } }, { extra });
  renderScreen(<PricingRequestDetail id={request.id} />, role);
  await screen.findByRole("region", { name: L.pageTitle });
}

describe("trang yêu cầu xin giá — đường đi", () => {
  it("tên khách ở đầu trang mở trang khách, không lặp lại trong khung", async () => {
    await show();
    expect(screen.getByRole("link", { name: "Công ty Cà phê Sáng" })).toHaveAttribute(
      "href",
      "/admin/customers/c-1",
    );
    expect(screen.getAllByText("Công ty Cà phê Sáng")).toHaveLength(1);
  });

  it("nguồn mở đúng chứng từ gốc: yêu cầu của khách, báo giá cũ, hoặc đơn được bổ sung", async () => {
    await show();
    expect(screen.getByRole("link", { name: "Yêu cầu của khách" })).toHaveAttribute(
      "href",
      "/admin/design-project-quote-requests/qr-1?customer=c-1",
    );
  });

  it("làm từ báo giá, từ đơn: số chứng từ là đường mở", async () => {
    await show({
      source: "SUPPLEMENT",
      sourceQuoteRequestId: null,
      amendsOrderId: "o-2",
      amendsOrderNumber: "SO-0002",
    });
    expect(screen.getByRole("link", { name: "SO-0002" })).toHaveAttribute(
      "href",
      "/admin/orders/o-2",
    );
  });

  it("Kế toán không mở được yêu cầu của khách: nguồn vẫn đọc được, không phải link", async () => {
    await show({}, "ACCOUNTANT");
    expect(screen.getByText("Yêu cầu của khách")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Yêu cầu của khách" })).not.toBeInTheDocument();
  });

  it("'Xem giá vốn' chỉ hiện với người đọc được giá vốn; bản dùng lại giá mở được", async () => {
    await show(COSTED, "ACCOUNTANT", [PRICING_ROUTE_PERMISSIONS.read]);
    expect(screen.getByRole("link", { name: D.openCosts })).toHaveAttribute(
      "href",
      "/admin/cost-sheets/pricing-requests/pr-1",
    );
    expect(screen.getByRole("link", { name: D.reusedFrom("YCG-0000") })).toHaveAttribute(
      "href",
      "/admin/sales/pricing-requests/pr-0",
    );
  });

  it("Sale thấy hạn giá vốn nhưng không có đường vào trang giá vốn", async () => {
    await show(COSTED);
    expect(screen.getByText("31/01/2027")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: D.openCosts })).not.toBeInTheDocument();
  });

  it("'Mở chat' chỉ có khi yêu cầu thuộc một dự án và người xem được chat", async () => {
    await show({ projectId: "p-1", projectName: "Tết 2027" });
    await userEvent.click(screen.getByRole("button", { name: L.actions.more }));
    expect(await screen.findByRole("button", { name: "Mở chat" })).toBeInTheDocument();
  });

  it("không có dự án: menu không có 'Mở chat'", async () => {
    await show();
    await userEvent.click(screen.getByRole("button", { name: L.actions.more }));
    expect(await screen.findByRole("link", { name: L.actions.revise })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mở chat" })).not.toBeInTheDocument();
  });
});

describe("trang yêu cầu xin giá — số liệu giao hàng", () => {
  it("giao một lần: ngày và tổng hàng ở khung, không có bảng đợt", async () => {
    await show({
      batchCount: 1,
      requestedDeliveryDate: "2027-01-20",
      deliveryDates: ["2027-01-20"],
      batches: [{ batchNo: 1, cartons: 40, volumeM3: 4.8, weightKg: 344 }],
    });
    const frame = screen.getByRole("region", { name: L.pageTitle });
    expect(within(frame).getByText("20/01/2027")).toBeInTheDocument();
    expect(within(frame).getByText("40 thùng")).toBeInTheDocument();
    expect(within(frame).getByText("4,8 m³ · 344 kg")).toBeInTheDocument();
    expect(screen.queryByText(D.batchesCount(1))).not.toBeInTheDocument();
  });

  it("giao một lần mà ngày chỉ có ở đợt giao: khung vẫn ghi ngày", async () => {
    await show({
      batchCount: 1,
      requestedDeliveryDate: null,
      deliveryDates: ["2027-01-20"],
      batches: [{ batchNo: 1, cartons: 40, volumeM3: 4.8, weightKg: 344 }],
    });
    const frame = screen.getByRole("region", { name: L.pageTitle });
    expect(within(frame).getByText("20/01/2027")).toBeInTheDocument();
  });

  it("giao nhiều đợt: ngày từng đợt nằm trong bảng, khung không ghi lại", async () => {
    await show({
      requestedDeliveryDate: "2027-01-20",
      deliveryDates: ["2027-01-20", "2027-02-10"],
    });
    const table = screen.getByRole("region", { name: D.batchesCount(2) });
    expect(within(table).getByText("20/01/2027")).toBeInTheDocument();
    expect(within(table).getByText("10/02/2027")).toBeInTheDocument();
    expect(screen.getAllByText("20/01/2027")).toHaveLength(1);
  });

  it("nhiều đợt chưa có ngày: bảng không có cột ngày trống", async () => {
    await show();
    const table = screen.getByRole("region", { name: D.batchesCount(2) });
    expect(within(table).queryByRole("columnheader", { name: D.col.date })).not.toBeInTheDocument();
  });
});
