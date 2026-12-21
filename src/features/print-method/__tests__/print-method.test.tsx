/**
 * Cấu hình in: cách in (FE-02 §B1, §6; FE-01 luật 13, 19) — danh sách, form tạo / sửa, bật / tắt, quyền theo vai.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { PrintMethodEditor, PrintMethodList } from "..";
import { printMethodActions, PRINT_METHOD_TRANSITIONS } from "../lifecycle";
import { printMethodCreateFormSchema, printMethodDtoSchema } from "../schemas";
import { formValuesOf, orderSummary, toPrintMethodBody, usageText } from "../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const SCREEN_ID = "07c171b7-d081-1cf7-6d2b-1d245df2d923";
const SCREEN = {
  id: SCREEN_ID,
  code: "SCREEN",
  name: "In lụa",
  status: "ACTIVE",
  version: 3,
  inkMode: "SPOT",
  maxColours: 3,
  whiteInk: true,
  whiteCounts: true,
  whiteUnderbase: true,
  toneMode: "SOLID",
  minLineMm: 0.35,
  minTextPt: 8,
  specialInks: false,
  overLimitPolicy: "BLOCK",
  taperedCupArtwork: "FLAT_DEVELOPED",
  sortOrder: 10,
  minOrderQuantity: 1000,
  leadTimeDays: 5,
  cells: [],
  usage: { variants: 1, designs: 8, pendingReviews: 0 },
};
const FLEXO = {
  ...SCREEN,
  id: "0f000000-0000-7000-8000-000000000004",
  code: "FLEXO",
  name: "In flexo",
  status: "INACTIVE",
  inkMode: "PROCESS_SPOT",
  maxColours: 6,
};
const method = () => printMethodDtoSchema.parse(SCREEN);
const NO_IMPACT = {
  templatesLosing: 0,
  templatesChanging: 0,
  templatesGaining: 0,
  variantsLosing: 0,
  variantsChanging: 0,
  variantsGaining: 0,
  pendingReviews: 0,
};

describe("selectors", () => {
  it("orderSummary: 'Từ 1.000 cái · 5 ngày', bỏ phần chưa khai", () => {
    expect(orderSummary({ minOrderQuantity: 1000, leadTimeDays: 5 })).toBe("Từ 1.000 cái · 5 ngày");
    expect(orderSummary({ minOrderQuantity: null, leadTimeDays: 7 })).toBe("7 ngày");
    expect(orderSummary({ minOrderQuantity: null, leadTimeDays: null })).toBe("Chưa khai");
  });

  it("usageText: số chưa đếm được hiện 'không rõ', không hiện 0", () => {
    expect(usageText({ variants: 1, designs: 8, pendingReviews: 0, producers: null })).toBe(
      "1 quy cách · 8 bản thiết kế · 0 bản chờ duyệt · không rõ đơn vị sản xuất",
    );
  });

  it("toPrintMethodBody khi sửa: gửi version, không gửi code / cells; xoá số = gửi 0 (FE-01 luật 13)", () => {
    const form = {
      ...formValuesOf(method()),
      minOrderQuantity: "",
      leadTimeDays: "",
      note: "Bỏ tối thiểu",
    };
    const body = toPrintMethodBody(printMethodCreateFormSchema.parse(form), { version: 3 });
    expect(body).toMatchObject({
      version: 3,
      minOrderQuantity: 0,
      leadTimeDays: 0,
      note: "Bỏ tối thiểu",
    });
    expect(body).not.toHaveProperty("code");
    expect(body).not.toHaveProperty("cells");
  });

  it("toPrintMethodBody khi tạo: gửi code; số trống không gửi", () => {
    const form = { ...formValuesOf(null), code: "PAD", name: "In tampon", maxColours: "2" };
    const body = toPrintMethodBody(printMethodCreateFormSchema.parse(form), null);
    expect(body).toMatchObject({
      code: "PAD",
      name: "In tampon",
      maxColours: 2,
      overLimitPolicy: "BLOCK",
    });
    expect(body).not.toHaveProperty("minOrderQuantity");
    expect(body).not.toHaveProperty("version");
  });
});

describe("schema form", () => {
  const base = { ...formValuesOf(null), code: "PAD", name: "In tampon", maxColours: "2" };
  it.each([
    ["mã chữ thường", { code: "pad" }, "code"],
    ["tối đa màu 13", { maxColours: "13" }, "maxColours"],
    ["nét 3 chữ số thập phân", { minLineMm: "0.355" }, "minLineMm"],
    ["thời gian làm 366 ngày", { leadTimeDays: "366" }, "leadTimeDays"],
  ])("%s → lỗi đúng ô", (_, patch, path) => {
    const result = printMethodCreateFormSchema.safeParse({ ...base, ...patch });
    expect(result.success ? [] : result.error.issues.map((i) => i.path.join("."))).toEqual([path]);
  });
});

describe("lifecycle — 3 vai (FE-02 §6)", () => {
  const withPerms =
    (...codes: string[]) =>
    (code: PermissionCode) =>
      codes.includes(code);
  const full = withPerms(
    "product-print-methods:READ",
    "product-print-methods:CREATE",
    "product-print-methods:UPDATE",
  );

  it("Quản lý KD / Điều phối: tạo, sửa, tắt cách in đang dùng", () => {
    expect(printMethodActions(full, "ACTIVE")).toEqual({
      read: true,
      create: true,
      edit: true,
      toggle: "deactivate",
    });
    expect(printMethodActions(full, "INACTIVE").toggle).toBe("activate");
  });

  it("Sale: chỉ xem", () => {
    expect(printMethodActions(withPerms("product-print-methods:READ"), "ACTIVE")).toEqual({
      read: true,
      create: false,
      edit: false,
      toggle: null,
    });
  });

  it("không xoá được, chỉ bật ↔ tắt (FE-01 luật 19)", () => {
    expect(PRINT_METHOD_TRANSITIONS).toEqual({ ACTIVE: ["INACTIVE"], INACTIVE: ["ACTIVE"] });
  });
});

describe("Danh sách cách in", () => {
  it("hiện mã, tên, 'Từ 1.000 cái · 5 ngày', trạng thái; lọc ?status=INACTIVE ở FE", async () => {
    mockApi("SALES_MANAGER", { get: { "/print-methods": () => [SCREEN, FLEXO] } });
    renderScreen(<PrintMethodList />, "SALES_MANAGER", "?status=INACTIVE");
    expect(await screen.findByRole("link", { name: "FLEXO" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SCREEN" })).not.toBeInTheDocument();
  });

  it("Sale không tạo được: nút Tạo mới bị khoá", async () => {
    mockApi("SALES_STAFF", { get: { "/print-methods": () => [SCREEN] } });
    renderScreen(<PrintMethodList />, "SALES_STAFF");
    expect(await screen.findByText("Từ 1.000 cái · 5 ngày")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo mới cách in" })).toBeDisabled();
  });

  it("tắt cách in: gửi /deactivation {version, note}", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: { "/print-methods": () => [SCREEN] },
      post: {
        [`/print-methods/${SCREEN_ID}/deactivation`]: () => ({ ...SCREEN, status: "INACTIVE" }),
      },
    });
    renderScreen(<PrintMethodList />, "PRODUCTION_COORDINATOR");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thao tác — SCREEN" }));
    await user.click(await screen.findByRole("button", { name: "Tắt cách in" }));
    const dialog = await screen.findByRole("dialog", { name: "Tắt cách in?" });
    await user.type(within(dialog).getByLabelText(/Lý do/), "Nhà in ngừng nhận");
    await user.click(within(dialog).getByRole("button", { name: "Tắt cách in" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`/print-methods/${SCREEN_ID}/deactivation`, {
        version: 3,
        note: "Nhà in ngừng nhận",
      }),
    );
  });
});

describe("Form cách in", () => {
  /** Bước đang đứng trên stepper. */
  const currentStep = () =>
    within(screen.getByRole("navigation", { name: "Các bước tạo cách in" }))
      .getAllByRole("button")
      .find((button) => button.getAttribute("aria-current") === "step");

  /** Điền wizard tạo tới bước cuối ("Ma trận & tạo"). */
  async function fillWizard(
    user: ReturnType<typeof userEvent.setup>,
    values: { code: string; name: string; maxColours: string; minOrderQuantity?: string },
  ) {
    const next = () => user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await user.type(await screen.findByLabelText(/^Mã cách in/), values.code);
    await user.type(screen.getByLabelText(/^Tên cách in/), values.name);
    await next();
    await user.type(await screen.findByLabelText(/^Tối đa màu/), values.maxColours);
    await next();
    await next();
    if (values.minOrderQuantity)
      await user.type(
        await screen.findByLabelText("Số lượng tối thiểu (cái)"),
        values.minOrderQuantity,
      );
    await next();
  }

  it("tạo theo wizard: đi đủ 5 bước, chỉ bước cuối gửi body đúng PrintMethodRequest rồi sang trang chi tiết", async () => {
    const api = mockApi("SALES_MANAGER", {
      post: {
        "/print-methods": () => ({ ...SCREEN, id: "new-id", code: "PAD", name: "In tampon" }),
      },
    });
    renderScreen(<PrintMethodEditor />, "SALES_MANAGER");
    const user = userEvent.setup();
    await fillWizard(user, {
      code: "PAD",
      name: "In tampon",
      maxColours: "2",
      minOrderQuantity: "500",
    });
    expect(api.post).not.toHaveBeenCalled();
    expect(currentStep()).toHaveTextContent("Ma trận & tạo");
    await user.click(screen.getByRole("button", { name: "Tạo cách in" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/print-methods",
        expect.objectContaining({
          code: "PAD",
          name: "In tampon",
          maxColours: 2,
          minOrderQuantity: 500,
        }),
      ),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/print-methods/new-id"));
  });

  it("dạng file ly côn: ô đã chọn chỉ hiện tên ngắn, danh sách nói thêm cách in của từng kiểu", async () => {
    mockApi("SALES_MANAGER", {});
    renderScreen(<PrintMethodEditor />, "SALES_MANAGER");
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/^Mã cách in/), "PAD");
    await user.type(screen.getByLabelText(/^Tên cách in/), "In tampon");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    const field = await screen.findByLabelText("Dạng file ly côn");
    expect(field).toHaveTextContent(/^Hình quạt$/);
    await user.click(field);
    const rect = await screen.findByRole("option", { name: /Chữ nhật/ });
    expect(rect).toHaveTextContent("In lên ly thành phẩm · in lụa, offset khô");
    expect(screen.getByRole("option", { name: /Hình quạt/ })).toHaveTextContent(
      "In tờ phẳng rồi cuốn thành ly · offset, flexo",
    );
    await user.click(rect);
    expect(screen.getByLabelText("Dạng file ly côn")).toHaveTextContent(/^Chữ nhật$/);
  });

  it("wizard: thiếu ô bắt buộc → 'Tiếp tục' không qua bước, hiện 'Cần xử lý'; bước sau chưa bấm được", async () => {
    mockApi("SALES_MANAGER");
    renderScreen(<PrintMethodEditor />, "SALES_MANAGER");
    const user = userEvent.setup();
    expect(await screen.findByLabelText(/^Mã cách in/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mực và màu/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(await screen.findByText("Cần xử lý trước khi tiếp tục")).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent("Thông tin chung");
    expect(screen.getByText("Bước 1/5 · Thông tin chung")).toBeInTheDocument();
  });

  it("sửa với version cũ (409 OPTIMISTIC_LOCK) → báo đã đổi, không tự gửi lại", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: { [`/print-methods/${SCREEN_ID}`]: () => SCREEN },
      post: { [`/print-methods/${SCREEN_ID}/impact`]: () => NO_IMPACT },
      put: {
        [`/print-methods/${SCREEN_ID}`]: () => {
          throw apiError(409, "OPTIMISTIC_LOCK");
        },
      },
    });
    renderScreen(<PrintMethodEditor id={SCREEN_ID} />, "PRODUCTION_COORDINATOR");
    const user = userEvent.setup();
    const name = await screen.findByLabelText(/^Tên cách in/);
    await user.clear(name);
    await user.type(name, "In lụa phẳng");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    const confirm = await screen.findByRole("dialog", { name: "Lưu thay đổi cách in?" });
    await user.click(within(confirm).getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText(/Dữ liệu đã đổi ở nơi khác/)).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledTimes(1);
  });

  it("tên trùng (409 PRINT_METHOD_NAME_TAKEN) → về bước Thông tin chung, lỗi tại ô Tên", async () => {
    mockApi("SALES_MANAGER", {
      post: {
        "/print-methods": () => {
          throw apiError(409, "PRINT_METHOD_NAME_TAKEN", undefined, "Tên cách in đã có.");
        },
      },
    });
    renderScreen(<PrintMethodEditor />, "SALES_MANAGER");
    const user = userEvent.setup();
    await fillWizard(user, { code: "SCREEN2", name: "In lụa", maxColours: "3" });
    await user.click(screen.getByRole("button", { name: "Tạo cách in" }));
    expect(await screen.findAllByText("Tên cách in đã có.")).not.toHaveLength(0);
    await waitFor(() => expect(currentStep()).toHaveTextContent("Thông tin chung"));
  });

  it("Sale mở chi tiết: chỉ xem, không có nút Lưu / Tắt", async () => {
    mockApi("SALES_STAFF", { get: { [`/print-methods/${SCREEN_ID}`]: () => SCREEN } });
    renderScreen(<PrintMethodEditor id={SCREEN_ID} />, "SALES_STAFF");
    expect(await screen.findByLabelText(/^Tên cách in/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Lưu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tắt cách in" })).not.toBeInTheDocument();
  });
});
