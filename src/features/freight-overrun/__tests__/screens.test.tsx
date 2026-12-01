/**
 * Hàng chờ và chi tiết duyệt giá xe vượt ngân sách (QUYET-DINH VC-12; HOP-DONG-API §3.4 F6, F7, F9, F10): danh sách đọc
 * `status` từ URL (mặc định REQUESTED — cùng tham số ô "Việc của bạn" đếm), Quản lý kinh doanh duyệt / từ chối, người gửi
 * không tự duyệt, Điều phối chỉ xem.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FREIGHT_ERROR_MESSAGES, FREIGHT_OVERRUN_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_OVERRUN_PERMISSIONS } from "@/constants/permissions";

import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { FreightOverrunDetail, FreightOverrunList } from "..";
import { freightOverrunReviewPageSchema } from "../schemas";

import type { FreightOverrunReview } from "../types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/freight-overruns",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const LIST = "/fulfillment/freight-overrun-reviews";
const APPROVER = [FREIGHT_OVERRUN_PERMISSIONS.read, FREIGHT_OVERRUN_PERMISSIONS.approve];

const review = (patch: Partial<FreightOverrunReview> = {}): FreightOverrunReview => ({
  id: "for-1",
  status: "REQUESTED",
  loadId: "load-1",
  loadCode: "LD-0001",
  loadStatus: "PLANNED",
  warehouseId: "wh-hcm",
  warehouseName: "Kho TP.HCM",
  carrierId: "car-ghn",
  carrierName: "Giao Hàng Nhanh",
  vehicleTypeCode: "TRUCK_5T",
  vehicleTypeName: "Xe tải 5 tấn",
  priceExclVat: 2_300_000,
  priceSource: "DISPATCHER",
  serviceCode: null,
  pickupAt: null,
  freightBudget: 1_760_000,
  budgetStatus: "FULL",
  thresholdPercent: 10,
  overrunPercent: 30.68,
  approvalLimit: 1_936_000,
  orders: [{ orderId: "o-1", orderNumber: "SO-2026-0001", customerName: "Công ty An Phát" }],
  requestNote: "Hết xe giá thấp trong ngày",
  requestedAt: "2026-12-01T02:00:00Z",
  requestedBy: "u-dispatcher",
  requestedByName: "Điều phối Lan",
  decidedAt: null,
  decidedBy: null,
  decidedByName: null,
  decisionNote: null,
  usable: false,
  version: 3,
  ...patch,
});

const listCalls = (get: ReturnType<typeof mockApi>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === LIST)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("hàng chờ duyệt vượt ngân sách", () => {
  it("mở từ ô 'Việc của bạn' (?status=REQUESTED): gửi đúng status=REQUESTED, hiện chuyến, giá, % vượt, người gửi", async () => {
    const { get } = mockApi(
      "SALES_MANAGER",
      { get: { [LIST]: () => bePage([review()]) } },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunList />, "SALES_MANAGER", "?status=REQUESTED");
    expect(await screen.findByRole("link", { name: "LD-0001" })).toBeInTheDocument();
    expect(screen.getByText("2.300.000 ₫")).toBeInTheDocument();
    expect(screen.getByText(/30,68%/)).toBeInTheDocument();
    expect(screen.getByText("Điều phối Lan")).toBeInTheDocument();
    expect(listCalls(get)[0]).toEqual({ page: "0", size: "15", status: "REQUESTED" });
  });

  it("không có ?status → mặc định REQUESTED (cùng tập ô đếm); chọn 'Đã duyệt' gửi status=APPROVED", async () => {
    const user = userEvent.setup();
    const { get } = mockApi(
      "SALES_MANAGER",
      { get: { [LIST]: () => bePage([]) } },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunList />, "SALES_MANAGER");
    expect(await screen.findByText(L.emptyTitle)).toBeInTheDocument();
    expect(listCalls(get)[0]?.status).toBe("REQUESTED");
    await user.click(screen.getByRole("button", { name: /Đã duyệt/ }));
    await waitFor(() => expect(listCalls(get).at(-1)?.status).toBe("APPROVED"));
  });

  it("thiếu quyền đọc → không gọi danh sách", async () => {
    const { get } = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([]) } });
    renderScreen(<FreightOverrunList />, "SALES_STAFF");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(listCalls(get)).toEqual([]);
  });

  it("trang danh sách đọc đúng PageResponse của BE (mock contract)", () => {
    const parsed = freightOverrunReviewPageSchema.parse(bePage([review()]));
    expect(parsed.items[0]?.loadCode).toBe("LD-0001");
  });
});

describe("chi tiết yêu cầu — action-gating", () => {
  const DETAIL = `${LIST}/for-1`;

  it("Quản lý kinh doanh (không phải người gửi): Duyệt gửi {version, note?}; ghi chú trống thì không gửi note", async () => {
    const user = userEvent.setup();
    const { post } = mockApi(
      "SALES_MANAGER",
      {
        get: { [DETAIL]: () => review() },
        post: { [`${DETAIL}/approval`]: () => review({ status: "APPROVED", version: 4 }) },
      },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunDetail id="for-1" />, "SALES_MANAGER");
    expect(await screen.findByText("Hết xe giá thấp trong ngày")).toBeInTheDocument();
    expect(screen.getByText("Công ty An Phát")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.approve }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.approve }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${DETAIL}/approval`, { version: 3, note: undefined }),
    );
  });

  it("Từ chối bắt buộc lý do; gửi {version, reason}", async () => {
    const user = userEvent.setup();
    const { post } = mockApi(
      "SALES_MANAGER",
      {
        get: { [DETAIL]: () => review() },
        post: { [`${DETAIL}/rejection`]: () => review({ status: "REJECTED", version: 4 }) },
      },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunDetail id="for-1" />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.reject }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: L.reject });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox", { name: /Lý do từ chối/ }), "Giá cao");
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${DETAIL}/rejection`, { version: 3, reason: "Giá cao" }),
    );
  });

  it("người duyệt là người gửi (bốn mắt) → không có nút, có lời giải thích", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { [DETAIL]: () => review({ requestedBy: "u-test" }) } },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunDetail id="for-1" />, "SALES_MANAGER");
    expect(await screen.findByText(L.detail.selfRequest)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.approve })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.reject })).not.toBeInTheDocument();
  });

  it("Điều phối (chỉ READ) → xem được, không có nút duyệt / từ chối", async () => {
    mockApi(
      "WAREHOUSE_MANAGER",
      { get: { [DETAIL]: () => review() } },
      { extra: [FREIGHT_OVERRUN_PERMISSIONS.read, "fulfillment-dispatch:UPDATE"] },
    );
    renderScreen(<FreightOverrunDetail id="for-1" />, "WAREHOUSE_MANAGER");
    expect(await screen.findByText("Hết xe giá thấp trong ngày")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.approve })).not.toBeInTheDocument();
  });

  it("yêu cầu đã quyết (kết thúc) → không nút mutating nào; hiện kết quả", async () => {
    mockApi(
      "SALES_MANAGER",
      {
        get: {
          [DETAIL]: () =>
            review({
              status: "REJECTED",
              decidedAt: "2026-12-01T03:00:00Z",
              decidedBy: "u-manager",
              decidedByName: "QLKD Minh",
              decisionNote: "Giá cao",
            }),
        },
      },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunDetail id="for-1" />, "SALES_MANAGER");
    expect(await screen.findByText("QLKD Minh")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.approve })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.reject })).not.toBeInTheDocument();
  });

  it("409 FREIGHT_OVERRUN_REVIEW_NOT_PENDING khi duyệt → câu tiếng Việt trong hộp thoại", async () => {
    const user = userEvent.setup();
    mockApi(
      "SALES_MANAGER",
      {
        get: { [DETAIL]: () => review() },
        post: {
          [`${DETAIL}/approval`]: () => {
            throw apiError(409, "FREIGHT_OVERRUN_REVIEW_NOT_PENDING");
          },
        },
      },
      { extra: APPROVER },
    );
    renderScreen(<FreightOverrunDetail id="for-1" />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.approve }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.approve }));
    expect(
      await within(dialog).findByText(FREIGHT_ERROR_MESSAGES.FREIGHT_OVERRUN_REVIEW_NOT_PENDING),
    ).toBeInTheDocument();
  });
});
