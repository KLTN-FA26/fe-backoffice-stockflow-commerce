import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, PRINT_METHOD_PERMISSIONS, WORKSHOP_PERMISSIONS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { WORKSHOP_CHOICE_LABELS } from "@/constants/labels-workshop";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";
import { pickOption } from "@/test/ui-actions";

import { PlateSetDetail } from "../components/detail/PlateSetDetail";
import { PlateSetList } from "../components/PlateSetList";
import {
  plateSet,
  PRICE_KEEPER,
  READ_ONLY,
  READ_WRITE,
  SET_ID,
  WORKSHOP_A,
  WORKSHOP_B,
} from "./fixtures";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const A = PLATE_SET_LABELS.action;
const DETAIL = `/plate-sets/${SET_ID}`;
const SETTING = { expiryNoticeDays: 30, version: 2 };

afterEach(() => vi.restoreAllMocks());

const paramsOf = (call: unknown[] | undefined) =>
  (call?.[1] as { params: Record<string, unknown> } | undefined)?.params ?? {};

describe("Danh sách bộ khuôn", () => {
  it("lọc từ URL gửi đúng tham số BE; dòng hiện mã hàng, trạng thái Hết hạn, tiền khuôn", async () => {
    const { get } = mockApi(
      "SALES_MANAGER",
      {
        get: {
          "/plate-sets": () => bePage([plateSet({ expired: true, feeState: "OWED" })]),
          "/plate-settings": () => SETTING,
        },
      },
      { extra: READ_ONLY },
    );
    renderScreen(<PlateSetList />, "SALES_MANAGER", "?status=EXPIRED&sku=12OZ&expiring=30");
    expect(await screen.findByRole("link", { name: "LY-GIAY-12OZ-NEX" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.plateSets.detail(SET_ID),
    );
    expect(screen.getAllByText("Hết hạn").length).toBeGreaterThan(0);
    expect(screen.getByText("Chưa thu")).toBeInTheDocument();
    await waitFor(() => {
      const params = paramsOf(get.mock.calls.find(([url]) => url === "/plate-sets"));
      expect(params).toMatchObject({
        status: "EXPIRED",
        sku: "12OZ",
        expiringWithinDays: 30,
        page: 0,
      });
    });
  });

  it("không có quyền mở trang (Sale) → không gọi danh sách", async () => {
    const { get } = mockApi("SALES_STAFF", { get: {} });
    renderScreen(<PlateSetList />, "SALES_STAFF");
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => url === "/identity/me/permissions")).toBe(true),
    );
    await waitFor(() => expect(get.mock.calls.some(([url]) => url === "/plate-sets")).toBe(false));
  });

  it("danh sách rỗng → câu chưa có bộ khuôn; lỗi tải → nút thử lại", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { "/plate-sets": () => bePage([]), "/plate-settings": () => SETTING } },
      { extra: READ_ONLY },
    );
    const view = renderScreen(<PlateSetList />, "ACCOUNTANT");
    expect(await screen.findByText(PLATE_SET_LABELS.emptyTitle)).toBeInTheDocument();
    view.unmount();
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/plate-sets": () => {
            throw apiError(500, "INTERNAL_ERROR");
          },
          "/plate-settings": () => SETTING,
        },
      },
      { extra: READ_ONLY },
    );
    renderScreen(<PlateSetList />, "ACCOUNTANT");
    expect(await screen.findByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
  });
});

function detail(role: TestRole, extra: typeof READ_ONLY, set = plateSet(), post = {}) {
  const spies = mockApi(
    role,
    { get: { [DETAIL]: () => set, "/workshops": () => [] }, post },
    { extra },
  );
  renderScreen(<PlateSetDetail id={SET_ID} />, role);
  return spies;
}

describe("Chi tiết bộ khuôn — thao tác theo vai trò và trạng thái", () => {
  it.each([
    ["SALES_MANAGER", READ_ONLY],
    ["ACCOUNTANT", READ_ONLY],
  ] as const)("%s chỉ xem: không nút thao tác", async (role, extra) => {
    detail(role, extra);
    expect(await screen.findByText("Xưởng Bình Dương · Kho Hồ Chí Minh")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.extend })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.retire })).not.toBeInTheDocument();
  });

  it("Điều phối: đang dùng → Gia hạn là nút chính; chuyển / ngưng trong menu; không làm lại", async () => {
    const user = userEvent.setup();
    detail("PRODUCTION_COORDINATOR", READ_WRITE);
    expect(await screen.findByRole("button", { name: A.extend })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: PLATE_SET_LABELS.detail.actionsMenu }));
    expect(await screen.findByRole("button", { name: A.transfer })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: A.retire })).toHaveClass("text-danger");
    expect(screen.queryByRole("button", { name: A.remake })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.cost })).not.toBeInTheDocument();
  });

  it("Sale Manager: chỉ sửa được chi phí; Điều phối không thấy việc đó", async () => {
    const user = userEvent.setup();
    const { put } = mockApi(
      "SALES_MANAGER",
      {
        get: {
          [DETAIL]: () => plateSet({ status: "NOT_MADE", cost: undefined, unitPrice: undefined }),
          "/workshops": () => [],
        },
        put: { [`${DETAIL}/cost`]: () => plateSet({ status: "NOT_MADE", cost: 900_000 }) },
      },
      { extra: PRICE_KEEPER },
    );
    const view = renderScreen(<PlateSetDetail id={SET_ID} />, "SALES_MANAGER");
    expect((await screen.findAllByText("Chưa có giá")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: A.retire })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: PLATE_SET_LABELS.detail.actionsMenu }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: A.cost }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: /Chi phí/ }), "900000");
    await user.type(within(dialog).getByLabelText(/Lý do/), "Khuôn khổ lớn");
    await user.click(within(dialog).getByRole("button", { name: PLATE_SET_LABELS.dialog.save }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(`${DETAIL}/cost`, {
        version: 3,
        cost: 900_000,
        reason: "Khuôn khổ lớn",
      }),
    );
    view.unmount();

    // Ngừng dùng không bao giờ là nút chính, kể cả khi là việc duy nhất: mở "⋯" mới thấy
    detail("PRODUCTION_COORDINATOR", READ_WRITE, plateSet({ status: "NOT_MADE" }));
    const menu = await screen.findByRole("button", { name: PLATE_SET_LABELS.detail.actionsMenu });
    expect(screen.queryByRole("button", { name: A.retire })).not.toBeInTheDocument();
    await user.click(menu);
    expect(await screen.findByRole("button", { name: A.retire })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.cost })).not.toBeInTheDocument();
  });

  it("hiện chi phí và giá một bản", async () => {
    detail("ACCOUNTANT", READ_ONLY);
    expect(await screen.findByText("2.000.000 ₫")).toBeInTheDocument();
    expect(screen.getByText("500.000 ₫")).toBeInTheDocument();
  });

  it("Làm lại: thấy tiền từ bảng giá, không có ô nhập tiền, gửi không kèm tiền", async () => {
    const user = userEvent.setup();
    const { post } = detail(
      "PRODUCTION_COORDINATOR",
      READ_WRITE,
      plateSet({
        status: "RETIRED",
        retired: { kind: "WORN", at: "2026-12-01T00:00:00Z" },
        remakePrice: { plateCount: 4, unitPrice: 500_000, amount: 2_000_000 },
      }),
      { [`${DETAIL}/remake`]: () => plateSet() },
    );
    await user.click(await screen.findByRole("button", { name: A.remake }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("4 bản × 500.000 ₫ = 2.000.000 ₫")).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox", { name: /chi phí/i })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: A.remake }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).toMatchObject({ version: 3, cause: "REMAKE_WORN" });
    expect(post.mock.calls[0]?.[1]).not.toHaveProperty("cost");
  });

  it("Làm đủ bộ: chưa có giá vẫn quyết được, gửi không kèm tiền", async () => {
    const user = userEvent.setup();
    const { post } = detail(
      "PRODUCTION_COORDINATOR",
      READ_WRITE,
      plateSet({
        cause: "PARTIAL",
        plateCount: 1,
        base: {
          setId: "base",
          cause: "NEW_DESIGN",
          status: "RETIRED",
          expired: false,
          retiredKind: "WORN",
          missing: true,
          fullSetCauses: ["REMAKE_WORN"],
        },
        remakePrice: { plateCount: 4, unitPrice: null, amount: null },
      }),
      { [`${DETAIL}/full-set`]: () => plateSet() },
    );
    await user.click(
      await screen.findByRole("button", { name: PLATE_SET_LABELS.detail.actionsMenu }),
    );
    await user.click(await screen.findByRole("button", { name: A.fullSet }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("4 bản · Chưa có giá")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: A.fullSet }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).not.toHaveProperty("cost");
  });

  it("Điều phối: bộ đã thay (REPLACED) → không thao tác", async () => {
    detail(
      "PRODUCTION_COORDINATOR",
      READ_WRITE,
      plateSet({ status: "RETIRED", retired: { kind: "REPLACED", at: "2026-12-01T00:00:00Z" } }),
    );
    expect(await screen.findByText("Đã thay bộ mới")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.extend })).not.toBeInTheDocument();
  });

  it("Gia hạn gửi version đã đọc; 409 OPTIMISTIC_LOCK hiện câu trong hộp thoại", async () => {
    const user = userEvent.setup();
    const extend = vi.fn(() => {
      throw apiError(409, "OPTIMISTIC_LOCK");
    });
    const { post } = detail("PRODUCTION_COORDINATOR", READ_WRITE, plateSet(), {
      [`${DETAIL}/extension`]: extend,
    });
    await user.click(await screen.findByRole("button", { name: A.extend }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/In thêm/), "5000");
    await user.type(within(dialog).getByLabelText(/Lý do/), "Khuôn còn tốt");
    await user.click(within(dialog).getByRole("button", { name: PLATE_SET_LABELS.dialog.save }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${DETAIL}/extension`, {
        version: 3,
        until: undefined,
        units: 5000,
        note: "Khuôn còn tốt",
      }),
    );
    expect(await within(dialog).findByText(/người khác thay đổi/)).toBeInTheDocument();
  });

  it("không tìm thấy → trang báo không có bộ khuôn", async () => {
    mockApi(
      "PRODUCTION_COORDINATOR",
      {
        get: {
          [DETAIL]: () => {
            throw apiError(404, "PLATE_SET_NOT_FOUND");
          },
        },
      },
      { extra: READ_WRITE },
    );
    renderScreen(<PlateSetDetail id={SET_ID} />, "PRODUCTION_COORDINATOR");
    expect(await screen.findByText(PLATE_SET_LABELS.notFoundTitle)).toBeInTheDocument();
  });
});

describe("Phương pháp in: tên tiếng Việt, không mã", () => {
  const METHODS = () => [
    { code: "FLEXO", name: "In flexo" },
    { code: "SCREEN", name: "In lụa" },
  ];

  it("danh sách và chi tiết đọc tên từ /print-methods (BE PlateSetView chỉ có mã)", async () => {
    mockApi(
      "SALES_MANAGER",
      {
        get: {
          "/plate-sets": () => bePage([plateSet()]),
          "/plate-settings": () => SETTING,
          "/print-methods": METHODS,
        },
      },
      { extra: [...READ_ONLY, PRINT_METHOD_PERMISSIONS.read] },
    );
    const view = renderScreen(<PlateSetList />, "SALES_MANAGER");
    expect(await screen.findByText("In flexo")).toBeInTheDocument();
    expect(screen.queryByText("FLEXO")).toBeNull();
    view.unmount();

    mockApi(
      "SALES_MANAGER",
      {
        get: {
          [DETAIL]: () => plateSet(),
          "/workshops": () => [],
          "/print-methods": METHODS,
        },
      },
      { extra: [...READ_ONLY, PRINT_METHOD_PERMISSIONS.read] },
    );
    renderScreen(<PlateSetDetail id={SET_ID} />, "SALES_MANAGER");
    expect((await screen.findAllByText("In flexo")).length).toBeGreaterThan(0);
    expect(screen.queryByText("FLEXO")).toBeNull();
  });
});

const workshopRef = (id: string, name: string, warehouseCode: string, status = "ACTIVE") => ({
  id,
  code: `${warehouseCode}-${name}`,
  name,
  warehouseId: `wh-${warehouseCode}`,
  warehouseCode,
  status,
});

describe("Chuyển khuôn sang xưởng khác", () => {
  const TRANSFER = `${DETAIL}/transfer`;
  const WORKSHOPS = [
    workshopRef(WORKSHOP_A, "Xưởng Bình Dương", "HCM"),
    workshopRef(WORKSHOP_B, "Xưởng Cầu Giấy", "HAN"),
    workshopRef("w-old", "Xưởng Cũ", "HAN", "INACTIVE"),
  ];
  const openTransfer = async (
    post: Record<string, () => unknown>,
    workshops: () => unknown = () => WORKSHOPS,
  ) => {
    const user = userEvent.setup();
    const spies = mockApi(
      "PRODUCTION_COORDINATOR",
      {
        get: {
          [DETAIL]: () => plateSet(),
          "/workshops": workshops,
        },
        post,
      },
      { extra: [...READ_WRITE, WORKSHOP_PERMISSIONS.read] },
    );
    renderScreen(<PlateSetDetail id={SET_ID} />, "PRODUCTION_COORDINATOR");
    await user.click(
      await screen.findByRole("button", { name: PLATE_SET_LABELS.detail.actionsMenu }),
    );
    await user.click(await screen.findByRole("button", { name: A.transfer }));
    const dialog = await screen.findByRole("dialog", {
      name: PLATE_SET_LABELS.dialog.transferTitle,
    });
    return { user, dialog, ...spies };
  };

  it("chọn trong các xưởng đang dùng của mọi kho, trừ xưởng đang giữ; gửi workshopId", async () => {
    const { user, dialog, post } = await openTransfer({
      [TRANSFER]: () => plateSet({ holderWorkshopId: WORKSHOP_B, version: 4 }),
    });
    const submit = within(dialog).getByRole("button", { name: A.transfer });
    expect(submit).toBeDisabled();
    await user.click(within(dialog).getByRole("combobox"));
    expect(await screen.findByRole("option", { name: "Xưởng Cầu Giấy · HAN" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Bình Dương/ })).toBeNull();
    expect(screen.queryByRole("option", { name: /Xưởng Cũ/ })).toBeNull();
    await user.click(screen.getByRole("option", { name: "Xưởng Cầu Giấy · HAN" }));
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(TRANSFER, {
        version: 3,
        workshopId: WORKSHOP_B,
        note: undefined,
      }),
    );
  });

  it("danh sách xưởng tải lỗi: nói rõ thay cho ô chọn trống, tải lại thì chọn được", async () => {
    let fail = true;
    const { user, dialog } = await openTransfer({}, () => {
      if (fail) throw apiError(503, "BACKEND_UNAVAILABLE");
      return WORKSHOPS;
    });
    const retry = await within(dialog).findByRole("button", { name: WORKSHOP_CHOICE_LABELS.retry });
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    fail = false;
    await user.click(retry);
    expect(await within(dialog).findByRole("combobox")).toBeInTheDocument();
  });

  it("409 WORKSHOP_INACTIVE: câu tiếng Việt trong hộp thoại, còn mở để chọn lại", async () => {
    const { user, dialog } = await openTransfer({
      [TRANSFER]: () => {
        throw apiError(409, "WORKSHOP_INACTIVE");
      },
    });
    await pickOption(user, within(dialog).getByRole("combobox"), "Xưởng Cầu Giấy · HAN");
    await user.click(within(dialog).getByRole("button", { name: A.transfer }));
    expect(await within(dialog).findByText(/Xưởng đã ngừng dùng/)).toBeInTheDocument();
  });
});
