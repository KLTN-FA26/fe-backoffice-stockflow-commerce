/**
 * Giá đặt xe trên thẻ đặt xe của chuyến (QUYET-DINH VC-11, Q8/Q9; BE #569): giá đã thoả thuận chưa VAT do kho nhập, bắt buộc
 * khi đặt xe, lưu theo chuyến và xem ở trang chuyến. Không còn ngân sách chuyến, ngưỡng, duyệt vượt, nguồn giá hay VAT của hãng.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS as FB } from "@/constants/labels-freight";

import { ftlLoad, FTL_ID, plannedLoad } from "../__fixtures__/ftl-load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { BookingInfo } from "./ftl/BookingInfo";
import { LoadScreen } from "./LoadScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const F = UI_LABELS.shipping.ftl;
const PRICE = /Giá xe đã thoả thuận/;

async function openBooking(post: Record<string, (p: unknown, b?: unknown) => unknown> = {}) {
  const user = userEvent.setup();
  const spies = mockShippingApi(ACTORS.warehouseStaff, {
    get: { [PATH]: () => plannedLoad() },
    post,
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  await user.click(
    await screen.findByRole("button", { name: UI_LABELS.shipping.pack.nextStep.planned.button }),
  );
  const dialog = await screen.findByRole("dialog");
  // NC-1: không chọn hãng; ba ô bắt buộc còn lại điền sẵn để chỉ còn giá
  await user.type(
    within(dialog).getByLabelText(F.bookDialog.vehiclePlate, { exact: false }),
    "51C-1",
  );
  await user.type(within(dialog).getByLabelText(F.bookDialog.driverName, { exact: false }), "An");
  await user.type(
    within(dialog).getByLabelText(F.bookDialog.driverPhone, { exact: false }),
    "0903",
  );
  return { user, dialog, ...spies };
}

describe("Giá đã thoả thuận trên hộp đặt xe (VC-11, Q8)", () => {
  it("bắt buộc: chưa nhập → nút đặt khoá, ô giá có dấu *; nhập số → gửi đúng agreedPrice (số nguyên VND)", async () => {
    const { user, dialog, post } = await openBooking({
      [`${PATH}/booking`]: () => ftlLoad({ bookedPrice: 1_900_000 }),
    });
    const submit = within(dialog).getByRole("button", { name: F.bookDialog.submit });
    expect(within(dialog).getByText(FB.agreedPrice)).toBeInTheDocument();
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox", { name: PRICE }), "1900000");
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      vehiclePlate: "51C-1",
      driverName: "An",
      driverPhone: "0903",
      agreedPrice: 1_900_000,
    });
    expect(post.mock.calls[0]?.[1]).not.toHaveProperty("carrierId");
  });

  it("không còn khối 'Ngân sách chuyến', ngưỡng duyệt, nút gửi duyệt vượt ngân sách trong hộp đặt xe", async () => {
    const { user, dialog } = await openBooking();
    await user.type(within(dialog).getByRole("textbox", { name: PRICE }), "99999999");
    expect(within(dialog).queryByRole("region")).not.toBeInTheDocument();
    for (const gone of [/Ngân sách chuyến/, /Ngưỡng duyệt/, /Gửi duyệt/, /vượt ngân sách/i]) {
      expect(within(dialog).queryByText(gone)).not.toBeInTheDocument();
    }
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeEnabled();
  });
});

describe("Giá đặt xe đã lưu trên chuyến (F4)", () => {
  it("chuyến đã đặt có giá → hiện 'Giá đặt xe (chưa VAT)' và số tiền; không còn nguồn giá, VAT của hãng, ngân sách, kiểm ngân sách", () => {
    renderShippingScreen(<BookingInfo load={ftlLoad({ bookedPrice: 1_900_000 })} />);
    expect(screen.getByText(FB.bookedPrice)).toBeInTheDocument();
    expect(screen.getByText("1.900.000 ₫")).toBeInTheDocument();
    for (const gone of [/Nguồn giá/, /VAT của hãng/, /Ngân sách chuyến/, /Kiểm ngân sách/]) {
      expect(screen.queryByText(gone)).not.toBeInTheDocument();
    }
  });

  it("chuyến đặt trước khi ghi giá → 'Chưa ghi giá'; chuyến chưa đặt xe thì không có dòng giá", () => {
    const { rerender } = renderShippingScreen(<BookingInfo load={ftlLoad()} />);
    expect(screen.getByText(FB.unpriced)).toBeInTheDocument();
    rerender(<BookingInfo load={plannedLoad()} />);
    expect(screen.queryByText(FB.bookedPrice)).not.toBeInTheDocument();
  });
});
