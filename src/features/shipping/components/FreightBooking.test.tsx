/**
 * Giá đặt xe và ngân sách chuyến trên hộp đặt xe (QUYET-DINH VC-11, VC-12; HOP-DONG-API §1.10, §3.4 F1, F3, F5, F8):
 * khối "Ngân sách chuyến" dưới / bằng / trên ngưỡng, yêu cầu đang chờ, lần duyệt còn dùng được, lần từ chối gần nhất; giá đã
 * thoả thuận bắt buộc với hãng không có API; BE trả 409 vượt ngân sách → mở hộp gửi duyệt và gửi đúng thân F5.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import {
  FREIGHT_BOOKING_LABELS as FB,
  FREIGHT_BUDGET_STATUS_LABELS,
  FREIGHT_ERROR_MESSAGES,
  FREIGHT_FIELD_MESSAGES,
} from "@/constants/labels-freight";

import { ApiError } from "@/lib/api/error";

import { FTL_ID, plannedLoad } from "../__fixtures__/ftl-load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { FreightBudget, FreightOverrunReview } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const F = UI_LABELS.shipping.ftl;
const PRICE = /Giá xe đã thoả thuận/;

const review = (patch: Partial<FreightOverrunReview> = {}): FreightOverrunReview => ({
  id: "for-1",
  status: "REQUESTED",
  loadId: FTL_ID,
  loadCode: FTL_ID,
  loadStatus: "PLANNED",
  warehouseId: "wh-hcm",
  warehouseName: "Kho TP.HCM",
  carrierId: "car-ghn",
  carrierName: "Giao Hàng Nhanh",
  vehicleTypeCode: null,
  vehicleTypeName: null,
  priceExclVat: 2_300_000,
  priceSource: "DISPATCHER",
  serviceCode: null,
  pickupAt: null,
  freightBudget: 1_760_000,
  budgetStatus: "FULL",
  thresholdPercent: 10,
  overrunPercent: 30.68,
  approvalLimit: 1_936_000,
  orders: [],
  requestNote: "Hết xe giá thấp",
  requestedAt: "2026-12-01T02:00:00Z",
  requestedBy: "u-test",
  requestedByName: "Điều phối",
  decidedAt: null,
  decidedBy: null,
  decidedByName: null,
  decisionNote: null,
  usable: false,
  version: 0,
  ...patch,
});

/** §1.13: chuyến chở A150 + B60 → B_L = 1 760 000, ngưỡng 10 %. */
const budget = (patch: Partial<FreightBudget> = {}): FreightBudget => ({
  loadId: FTL_ID,
  loadCode: FTL_ID,
  freightBudget: 1_760_000,
  budgetStatus: "FULL",
  thresholdPercent: 10,
  approvalLimit: 1_936_000,
  cartons: 210,
  cartonsWithoutBudget: 0,
  orders: [],
  pendingReview: null,
  approvedReviews: [],
  lastRejected: null,
  ...patch,
});

async function openBooking(
  freight: FreightBudget,
  post: Record<string, (p: unknown, b?: unknown) => unknown> = {},
) {
  const user = userEvent.setup();
  const spies = mockShippingApi(ACTORS.warehouseStaff, {
    get: { [PATH]: () => plannedLoad(), [`${PATH}/freight-budget`]: () => freight },
    post,
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  await user.click(await screen.findByRole("button", { name: F.booking.book }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("combobox"));
  await user.click(await screen.findByRole("option", { name: /Giao Hàng Nhanh/ }));
  const panel = () => within(within(dialog).getByRole("region", { name: FB.panelTitle }));
  const typePrice = async (value: string) => {
    const field = within(dialog).getByRole("textbox", { name: PRICE });
    await user.clear(field);
    await user.type(field, value);
  };
  return { user, dialog, panel, typePrice, ...spies };
}

describe("Ngân sách chuyến trên hộp đặt xe (VC-11, VC-12)", () => {
  it("hãng không có API: chưa nhập giá → nút đặt khoá, lỗi bắt buộc ở ô; khối nhắc nhập giá", async () => {
    const { user, dialog, panel } = await openBooking(budget());
    const field = within(dialog).getByRole("textbox", { name: PRICE });
    await user.type(field, "1");
    await user.clear(field);
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
    expect(await panel().findByText(FB.noPriceYet)).toBeInTheDocument();
    expect(panel().getByText("1.760.000 ₫")).toBeInTheDocument();
    expect(
      await within(dialog).findByText(FREIGHT_FIELD_MESSAGES.agreedPriceRequired),
    ).toBeInTheDocument();
  });

  it("dưới ngưỡng (1 935 999) → đặt luôn; bằng ngưỡng (1 936 000) → cần duyệt, có nút gửi duyệt; nút đặt xe KHÔNG bị khoá", async () => {
    const { dialog, panel, typePrice } = await openBooking(budget());
    await typePrice("1935999");
    expect(await panel().findByText(FB.withinBudget)).toBeInTheDocument();
    await typePrice("1936000");
    expect(await panel().findByRole("button", { name: FB.requestAction })).toBeInTheDocument();
    expect(panel().getByText(/vượt ngân sách chuyến 10%/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeEnabled();
  });

  it("đang có yêu cầu chờ duyệt → báo chờ + nút rút; rút gửi F8 {version}", async () => {
    const { user, panel, typePrice, post } = await openBooking(
      budget({ pendingReview: review() }),
      {
        [`/fulfillment/freight-overrun-reviews/for-1/withdrawal`]: () =>
          review({ status: "WITHDRAWN", version: 1 }),
      },
    );
    await typePrice("2300000");
    expect(await panel().findByText(/chờ Quản lý kinh doanh/)).toBeInTheDocument();
    await user.click(panel().getByRole("button", { name: FB.withdrawAction }));
    const confirm = await screen.findByRole("dialog", { name: FB.withdrawTitle });
    await user.click(within(confirm).getByRole("button", { name: FB.withdrawAction }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/fulfillment/freight-overrun-reviews/for-1/withdrawal", {
        version: 0,
      }),
    );
  });

  it("có lần duyệt cùng hãng, cùng ngân sách, giá không cao hơn → đặt được; giá cao hơn → phải xin lại", async () => {
    const { panel, typePrice } = await openBooking(
      budget({ approvedReviews: [review({ status: "APPROVED", usable: true })] }),
    );
    await typePrice("2300000");
    expect(await panel().findByText(/Đã được duyệt đặt tới 2\.300\.000 ₫/)).toBeInTheDocument();
    await typePrice("2300001");
    expect(await panel().findByRole("button", { name: FB.requestAction })).toBeInTheDocument();
  });

  it("lần xin trước bị từ chối → nêu lý do cạnh nút gửi duyệt lại", async () => {
    const { panel, typePrice } = await openBooking(
      budget({ lastRejected: review({ status: "REJECTED", decisionNote: "Giá cao quá" }) }),
    );
    await typePrice("2300000");
    expect(await panel().findByText(FB.lastRejected("Giá cao quá"))).toBeInTheDocument();
  });

  it("chuyến không có ngân sách (đơn trước khi áp dụng) → không kiểm", async () => {
    const { panel, typePrice } = await openBooking(
      budget({ budgetStatus: "NONE", freightBudget: null, approvalLimit: null }),
    );
    await typePrice("9000000");
    expect(await panel().findByText(FREIGHT_BUDGET_STATUS_LABELS.NONE)).toBeInTheDocument();
    expect(panel().queryByRole("button", { name: FB.requestAction })).not.toBeInTheDocument();
  });

  it("BE 409 FREIGHT_OVERRUN_APPROVAL_REQUIRED → lỗi tiếng Việt + mở hộp gửi duyệt; gửi F5 {requestId, carrierId, agreedPrice, note}", async () => {
    const { user, dialog, typePrice, post } = await openBooking(budget(), {
      [`${PATH}/freight-overrun-reviews`]: () => review(),
    });
    post.mockRejectedValueOnce(new ApiError(409, "FREIGHT_OVERRUN_APPROVAL_REQUIRED", "en"));
    await typePrice("2300000");
    await user.click(within(dialog).getByRole("button", { name: F.bookDialog.submit }));
    expect(
      await within(dialog).findByText(FREIGHT_ERROR_MESSAGES.FREIGHT_OVERRUN_APPROVAL_REQUIRED),
    ).toBeInTheDocument();
    const request = await screen.findByRole("dialog", { name: FB.requestTitle(FTL_ID) });
    const send = within(request).getByRole("button", { name: FB.requestSubmit });
    expect(send).toBeDisabled();
    await user.type(
      within(request).getByRole("textbox", { name: /Lý do xin duyệt/ }),
      "Hết xe giá thấp",
    );
    await user.click(send);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [url, body] = post.mock.calls[1] ?? [];
    expect(url).toBe(`${PATH}/freight-overrun-reviews`);
    expect(body).toEqual({
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      carrierId: "car-ghn",
      agreedPrice: 2_300_000,
      note: "Hết xe giá thấp",
    });
  });
});
