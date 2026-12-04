/**
 * E-BO6 (HOP-DONG-API-2 §C3 AC1–AC3; QUYET-DINH C3): changing the delivery address after the contract is signed needs a
 * note, the customer's consent (one file or one of their chat messages) and the agreed surcharge before VAT; a DRAFT
 * order keeps the plain form.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADDRESS_SUGGESTION_LABELS,
  CUSTOMER_ADDRESS_PERMISSIONS,
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_ADDRESS_LABELS as L,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { pickOption } from "@/test/ui-actions";

import { toOrder } from "../../api";

import { contractDraft, contractSent } from "../../__fixtures__/contract";
import { apiOrder, apiOrderWith } from "../../__fixtures__/order";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";

import { OrderShippingAddressAction } from "../OrderShippingAddressAction";

import type { PermissionCode } from "@/lib/auth";

const ORDER_ID = apiOrder.orderId;
const ADDRESS_ID = "a0a0a0a0-0000-4000-8000-000000000009";
const CURRENT_ADDRESS_ID = "a0a0a0a0-0000-4000-8000-000000000001";
/** The address-book entry `apiOrder.shippingAddress` was taken from. */
const CURRENT_ADDRESS = {
  addressId: CURRENT_ADDRESS_ID,
  type: "SHIPPING",
  recipientName: "Trần Thị B",
  phone: "0911111111",
  line1: "12 Lê Lợi",
  wardName: "Phường Bến Nghé",
  provinceName: "TP. Hồ Chí Minh",
  defaultAddress: true,
};
/** The order as the BE returns it once moved to the Đa Kao address. */
const MOVED = apiOrderWith({
  status: "PICKING",
  shippingAddress: {
    recipientName: "Kho Đa Kao",
    phone: "0907654321",
    line1: "9 Hai Bà Trưng",
    line2: null,
    wardName: "Phường Đa Kao",
    provinceName: "TP. Hồ Chí Minh",
  },
});
const MESSAGE_ID = "m0m0m0m0-0000-4000-8000-000000000001";
const PUT_PATH = `/orders/${ORDER_ID}/shipping-address`;
const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  ORDER_PERMISSIONS.shippingAddress,
  CUSTOMER_ADDRESS_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.read,
];
const SIGNED = { ...contractSent, orderId: ORDER_ID, status: "SIGNED", signedOn: "2026-11-25" };
const HELP =
  "Số tiền chưa gồm thuế GTGT; hệ thống cộng thuế như dòng phí vận chuyển của đơn. 0 nếu không thu thêm";

const CUSTOMER_MESSAGES = [
  {
    messageId: MESSAGE_ID,
    kind: "TEXT",
    text: "Bên em đồng ý giao về kho Đa Kao, không phụ phí",
    subject: "Đơn SO",
    sentAt: "2026-11-29T03:00:00Z",
  },
];

function renderAction(
  contract: () => unknown,
  returned: unknown = MOVED,
  messages: unknown[] = CUSTOMER_MESSAGES,
  /** Trường thêm cho địa chỉ được chọn (vd toạ độ — 18 BR-13). */
  picked: Record<string, unknown> = {},
) {
  const get = mockOrderApiGet(SALES, {
    [`/orders/${ORDER_ID}/contract`]: contract,
    [`/customers/${apiOrder.customerId}/addresses`]: () => [
      CURRENT_ADDRESS,
      {
        addressId: ADDRESS_ID,
        type: "SHIPPING",
        recipientName: "Kho Đa Kao",
        phone: "0907654321",
        line1: "9 Hai Bà Trưng",
        wardName: "Phường Đa Kao",
        provinceName: "TP. Hồ Chí Minh",
        defaultAddress: false,
        ...picked,
      },
    ],
    [`/orders/${ORDER_ID}/shipping-address/evidence/messages`]: () => messages,
  });
  const put = vi.spyOn(api, "put").mockResolvedValue({ data: returned });
  const order = toOrder(apiOrder);
  renderOrderScreen(<OrderShippingAddressAction order={order} />);
  return { get, put };
}

async function openAndPickAddress(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: L.button }));
  const dialog = await screen.findByRole("dialog");
  await pickOption(user, await within(dialog).findByLabelText(L.addressLabel), /Kho Đa Kao/);
  return dialog;
}

afterEach(() => vi.restoreAllMocks());

describe("Đổi địa chỉ giao — hợp đồng đã ký và đơn nháp (E-BO6)", () => {
  it("đơn có hợp đồng nháp: form như cũ (không ghi chú / bằng chứng / phụ phí), body chỉ có địa chỉ", async () => {
    const user = userEvent.setup();
    const { put } = renderAction(() => contractDraft);
    const dialog = await openAndPickAddress(user);
    expect(within(dialog).queryByLabelText(/Ghi chú/)).toBeNull();
    expect(within(dialog).queryByText("Bằng chứng khách đồng ý")).toBeNull();
    expect(within(dialog).queryByLabelText(/Phụ phí vận chuyển/)).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        PUT_PATH,
        { shippingAddressId: ADDRESS_ID },
        expect.anything(),
      ),
    );
  });

  it("17 BR-32 / 18 BR-13: địa chỉ chọn có toạ độ hay không hiện ở dòng trạng thái (đơn chép theo)", async () => {
    const user = userEvent.setup();
    renderAction(() => contractDraft, MOVED, CUSTOMER_MESSAGES);
    const dialog = await openAndPickAddress(user);
    expect(within(dialog).getByText(ADDRESS_SUGGESTION_LABELS.notLocated)).toBeInTheDocument();
  });

  it("18 BR-13: địa chỉ đã chọn trên bản đồ → 'Đã xác định vị trí trên bản đồ'", async () => {
    const user = userEvent.setup();
    renderAction(() => contractDraft, MOVED, CUSTOMER_MESSAGES, {
      latitude: 10.789,
      longitude: 106.7,
      geoSource: "GOONG",
    });
    const dialog = await openAndPickAddress(user);
    expect(within(dialog).getByText(ADDRESS_SUGGESTION_LABELS.located)).toBeInTheDocument();
  });

  it("hợp đồng đã ký: ghi chú, bằng chứng và phụ phí là bắt buộc — thiếu thì không gửi", async () => {
    const user = userEvent.setup();
    const { put } = renderAction(() => SIGNED);
    const dialog = await openAndPickAddress(user);
    expect(await within(dialog).findByLabelText(/Ghi chú/)).toBeVisible();
    expect(
      within(dialog).getByLabelText(/Phụ phí vận chuyển \(chưa gồm thuế GTGT\)/),
    ).toBeVisible();
    expect(within(dialog).getByText(HELP)).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    expect(await within(dialog).findByText("Ghi chú là bắt buộc khi hợp đồng đã ký")).toBeVisible();
    expect(within(dialog).getByText("Chọn tệp bằng chứng và chờ tải lên xong")).toBeVisible();
    expect(
      within(dialog).getByText("Nhập phụ phí đã thoả thuận với khách (0 nếu không thu thêm)"),
    ).toBeVisible();
    expect(put).not.toHaveBeenCalled();
  });

  it("hợp đồng đã ký: chọn tin nhắn của khách làm bằng chứng, phụ phí 0 → body có đúng một bằng chứng và phụ phí 0; có link phụ lục", async () => {
    const user = userEvent.setup();
    const { put, get } = renderAction(() => SIGNED);
    const dialog = await openAndPickAddress(user);
    await user.type(await within(dialog).findByLabelText(/Ghi chú/), "Khách đổi kho nhận");
    await user.click(within(dialog).getByRole("radio", { name: "Tin nhắn của khách" }));
    const picker = within(dialog).getByRole("combobox", { name: "Tin nhắn khách đã đồng ý" });
    await user.type(picker, "đồng ý");
    await user.click(await screen.findByRole("option", { name: /Bên em đồng ý/ }));
    await user.type(within(dialog).getByLabelText(/Phụ phí vận chuyển/), "0");
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        PUT_PATH,
        {
          shippingAddressId: ADDRESS_ID,
          note: "Khách đổi kho nhận",
          evidenceMessageId: MESSAGE_ID,
          surcharge: 0,
        },
        expect.anything(),
      ),
    );
    expect(
      get.mock.calls.some(
        ([url]) => url === `/orders/${ORDER_ID}/shipping-address/evidence/messages`,
      ),
    ).toBe(true);
    expect(
      await screen.findByText("Đã đổi địa chỉ giao theo bằng chứng khách đồng ý."),
    ).toBeVisible();
    expect(screen.getByText("Phụ lục hợp đồng ghi lần đổi này:")).toBeVisible();
  });

  it("BE trả [] (Sale không được xem chat của khách, BE-2 review S2-2) → 'Không có tin nhắn bạn được xem', không báo lỗi; tải tệp vẫn dùng được", async () => {
    const user = userEvent.setup();
    renderAction(() => SIGNED, MOVED, []);
    const dialog = await openAndPickAddress(user);
    await user.click(await within(dialog).findByRole("radio", { name: "Tin nhắn của khách" }));
    expect(await within(dialog).findByText(/^Không có tin nhắn bạn được xem/)).toBeVisible();
    expect(within(dialog).queryByText(/Không tải được/)).toBeNull();
    await user.click(within(dialog).getByRole("radio", { name: /Tệp đính kèm/ }));
    expect(within(dialog).getByLabelText("Tệp bằng chứng")).toBeEnabled();
  });

  it("BE từ chối vì hợp đồng vừa được ký (ORDER_ADDRESS_CHANGE_EVIDENCE_REQUIRED): câu tiếng Việt, đọc lại hợp đồng", async () => {
    const user = userEvent.setup();
    let contract: unknown = contractDraft;
    const { put, get } = renderAction(() => contract);
    put.mockRejectedValue(
      new ApiError(
        400,
        "ORDER_ADDRESS_CHANGE_EVIDENCE_REQUIRED",
        "Attach exactly one file or message",
      ),
    );
    const dialog = await openAndPickAddress(user);
    const contractReads = () =>
      get.mock.calls.filter(([url]) => url === `/orders/${ORDER_ID}/contract`).length;
    const before = contractReads();
    contract = SIGNED;
    await act(async () => {
      await user.click(within(dialog).getByRole("button", { name: L.submit }));
    });
    expect(
      await within(dialog).findByText(
        /Hợp đồng đã ký: đổi địa chỉ giao cần bằng chứng khách đồng ý/,
      ),
    ).toBeVisible();
    await waitFor(() => expect(contractReads()).toBeGreaterThan(before));
    expect(await within(dialog).findByLabelText(/Phụ phí vận chuyển/)).toBeVisible();
  });

  it("18 BR-13: mỗi lựa chọn ghi đã ghim / chưa ghim; không có quyền thêm / sửa sổ địa chỉ thì không có 'Thêm địa chỉ mới' / 'Ghim ngay'", async () => {
    const user = userEvent.setup();
    renderAction(() => contractDraft, MOVED, CUSTOMER_MESSAGES, {
      latitude: 10.789,
      longitude: 106.7,
      geoSource: "PIN",
    });
    await user.click(await screen.findByRole("button", { name: L.button }));
    const dialog = await screen.findByRole("dialog");
    await user.click(await within(dialog).findByLabelText(L.addressLabel));
    expect(await screen.findByRole("option", { name: /Trần Thị B/ })).toHaveTextContent(
      "Chưa ghim",
    );
    expect(screen.getByRole("option", { name: /Kho Đa Kao/ })).toHaveTextContent("Đã ghim");
    expect(within(dialog).queryByRole("button", { name: "Thêm địa chỉ mới" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Ghim ngay" })).toBeNull();
  });

  it("địa chỉ đơn đang có được đánh dấu và không chọn được (review m2)", async () => {
    const user = userEvent.setup();
    renderAction(() => contractDraft);
    await user.click(await screen.findByRole("button", { name: L.button }));
    const dialog = await screen.findByRole("dialog");
    await user.click(await within(dialog).findByLabelText(L.addressLabel));
    const current = await screen.findByRole("option", { name: /Trần Thị B/ });
    expect(current).toHaveTextContent(L.currentMark);
    expect(current).toHaveAttribute("aria-disabled", "true");
    const other = screen.getByRole("option", { name: /Kho Đa Kao/ });
    expect(other).not.toHaveTextContent(L.currentMark);
    expect(other).not.toHaveAttribute("aria-disabled", "true");
  });

  it("BE trả lại đơn vẫn ở địa chỉ cũ (không ghi nhận gì): không báo đã đổi / phụ lục, báo địa chỉ không đổi", async () => {
    const user = userEvent.setup();
    const { put } = renderAction(() => SIGNED, apiOrderWith({ status: "PICKING" }));
    const dialog = await openAndPickAddress(user);
    await user.type(await within(dialog).findByLabelText(/Ghi chú/), "Khách đổi kho nhận");
    await user.click(within(dialog).getByRole("radio", { name: "Tin nhắn của khách" }));
    const picker = within(dialog).getByRole("combobox", { name: "Tin nhắn khách đã đồng ý" });
    await user.type(picker, "đồng ý");
    await user.click(await screen.findByRole("option", { name: /Bên em đồng ý/ }));
    await user.type(within(dialog).getByLabelText(/Phụ phí vận chuyển/), "500000");
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(await screen.findByText(L.unchanged)).toBeVisible();
    expect(screen.queryByText("Đã đổi địa chỉ giao theo bằng chứng khách đồng ý.")).toBeNull();
    expect(screen.queryByText("Phụ lục hợp đồng ghi lần đổi này:")).toBeNull();
  });
});
