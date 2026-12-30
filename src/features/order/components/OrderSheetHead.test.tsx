import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CUSTOMER_ADDRESS_PERMISSIONS,
  FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS,
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_ADDRESS_LABELS,
  SALES_CONTRACT_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { pickOption } from "@/test/ui-actions";

import { contractSent } from "../__fixtures__/contract";
import { apiOrder, apiOrderWith } from "../__fixtures__/order";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import {
  BATCH_2,
  REQUESTS_PATH,
  SCHEDULE_PATH,
  WF4_PERMISSION_SETS,
  apiBatch,
  apiSchedule,
  renderWf4Detail,
  requestPage,
} from "../__fixtures__/wf4";
import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

/**
 * "Kho xuất" trên trang chi tiết: tên + mã kho BE kèm sẵn trên `OrderResponse` (issue #286) — không tải cả danh mục kho
 * (`GET /warehouses`) chỉ để hiện tên, người thiếu quyền đọc kho vẫn thấy tên. Không bao giờ hiện UUID kho.
 */

const DETAIL_PATH = `/orders/${apiOrder.orderId}`;
const WAREHOUSE_ID = "8f8f8f8f-0000-4000-8000-000000000001";
const released = apiOrderWith({
  status: "READY_TO_FULFILL",
  warehouseId: WAREHOUSE_ID,
  warehouseCode: "HN01",
  warehouseName: "Kho Hà Nội",
});

async function renderDetail(
  permissions: readonly PermissionCode[],
  patch: Record<string, unknown> = {},
) {
  const get = mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => ({ ...released, ...patch }),
    [`${DETAIL_PATH}/history`]: () => [],
    "/warehouses": () => ({ items: [{ id: WAREHOUSE_ID, prefix: "HN", name: "Kho Hà Nội" }] }),
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  await screen.findByRole("heading", { name: apiOrder.orderNumber });
  return get;
}

const profileOf = () => screen.getByRole("region", { name: "Hồ sơ đơn hàng" });
/** What stands beside "Kho xuất" at the head of the order. */
const warehouse = async () => (await screen.findByText("Kho xuất")).nextElementSibling;

const warehouseCalls = (get: Awaited<ReturnType<typeof renderDetail>>) =>
  get.mock.calls.filter(([url]) => url === "/warehouses");

afterEach(() => vi.restoreAllMocks());

describe("Khách của đơn hiện tên, không UUID (QA A5, BE-15)", () => {
  it("BE trả customerName/customerCode → tên và mã ở đầu trang, một lần; không còn nhãn 'Mã khách' với UUID", async () => {
    const get = mockOrderApiGet(ORDER_PERMISSION_SETS.coordinator, {
      [DETAIL_PATH]: () =>
        apiOrderWith({ customerName: "Công ty Bao Bì An Phát", customerCode: "0312345678" }),
      [`${DETAIL_PATH}/history`]: () => [],
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    await screen.findByRole("heading", { name: apiOrder.orderNumber });

    expect(screen.getByText("Công ty Bao Bì An Phát")).toBeInTheDocument();
    expect(screen.getByText("0312345678")).toBeInTheDocument();
    expect(screen.queryByText("Mã khách")).not.toBeInTheDocument();
    expect(screen.queryByText(apiOrder.customerId as string)).not.toBeInTheDocument();
    expect(get).toBeDefined();
  });

  it("BE không trả tên lẫn mã khách → nhãn trung tính, không mảnh UUID 'KH …' (BO-UX-6)", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.coordinator, {
      [DETAIL_PATH]: () => apiOrderWith({ customerName: null, customerCode: null }),
      [`${DETAIL_PATH}/history`]: () => [],
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    await screen.findByRole("heading", { name: apiOrder.orderNumber });

    const customerId = apiOrder.customerId as string;
    expect(screen.queryByText(new RegExp(`KH ${customerId.slice(0, 8)}`))).not.toBeInTheDocument();
    expect(document.querySelector(`[title*="${customerId}"]`)).toBeNull();
    expect(within(profileOf()).getByText("Khách hàng", { selector: "dd *" })).toBeInTheDocument();
  });
});

describe("Kho xuất đọc tên/mã BE kèm trên đơn (issue #286)", () => {
  it("BE trả warehouseName + warehouseCode → hiện tên và mã, KHÔNG gọi GET /warehouses (kể cả khi thiếu quyền kho)", async () => {
    const get = await renderDetail(ORDER_PERMISSION_SETS.coordinator);

    expect(await screen.findByText("Kho Hà Nội")).toBeInTheDocument();
    expect(screen.getByText("HN01")).toBeInTheDocument();
    expect(screen.queryByText(/chưa có quyền xem tên kho/)).not.toBeInTheDocument();
    expect(screen.queryByText(WAREHOUSE_ID)).not.toBeInTheDocument();
    expect(warehouseCalls(get)).toHaveLength(0);
  });

  it("có quyền đọc kho vẫn không tải danh mục kho chỉ để hiện tên", async () => {
    const get = await renderDetail([
      ...ORDER_PERMISSION_SETS.coordinator,
      WAREHOUSE_PERMISSIONS.read,
    ]);

    expect(await screen.findByText("Kho Hà Nội")).toBeInTheDocument();
    expect(warehouseCalls(get)).toHaveLength(0);
  });

  it("BE cũ chỉ trả mã kho → hiện mã", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, { warehouseName: null });

    expect(await screen.findByText("HN01")).toBeInTheDocument();
    expect(screen.queryByText(WAREHOUSE_ID)).not.toBeInTheDocument();
  });

  it("BE không trả tên lẫn mã → nhãn trung tính, không UUID kho (BO-UX-6)", async () => {
    await renderDetail([...ORDER_PERMISSION_SETS.coordinator, WAREHOUSE_PERMISSIONS.read], {
      warehouseName: null,
      warehouseCode: null,
    });

    expect(await warehouse()).toHaveTextContent("Đã chọn");
    expect(screen.queryByText(WAREHOUSE_ID)).not.toBeInTheDocument();
    expect(document.querySelector(`[title*="${WAREHOUSE_ID}"]`)).toBeNull();
  });

  it("đơn chưa chọn kho → Kho xuất 'Chưa chọn', không tra kho", async () => {
    const get = mockOrderApiGet(
      [...ORDER_PERMISSION_SETS.coordinator, WAREHOUSE_PERMISSIONS.read],
      {
        [DETAIL_PATH]: () => apiOrderWith({ status: "CONFIRMED", warehouseId: null }),
        [`${DETAIL_PATH}/history`]: () => [],
      },
    );
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    expect(await warehouse()).toHaveTextContent("Chưa chọn");
    expect(warehouseCalls(get)).toHaveLength(0);
  });
});

describe("WF04 G2 — Đổi địa chỉ giao trên chi tiết đơn (docs 17 §4.7, BR-16; 08 BR-04)", () => {
  const L = ORDER_SHIPPING_ADDRESS_LABELS;
  const ADDRESS_ID = "a0a0a0a0-0000-4000-8000-000000000009";
  const SALES = [
    ...ORDER_PERMISSION_SETS.salesStaff,
    ORDER_PERMISSIONS.shippingAddress,
    CUSTOMER_ADDRESS_PERMISSIONS.read,
  ];
  const addressesPath = `/customers/${apiOrder.customerId}/addresses`;
  const addressBook = () => [
    {
      addressId: ADDRESS_ID,
      type: "SHIPPING",
      recipientName: "Kho Đa Kao",
      phone: "0907654321",
      line1: "9 Hai Bà Trưng",
      wardName: "Phường Đa Kao",
      provinceName: "TP. Hồ Chí Minh",
      defaultAddress: false,
    },
    {
      addressId: "b0b0b0b0-0000-4000-8000-000000000001",
      type: "BILLING",
      recipientName: "Kế toán",
      phone: "0900000000",
      line1: "1 Lê Lợi",
      wardName: "Phường Bến Nghé",
      provinceName: "TP. Hồ Chí Minh",
      defaultAddress: true,
    },
  ];

  async function renderOrder(order: unknown, permissions: readonly PermissionCode[] = SALES) {
    mockOrderApiGet(permissions, { [DETAIL_PATH]: () => order, [addressesPath]: addressBook });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
  }

  it("Sale, đơn đang lấy hàng chưa dán nhãn: chọn địa chỉ giao trong sổ địa chỉ → PUT shipping-address", async () => {
    const user = userEvent.setup();
    const put = vi
      .spyOn(api, "put")
      .mockResolvedValue({ data: apiOrderWith({ status: "PICKING" }) });
    await renderOrder(apiOrderWith({ status: "PICKING", firstLabeledAt: null }));

    await user.click(screen.getByRole("button", { name: L.button }));
    const dialog = await screen.findByRole("dialog");
    const select = await within(dialog).findByLabelText(L.addressLabel);
    expect(within(dialog).getByRole("button", { name: L.submit })).toBeDisabled();
    await user.click(select);
    // Chỉ địa chỉ giao (SHIPPING), không có địa chỉ hoá đơn
    expect(await screen.findByRole("option", { name: /Kho Đa Kao/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Kế toán/ })).toBeNull();
    await user.click(screen.getByRole("option", { name: /Kho Đa Kao/ }));
    await user.click(within(dialog).getByRole("button", { name: L.submit }));

    expect(put).toHaveBeenCalledWith(
      `/orders/${apiOrder.orderId}/shipping-address`,
      { shippingAddressId: ADDRESS_ID },
      expect.anything(),
    );
  });

  it("409 ORDER_ADDRESS_LOCKED (vừa có thùng dán nhãn): đóng hộp thoại và tải lại đơn", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "put").mockRejectedValue(
      new ApiError(409, "ORDER_ADDRESS_LOCKED", "The delivery address can no longer change"),
    );
    const get = mockOrderApiGet(SALES, {
      [DETAIL_PATH]: () => apiOrderWith({ status: "PICKING", firstLabeledAt: null }),
      [addressesPath]: addressBook,
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    const detailReads = () => get.mock.calls.filter(([url]) => url === DETAIL_PATH).length;
    const before = detailReads();

    await user.click(screen.getByRole("button", { name: L.button }));
    const dialog = await screen.findByRole("dialog");
    await pickOption(user, await within(dialog).findByLabelText(L.addressLabel), /Kho Đa Kao/);
    await user.click(within(dialog).getByRole("button", { name: L.submit }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(detailReads()).toBeGreaterThan(before));
  });

  it("thiếu customer-addresses:READ: hộp thoại báo không xem được sổ địa chỉ, không gọi API sổ địa chỉ", async () => {
    const user = userEvent.setup();
    const get = mockOrderApiGet(
      [...ORDER_PERMISSION_SETS.salesStaff, ORDER_PERMISSIONS.shippingAddress],
      { [DETAIL_PATH]: () => apiOrderWith({ status: "PICKING", firstLabeledAt: null }) },
    );
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    await screen.findByRole("heading", { name: apiOrder.orderNumber });

    await user.click(screen.getByRole("button", { name: L.button }));

    expect(
      await within(await screen.findByRole("dialog")).findByText(L.noAddressAccess),
    ).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === addressesPath)).toBe(false);
  });

  it("LC-KHOA2-0212: đã dán nhãn vẫn có nút đổi địa chỉ (nhãn không còn khoá đơn)", async () => {
    await renderOrder(apiOrderWith({ status: "PICKING", firstLabeledAt: "2026-11-18T03:00:00Z" }));
    expect(screen.getByRole("button", { name: L.button })).toBeInTheDocument();
  });

  it("đã có thùng lên xe (loadingStarted) → ẩn nút đổi địa chỉ", async () => {
    await renderOrder(apiOrderWith({ status: "PACKED", loadingStarted: true }));
    expect(screen.queryByRole("button", { name: L.button })).toBeNull();
  });

  it("thiếu sales-order-addresses:UPDATE → không có nút", async () => {
    await renderOrder(apiOrderWith({ status: "PICKING", firstLabeledAt: null }), [
      ...ORDER_PERMISSION_SETS.salesStaff,
    ]);
    expect(screen.queryByRole("button", { name: L.button })).toBeNull();
  });
});

describe("Kho xuất lấy từ tên BE kèm sẵn (FE#286, S14-2)", () => {
  const withName = apiOrderWith({
    status: "READY_TO_FULFILL",
    warehouseId: WAREHOUSE_ID,
    warehouseCode: "HAN",
    warehouseName: "Kho Hà Nội",
  });

  it("hiện tên kho (mã nhỏ dưới) cho mọi vai, không gọi GET /warehouses, không câu 'chưa có quyền xem tên kho'", async () => {
    const get = mockOrderApiGet(ORDER_PERMISSION_SETS.coordinator, {
      [DETAIL_PATH]: () => withName,
      [`${DETAIL_PATH}/history`]: () => [],
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    expect(await screen.findByText("Kho Hà Nội")).toBeInTheDocument();
    expect(screen.getByText("HAN")).toBeInTheDocument();
    expect(screen.queryByText(/chưa có quyền xem tên kho/)).not.toBeInTheDocument();
    expect(warehouseCalls(get)).toHaveLength(0);
  });
});

describe("Sau khi có lệnh xuất kho: Quản lý kho tạo nhiệm vụ lấy hàng ngay trên đơn (S14-4)", () => {
  const ready = apiOrderWith({
    status: "READY_TO_FULFILL",
    warehouseId: WAREHOUSE_ID,
    warehouseCode: "HAN",
    warehouseName: "Kho Hà Nội",
  });
  const manager = [
    ...ORDER_PERMISSION_SETS.warehouseManager,
    FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS.create,
  ];

  async function renderWith(permissions: readonly PermissionCode[]) {
    mockOrderApiGet(permissions, {
      [DETAIL_PATH]: () => ready,
      [`${DETAIL_PATH}/history`]: () => [],
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
  }

  it("có fulfillment-task-assignment:CREATE → nút 'Tạo nhiệm vụ lấy hàng' mở màn Lấy hàng của kho xuất, đã chọn sẵn đơn", async () => {
    await renderWith(manager);
    expect(await screen.findByRole("link", { name: "Tạo nhiệm vụ lấy hàng" })).toHaveAttribute(
      "href",
      `/admin/warehouse-map/HAN/picking?create=${apiOrder.orderId}`,
    );
    expect(screen.queryByText(/Không có thao tác nào bạn được phép làm/)).not.toBeInTheDocument();
  });

  it("thiếu quyền tạo nhiệm vụ → không có nút (vẫn câu giải thích như cũ)", async () => {
    await renderWith(ORDER_PERMISSION_SETS.coordinator);
    expect(screen.queryByRole("link", { name: "Tạo nhiệm vụ lấy hàng" })).not.toBeInTheDocument();
  });
});

describe("Đợt giao tới và hợp đồng của đơn ở đầu tờ đơn", () => {
  const profile = async () => within(await screen.findByRole("region", { name: "Hồ sơ đơn hàng" }));
  const twoBatches = () =>
    apiSchedule([
      apiBatch({ state: "DELIVERED" }),
      apiBatch({ batchId: BATCH_2, seq: 2, state: "AWAITING_STOCK", late: true }),
    ]);

  it("đợt sớm nhất chưa giao xong: cửa sổ giao, đợt mấy trên mấy, trạng thái, trễ", async () => {
    await renderWf4Detail(WF4_PERMISSION_SETS.salesReadOnly, {
      [SCHEDULE_PATH]: twoBatches,
      [REQUESTS_PATH]: () => requestPage([]),
    });
    const cell = (await (await profile()).findByText("Đợt giao tới")).nextElementSibling;
    await waitFor(() => expect(cell).toHaveTextContent(/Đợt 2\/2 · Chờ hàng · Trễ/));
  });

  it("mọi đợt đã giao → không còn ô 'Đợt giao tới'", async () => {
    await renderWf4Detail(WF4_PERMISSION_SETS.salesReadOnly, {
      [SCHEDULE_PATH]: () => apiSchedule([apiBatch({ state: "DELIVERED" })]),
      [REQUESTS_PATH]: () => requestPage([]),
    });
    const frame = await profile();
    await waitFor(() => expect(frame.queryByText("Đợt giao tới")).not.toBeInTheDocument());
  });

  it("lịch giao tải lỗi → ô nói 'Không tải được', không lặng lẽ biến mất", async () => {
    await renderWf4Detail(WF4_PERMISSION_SETS.salesReadOnly, {
      [SCHEDULE_PATH]: () => {
        throw new ApiError(500, "INTERNAL_ERROR", "down");
      },
      [REQUESTS_PATH]: () => requestPage([]),
    });
    expect(await (await profile()).findByText("Không tải được")).toBeInTheDocument();
  });

  it("số hợp đồng dẫn xuống khối Hợp đồng của chính trang này", async () => {
    await renderWf4Detail(
      [...ORDER_PERMISSION_SETS.salesStaff, SALES_CONTRACT_PERMISSIONS.read],
      { [`${DETAIL_PATH}/contract`]: () => contractSent },
      "CONFIRMED",
    );
    expect(
      await (await profile()).findByRole("link", { name: contractSent.contractNumber }),
    ).toHaveAttribute("href", "#contract");
  });
});
