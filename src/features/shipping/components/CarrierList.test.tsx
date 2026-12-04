import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CARRIER_FIELD_ERROR_MESSAGES,
  PAGE_SIZE,
  SHIPMENT_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES,
  SHIPPING_FIELD_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import {
  SHIPPING_ACTORS as ACTORS,
  CARRIERS,
  bePage,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { CarrierList } from "./CarrierList";

import type { TestActor } from "../__fixtures__/render";

const C = UI_LABELS.shipping.waybill.carriers;
const F = C.form;
const E = UI_LABELS.emptyList;
// Nút của khung hộp thoại dùng chung (`FormDialogBody`), chưa có trong constants
const CANCEL = "Huỷ";
const LIST_URL = "/fulfillment/carriers";

/** Hãng của fixture kèm liên hệ và version khác 0 để thấy `version` được gửi lại đúng. */
const LIST = CARRIERS.map((carrier, index) => ({
  ...carrier,
  contactName: `Liên hệ ${carrier.code}`,
  contactPhone: `090${index}`,
  version: 4 + index,
}));
const [GHN, VTP, AHAMOVE] = LIST;

type Handler = (params: unknown, body?: unknown) => unknown;
type User = ReturnType<typeof userEvent.setup>;

function renderList(
  actor: TestActor,
  options: { search?: string; list?: Handler; post?: Handler; put?: Handler } = {},
) {
  const spies = mockShippingApi(actor, {
    get: { [LIST_URL]: options.list ?? (() => bePage(LIST)) },
    post: { [LIST_URL]: options.post ?? (() => GHN) },
    put: {
      [`${LIST_URL}/car-ghn`]: options.put ?? (() => GHN),
      [`${LIST_URL}/car-vtp`]: options.put ?? (() => VTP),
      [`${LIST_URL}/car-ahm`]: options.put ?? (() => AHAMOVE),
    },
  });
  renderShippingScreen(<CarrierList />, options.search);
  return spies;
}

afterEach(() => {
  vi.restoreAllMocks();
});

const listCalls = (get: { mock: { calls: unknown[][] } }) =>
  get.mock.calls.filter(([url]) => url === LIST_URL);
const lastListParams = (get: { mock: { calls: unknown[][] } }) =>
  (listCalls(get).at(-1)?.[1] as { params?: Record<string, unknown> } | undefined)?.params;
/** Thân yêu cầu POST / PUT đã gửi. */
const bodyOf = (spy: { mock: { calls: unknown[][] } }): Record<string, unknown> => {
  const body = spy.mock.calls.at(-1)?.[1];
  if (typeof body !== "object" || body === null) throw new Error("Chưa gửi thân yêu cầu nào");
  return Object.fromEntries(Object.entries(body));
};

const dialogOf = async () => screen.findByRole("dialog");
const field = (dialog: HTMLElement, label: string) =>
  within(dialog).getByLabelText(label, { exact: false });

describe("CarrierList — danh sách", () => {
  it("hiện mã, tên, liên hệ, trạng thái bằng tiếng Việt (không còn cột kiểu kết nối — BE #569); gọi BE trang đầu theo cỡ trang danh mục", async () => {
    const { get } = renderList(ACTORS.warehouseManager);
    await screen.findByText("Giao Hàng Nhanh");
    const table = screen.getByRole("table");
    for (const carrier of LIST) {
      const row = within(table)
        .getAllByRole("row")
        .find((r) => within(r).queryByText(carrier.code));
      if (!row) throw new Error(`Không có dòng ${carrier.code}`);
      expect(within(row).getByText(carrier.name)).toBeInTheDocument();
      expect(
        within(row).getByText(`${carrier.contactName} · ${carrier.contactPhone}`),
      ).toBeInTheDocument();
      expect(within(row).getByText(C.status.ACTIVE)).toBeInTheDocument();
    }
    expect(within(table).queryByRole("columnheader", { name: /kết nối/i })).not.toBeInTheDocument();
    expect(lastListParams(get)).toEqual({
      page: 0,
      size: PAGE_SIZE.md,
      status: undefined,
      search: undefined,
    });
  });

  it("S20-3: số dòng một trang chọn được (?size) và gửi đúng cho BE; giá trị lạ thì về cỡ mặc định", async () => {
    const { get } = renderList(ACTORS.warehouseStaff, { search: `?size=${PAGE_SIZE.lg}` });
    await screen.findByText("Giao Hàng Nhanh");
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ size: PAGE_SIZE.lg }));
  });

  it("S20-3: ?size lạ (không nằm trong danh sách cỡ trang) → cỡ mặc định", async () => {
    const { get } = renderList(ACTORS.warehouseStaff, { search: "?size=7" });
    await screen.findByText("Giao Hàng Nhanh");
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ size: PAGE_SIZE.md }));
  });

  it("bộ lọc trên URL: ?q & ?status gửi đúng search / status cho BE; 'Xoá bộ lọc' gỡ cả hai", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseStaff, { search: "?q=ghn&status=INACTIVE" });
    await screen.findByText("Giao Hàng Nhanh");
    await waitFor(() =>
      expect(lastListParams(get)).toMatchObject({ search: "ghn", status: "INACTIVE", page: 0 }),
    );
    // Trạng thái là hai nút chọn nhanh (như danh sách Loại xe): nút đang lọc được bấm sẵn
    expect(screen.getByRole("button", { name: C.status.INACTIVE, pressed: true })).toBeVisible();
    expect(screen.getByRole("button", { name: C.status.ACTIVE, pressed: false })).toBeVisible();
    expect(screen.queryByRole("combobox", { name: C.statusFilter })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() =>
      expect(lastListParams(get)).toMatchObject({ search: undefined, status: undefined }),
    );
    expect(screen.queryByRole("button", { name: "Đặt lại" })).not.toBeInTheDocument();
  });

  it("gõ vào ô tìm kiếm và chọn trạng thái → gửi search / status mới (về trang đầu)", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseStaff);
    await screen.findByText("Giao Hàng Nhanh");
    await user.type(screen.getByRole("textbox", { name: C.searchPlaceholder }), "vtp");
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ search: "vtp", page: 0 }));
    await user.click(screen.getByRole("button", { name: C.status.ACTIVE }));
    await waitFor(() =>
      expect(lastListParams(get)).toMatchObject({ search: "vtp", status: "ACTIVE" }),
    );
    // Bấm lại nút đang chọn = bỏ lọc trạng thái (BE nhận MỘT trạng thái)
    await user.click(screen.getByRole("button", { name: C.status.ACTIVE }));
    // Kết quả "vtp" không lọc trạng thái đã có trong cache nên không có request mới: kiểm bằng trạng thái nút.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: C.status.ACTIVE, pressed: false })).toBeVisible(),
    );
  });

  it("chưa có hãng nào: quản lý kho được mời thêm hãng", async () => {
    renderList(ACTORS.warehouseManager, { list: () => bePage([]) });
    expect(await screen.findByText(C.empty.noDataTitle)).toBeInTheDocument();
    expect(screen.getByText(C.empty.noDataDescription)).toBeInTheDocument();
    expect(screen.queryByText(C.empty.noDataDescriptionReadOnly)).not.toBeInTheDocument();
  });

  it("chưa có hãng nào và người dùng chỉ đọc: câu gợi ý dành cho người chỉ đọc", async () => {
    renderList(ACTORS.warehouseStaff, { list: () => bePage([]) });
    expect(await screen.findByText(C.empty.noDataTitle)).toBeInTheDocument();
    expect(screen.getByText(C.empty.noDataDescriptionReadOnly)).toBeInTheDocument();
    expect(screen.queryByText(C.empty.noDataDescription)).not.toBeInTheDocument();
  });

  it("lọc không ra kết quả khác với chưa có hãng: nêu 'không tìm thấy' và nút bỏ lọc đưa danh sách về đủ", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseManager, {
      search: "?q=zzz",
      list: (params) => ((params as { search?: string }).search ? bePage([]) : bePage(LIST)),
    });
    expect(await screen.findByText(E.noResultsTitle)).toBeInTheDocument();
    expect(screen.getByText(C.empty.noResultsDescription)).toBeInTheDocument();
    expect(screen.queryByText(C.empty.noDataTitle)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: E.clearFilters }));
    expect(await screen.findByText("Giao Hàng Nhanh")).toBeInTheDocument();
    expect(lastListParams(get)?.search).toBeUndefined();
  });
});

describe("CarrierList — gọn chữ và đồng bộ (WF04 UI audit D2)", () => {
  it("53/54: mã hãng là chữ thường (không xanh như link), trạng thái là chấm màu + nhãn", async () => {
    renderList(ACTORS.warehouseManager);
    await screen.findByText("Giao Hàng Nhanh");
    const row = within(screen.getByText(GHN?.code ?? "").closest("tr") as HTMLElement);
    expect(row.getByText(GHN?.code ?? "").className).not.toContain("text-accent-text");
    const dot = row.getByText(C.status.ACTIVE).querySelector("[aria-hidden]");
    expect(dot).not.toBeNull();
    expect(dot?.className).toContain("bg-dot-positive");
  });

  it("55/56: hộp thêm / sửa không có câu mở, gợi ý mã ngắn; menu ⋯ chỉ ghi 'Sửa'", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseManager);
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    let dialog = await dialogOf();
    expect(
      within(dialog).queryByText(/Hãng ngừng dùng không nhận chuyến mới/),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByText("2–32 ký tự; tự in hoa.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: CANCEL }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(await screen.findByRole("button", { name: "Thao tác — GHN" }));
    const edit = await screen.findByRole("button", { name: "Sửa" });
    expect(screen.queryByRole("button", { name: /Sửa hãng/ })).not.toBeInTheDocument();
    await user.click(edit);
    dialog = await dialogOf();
    expect(
      within(dialog).queryByText(/Hãng ngừng dùng không nhận chuyến mới/),
    ).not.toBeInTheDocument();
  });
});

describe("CarrierList — thêm hãng", () => {
  it("nút gửi khóa tới khi mã + tên hợp lệ; POST đúng thân yêu cầu (mã, tên, liên hệ, trạng thái; không có version, không có connection)", async () => {
    const user = userEvent.setup();
    const { post } = renderList(ACTORS.warehouseManager);
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    const dialog = await dialogOf();
    expect(within(dialog).getByRole("heading", { name: F.createTitle })).toBeInTheDocument();
    const submit = within(dialog).getByRole("button", { name: F.create });
    expect(submit).toBeDisabled();
    await user.type(field(dialog, F.code), "ahm-2");
    expect(submit).toBeDisabled();
    await user.type(field(dialog, F.name), "Hãng mới");
    await user.type(field(dialog, F.contactName), "Lan");
    await user.type(field(dialog, F.contactPhone), "0903");
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[0]).toBe(LIST_URL);
    const body = bodyOf(post);
    expect(body).toMatchObject({
      code: "ahm-2",
      name: "Hãng mới",
      contactName: "Lan",
      contactPhone: "0903",
      status: "ACTIVE",
    });
    expect(body.version).toBeUndefined();
    expect(body).not.toHaveProperty("connection");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("mã hãng sai định dạng báo lỗi ở ô mã và không gửi", async () => {
    const user = userEvent.setup();
    const { post } = renderList(ACTORS.warehouseManager);
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    const dialog = await dialogOf();
    await user.type(field(dialog, F.code), "a");
    await user.type(field(dialog, F.name), "Hãng mới");
    expect(
      await within(dialog).findByText(SHIPPING_FIELD_MESSAGES.carrierCodeInvalid),
    ).toBeVisible();
    expect(within(dialog).getByRole("button", { name: F.create })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("form chỉ có mã, tên, liên hệ, điện thoại, trạng thái: không còn kiểu kết nối, khoá, mã dịch vụ, điểm lấy hàng", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseManager);
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    const dialog = await dialogOf();
    expect(within(dialog).queryByRole("radio", { name: /webhook|API/i })).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText(/khoá|mã dịch vụ|điểm lấy hàng|webhook/i),
    ).not.toBeInTheDocument();
    expect(within(dialog).getAllByRole("radio")).toHaveLength(2);
  });

  it("409 CARRIER_CODE_EXISTS hiện ngay trong hộp thoại (hộp thoại giữ nguyên, nội dung đã nhập còn đó); gõ lại thì lỗi mất", async () => {
    const user = userEvent.setup();
    const { post } = renderList(ACTORS.warehouseManager, {
      post: () => {
        throw new ApiError(409, "CARRIER_CODE_EXISTS", "en");
      },
    });
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    const dialog = await dialogOf();
    await user.type(field(dialog, F.code), "ghn");
    await user.type(field(dialog, F.name), "Trùng mã");
    await user.click(within(dialog).getByRole("button", { name: F.create }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      SHIPPING_ERROR_MESSAGES.CARRIER_CODE_EXISTS,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(field(dialog, F.code)).toHaveValue("ghn");
    await user.type(field(dialog, F.code), "2");
    await waitFor(() =>
      expect(
        within(dialog).queryByText(SHIPPING_ERROR_MESSAGES.CARRIER_CODE_EXISTS),
      ).not.toBeInTheDocument(),
    );
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("lỗi từng ô của BE (400 kèm fieldErrors) hiện dưới đúng ô", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseManager, {
      post: () => {
        throw new ApiError(400, "VALIDATION_FAILED", "en", { name: "Tên hãng quá dài theo BE" });
      },
    });
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    const dialog = await dialogOf();
    await user.type(field(dialog, F.code), "bad-1");
    await user.type(field(dialog, F.name), "Tên");
    await user.click(within(dialog).getByRole("button", { name: F.create }));
    // Câu của BE là tiếng Anh: hiện câu tiếng Việt theo tên ô
    expect(await within(dialog).findByText(CARRIER_FIELD_ERROR_MESSAGES.name)).toBeVisible();
    expect(field(dialog, F.name)).toHaveAttribute("aria-invalid", "true");
  });

  it("'Huỷ' đóng hộp thoại không gửi gì", async () => {
    const user = userEvent.setup();
    const { post } = renderList(ACTORS.warehouseManager);
    await user.click(await screen.findByRole("button", { name: C.createAria }));
    const dialog = await dialogOf();
    await user.type(field(dialog, F.code), "tmp");
    await user.click(within(dialog).getByRole("button", { name: CANCEL }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(post).not.toHaveBeenCalled();
  });
});

describe("CarrierList — sửa hãng", () => {
  const openEdit = async (user: User, code: string) => {
    // Sửa hãng nằm trong menu "⋯" của dòng
    await user.click(await screen.findByRole("button", { name: `Thao tác — ${code}` }));
    await user.click(await screen.findByRole("button", { name: C.edit }));
    return dialogOf();
  };

  it("form điền sẵn; PUT gửi version đã đọc (không có connection); đổi tên + ngừng dùng", async () => {
    const user = userEvent.setup();
    const { put } = renderList(ACTORS.warehouseManager);
    const dialog = await openEdit(user, "GHN");
    expect(within(dialog).getByRole("heading", { name: F.editTitle })).toBeInTheDocument();
    expect(field(dialog, F.code)).toHaveValue("GHN");
    expect(field(dialog, F.name)).toHaveValue("Giao Hàng Nhanh");
    expect(field(dialog, F.contactName)).toHaveValue("Liên hệ GHN");
    await user.clear(field(dialog, F.name));
    await user.type(field(dialog, F.name), "GHN Express");
    // Trạng thái là nút chọn hiện sẵn (S01-6): một lần bấm, không danh sách thả
    expect(within(dialog).getByRole("radio", { name: C.status.ACTIVE })).toBeChecked();
    await user.click(within(dialog).getByRole("radio", { name: C.status.INACTIVE }));
    await user.click(within(dialog).getByRole("button", { name: F.save }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put.mock.calls[0]?.[0]).toBe(`${LIST_URL}/car-ghn`);
    expect(bodyOf(put)).toMatchObject({
      code: "GHN",
      name: "GHN Express",
      status: "INACTIVE",
      version: GHN?.version,
    });
    expect(bodyOf(put)).not.toHaveProperty("connection");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("409 OPTIMISTIC_LOCK (hãng đã đổi ở nơi khác) hiện inline, tải lại danh mục để lần gửi sau dùng version mới", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseManager, {
      put: () => {
        throw new ApiError(409, "OPTIMISTIC_LOCK", "en");
      },
    });
    const dialog = await openEdit(user, "GHN");
    const before = listCalls(get).length;
    await user.type(field(dialog, F.contactName), "!");
    await user.click(within(dialog).getByRole("button", { name: F.save }));
    // Câu riêng cho hãng, không phải câu "Chuyến vừa được cập nhật" của màn chuyến
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(C.form.stale);
    await waitFor(() => expect(listCalls(get).length).toBeGreaterThan(before));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("409 CARRIER_CODE_EXISTS khi đổi mã sang mã của hãng khác hiện inline", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseManager, {
      put: () => {
        throw new ApiError(409, "CARRIER_CODE_EXISTS", "en");
      },
    });
    const dialog = await openEdit(user, "GHN");
    await user.clear(field(dialog, F.code));
    await user.type(field(dialog, F.code), "VTP");
    await user.click(within(dialog).getByRole("button", { name: F.save }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      SHIPPING_ERROR_MESSAGES.CARRIER_CODE_EXISTS,
    );
  });
});

describe("CarrierList — quyền", () => {
  it("quản lý kho (fulfillment-carriers:UPDATE) thấy 'Tạo mới' (thanh breadcrumb) và nút sửa trên từng dòng", async () => {
    renderList(ACTORS.warehouseManager);
    expect(await screen.findByRole("button", { name: C.createAria })).toBeInTheDocument();
    const user = userEvent.setup();
    for (const carrier of LIST) {
      // Mỗi dòng có menu "⋯" với mục sửa hãng đang bật
      await user.click(await screen.findByRole("button", { name: `Thao tác — ${carrier.code}` }));
      expect(await screen.findByRole("button", { name: C.edit })).toBeEnabled();
      await user.keyboard("{Escape}");
    }
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["điều phối đơn", ACTORS.orderCoordinator],
    ["người chỉ xem", ACTORS.viewOnly],
  ])(
    "%s xem được danh sách nhưng 'Tạo mới' bị khoá và không có nút sửa, không gọi POST / PUT",
    async (_name, actor) => {
      const { post, put } = renderList(actor);
      await screen.findByText("Giao Hàng Nhanh");
      expect(screen.getByRole("button", { name: C.createAria })).toBeDisabled();
      expect(
        screen.queryByRole("button", { name: new RegExp(F.editTitle) }),
      ).not.toBeInTheDocument();
      for (const carrier of LIST) {
        // Không có menu "⋯" trên dòng nên không mở được thao tác sửa
        expect(
          screen.queryByRole("button", { name: `Thao tác — ${carrier.code}` }),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: C.edit })).not.toBeInTheDocument();
      }
      expect(
        screen.queryByRole("columnheader", { name: C.column.actions }),
      ).not.toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
      expect(put).not.toHaveBeenCalled();
    },
  );

  it("không có quyền xem trang giao hàng → màn bị chặn, không gọi danh sách hãng", async () => {
    const { get } = renderList(ACTORS.noAccess);
    expect(await screen.findByText(UI_LABELS.loadError.forbiddenTitle)).toBeInTheDocument();
    expect(screen.queryByText("Giao Hàng Nhanh")).not.toBeInTheDocument();
    expect(listCalls(get)).toHaveLength(0);
  });

  it("có quyền xem trang nhưng thiếu fulfillment-shipments:READ → báo không có quyền xem dữ liệu, không có thanh công cụ, không gọi BE", async () => {
    const { get } = renderList({ permissions: [SHIPMENT_PERMISSIONS.viewPage] });
    expect(await screen.findByText(UI_LABELS.loadError.noReadTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: C.createAria })).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(listCalls(get)).toHaveLength(0);
  });
});
