/**
 * Điều phối chọn kho xuất và giữ hàng (docs 17 §4.2 bước 2-3, BR-22, BR-25; BE `ShippingWarehouseController`): thẻ "Kho xuất" ở
 * chi tiết đơn gate theo trạng thái + mã quyền `sales-order-shipping-warehouses:READ/UPDATE`, hộp thoại liệt kê kho với tồn
 * và sức chứa, chọn → PUT, báo kết quả giữ hàng (đủ / một phần / chưa có), lỗi BE hiện tiếng Việt.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  PRINT_METHOD_PERMISSIONS,
  WORKSHOP_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import { OrderDetail } from "./OrderDetail";

import { DETAIL_PATH, HISTORY_PATH } from "../__fixtures__/detail";
import { apiOrder, apiOrderAt } from "../__fixtures__/order";
import { mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import {
  apiCoverage,
  apiOption,
  apiOptionCannotPrint,
  apiOptionForSales,
  apiOptions,
  CHOOSE_PATH,
  COVERAGE_PATH,
  OPTIONS_PATH,
  SHIPPING_PERMISSION_SETS,
  WH_HCM,
  WH_HN,
} from "../__fixtures__/shipping-warehouse";
import { apiSchedule, SCHEDULE_PATH } from "../__fixtures__/wf4";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDto } from "../types";
import { openOrderDetailTabInFile } from "../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const KEY = { headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) } };
const NOT_HELD = apiCoverage(
  [
    [0, 8],
    [0, 4],
  ],
  null,
);

async function renderOrder(
  permissions: readonly PermissionCode[],
  options: { order?: OrderDto; coverage?: unknown; warehouses?: unknown } = {},
) {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => options.order ?? apiOrderAt("CONFIRMED"),
    [HISTORY_PATH]: () => [],
    [COVERAGE_PATH]: () => options.coverage ?? NOT_HELD,
    [OPTIONS_PATH]: () => options.warehouses ?? apiOptions(),
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  await screen.findByRole("heading", { name: apiOrder.orderNumber });
}

const CONFIRM_TITLE = "Không dùng hàng có sẵn ở kho gợi ý?";
const card = () => screen.findByRole("region", { name: "Kho xuất" });
const coverageCalls = () => vi.mocked(api.get).mock.calls.filter(([url]) => url === COVERAGE_PATH);

async function openDialog() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Chọn kho xuất" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radiogroup", { name: "Kho xuất hàng" });
  return { user, dialog };
}

// Các khối được kiểm nằm ở tab "delivery" của trang chi tiết đơn (`OrderDetailTabs`)
openOrderDetailTabInFile("delivery");

describe("thẻ Kho xuất — gate theo trạng thái và mã quyền", () => {
  it("Điều phối (READ + UPDATE), đơn Đã xác nhận chưa chọn kho → thẻ nói chưa chọn + nút Chọn kho xuất", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator);
    const region = await card();
    expect(await within(region).findByText("Chưa chọn")).toBeInTheDocument();
    expect(within(region).getByRole("button", { name: "Chọn kho xuất" })).toBeEnabled();
    // Không lộ mã / tiếng Anh cho người dùng
    expect(region).not.toHaveTextContent(/[0-9a-f]{8}-[0-9a-f]{4}/);
    expect(region).not.toHaveTextContent(/Confirmed|Awaiting|undefined|null/);
  });

  it("đơn Đang chờ hàng cũng chọn được (BE Order#chooseShippingWarehouse: CONFIRMED hoặc AWAITING_STOCK)", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      order: apiOrderAt("AWAITING_STOCK"),
    });
    expect(await screen.findByRole("button", { name: "Chọn kho xuất" })).toBeEnabled();
  });

  it("HOP-DONG-API §11: Sale (chỉ READ) thấy thẻ, KHÔNG có nút chọn kho xuất", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.sale);
    const region = await card();
    expect(await within(region).findByText("Chưa chọn")).toBeInTheDocument();
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
  });

  it("quản lý kho (chỉ READ): thấy kho đã chọn và đã giữ bao nhiêu thùng, KHÔNG có nút chọn / đổi", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.warehouseManager, {
      coverage: apiCoverage([
        [8, 8],
        [4, 4],
      ]),
    });
    const region = await card();
    expect(await within(region).findByText("HCM01")).toBeInTheDocument();
    expect(within(region).getByText(/Đã giữ đủ hàng/)).toBeInTheDocument();
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
  });

  it("BE#488: kho có tên → '<tên> (mã)'; BE cũ chưa có tên → chỉ mã", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.warehouseManager, {
      coverage: {
        ...apiCoverage([
          [8, 8],
          [4, 4],
        ]),
        warehouseName: "Kho TP.HCM",
      },
    });
    expect(await within(await card()).findByText("Kho TP.HCM (HCM01)")).toBeInTheDocument();
  });

  it("tên kho trùng mã thì không lặp lại", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.warehouseManager, {
      coverage: {
        ...apiCoverage([
          [8, 8],
          [4, 4],
        ]),
        warehouseName: "HCM01",
      },
    });
    expect(await within(await card()).findByText("HCM01")).toBeInTheDocument();
  });

  it("không có mã kho xuất nào → không có thẻ và không gọi API kho xuất", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.noShippingCodes);
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(screen.queryByRole("region", { name: "Kho xuất" })).not.toBeInTheDocument();
    expect(coverageCalls()).toHaveLength(0);
  });

  it("đơn đã Sẵn sàng thực hiện (đã release) → không có thẻ, không gọi API", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      order: apiOrderAt("READY_TO_FULFILL"),
    });
    expect(screen.queryByRole("region", { name: "Kho xuất" })).not.toBeInTheDocument();
    expect(coverageCalls()).toHaveLength(0);
  });

  it("đã giữ hàng ở kho hiện tại → ẩn nút đổi kho, nói lý do (BR-22)", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      coverage: apiCoverage([
        [8, 8],
        [1, 4],
      ]),
    });
    const region = await card();
    expect(
      await within(region).findByText("Đã giữ hàng ở kho này nên không đổi sang kho khác được."),
    ).toBeInTheDocument();
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
    expect(within(region).getByText("9/12 thùng", { exact: false })).toBeInTheDocument();
  });

  it("đã chọn kho nhưng chưa giữ được thùng nào → nút đổi thành Đổi kho xuất", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      coverage: apiCoverage([
        [0, 8],
        [0, 4],
      ]),
    });
    const region = await card();
    expect(await within(region).findByRole("button", { name: "Đổi kho xuất" })).toBeEnabled();
    expect(within(region).getByText(/Chưa giữ thùng nào/)).toBeInTheDocument();
  });

  it("đã gửi đơn sản xuất cho kho đang chọn → ẩn nút đổi kho, nói lý do ngay trên thẻ", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      coverage: apiCoverage([
        [0, 8],
        [0, 4],
      ]),
      warehouses: apiOptions(WH_HCM, undefined, "PRODUCTION_ORDER_SENT"),
    });
    const region = await card();
    expect(await within(region).findByText("Đã gửi đơn sản xuất cho kho này")).toBeInTheDocument();
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
  });

  it("không tải được tình trạng giữ hàng → báo bằng tiếng Việt, Điều phối vẫn chọn kho được", async () => {
    mockOrderApiGet(SHIPPING_PERMISSION_SETS.coordinator, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      [COVERAGE_PATH]: () => {
        throw new ApiError(500, "INTERNAL_ERROR", "boom");
      },
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    expect(
      await screen.findByText("Không tải được tình trạng giữ hàng của đơn."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chọn kho xuất" })).toBeEnabled();
  });

  describe("số thùng đã giữ theo từng đợt", () => {
    const coverage = apiCoverage([
      [3, 8],
      [4, 4],
    ]);
    const batches = [1, 2].map((seq) => ({ seq, fullyHeld: seq === 2, lines: coverage.lines }));
    const open = async (schedule: () => unknown) => {
      mockOrderApiGet([...SHIPPING_PERMISSION_SETS.sale, ORDER_DELIVERY_BATCH_PERMISSIONS.read], {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
        [HISTORY_PATH]: () => [],
        [COVERAGE_PATH]: () => ({ ...coverage, batches }),
        [SCHEDULE_PATH]: schedule,
      });
      await act(async () => {
        renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
      });
      const region = await card();
      await within(region).findByText("HCM01");
      return region;
    };

    it("lịch giao phía trên đã ghi → dòng Kho xuất không ghi lại", async () => {
      const region = await open(() => apiSchedule());
      expect(within(region).queryByText("Theo đợt giao")).not.toBeInTheDocument();
    });

    it("lịch giao không tải được → dòng Kho xuất ghi thay", async () => {
      const region = await open(() => {
        throw new ApiError(500, "INTERNAL_ERROR", "boom");
      });
      expect(await within(region).findByText("Theo đợt giao")).toBeInTheDocument();
      expect(within(region).getByText("Đợt 1")).toBeInTheDocument();
      expect(within(region).getByText("Đợt 2")).toBeInTheDocument();
    });
  });
});

describe("hộp thoại chọn kho — tồn và sức chứa từng kho (17 §4.2 bước 2, BR-25)", () => {
  it("§E5: một dòng mỗi kho theo thứ tự BE, kho đầu gắn 'Gợi ý', 'Có sẵn x/y thùng; thiếu z thùng phải sản xuất'; mã kho và số từng dòng ở 'Chi tiết'; một câu cảnh báo sức chứa không chặn", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator);
    const { dialog } = await openDialog();
    const radios = within(dialog).getAllByRole("radio");
    expect(radios).toHaveLength(2);
    const [hcm, hn] = radios.map((radio) => radio.closest("label")?.parentElement) as [
      HTMLElement,
      HTMLElement,
    ];
    // Tên kho, không phải "HCM01 — …"; kho đầu danh sách là kho gợi ý (KE-HOACH §5.1).
    expect(within(hcm).getByText("Kho TP.HCM")).toBeInTheDocument();
    expect(hcm.querySelector("label")).not.toHaveTextContent("HCM01");
    expect(within(hcm).getByText("Gợi ý")).toBeInTheDocument();
    // Đủ hàng → chỉ "Có sẵn y/y thùng"; số m³ có vì BE gửi (người có warehouse-capacity:READ).
    expect(hcm).toHaveTextContent("Có sẵn 12/12 thùng");
    expect(hcm).not.toHaveTextContent("thiếu");
    expect(hcm).toHaveTextContent("Còn trống dự kiến: 120,50 m³");
    // Mã kho, từng dòng và các số sức chứa khác nằm trong "Chi tiết", gập sẵn.
    const details = hcm.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByText("Chi tiết")).toBeInTheDocument();
    expect(details).toHaveTextContent("Mã kho: HCM01");
    expect(details).toHaveTextContent("CUP-12OZ-ACME: 8/8 thùng");
    expect(details).toHaveTextContent("Đơn nháp10,00 m³");
    expect(hcm).not.toHaveTextContent("không đủ chỗ");

    expect(within(hn).getByText("Kho Hà Nội")).toBeInTheDocument();
    expect(hn).not.toHaveTextContent("Gợi ý");
    expect(hn).toHaveTextContent("Có sẵn 5/12 thùng; thiếu 7 thùng phải sản xuất");
    expect(hn.querySelector("details")).toHaveTextContent("CUP-12OZ-ACME: 3/8 thùng");
    expect(hn.querySelector("details")).toHaveTextContent("Cần cho phần phải sản xuất1,25 m³");
    // Hai cờ (exceedsProjected + exceedsIfAllApproved) → MỘT câu, ngoài "Chi tiết", không chặn.
    expect(within(hn).getAllByText("Kho có thể thiếu chỗ")).toHaveLength(1);
    expect(hn.querySelector("details")).not.toHaveTextContent(/không đủ chỗ/);
    expect(within(hn).getByRole("radio")).toBeEnabled();
  });

  it("S10-1: kho gợi ý được chọn sẵn — nút bấm được ngay, vẫn phải bấm xác nhận", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator);
    const { dialog } = await openDialog();
    await waitFor(() =>
      expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).toBeChecked(),
    );
    expect(within(dialog).getByRole("radio", { name: /Kho Hà Nội/ })).not.toBeChecked();
    expect(within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" })).toBeEnabled();
  });

  it("§C-W W-1: Sale nhận kho không có số m³ (thiếu warehouse-capacity:READ) → không hiện khối m³, cảnh báo vẫn hiện", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      warehouses: apiOptions(null, [
        apiOptionForSales(),
        apiOptionForSales({
          warehouseId: WH_HN,
          warehouseCode: "HN01",
          warehouseName: "Kho Hà Nội",
          holdsEveryLine: false,
          availableCartons: 5,
          exceedsProjected: true,
        }),
      ]),
    });
    const { dialog } = await openDialog();
    expect(within(dialog).queryByText(/m³/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Còn trống dự kiến/)).not.toBeInTheDocument();
    expect(within(dialog).getByText("Kho có thể thiếu chỗ")).toBeInTheDocument();
  });

  it.each([
    ["ORDER_STATUS", "Đơn không còn ở bước chọn kho"],
    ["STOCK_HELD", "Đã giữ hàng tại kho này"],
    ["PRODUCTION_ORDER_SENT", "Đã gửi đơn sản xuất cho kho này"],
  ])("§E5: changeLock %s → nói lý do, không chọn sẵn, khoá kho và nút chọn", async (lock, text) => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      warehouses: apiOptions(null, undefined, lock),
    });
    const { dialog } = await openDialog();
    expect(within(dialog).getByText(text)).toBeInTheDocument();
    for (const radio of within(dialog).getAllByRole("radio")) {
      expect(radio).toBeDisabled();
      expect(radio).not.toBeChecked();
    }
    expect(within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" })).toBeDisabled();
  });

  it("S10-1: chỉ một kho → chọn sẵn kho đó và nói giữ hàng ngay khi chọn", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      warehouses: apiOptions(null, [apiOption()]),
    });
    const { dialog } = await openDialog();
    await waitFor(() => expect(within(dialog).getByRole("radio")).toBeChecked());
    expect(
      within(dialog).getByText("Kho này được giữ hàng cho đơn ngay khi chọn."),
    ).toBeInTheDocument();
  });

  it("danh sách kho nằm trong vùng cuộn của hộp thoại (DialogScrollArea)", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator);
    const { dialog } = await openDialog();
    const scroll = within(dialog).getByRole("radiogroup").closest(".overflow-y-auto");
    expect(scroll).not.toBeNull();
  });

  it("kho đang là kho xuất của đơn có nhãn Đang chọn", async () => {
    mockOrderApiGet(SHIPPING_PERMISSION_SETS.coordinator, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      [COVERAGE_PATH]: () =>
        apiCoverage([
          [0, 8],
          [0, 4],
        ]),
      [OPTIONS_PATH]: () => apiOptions(WH_HN),
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Đổi kho xuất" }));
    const dialog = await screen.findByRole("dialog");
    const hn = (await within(dialog).findByRole("radio", { name: /Kho Hà Nội/ })).closest("label");
    expect(hn).toHaveTextContent("Đang chọn");
    // Đang đổi kho: không chọn sẵn kho gợi ý — đổi là việc Sale chủ động.
    expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).not.toBeChecked();
  });
});

describe("ADR-0023: kho xuất cũng là kho in — chỉ chọn được kho in được mọi dòng", () => {
  const PRINT_METHODS = [
    { code: "OFFSET", name: "In offset" },
    { code: "FLEXO", name: "In flexo" },
  ];

  async function openWith(warehouses: readonly Record<string, unknown>[], chosen?: string) {
    mockOrderApiGet(
      [
        ...SHIPPING_PERMISSION_SETS.coordinator,
        PRINT_METHOD_PERMISSIONS.read,
        WORKSHOP_PERMISSIONS.read,
      ],
      {
        [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
        [HISTORY_PATH]: () => [],
        [COVERAGE_PATH]: () => NOT_HELD,
        [OPTIONS_PATH]: () => apiOptions(chosen ?? null, warehouses),
        "/print-methods": () => PRINT_METHODS,
      },
    );
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    return openDialog();
  }

  it("kho không in được: khoá, nói SKU và tên cách in; kho in được vẫn gợi ý và chọn sẵn", async () => {
    const { dialog } = await openWith([apiOption(), apiOptionCannotPrint()]);
    const hn = within(dialog).getByRole("radio", { name: /Kho Hà Nội/ });
    expect(hn).toBeDisabled();
    expect(
      await within(dialog).findByText("Không in được CUP-16OZ-ACME (In offset)"),
    ).toBeInTheDocument();
    expect(dialog).not.toHaveTextContent("OFFSET");
    const hcm = within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ });
    expect(hcm).toBeEnabled();
    await waitFor(() => expect(hcm).toBeChecked());
    expect(within(dialog).queryByText(/Không kho nào in được/)).not.toBeInTheDocument();
  });

  it("chi tiết kho có tên xưởng đang dùng và SKU đang giữ khuôn", async () => {
    const { dialog } = await openWith([apiOption({ plateSkus: ["CUP-12OZ-ACME"] })]);
    const details = dialog.querySelector("details");
    expect(details).toHaveTextContent("Xưởng: Xưởng Bình Dương");
    expect(details).toHaveTextContent("Đang giữ khuôn: CUP-12OZ-ACME");
  });

  it("không kho nào in được: không chọn sẵn, không gợi ý, nút khoá, có lối sang Xưởng in", async () => {
    const { dialog } = await openWith([
      apiOptionCannotPrint(),
      apiOptionCannotPrint({ warehouseId: WH_HCM, warehouseName: "Kho TP.HCM", workshops: [] }),
    ]);
    expect(within(dialog).getByText(/Không kho nào in được cả đơn/)).toBeInTheDocument();
    expect(within(dialog).getByText("Chưa có xưởng đang dùng")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Mở Xưởng in" })).toHaveAttribute(
      "href",
      "/admin/workshops",
    );
    for (const radio of within(dialog).getAllByRole("radio")) {
      expect(radio).toBeDisabled();
      expect(radio).not.toBeChecked();
    }
    expect(within(dialog).queryByText("Gợi ý")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" })).toBeDisabled();
  });
});

describe("chọn kho → PUT /orders/{id}/shipping-warehouse, báo kết quả giữ hàng", () => {
  async function choose(response: unknown, label: RegExp = /Kho TP\.HCM/) {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator);
    const { user, dialog } = await openDialog();
    const put = vi.spyOn(api, "put");
    if (response instanceof ApiError) put.mockRejectedValue(response);
    else put.mockResolvedValue({ data: response });
    await user.click(within(dialog).getByRole("radio", { name: label }));
    const coverageBefore = coverageCalls().length;
    await user.click(within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" }));
    return { put, dialog, coverageBefore };
  }

  it.each([
    [
      "giữ đủ hàng",
      apiCoverage([
        [8, 8],
        [4, 4],
      ]),
      "Đã chọn kho xuất và giữ đủ hàng cho đơn",
    ],
    [
      "giữ một phần (11/12 thùng)",
      apiCoverage([
        [8, 8],
        [3, 4],
      ]),
      "Đã chọn kho xuất và giữ 11/12 thùng. Phần thiếu sẽ được giữ tiếp khi hàng nhập kho",
    ],
    [
      "chưa có thùng nào để giữ",
      apiCoverage([
        [0, 8],
        [0, 4],
      ]),
      "Đã chọn kho xuất. Chưa có thùng nào để giữ, hàng sẽ được giữ khi nhập kho",
    ],
  ])(
    "%s → body chỉ có warehouseId + Idempotency-Key, toast đúng, đóng hộp thoại",
    async (_name, coverage, message) => {
      const toastSuccess = vi.spyOn(toast, "success");
      const { put } = await choose(coverage);
      await waitFor(() =>
        expect(put).toHaveBeenCalledWith(CHOOSE_PATH, { warehouseId: WH_HCM }, KEY),
      );
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(message));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    },
  );

  it("đổi kho làm huỷ đơn sản xuất nháp → toast cảnh báo kèm mã phải lập lại", async () => {
    const toastWarning = vi.spyOn(toast, "warning");
    const toastSuccess = vi.spyOn(toast, "success");
    await choose({
      ...apiCoverage([
        [8, 8],
        [4, 4],
      ]),
      cancelledProductionOrders: ["PRD-20261223-0001", "PRD-20261223-0002"],
    });
    await waitFor(() =>
      expect(toastWarning).toHaveBeenCalledWith(
        "Đã chọn kho xuất và giữ đủ hàng cho đơn",
        "Đã huỷ đơn sản xuất nháp PRD-20261223-0001, PRD-20261223-0002. Lập lại ở kho mới.",
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("409 WAREHOUSE_CANNOT_PRINT (xưởng vừa thôi in) → giữ hộp thoại, câu tiếng Việt, tải lại danh sách kho", async () => {
    const optionCalls = () =>
      vi.mocked(api.get).mock.calls.filter(([url]) => url === OPTIONS_PATH).length;
    const { dialog } = await choose(new ApiError(409, "WAREHOUSE_CANNOT_PRINT", "English"));
    expect(
      await within(dialog).findByText("Kho này không in được mọi dòng của đơn. Chọn kho khác."),
    ).toBeInTheDocument();
    await waitFor(() => expect(optionCalls()).toBeGreaterThan(1));
    expect(dialog).not.toHaveTextContent("English");
  });

  it("sau khi chọn, đơn và tình trạng giữ hàng được tải lại (invalidate orderKeys.all)", async () => {
    const { coverageBefore } = await choose(
      apiCoverage([
        [8, 8],
        [4, 4],
      ]),
    );
    await waitFor(() => expect(coverageCalls().length).toBeGreaterThan(coverageBefore));
  });

  it("§E5: chọn kho khác trong khi kho gợi ý đang có hàng → hỏi xác nhận; đồng ý mới gửi đúng id kho đó", async () => {
    const { put } = await choose(
      apiCoverage([
        [3, 8],
        [2, 4],
      ]),
      /Kho Hà Nội/,
    );
    const confirm = await screen.findByRole("dialog", { name: CONFIRM_TITLE });
    expect(confirm).toHaveTextContent(
      "Kho gợi ý Kho TP.HCM có sẵn 12 thùng cho đơn này. Chọn Kho Hà Nội thì không dùng số thùng đó.",
    );
    expect(put).not.toHaveBeenCalled();
    await userEvent
      .setup()
      .click(within(confirm).getByRole("button", { name: "Vẫn chọn kho này" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(CHOOSE_PATH, { warehouseId: WH_HN }, KEY));
  });

  it("§E5: 'Quay lại' ở hộp xác nhận → không gửi, vẫn ở hộp chọn kho", async () => {
    const { put, dialog } = await choose(
      apiCoverage([
        [0, 8],
        [0, 4],
      ]),
      /Kho Hà Nội/,
    );
    const confirm = await screen.findByRole("dialog", { name: CONFIRM_TITLE });
    await userEvent.setup().click(within(confirm).getByRole("button", { name: "Quay lại" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: CONFIRM_TITLE })).not.toBeInTheDocument(),
    );
    expect(put).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("radio", { name: /Kho Hà Nội/ })).toBeChecked();
  });

  it("§E5: kho gợi ý không có hàng nào → chọn kho khác không cần hỏi", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator, {
      warehouses: apiOptions(null, [
        apiOption({ holdsEveryLine: false, availableCartons: 0 }),
        apiOption({ warehouseId: WH_HN, warehouseCode: "HN01", warehouseName: "Kho Hà Nội" }),
      ]),
    });
    const { user, dialog } = await openDialog();
    const put = vi.spyOn(api, "put").mockResolvedValue({
      data: apiCoverage([
        [8, 8],
        [4, 4],
      ]),
    });
    await user.click(within(dialog).getByRole("radio", { name: /Kho Hà Nội/ }));
    await user.click(within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(CHOOSE_PATH, { warehouseId: WH_HN }, KEY));
    expect(screen.queryByRole("dialog", { name: CONFIRM_TITLE })).not.toBeInTheDocument();
  });

  it("409 ORDER_SHIPPING_WAREHOUSE_LOCKED (đã giữ hàng / đã gửi Đơn sản xuất) → đóng hộp thoại, toast tiếng Việt, tải lại đơn", async () => {
    const toastError = vi.spyOn(toast, "error");
    await choose(new ApiError(409, "ORDER_SHIPPING_WAREHOUSE_LOCKED", "English message"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(toastError).toHaveBeenCalledWith(
      "Không chọn được kho xuất",
      expect.stringMatching(/Không đổi được kho xuất nữa/),
    );
    expect(toastError.mock.calls[0]?.[1]).not.toContain("English message");
  });

  it("409 ORDER_SHIPPING_WAREHOUSE_NOT_ALLOWED (đơn đã đổi bước) → đóng hộp thoại và báo", async () => {
    const toastError = vi.spyOn(toast, "error");
    await choose(new ApiError(409, "ORDER_SHIPPING_WAREHOUSE_NOT_ALLOWED", "x"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(toastError).toHaveBeenCalledWith(
      "Không chọn được kho xuất",
      expect.stringMatching(/hợp đồng đã ký/),
    );
  });

  it("404 WAREHOUSE_NOT_FOUND → giữ hộp thoại và lựa chọn, báo ngay trong hộp thoại", async () => {
    const { dialog } = await choose(
      new ApiError(404, "WAREHOUSE_NOT_FOUND", "No active warehouse"),
    );
    expect(
      await within(dialog).findByText("Không tìm thấy kho đã chọn. Chọn lại kho."),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).toBeChecked();
  });

  it("lỗi mạng → giữ hộp thoại, câu tiếng Việt chung", async () => {
    const { dialog } = await choose(new ApiError(0, "NETWORK_ERROR", "Network Error"));
    expect(await within(dialog).findByText(/Không kết nối được máy chủ/)).toBeInTheDocument();
  });

  it("bấm gửi hai lần liên tiếp chỉ gửi MỘT request (chặn gửi lặp)", async () => {
    await renderOrder(SHIPPING_PERMISSION_SETS.coordinator);
    const { user, dialog } = await openDialog();
    const put = vi.spyOn(api, "put").mockImplementation(() => new Promise(() => undefined));
    await user.click(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ }));
    const submit = within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" });
    await user.dblClick(submit);
    expect(put).toHaveBeenCalledTimes(1);
  });
});

describe("danh sách kho — trạng thái tải", () => {
  it("không tải được danh sách kho → báo tiếng Việt trong hộp thoại, nút gửi vẫn khoá", async () => {
    mockOrderApiGet(SHIPPING_PERMISSION_SETS.coordinator, {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      [COVERAGE_PATH]: () => NOT_HELD,
      [OPTIONS_PATH]: () => {
        throw new ApiError(500, "INTERNAL_ERROR", "boom");
      },
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Chọn kho xuất" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Không tải được danh sách kho.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Chọn kho và giữ hàng" })).toBeDisabled();
  });
});
