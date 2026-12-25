/**
 * Release đơn cho kho xuất (BE `OrderReleaseController`, docs 17 §4.2 bước 5, BR-03, BR-29): nút gate theo mã
 * `sales-order-releases:UPDATE` (quản lý kho), body chỉ có kho (+ đợt giao khi chọn) — KHÔNG còn hình thức giao; nút
 * "Ước tính xếp xe" nhận kho đang chọn qua khe `estimateSlot`.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import {
  ORDER_PERMISSIONS,
  ORDER_RELEASE_LABELS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import { OrderDetail } from "./OrderDetail";

import { DETAIL_PATH, HISTORY_PATH } from "../__fixtures__/detail";
import { apiOrder, apiOrderAt } from "../__fixtures__/order";
import {
  mockOrderApiGet,
  ORDER_PERMISSION_SETS,
  pickSelectOption,
  renderOrderScreen,
} from "../__fixtures__/render";

import type { PermissionCode } from "@/lib/auth";
import type { OrderEstimateSlot } from "../estimate-slot";
import { clickOrderDetailTab } from "../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

/** `OrderDetail` dùng `use(params)` — phải render trong `act` để Suspense giải xong. */
async function renderDetailScreen(estimateSlot?: OrderEstimateSlot) {
  let view!: ReturnType<typeof renderOrderScreen>;
  await act(async () => {
    view = renderOrderScreen(
      <OrderDetail
        params={Promise.resolve({ id: apiOrder.orderId })}
        estimateSlot={estimateSlot}
      />,
    );
  });
  return view;
}

const RELEASE_PATH = `${DETAIL_PATH}/release`;
/** Mỗi lần thử release mang một Idempotency-Key (UUID). */
const KEY = { headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) } };
const WAREHOUSES = {
  items: [
    { id: "wh-hn", prefix: "HN01", name: "Kho Hà Nội", status: "ACTIVE" },
    { id: "wh-hcm", prefix: "HCM01", name: "Kho TP.HCM", status: "ACTIVE" },
  ],
};

async function renderConfirmed(
  permissions: readonly PermissionCode[],
  patch: Record<string, unknown> = {},
  estimateSlot?: OrderEstimateSlot,
) {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => apiOrderAt("CONFIRMED", patch),
    [HISTORY_PATH]: () => [],
    "/warehouses": () => WAREHOUSES,
    [`${DETAIL_PATH}/release-warnings`]: () => ({}),
  });
  await renderDetailScreen(estimateSlot);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
  return { user, dialog: await screen.findByRole("dialog") };
}

describe("Release đơn — gate theo trạng thái và mã quyền (BE V20261115000200: sales-order-releases:UPDATE)", () => {
  it("quản lý kho (sales-order-releases:UPDATE) thấy nút trên đơn Confirmed", async () => {
    await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("Sales / chỉ đọc / chỉ giữ-gỡ giữ (sales-order-holds:UPDATE) → không thấy nút Release", async () => {
    for (const permissions of [
      ORDER_PERMISSION_SETS.salesStaff,
      ORDER_PERMISSION_SETS.readOnly,
      // Giữ / gỡ giữ không mở release (release là sales-order-releases:UPDATE)
      [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.hold],
    ] as const) {
      mockOrderApiGet(permissions, {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
        [HISTORY_PATH]: () => [],
      });
      const view = await renderDetailScreen();
      await screen.findByRole("heading", { name: apiOrder.orderNumber });
      await waitFor(() =>
        expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
      );
      expect(screen.queryByRole("button", { name: "Xuất kho" })).not.toBeInTheDocument();
      view.unmount();
      vi.restoreAllMocks();
    }
  });

  // BE Order#release: CONFIRMED hoặc AWAITING_STOCK; Order#releaseLaterBatch: PARTIALLY_FULFILLED (docs 17 §4.2 / §4.4 / §4.5)
  it("Đang chờ hàng (Awaiting Stock) và Giao một phần (đợt giao sau) → quản lý kho thấy nút Release; nhãn trạng thái không phải 'Không rõ'", async () => {
    for (const [status, label] of [
      ["AWAITING_STOCK", "Đang chờ hàng"],
      ["PARTIALLY_FULFILLED", "Giao một phần"],
    ] as const) {
      mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
        [DETAIL_PATH]: () => apiOrderAt(status),
        [HISTORY_PATH]: () => [],
      });
      const view = await renderDetailScreen();
      await screen.findByRole("heading", { name: apiOrder.orderNumber });
      expect(await screen.findByRole("button", { name: "Xuất kho" })).toBeEnabled();
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
      expect(screen.queryByText("Không rõ")).not.toBeInTheDocument();
      view.unmount();
      vi.restoreAllMocks();
    }
  });

  it("Chờ ký hợp đồng (Pending Contract) → hiển thị đúng nhãn, không có nút Release", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
      [DETAIL_PATH]: () => apiOrderAt("PENDING_CONTRACT"),
      [HISTORY_PATH]: () => [],
    });
    await renderDetailScreen();
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(screen.getAllByText("Chờ ký hợp đồng").length).toBeGreaterThan(0);
    expect(screen.queryByText("Không rõ")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xuất kho" })).not.toBeInTheDocument();
  });

  it("đơn đã release (Ready to Fulfill) / đang giữ / đã huỷ → không còn nút Release", async () => {
    for (const status of ["READY_TO_FULFILL", "ON_HOLD", "CANCELLED", "PICKING"] as const) {
      mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
        [DETAIL_PATH]: () => apiOrderAt(status, { holdReason: "ADDRESS" }),
        [HISTORY_PATH]: () => [],
      });
      const view = await renderDetailScreen();
      await screen.findByRole("heading", { name: apiOrder.orderNumber });
      expect(screen.queryByRole("button", { name: "Xuất kho" })).not.toBeInTheDocument();
      view.unmount();
      vi.restoreAllMocks();
    }
  });
});

describe("Release đơn — chọn sẵn kho Sale đã chọn (GET /orders/{id}/shipping-warehouse/options → chosenWarehouseId)", () => {
  const OPTIONS_PATH = `${DETAIL_PATH}/shipping-warehouse/options`;

  /** Chữ hiện trong ô chọn kho (không lẫn `<option>` ẩn của select gốc). */
  const warehouseValue = (dialog: HTMLElement) =>
    dialog.querySelector('[data-slot="select-value"]') as HTMLElement;

  async function renderWithChosen(chosenWarehouseId: string | null) {
    mockOrderApiGet(
      [...ORDER_PERMISSION_SETS.warehouseManager, ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read],
      {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
        [HISTORY_PATH]: () => [],
        "/warehouses": () => WAREHOUSES,
        [OPTIONS_PATH]: () => ({ orderId: apiOrder.orderId, chosenWarehouseId, warehouses: [] }),
      },
    );
    await renderDetailScreen();
    const user = userEvent.setup();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(OPTIONS_PATH, expect.anything()));
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    return { user, dialog: await screen.findByRole("dialog") };
  }

  it("đơn đã có kho xuất → hiện kho Sale đã chọn dạng chữ (không ô chọn), bấm Xuất kho gửi đúng kho", async () => {
    const { user, dialog } = await renderWithChosen("wh-hcm");
    await waitFor(() =>
      expect(within(dialog).getByTestId("release-chosen-warehouse")).toHaveTextContent(
        "Kho TP.HCM (HCM01)",
      ),
    );
    // Không bắt chọn lại: không có ô chọn kho
    expect(within(dialog).queryByRole("combobox", { name: /Kho xuất hàng/ })).toBeNull();
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(RELEASE_PATH, { warehouseId: "wh-hcm" }, KEY),
    );
  });

  it("Sale chọn kho nhưng người xem không đọc được danh mục kho → chữ trung tính, vẫn gửi đúng kho", async () => {
    mockOrderApiGet(
      [...ORDER_PERMISSION_SETS.warehouseManager, ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read],
      {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
        [HISTORY_PATH]: () => [],
        "/warehouses": () => {
          throw new ApiError(403, "FORBIDDEN", "x");
        },
        [OPTIONS_PATH]: () => ({
          orderId: apiOrder.orderId,
          chosenWarehouseId: "wh-hcm",
          warehouses: [],
        }),
      },
    );
    await renderDetailScreen();
    const user = userEvent.setup();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(OPTIONS_PATH, expect.anything()));
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByTestId("release-chosen-warehouse")).toHaveTextContent(
      ORDER_RELEASE_LABELS.chosenWarehouseUnknown,
    );
  });

  it("chưa có kho Sale chọn mà hệ thống chỉ có đúng một kho → chọn sẵn kho đó", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      "/warehouses": () => ({ items: [WAREHOUSES.items[0]] }),
      [`${DETAIL_PATH}/release-warnings`]: () => ({}),
    });
    await renderDetailScreen();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(warehouseValue(dialog)).toHaveTextContent("HN01 — Kho Hà Nội"));
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(RELEASE_PATH, { warehouseId: "wh-hn" }, KEY),
    );
  });

  it("kho Sale chọn tải SAU khi hộp thoại đã mở → form nhận kho đó, nút Xuất kho mở được, gửi đúng kho", async () => {
    const get = mockOrderApiGet(
      [...ORDER_PERMISSION_SETS.warehouseManager, ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read],
      {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
        [HISTORY_PATH]: () => [],
        "/warehouses": () => WAREHOUSES,
        [OPTIONS_PATH]: () => ({
          orderId: apiOrder.orderId,
          chosenWarehouseId: "wh-hcm",
          warehouses: [],
        }),
      },
    );
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const base = get.getMockImplementation();
    get.mockImplementation(async (url: string, config?: unknown) => {
      if (url === OPTIONS_PATH) await gate;
      return base?.(url, config as never) as never;
    });
    await renderDetailScreen();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    const dialog = await screen.findByRole("dialog");
    // Chưa có kho Sale chọn → còn ô chọn kho, nút khoá
    expect(within(dialog).getByRole("button", { name: "Xuất kho" })).toBeDisabled();
    release();
    expect(await within(dialog).findByTestId("release-chosen-warehouse")).toHaveTextContent(
      "Kho TP.HCM (HCM01)",
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Xuất kho" })).toBeEnabled(),
    );
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(RELEASE_PATH, { warehouseId: "wh-hcm" }, KEY),
    );
  });

  it("đơn có sẵn warehouseName từ BE → hiện tên đó, không cần danh mục kho", async () => {
    mockOrderApiGet(
      [...ORDER_PERMISSION_SETS.warehouseManager, ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read],
      {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED", { warehouseName: "Kho Hà Nội (BE)" }),
        [HISTORY_PATH]: () => [],
        "/warehouses": () => {
          throw new ApiError(403, "FORBIDDEN", "x");
        },
        [OPTIONS_PATH]: () => ({
          orderId: apiOrder.orderId,
          chosenWarehouseId: "wh-hn",
          warehouses: [],
        }),
      },
    );
    await renderDetailScreen();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByTestId("release-chosen-warehouse")).toHaveTextContent(
      "Kho Hà Nội (BE)",
    );
  });

  it("Sale chưa chọn kho (null) → ô kho để trống", async () => {
    const { dialog } = await renderWithChosen(null);
    await waitFor(() => expect(warehouseValue(dialog)).toHaveTextContent("Chọn kho"));
  });

  it("thiếu sales-order-shipping-warehouses:READ → không gọi endpoint kho đã chọn", async () => {
    await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
    expect(api.get).not.toHaveBeenCalledWith(OPTIONS_PATH, expect.anything());
  });
});

describe("Release đơn — payload (BE ReleaseOrderRequest: warehouseId + deliveryBatchId tuỳ chọn)", () => {
  it("quản lý kho chọn kho → body CHỈ có warehouseId (không còn deliveryMode), có Idempotency-Key", async () => {
    const { user, dialog } = await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const toastSuccess = vi.spyOn(toast, "success");

    await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(RELEASE_PATH, { warehouseId: "wh-hn" }, KEY),
    );
    expect(post.mock.calls[0]?.[1]).not.toHaveProperty("deliveryMode");
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Đã ra lệnh xuất kho cho đơn"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("hộp thoại không còn ô hình thức giao (không radio Giao lẻ / Nguyên xe), mô tả chỉ nói đơn nào", async () => {
    const { dialog } = await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
    expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Hình thức giao/)).not.toBeInTheDocument();
    expect(dialog).toHaveTextContent(ORDER_RELEASE_LABELS.description(apiOrder.orderNumber));
    expect(dialog).not.toHaveTextContent(/dòng in/);
  });

  it("chưa chọn kho → nút Release bị khoá", async () => {
    const { dialog } = await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
    expect(within(dialog).getByRole("button", { name: "Xuất kho" })).toBeDisabled();
  });
});

describe("Release đơn — chọn đợt giao (docs 17 §4.5, BR-29; cần sales-order-delivery-batches:READ để đọc lịch giao)", () => {
  const SCHEDULE_PATH = `${DETAIL_PATH}/delivery-batches`;
  const schedule = (released = false) => ({
    orderId: apiOrder.orderId,
    orderNumber: apiOrder.orderNumber,
    batches: [
      {
        batchId: "batch-1",
        seq: 1,
        windowStart: "2026-12-01",
        windowEnd: "2026-12-05",
        state: released ? "IN_DELIVERY" : "READY",
        late: false,
        ...(released ? { releasedAt: "2026-11-20T01:00:00Z" } : {}),
        lines: [{ orderLineId: "l-1", sku: "TEE-BLK-M", cartons: 4, heldCartons: 4 }],
      },
      {
        batchId: "batch-2",
        seq: 2,
        windowStart: "2026-12-20",
        windowEnd: "2026-12-24",
        state: "AWAITING_STOCK",
        late: false,
        lines: [{ orderLineId: "l-1", sku: "TEE-BLK-M", cartons: 6, heldCartons: 2 }],
      },
    ],
  });
  const renderWithSchedule = async (permissions: readonly PermissionCode[], data: unknown) => {
    mockOrderApiGet(permissions, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      "/warehouses": () => WAREHOUSES,
      [SCHEDULE_PATH]: () => data,
    });
    await renderDetailScreen();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    return { user, dialog: await screen.findByRole("dialog") };
  };

  it("có lịch giao: mặc định đợt kế tiếp (đợt 1), gửi deliveryBatchId cùng warehouseId", async () => {
    const { user, dialog } = await renderWithSchedule(
      ORDER_PERMISSION_SETS.warehouseManager,
      schedule(),
    );
    const batchField = await within(dialog).findByRole("combobox", { name: /Đợt giao/ });
    expect(batchField).toHaveTextContent(/Đợt 1/);
    // Ngày của đợt hiện dd/MM/yyyy, không phải ngày ISO của BE
    expect(batchField).toHaveTextContent("01/12/2026 – 05/12/2026");
    expect(batchField).not.toHaveTextContent("2026-12-01");
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        RELEASE_PATH,
        { warehouseId: "wh-hn", deliveryBatchId: "batch-1" },
        KEY,
      ),
    );
  });

  it("người dùng đổi sang đợt khác trong danh sách → gửi đợt đã chọn; BE vẫn là bên quyết", async () => {
    const { user, dialog } = await renderWithSchedule(
      ORDER_PERMISSION_SETS.warehouseManager,
      schedule(),
    );
    await within(dialog).findByRole("combobox", { name: /Đợt giao/ });
    await pickSelectOption(user, /Đợt giao/, /Đợt 2/);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        RELEASE_PATH,
        { warehouseId: "wh-hn", deliveryBatchId: "batch-2" },
        KEY,
      ),
    );
  });

  it("người release không có sales-order-delivery-batches:READ → không gọi lịch giao, không có ô đợt, body chỉ có kho (BE chọn đợt kế tiếp)", async () => {
    const { user, dialog } = await renderWithSchedule(
      ORDER_PERMISSION_SETS.releaserWithoutSchedule,
      schedule(),
    );
    expect(within(dialog).queryByRole("combobox", { name: /Đợt giao/ })).not.toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === SCHEDULE_PATH)).toBe(false);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(RELEASE_PATH, { warehouseId: "wh-hn" }, KEY),
    );
  });

  it("đơn không có lịch giao (batches rỗng) → không có ô đợt", async () => {
    const { dialog } = await renderWithSchedule(ORDER_PERMISSION_SETS.warehouseManager, {
      orderId: apiOrder.orderId,
      batches: [],
    });
    await waitFor(() =>
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === SCHEDULE_PATH)).toBe(true),
    );
    expect(within(dialog).queryByRole("combobox", { name: /Đợt giao/ })).not.toBeInTheDocument();
  });

  it("không tải được lịch (403) → câu báo, vẫn release được (bỏ trống đợt)", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      "/warehouses": () => WAREHOUSES,
      [SCHEDULE_PATH]: () => {
        throw new ApiError(403, "FORBIDDEN", "x");
      },
    });
    await renderDetailScreen();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/Không tải được lịch giao/)).toBeInTheDocument();
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(RELEASE_PATH, { warehouseId: "wh-hn" }, KEY),
    );
  });
});

describe("Release đơn — lý do BE từ chối hiện trong hộp thoại (tiếng Việt, không hiện mã quy tắc BR-xx)", () => {
  it.each([
    ["ORDER_STOCK_NOT_HELD", /chưa được giữ đủ thùng/],
    ["ORDER_SHIPPING_WAREHOUSE_MISMATCH", /xuất từ kho khác/],
    ["DELIVERY_BATCH_NOT_NEXT", /không phải đợt giao kế tiếp/],
  ])(
    "409 %s → giữ dialog, câu tiếng Việt, không lộ mã quy tắc và message tiếng Anh",
    async (code, text) => {
      const { user, dialog } = await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
      vi.spyOn(api, "post").mockRejectedValue(new ApiError(409, code, "English server message"));
      await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
      await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
      const alert = await within(dialog).findByRole("alert");
      expect(alert).toHaveTextContent(text);
      expect(alert).not.toHaveTextContent(/BR-\d/);
      expect(screen.queryByText("English server message")).not.toBeInTheDocument();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    },
  );

  it("403 OUT_OF_DATA_SCOPE (kho không thuộc phạm vi quản lý kho) → câu tiếng Việt, không lộ mã quy tắc / message tiếng Anh", async () => {
    const { user, dialog } = await renderConfirmed(ORDER_PERMISSION_SETS.warehouseManager);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(403, "OUT_OF_DATA_SCOPE", "English server message"),
    );
    await pickSelectOption(user, /Kho xuất hàng/, "HCM01 — Kho TP.HCM");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent(/ngoài phạm vi kho bạn phụ trách/);
    expect(alert).not.toHaveTextContent(/BR-\d/);
  });
});

describe("Release đơn — danh sách kho lỗi", () => {
  async function renderWithWarehouses(error: ApiError) {
    mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      "/warehouses": () => {
        throw error;
      },
    });
    await renderDetailScreen(() => <span>khe ước tính</span>);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    return { user, dialog: await screen.findByRole("dialog") };
  }

  it("403 (điều phối chưa có warehouse-warehouses:READ) → câu thiếu quyền rõ ràng thay vì 'Không tải được'; hộp thoại vẫn dùng được", async () => {
    const { user, dialog } = await renderWithWarehouses(
      new ApiError(403, "FORBIDDEN", "Forbidden"),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Tài khoản chưa được xem danh sách kho — nhờ quản trị cấp quyền",
    );
    expect(within(dialog).queryByText("Không tải được danh sách kho.")).not.toBeInTheDocument();
    // vẫn dùng được: khe ước tính; chưa có kho nên chưa release được; huỷ đóng được
    expect(within(dialog).getByText("khe ước tính")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Xuất kho" })).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("lỗi khác (5xx) → vẫn là câu 'Không tải được danh sách kho.'", async () => {
    const { dialog } = await renderWithWarehouses(new ApiError(500, "HTTP_500", "x"));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Không tải được danh sách kho.",
    );
    expect(
      within(dialog).queryByText(/Tài khoản chưa được xem danh sách kho/),
    ).not.toBeInTheDocument();
  });
});

describe("Release đơn — khe 'Ước tính xếp xe'", () => {
  it("nhận kho đang chọn (null khi chưa chọn) và released = false cho đơn CONFIRMED", async () => {
    const slot = vi.fn<OrderEstimateSlot>(() => <span>khe ước tính</span>);
    const { user, dialog } = await renderConfirmed(
      ORDER_PERMISSION_SETS.warehouseManager,
      {},
      slot,
    );
    // Trang phía sau hộp thoại (tab Giao hàng) cũng có khe này và vẽ lại khi dữ liệu của nó về, nên chỉ xét khe của hộp thoại
    const dialogSlot = () =>
      slot.mock.calls.map(([props]) => props).findLast((p) => p.placement === "release-dialog");
    expect(within(dialog).getByText("khe ước tính")).toBeInTheDocument();
    expect(dialogSlot()).toEqual({
      placement: "release-dialog",
      orderId: apiOrder.orderId,
      orderNumber: apiOrder.orderNumber,
      warehouseId: null,
      released: false,
      lines: expect.any(Array),
    });
    await pickSelectOption(user, /Kho xuất hàng/, "HCM01 — Kho TP.HCM");
    expect(dialogSlot()).toMatchObject({ warehouseId: "wh-hcm", released: false });
  });

  it("chi tiết đơn đã release có khe với released = true và không cần kho", async () => {
    const slot = vi.fn<OrderEstimateSlot>(() => <span>khe ước tính</span>);
    mockOrderApiGet(ORDER_PERMISSION_SETS.readOnly, {
      [DETAIL_PATH]: () => apiOrderAt("READY_TO_FULFILL"),
      [HISTORY_PATH]: () => [],
    });
    await renderDetailScreen(slot);
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");
    expect(await screen.findByText("khe ước tính")).toBeInTheDocument();
    expect(slot).toHaveBeenCalledWith({
      placement: "order-card",
      orderId: apiOrder.orderId,
      orderNumber: apiOrder.orderNumber,
      warehouseId: null,
      released: true,
      lines: expect.any(Array),
    });
  });

  it("§E5: đơn Đã xác nhận cũng có thẻ Xếp xe (ước tính theo kho xuất đã chọn) với released = false", async () => {
    const slot = vi.fn<OrderEstimateSlot>(() => <span>khe ước tính</span>);
    mockOrderApiGet(ORDER_PERMISSION_SETS.readOnly, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
    });
    await renderDetailScreen(slot);
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");
    expect(await screen.findByText("khe ước tính")).toBeInTheDocument();
    expect(slot).toHaveBeenCalledWith(
      expect.objectContaining({ placement: "order-card", released: false }),
    );
  });

  it("đơn chưa release / đã giao / đang giữ không có khe trong thẻ Xếp xe", async () => {
    const slot = vi.fn<OrderEstimateSlot>(() => <span>khe ước tính</span>);
    for (const status of ["PENDING_PAYMENT", "SHIPPED", "ON_HOLD"] as const) {
      mockOrderApiGet(ORDER_PERMISSION_SETS.readOnly, {
        [DETAIL_PATH]: () => apiOrderAt(status),
        [HISTORY_PATH]: () => [],
      });
      const view = await renderDetailScreen(slot);
      await screen.findByRole("heading", { name: apiOrder.orderNumber });
      expect(screen.queryByText("khe ước tính")).not.toBeInTheDocument();
      view.unmount();
      vi.restoreAllMocks();
    }
  });
});
