/**
 * Conversion of an accepted quote (VC-8, 14 BR-38 mới; HOP-DONG-API shipping-fee-2026-12-01 §1.7, Q7): with the address
 * the customer accepted, the order goes there — shown, nothing to choose, no `shippingAddressId` sent; a quote sent before
 * the address existed must have a shipping address chosen by hand (no default any more). Billing is unchanged.
 */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID } from "../__fixtures__/quote-ds02";
import { QUOTE_ACCEPTED_WITH_ADDRESS } from "../__fixtures__/quote-deal";
import { ConvertShippingAddress } from "../components/detail/ConvertShippingAddress";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const address = (id: string, type: string, line1: string, isDefault: boolean) => ({
  addressId: id,
  type,
  recipientName: `Kho ${id}`,
  phone: "0911111111",
  line1,
  wardName: "Phường 1",
  provinceName: "Hà Nội",
  defaultAddress: isDefault,
});

function renderConvert(
  quote: object,
  addresses: object[],
  conversion: () => unknown = () => quote,
) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      [`/customers/${CUSTOMER_ID}/addresses`]: () => addresses,
    },
    post: { [`${detailUrl}/conversion`]: conversion },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}
async function openDialog() {
  await userEvent.click(await screen.findByRole("button", { name: "Tạo đơn" }));
  return screen.findByRole("dialog");
}

describe("Tạo đơn — báo giá có địa chỉ giao (VC-8)", () => {
  it("địa chỉ khách đã chấp nhận hiện sẵn, không có ô chọn; body không có shippingAddressId", async () => {
    const api = renderConvert(QUOTE_ACCEPTED_WITH_ADDRESS, [
      address("a2", "SHIPPING", "5 Lê Lợi", true),
    ]);
    const dialog = await openDialog();
    expect(
      within(dialog).getByText(/Kho A, 0900 000 000, 12 Nguyễn Huệ, Phường Bến Nghé/),
    ).toBeVisible();
    expect(within(dialog).getByText("Theo báo giá đã chấp nhận")).toBeVisible();
    // What the order will hold, said before it is made
    expect(within(dialog).getByText("1 sản phẩm, 60 thùng")).toBeVisible();
    expect(within(dialog).getByText(/77\.550\.000/)).toBeVisible();
    expect(within(dialog).queryByRole("combobox", { name: "Địa chỉ giao hàng" })).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Tạo đơn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/conversion`, {
        version: QUOTE_ACCEPTED.version,
      }),
    );
  });

  it("BE 409 QUOTE_DELIVERY_ADDRESS_FIXED → câu tiếng Việt trong hộp", async () => {
    renderConvert(QUOTE_ACCEPTED_WITH_ADDRESS, [], () => {
      throw apiError(409, "QUOTE_DELIVERY_ADDRESS_FIXED");
    });
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "Tạo đơn" }));
    expect(
      await within(dialog).findByText(/Đơn giao tới địa chỉ khách đã chấp nhận trên báo giá/),
    ).toBeVisible();
  });
});

describe("Tạo đơn — báo giá cũ chưa có địa chỉ (VC-8: chọn tay, bỏ mặc định)", () => {
  it("phải chọn địa chỉ giao: không có lựa chọn 'mặc định', nút tạo đơn khoá tới khi chọn", async () => {
    const api = renderConvert(QUOTE_ACCEPTED, [
      address("a1", "SHIPPING", "12 Nguyễn Huệ", true),
      address("a2", "SHIPPING", "5 Lê Lợi", false),
      address("b1", "BILLING", "1 Hàng Bài", false),
    ]);
    const dialog = await openDialog();
    expect(within(dialog).getByText("Chọn địa chỉ giao cho đơn.")).toBeVisible();
    const submit = within(dialog).getByRole("button", { name: "Tạo đơn" });
    expect(submit).toBeDisabled();
    const select = await within(dialog).findByRole("combobox", { name: /^Địa chỉ giao hàng/ });
    await userEvent.click(select);
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Kho a1, Phường 1, Hà Nội (Chưa ghim)",
      "Kho a2, Phường 1, Hà Nội (Chưa ghim)",
    ]);
    await userEvent.click(options[1] ?? select);
    expect(submit).toBeEnabled();
    await userEvent.click(submit);
    // The lone billing address not marked default goes by its id (S03-2, unchanged).
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/conversion`, {
        version: QUOTE_ACCEPTED.version,
        shippingAddressId: "a2",
        billingAddressId: "b1",
      }),
    );
  });

  it("nhiều địa chỉ xuất hoá đơn: chỉ còn ô chọn, không có thêm một dòng cùng tên để trống", async () => {
    renderConvert(QUOTE_ACCEPTED_WITH_ADDRESS, [
      address("b1", "BILLING", "1 Hàng Bài", true),
      address("b2", "BILLING", "2 Hàng Bài", false),
    ]);
    const dialog = await openDialog();
    expect(
      await within(dialog).findByRole("combobox", { name: /^Địa chỉ xuất hoá đơn/ }),
    ).toBeVisible();
    expect(within(dialog).getAllByText(/^Địa chỉ xuất hoá đơn/)).toHaveLength(1);
  });

  it("khách chưa có địa chỉ giao nào → nói rõ, không tạo đơn được", async () => {
    renderConvert(QUOTE_ACCEPTED, [address("b1", "BILLING", "1 Hàng Bài", true)]);
    const dialog = await openDialog();
    expect(await within(dialog).findByText("Khách chưa có địa chỉ giao.")).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Tạo đơn" })).toBeDisabled();
  });

  it("không giữ customer-addresses:READ → câu thiếu quyền riêng, không phải 'không tải được'", () => {
    render(
      <ConvertShippingAddress
        addresses={[]}
        canRead={false}
        loading={false}
        failed={false}
        value=""
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText(QUOTE_FORM_LABELS.convert.noAccess)).toBeVisible();
    expect(screen.queryByText(QUOTE_FORM_LABELS.convert.loadFailed)).toBeNull();
  });
});
