import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS, VEHICLE_TYPE_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { clickRowAction, openRowMenu } from "@/test/ui-actions";

import { VT_20DC_ID, apiCustomTruck, apiVehicleType } from "../__fixtures__/vehicle-type";
import {
  VEHICLE_TYPE_ACTORS as ACTORS,
  bePage,
  mockVehicleTypeApi,
  renderVehicleTypeScreen,
} from "../__fixtures__/render";
import { VehicleTypeList } from "./VehicleTypeList";

import type { TestActor } from "../__fixtures__/render";
import type { VehicleType } from "../types";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const L = UI_LABELS.vehicleType;
const PATH = "/fulfillment/vehicle-types";
const ROWS = [apiVehicleType(), apiCustomTruck()];

/** Bản dòng 20DC mà BE trả cho GET chi tiết — đổi giữa chừng để mô phỏng người khác sửa. */
const latest: { current: VehicleType } = { current: apiVehicleType() };

/** Dòng của loại xe `code` trong bảng (để mở đúng menu "⋯" của dòng đó). */
async function rowOf(code: string) {
  return (await screen.findByText(code)).closest("tr") as HTMLElement;
}

/** Bấm thao tác `action` trong menu "⋯" của dòng `code`. */
async function rowAction(action: string, code = "20DC") {
  await clickRowAction(userEvent.setup(), action, await rowOf(code));
}

function renderList(actor: TestActor, search = "", rows: VehicleType[] = ROWS) {
  latest.current = rows.find((row) => row.vehicleTypeId === VT_20DC_ID) ?? apiVehicleType();
  const spies = mockVehicleTypeApi(actor, {
    get: {
      [PATH]: () => bePage(rows),
      [`${PATH}/${VT_20DC_ID}`]: () => latest.current,
    },
    put: {
      [`${PATH}/${VT_20DC_ID}`]: (_params, body) => ({
        ...apiVehicleType(),
        ...(body as object),
        version: 1,
      }),
    },
  });
  renderVehicleTypeScreen(<VehicleTypeList />, search);
  return spies;
}

describe("VehicleTypeList — hiển thị danh sách", () => {
  it("hiện mã, tên, loại, kích thước mm có dấu chấm (đơn vị ở tiêu đề), tải trọng, số xe, trạng thái; không nhãn Mặc định; ẩn Cửa / Khe góc", async () => {
    renderList(ACTORS.viewOnly);
    expect(await screen.findByText("20DC")).toBeInTheDocument();
    const row = screen.getByText("20DC").closest("tr");
    expect(row).not.toBeNull();
    const inRow = within(row as HTMLElement);
    // Không còn huy hiệu "Mặc định" trên từng dòng
    expect(inRow.queryByText("Mặc định")).not.toBeInTheDocument();
    expect(inRow.getByText("Container 20' Dry (20DC)")).toBeInTheDocument();
    expect(inRow.getByText("Container")).toBeInTheDocument();
    // mm, dấu chấm hàng nghìn, không ghi đơn vị trong ô — "(mm)" nằm ở tiêu đề cột
    expect(inRow.getByText("5.898 × 2.352 × 2.393")).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Kích thước trong (D × R × C, mm)" }),
    ).toBeInTheDocument();
    expect(inRow.getByText("28.200 kg")).toBeInTheDocument();
    expect(inRow.getByText("Đang dùng")).toBeInTheDocument();
    // Mặc định ẩn "Cửa" và "Khe góc" để cột Trạng thái không bị đẩy ra ngoài màn
    expect(screen.queryByRole("columnheader", { name: L.column.door })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: L.column.gusset })).not.toBeInTheDocument();
    expect(inRow.queryByText("2.340 × 2.280")).not.toBeInTheDocument();
    const custom = within(screen.getByText("TRUCK-3T").closest("tr") as HTMLElement);
    expect(custom.getByText("Xe tải")).toBeInTheDocument();
  });

  it("'Ẩn hiện cột': bật lại Cửa và Khe góc — mm có dấu chấm, tiêu đề ghi (mm); Mã và Thao tác không tắt được", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseManager);
    await screen.findByText("20DC");
    await user.click(screen.getByRole("button", { name: UI_LABELS.listToolbar.columns }));
    const options = await screen.findAllByRole("option");
    const labels = options.map((option) => option.textContent);
    expect(labels).toContain(L.column.door);
    expect(labels).toContain(L.column.gusset);
    // Cột thao tác không có trong danh sách (không ẩn được)
    expect(labels).not.toContain(L.column.actions);
    const code = options.find((option) => option.textContent === L.column.code);
    expect(code).toHaveAttribute("aria-disabled", "true");
    for (const label of [L.column.door, L.column.gusset]) {
      const option = options.find((o) => o.textContent === label);
      if (!option) throw new Error(`Không có cột ${label}`);
      await user.click(option);
    }
    const row = within(screen.getByText("20DC").closest("tr") as HTMLElement);
    expect(row.getByText("2.340 × 2.280")).toBeInTheDocument();
    expect(row.getByText("150")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Cửa (R × C, mm)" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Khe góc (mm)" })).toBeInTheDocument();
    // Loại xe không có cửa: "—"
    const custom = within(screen.getByText("TRUCK-3T").closest("tr") as HTMLElement);
    expect(custom.getByText(L.noDoor)).toBeInTheDocument();
  });

  it("62: sắp theo loại xe (bán tải, xe tải, container) rồi tải trọng — kể cả khi BE trả lộn thứ tự", async () => {
    const rows = [
      apiVehicleType({
        vehicleTypeId: "c-big",
        code: "40HC",
        name: "Container 40'",
        maxPayloadKg: 26500,
      }),
      apiCustomTruck({
        vehicleTypeId: "t-5",
        code: "TRUCK-5T",
        name: "Xe tải 5 tấn",
        maxPayloadKg: 5000,
      }),
      apiVehicleType({ vehicleTypeId: "c-small", code: "20DC", maxPayloadKg: 28200 }),
      apiCustomTruck({
        vehicleTypeId: "t-2",
        code: "TRUCK-2T5",
        name: "Xe tải 2,5 tấn",
        maxPayloadKg: 2500,
      }),
      apiCustomTruck({
        vehicleTypeId: "p-1",
        code: "PICKUP",
        name: "Xe bán tải",
        kind: "PICKUP",
        maxPayloadKg: 800,
      }),
    ];
    renderList(ACTORS.viewOnly, "", rows);
    await screen.findByText("PICKUP");
    const codes = screen
      .getAllByRole("row")
      .slice(1)
      .map((tr) => within(tr).getAllByRole("cell")[0]?.textContent);
    expect(codes).toEqual(["PICKUP", "TRUCK-2T5", "TRUCK-5T", "40HC", "20DC"]);
  });

  it("danh mục tải MỘT lần (size tối đa) rồi phân trang ở FE: ?page=2 cắt đúng, tham số BE chỉ còn search / status", async () => {
    const rows = Array.from({ length: 20 }, (_, index) =>
      apiCustomTruck({
        vehicleTypeId: `t-${index}`,
        code: `TRUCK-${String(index).padStart(2, "0")}`,
        name: `Xe tải ${index}`,
        maxPayloadKg: 1000 + index,
      }),
    );
    const { get } = renderList(ACTORS.viewOnly, "?status=INACTIVE&q=20&page=2", rows);
    // Trang 2 (15 dòng / trang): 5 dòng cuối theo tải trọng
    expect(await screen.findByText("TRUCK-19")).toBeInTheDocument();
    expect(screen.queryByText("TRUCK-14")).not.toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(1 + 5);
    const params = get.mock.calls.find(([url]) => url === PATH)?.[1]?.params;
    expect(params).toMatchObject({ status: "INACTIVE", search: "20", page: 0, size: 200 });
  });

  it("chưa có loại xe và lọc không ra kết quả là hai thông điệp khác nhau", async () => {
    renderList(ACTORS.viewOnly, "", []);
    expect(await screen.findByText(L.empty.noDataTitle)).toBeInTheDocument();
  });

  it("lọc không ra kết quả: có nút bỏ bộ lọc", async () => {
    renderList(ACTORS.viewOnly, "?q=zzz", []);
    expect(await screen.findByText(UI_LABELS.emptyList.noResultsTitle)).toBeInTheDocument();
    expect(screen.getByText(L.empty.noResultsDescription)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: UI_LABELS.emptyList.clearFilters }),
    ).toBeInTheDocument();
    // Thanh công cụ giữ từ khoá trên URL và cho đặt lại
    expect(screen.getByLabelText(L.searchPlaceholder)).toHaveValue("zzz");
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeEnabled();
  });

  it("lỗi tải: hiện câu lỗi và nút thử lại", async () => {
    mockVehicleTypeApi(ACTORS.viewOnly, {
      get: {
        [PATH]: () => {
          throw new ApiError(0, "NETWORK_ERROR", "offline");
        },
      },
    });
    renderVehicleTypeScreen(<VehicleTypeList />);
    expect(await screen.findByText(L.loadFailedTitle)).toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.loadError.networkDescription)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: UI_LABELS.common.retry })).toBeInTheDocument();
  });
});

describe("VehicleTypeList — cổng quyền theo mã", () => {
  it("quản lý kho (UPDATE): có nút Tạo mới, Sửa và Ngừng dùng", async () => {
    renderList(ACTORS.warehouseManager);
    await screen.findByText("20DC");
    // "Tạo mới" nằm trên thanh breadcrumb (HeaderCreateButton), không còn nút "Thêm loại xe" trong toolbar
    expect(screen.getByRole("button", { name: L.createAria })).toBeEnabled();
    expect(screen.queryByRole("button", { name: L.create })).not.toBeInTheDocument();
    const menu = within(await openRowMenu(userEvent.setup(), await rowOf("20DC")));
    expect(menu.getByRole("button", { name: L.edit })).toBeEnabled();
    expect(menu.getByRole("button", { name: L.deactivate })).toBeEnabled();
  });

  it("cột thao tác chỉ có khi có quyền cập nhật: chỉ xem thì ẩn hẳn, không để cột trống", async () => {
    renderList(ACTORS.warehouseManager);
    await screen.findByText("20DC");
    const withActions = screen.getAllByRole("columnheader").length;
    cleanup();
    renderList(ACTORS.viewOnly);
    await screen.findByText("20DC");
    expect(screen.getAllByRole("columnheader")).toHaveLength(withActions - 1);
  });

  it("chỉ xem (READ): thấy bảng, nút Tạo mới khoá, không có Sửa / Ngừng dùng, bấm dòng không mở form", async () => {
    renderList(ACTORS.viewOnly);
    await userEvent.click(await screen.findByText("Container 20' Dry (20DC)"));
    // Thiếu quyền cập nhật: nút "Tạo mới" khoá (kèm lý do ở tooltip), không mở form
    expect(screen.getByRole("button", { name: L.createAria })).toBeDisabled();
    // Không có quyền cập nhật: dòng không có menu "⋯" (không Sửa / Ngừng dùng)
    expect(screen.queryByRole("button", { name: /^Thao tác/ })).not.toBeInTheDocument();
    // Trong BẢNG: nút chọn nhanh trạng thái "Ngừng dùng" của thanh công cụ không phải thao tác của dòng
    const table = within(screen.getByRole("table"));
    expect(table.queryByRole("button", { name: L.edit })).not.toBeInTheDocument();
    expect(table.queryByRole("button", { name: L.deactivate })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("có VIEW_PAGE nhưng thiếu READ: báo không có quyền xem dữ liệu và không gọi danh sách", async () => {
    const { get } = renderList(ACTORS.noRead);
    expect(await screen.findByText(L.noReadTitle)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });

  it("không có VIEW_PAGE: chặn trang", async () => {
    const { get } = renderList(ACTORS.noAccess);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });
});

describe("VehicleTypeList — ngừng dùng / dùng lại", () => {
  it("xác nhận ngừng dùng: PUT đủ trường của dòng, status INACTIVE, version đã đọc", async () => {
    const { put } = renderList(ACTORS.warehouseManager);
    await rowAction(L.deactivate);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(new RegExp(L.confirm.deactivateTitle))).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: L.deactivate }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put).toHaveBeenCalledWith(
      `${PATH}/${VT_20DC_ID}`,
      expect.objectContaining({
        code: "20DC",
        name: "Container 20' Dry (20DC)",
        kind: "CONTAINER",
        innerLengthMm: 5898,
        maxPayloadKg: 28200,
        availableCount: 10,
        gussetMm: 150,
        // PUT thay thế toàn bộ: cửa của dòng được gửi lại nguyên
        doorWidthMm: 2340,
        doorHeightMm: 2280,
        status: "INACTIVE",
        version: 0,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("dòng không có cửa: PUT gửi doorWidthMm / doorHeightMm là null, không bỏ trường", async () => {
    const { put } = renderList(ACTORS.warehouseManager, "", [
      apiVehicleType({ doorWidthMm: null, doorHeightMm: null }),
    ]);
    await rowAction(L.deactivate);
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: L.deactivate }),
    );
    await waitFor(() => expect(put).toHaveBeenCalled());
    const sent = put.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(sent).toHaveProperty("doorWidthMm", null);
    expect(sent).toHaveProperty("doorHeightMm", null);
  });

  it("dòng đang ngừng dùng có nút Dùng lại (status ACTIVE)", async () => {
    const { put } = renderList(ACTORS.warehouseManager, "", [
      apiVehicleType({ status: "INACTIVE" }),
    ]);
    await rowAction(L.activate);
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: L.activate }),
    );
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0]?.[1]).toMatchObject({ status: "ACTIVE" });
  });

  it("OPTIMISTIC_LOCK: bấm xác nhận lần nữa gửi version mới đã tải lại, không lặp 409", async () => {
    const { put } = renderList(ACTORS.warehouseManager);
    await rowAction(L.deactivate);
    const dialog = await screen.findByRole("dialog");
    // Người khác sửa 20DC trước: BE đã ở version 1
    latest.current = apiVehicleType({ version: 1, availableCount: 7 });
    put.mockRejectedValueOnce(new ApiError(409, "OPTIMISTIC_LOCK", "changed"));
    await userEvent.click(within(dialog).getByRole("button", { name: L.deactivate }));
    expect(
      await screen.findByText(VEHICLE_TYPE_ERROR_MESSAGES.OPTIMISTIC_LOCK),
    ).toBeInTheDocument();
    // Chi tiết được tải lại → lần gửi sau dùng version 1
    await waitFor(async () => {
      await userEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", { name: L.deactivate }),
      );
      expect(put).toHaveBeenCalledTimes(2);
    });
    expect(put.mock.calls[1]?.[1]).toMatchObject({
      version: 1,
      availableCount: 7,
      status: "INACTIVE",
    });
  });

  it("OPTIMISTIC_LOCK: báo trong dialog bằng tiếng Việt, dialog giữ nguyên", async () => {
    const { put } = renderList(ACTORS.warehouseManager);
    put.mockRejectedValueOnce(new ApiError(409, "OPTIMISTIC_LOCK", "changed"));
    await rowAction(L.deactivate);
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: L.deactivate }),
    );
    expect(
      await screen.findByText(VEHICLE_TYPE_ERROR_MESSAGES.OPTIMISTIC_LOCK),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
