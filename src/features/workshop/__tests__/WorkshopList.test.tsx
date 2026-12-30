/** Màn "Xưởng in" (ADR-0023): xem theo quyền, thêm, sửa, ngừng dùng, dùng lại; lọc tại chỗ vì BE trả cả danh sách. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WORKSHOP_ERROR_MESSAGES, WORKSHOP_LABELS as L, WORKSHOP_PERMISSIONS } from "@/constants";
import { apiError } from "@/test/api-screen";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { clickRowAction, pickOption } from "@/test/ui-actions";

import { WorkshopList } from "../components/WorkshopList";

import type { PermissionCode } from "@/lib/auth";

const P = WORKSHOP_PERMISSIONS;
const COORDINATOR: PermissionCode[] = [
  P.read,
  P.create,
  P.update,
  "product-print-methods:READ",
  "warehouse-capacity:READ",
];
const SALES_MANAGER: PermissionCode[] = [P.read];

const workshop = {
  id: "w-1",
  warehouseId: "wh-1",
  warehouseCode: "HAN",
  warehouseName: "Kho Hà Nội",
  code: "HAN-X1",
  name: "Xưởng Cầu Giấy",
  managerName: "Tổ trưởng",
  managerPhone: "0900 000 001",
  standardLeadDays: 14,
  status: "ACTIVE",
  version: 4,
  printMethods: [
    {
      id: "m-screen",
      code: "SCREEN",
      name: "In lụa",
      status: "ACTIVE",
      minOrderQuantity: 2000,
      effectiveMinOrderQuantity: 2000,
      effectiveLeadTimeDays: 5,
    },
    { id: "m-old", code: "OLD", name: "In cũ", status: "INACTIVE" },
  ],
};
const second = {
  ...workshop,
  id: "w-2",
  warehouseId: "wh-2",
  warehouseCode: "HCM",
  warehouseName: "Kho Hồ Chí Minh",
  code: "HCM-X1",
  name: "Xưởng Thủ Đức",
  managerName: undefined,
  managerPhone: undefined,
  status: "INACTIVE",
  printMethods: [],
};
const CHOICES = [
  { id: "m-screen", code: "SCREEN", name: "In lụa", minOrderQuantity: 1000, leadTimeDays: 5 },
  { id: "m-flexo", code: "FLEXO", name: "In flexo", minOrderQuantity: 5000, leadTimeDays: 7 },
];
const progress = {
  workshopId: "w-1",
  openProductionOrders: 3,
  cartons: 1500,
  awaitingReceiptCartons: 230,
  receivedCartons: 70,
  remainingCartons: 1200,
};
const get = {
  "/workshops": () => [workshop, second],
  "/workshops/progress": () => [progress],
  "/print-methods": () => CHOICES,
  "/warehouse-capacity": () => [
    { warehouseId: "wh-1", warehouseCode: "HAN", warehouseName: "Kho Hà Nội" },
  ],
};
/** Năm ô số của một dòng, theo thứ tự cột. */
const FIGURES = ["openOrders", "cartons", "awaiting", "done", "remaining"] as const;
const figuresOf = (row: HTMLElement) => {
  const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
  const cells = within(row).getAllByRole("cell");
  return FIGURES.map((key) => cells[headers.indexOf(L.column[key])]?.textContent);
};
const codes = () => screen.getAllByText(/^(HAN|HCM)-X\d$/).map((cell) => cell.textContent);
const rowOf = async (code: string) => (await screen.findByText(code)).closest("tr") as HTMLElement;

afterEach(() => vi.restoreAllMocks());

describe("WorkshopList", () => {
  it("chỉ có quyền xem (Quản lý kinh doanh): thấy bảng, nút tạo mới khoá, dòng không có thao tác", async () => {
    mockProductionApi(SALES_MANAGER, { get });
    renderProductionScreen(<WorkshopList />);
    const row = await rowOf("HAN-X1");
    expect(within(row).getByText("Xưởng Cầu Giấy")).toBeInTheDocument();
    expect(within(row).getByText("In lụa, In cũ (đã tắt)")).toBeInTheDocument();
    // Không khai cách in nào = không in được gì, phải nói rõ
    expect(within(await rowOf("HCM-X1")).getByText(L.noMethods)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.createAria })).toBeDisabled();
    expect(screen.queryByRole("button", { name: L.rowActions("HAN-X1") })).toBeNull();
  });

  it("không có workshops:READ: không gọi danh sách", async () => {
    const api = mockProductionApi(["production-orders:READ"], { get });
    renderProductionScreen(<WorkshopList />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(await screen.findByRole("alert")).toHaveTextContent("Không có quyền truy cập");
    expect(api.get.mock.calls.some(([url]) => url === "/workshops")).toBe(false);
  });

  it("thêm: chọn kho từ bảng sức chứa, khai cách in, gửi đúng body của BE", async () => {
    const user = userEvent.setup();
    const api = mockProductionApi(COORDINATOR, {
      get,
      post: { "/workshops": () => ({ ...workshop, id: "w-9" }) },
    });
    renderProductionScreen(<WorkshopList />);
    await rowOf("HAN-X1");
    await user.click(screen.getByRole("button", { name: L.createAria }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: L.form.submitCreate });
    expect(submit).toBeDisabled();
    await pickOption(
      user,
      within(dialog).getByRole("combobox", { name: /^Kho/ }),
      "HAN · Kho Hà Nội",
    );
    await user.type(within(dialog).getByLabelText(/^Mã/), "han-x2");
    await user.type(within(dialog).getByLabelText(/^Tên/), "Xưởng 2");
    await pickOption(
      user,
      within(dialog).getByRole("combobox", { name: L.methods.add }),
      "In flexo",
    );
    await user.type(within(dialog).getByLabelText(L.methods.minOrderQuantity), "8000");
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0]?.[1]).toEqual({
      warehouseId: "wh-1",
      code: "HAN-X2",
      name: "Xưởng 2",
      managerName: undefined,
      managerPhone: undefined,
      standardLeadDays: 14,
      printMethods: [{ id: "m-flexo", minOrderQuantity: 8000, leadTimeDays: null }],
    });
  });

  it("409 trùng tên: hiện ở ô Tên, hộp thoại còn mở", async () => {
    const user = userEvent.setup();
    mockProductionApi(COORDINATOR, {
      get,
      put: {
        "/workshops/w-1": () => {
          throw apiError(409, "WORKSHOP_NAME_TAKEN");
        },
      },
    });
    renderProductionScreen(<WorkshopList />);
    await clickRowAction(user, L.edit, await rowOf("HAN-X1"));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.form.submitEdit }));
    const name = within(dialog).getByLabelText(/^Tên/);
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(
      within(dialog).getAllByText(WORKSHOP_ERROR_MESSAGES.WORKSHOP_NAME_TAKEN ?? "").length,
    ).toBeGreaterThan(0);
  });

  it("sửa: gửi version đã đọc, không gửi kho và mã; cách in đã tắt có nhãn", async () => {
    const user = userEvent.setup();
    const api = mockProductionApi(COORDINATOR, {
      get,
      put: { "/workshops/w-1": () => ({ ...workshop, version: 5 }) },
    });
    renderProductionScreen(<WorkshopList />);
    await clickRowAction(user, L.edit, await rowOf("HAN-X1"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(/^Kho/)).toBeDisabled();
    expect(within(dialog).getByLabelText(/^Mã/)).toBeDisabled();
    expect(within(dialog).getByText(L.methods.inactive)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.methods.remove("In cũ") }));
    await user.click(within(dialog).getByRole("button", { name: L.form.submitEdit }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const body = api.put.mock.calls[0]?.[1];
    expect(body).toMatchObject({
      version: 4,
      name: "Xưởng Cầu Giấy",
      printMethods: [{ id: "m-screen", minOrderQuantity: 2000, leadTimeDays: null }],
    });
    expect(body).not.toHaveProperty("code");
    expect(body).not.toHaveProperty("warehouseId");
  });

  it("người khác vừa sửa xưởng: không lưu đè, hộp thoại đóng; mở lại thấy bản mới và gửi version mới", async () => {
    const user = userEvent.setup();
    let current = workshop;
    const api = mockProductionApi(COORDINATOR, {
      get: { ...get, "/workshops": () => [current, second] },
      put: {
        "/workshops/w-1": () => {
          if (current !== workshop) return { ...current, version: 6 };
          current = { ...workshop, name: "Xưởng Cầu Giấy 2", version: 5 };
          throw apiError(409, "OPTIMISTIC_LOCK");
        },
      },
    });
    renderProductionScreen(<WorkshopList />);
    await clickRowAction(user, L.edit, await rowOf("HAN-X1"));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: L.form.submitEdit }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Xưởng Cầu Giấy 2")).toBeInTheDocument();

    await clickRowAction(user, L.edit, await rowOf("HAN-X1"));
    const again = await screen.findByRole("dialog");
    expect(within(again).getByLabelText(/^Tên/)).toHaveValue("Xưởng Cầu Giấy 2");
    await user.click(within(again).getByRole("button", { name: L.form.submitEdit }));
    await waitFor(() =>
      expect(api.put).toHaveBeenLastCalledWith(
        "/workshops/w-1",
        expect.objectContaining({ version: 5, name: "Xưởng Cầu Giấy 2" }),
      ),
    );
  });

  it("ngừng dùng: hiện việc xưởng đang có rồi gửi version; xưởng đã ngừng thì có Dùng lại", async () => {
    const user = userEvent.setup();
    const api = mockProductionApi(COORDINATOR, {
      get: {
        ...get,
        "/workshops/w-1": () => ({
          ...workshop,
          version: 6,
          usage: { draftProductionOrders: 1, openProductionOrders: 3, plateSets: 12 },
        }),
        "/workshops/w-2": () => second,
      },
      post: {
        "/workshops/w-1/deactivation": () => ({ ...workshop, status: "INACTIVE" }),
        "/workshops/w-2/activation": () => ({ ...second, status: "ACTIVE" }),
      },
    });
    renderProductionScreen(<WorkshopList />);
    await clickRowAction(user, L.deactivate, await rowOf("HAN-X1"));
    const dialog = await screen.findByRole("dialog", {
      name: L.status.deactivateTitle("Xưởng Cầu Giấy"),
    });
    expect(await within(dialog).findByText("12")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.deactivate }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/workshops/w-1/deactivation", { version: 6 }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await clickRowAction(user, L.activate, await rowOf("HCM-X1"));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: L.activate }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/workshops/w-2/activation", { version: 4 }),
    );
  });

  it("lọc theo kho trên header và tìm theo tên, không gọi lại BE", async () => {
    const user = userEvent.setup();
    const api = mockProductionApi(COORDINATOR, { get });
    renderProductionScreen(<WorkshopList />);
    await rowOf("HAN-X1");
    await user.click(screen.getByRole("button", { name: `Lọc ${L.column.warehouse}` }));
    await user.click(await screen.findByRole("option", { name: "HCM · Kho Hồ Chí Minh" }));
    await waitFor(() => expect(screen.queryByText("HAN-X1")).toBeNull());
    expect(screen.getByText("HCM-X1")).toBeInTheDocument();
    expect(api.get.mock.calls.filter(([url]) => url === "/workshops")).toHaveLength(1);
  });
});

describe("WorkshopList — số thùng đang làm (issue #535)", () => {
  it("cộng Đã xong; xưởng không có đơn hiện 0; có chú thích phạm vi", async () => {
    mockProductionApi(SALES_MANAGER, { get });
    renderProductionScreen(<WorkshopList />);
    const row = await rowOf("HAN-X1");
    await waitFor(() => expect(figuresOf(row)).toEqual(["3", "1.500", "230", "300", "1.200"]));
    expect(figuresOf(await rowOf("HCM-X1"))).toEqual(["0", "0", "0", "0", "0"]);
    expect(screen.getByText(L.progressNote)).toBeInTheDocument();
  });

  it("số đơn mở danh sách đơn sản xuất của xưởng, chỉ khi xem được đơn sản xuất và có đơn", async () => {
    mockProductionApi([...SALES_MANAGER, "production-orders:VIEW_PAGE", "production-orders:READ"], {
      get,
    });
    const view = renderProductionScreen(<WorkshopList />);
    const name = L.openOrdersOf("3", workshop.name);
    expect(await screen.findByRole("link", { name })).toHaveAttribute(
      "href",
      "/admin/production-orders?workshopId=w-1",
    );
    expect(screen.getAllByRole("link")).toHaveLength(1);
    view.unmount();

    vi.restoreAllMocks();
    mockProductionApi(SALES_MANAGER, { get });
    renderProductionScreen(<WorkshopList />);
    await waitFor(async () => expect(figuresOf(await rowOf("HAN-X1"))[0]).toBe("3"));
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("API số thùng lỗi: bảng vẫn dùng được, số hiện — và có Tải lại", async () => {
    const user = userEvent.setup();
    let broken = true;
    mockProductionApi(COORDINATOR, {
      get: {
        ...get,
        "/workshops/progress": () => {
          if (broken) throw apiError(500, "INTERNAL_ERROR");
          return [progress];
        },
      },
    });
    renderProductionScreen(<WorkshopList />);
    const row = await rowOf("HAN-X1");
    expect(await screen.findByText(L.progressFailed)).toBeInTheDocument();
    expect(figuresOf(row)).toEqual(["—", "—", "—", "—", "—"]);
    expect(figuresOf(await rowOf("HCM-X1"))).toEqual(["—", "—", "—", "—", "—"]);
    expect(within(row).getByRole("button", { name: L.rowActions("HAN-X1") })).toBeEnabled();

    broken = false;
    await user.click(screen.getByRole("button", { name: "Tải lại" }));
    await waitFor(() => expect(figuresOf(row)[4]).toBe("1.200"));
    expect(screen.queryByText(L.progressFailed)).toBeNull();
  });

  it("Quản lý kho: xưởng của kho khác hiện —, không phải 0 (BE chỉ trả số của kho được gán)", async () => {
    mockProductionApi(
      [P.read],
      { get },
      { dataScope: "WAREHOUSE", warehouses: [{ id: "wh-1", prefix: "HAN" }] },
    );
    renderProductionScreen(<WorkshopList />);
    await waitFor(async () => expect(figuresOf(await rowOf("HAN-X1"))[0]).toBe("3"));
    expect(figuresOf(await rowOf("HCM-X1"))).toEqual(["—", "—", "—", "—", "—"]);
  });

  it("sắp xếp theo Còn phải làm, bỏ bằng chip; lọc kho giữ đúng số của kho, không gọi lại BE", async () => {
    const user = userEvent.setup();
    const api = mockProductionApi(COORDINATOR, { get });
    renderProductionScreen(<WorkshopList />);
    await waitFor(async () => expect(figuresOf(await rowOf("HAN-X1"))[0]).toBe("3"));
    expect(codes()).toEqual(["HAN-X1", "HCM-X1"]);
    const header = screen.getByRole("button", { name: L.column.remaining });
    await user.click(header);
    await waitFor(() => expect(codes()).toEqual(["HCM-X1", "HAN-X1"]));
    await user.click(header);
    await waitFor(() => expect(codes()).toEqual(["HAN-X1", "HCM-X1"]));
    await user.click(screen.getByRole("button", { name: `Xoá ${L.summarySort}` }));
    await waitFor(() => expect(screen.queryByText(L.sortedByRemaining.desc)).toBeNull());

    await user.click(screen.getByRole("button", { name: `Lọc ${L.column.warehouse}` }));
    await user.click(await screen.findByRole("option", { name: "HAN · Kho Hà Nội" }));
    await waitFor(() => expect(codes()).toEqual(["HAN-X1"]));
    expect(figuresOf(await rowOf("HAN-X1"))[4]).toBe("1.200");
    expect(api.get.mock.calls.filter(([url]) => url === "/workshops/progress")).toHaveLength(1);
  });
});
