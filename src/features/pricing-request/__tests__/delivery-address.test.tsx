/**
 * "Địa chỉ giao" of the pricing request form: an address the customer's book lacks is added there and chosen at once.
 * The cost is worked out for this address, so it cannot wait for the quote.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_ADDRESS_DIALOG_LABELS as A } from "@/constants/labels-customer-address";
import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { mockApi, renderScreen } from "@/test/api-screen";

import { PricingRequestForm } from "../components/form/PricingRequestForm";
import { formFromRequest } from "../selectors";
import { pricingRequest } from "./fixtures";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/admin/sales/pricing-requests/new",
}));
/** The public divisions API, served by the test instead of the network. */
vi.mock("@/lib/references/vn-divisions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/vn-divisions")>()),
  useVnProvinces: () => ({
    data: [{ code: 79, name: "Thành phố Hồ Chí Minh", codename: "ho_chi_minh" }],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useVnWards: (code: number | null) => ({
    data: code === 79 ? [{ code: 26734, name: "Phường Sài Gòn", codename: "sai_gon" }] : undefined,
    isPending: code === null,
    isError: false,
    refetch: vi.fn(),
  }),
}));

afterEach(() => vi.restoreAllMocks());

const BOOK_URL = "/customers/c-1/addresses";
const NEW_ID = "a-new";
const CREATE: PermissionCode = "customer-addresses:CREATE";

function renderForm({ customerId = "c-1", extra = [CREATE] as PermissionCode[] } = {}) {
  const onSubmit = vi.fn();
  // The book answers the same list after the save: the new address must not wait for it.
  const api = mockApi(
    "SALES_STAFF",
    {
      get: { [BOOK_URL]: () => [], "/customer-skus": () => [] },
      post: {
        [BOOK_URL]: (_params, body) => ({
          ...(body as Record<string, unknown>),
          addressId: NEW_ID,
          version: 0,
        }),
      },
    },
    { extra },
  );
  renderScreen(
    <PricingRequestForm
      initial={{
        ...formFromRequest(pricingRequest()),
        customerId,
        deliveryAddressId: "",
        revisionReason: null,
      }}
      title="Chốt yêu cầu xin giá"
      submitLabel="Chốt"
      pending={false}
      customerLocked
      onSubmit={onSubmit}
    />,
    "SALES_STAFF",
  );
  return { api, onSubmit };
}

describe("Địa chỉ giao — thêm địa chỉ mới", () => {
  it("lưu vào sổ địa chỉ của khách rồi chọn luôn, không gửi form đang nhập", async () => {
    const user = userEvent.setup();
    const { api, onSubmit } = renderForm();
    await user.click(await screen.findByRole("button", { name: A.add }));
    const dialog = await screen.findByRole("dialog", { name: A.title });
    await user.type(within(dialog).getByLabelText(new RegExp(`^${A.recipient}`)), "Kho Thủ Đức");
    await user.type(within(dialog).getByLabelText(new RegExp(`^${A.phone}`)), "0901234567");
    await user.type(within(dialog).getByRole("combobox", { name: A.line1 }), "12 Võ Văn Ngân");
    // These two lists open as one types.
    await user.type(within(dialog).getByRole("combobox", { name: A.province }), "ho chi minh");
    await user.click(await screen.findByRole("option", { name: "Thành phố Hồ Chí Minh" }));
    await user.type(within(dialog).getByRole("combobox", { name: A.ward }), "sai gon");
    await user.click(await screen.findByRole("option", { name: "Phường Sài Gòn" }));
    const save = within(dialog).getByRole("button", { name: A.submit });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0]?.[1]).toMatchObject({
      type: "SHIPPING",
      recipientName: "Kho Thủ Đức",
      line1: "12 Võ Văn Ngân",
      defaultAddress: false,
    });
    expect(screen.getByRole("combobox", { name: F.address })).toHaveDisplayValue(/12 Võ Văn Ngân/);
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Chốt" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ deliveryAddressId: NEW_ID });
  });

  it("chưa chọn khách thì chưa có nút", async () => {
    renderForm({ customerId: "" });
    expect(await screen.findByLabelText(new RegExp(`^${F.address}`))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.add })).toBeNull();
  });

  it("không có quyền thêm địa chỉ thì không có nút", async () => {
    const { api } = renderForm({ extra: [] });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(BOOK_URL, expect.anything()));
    expect(screen.queryByRole("button", { name: A.add })).toBeNull();
  });
});
