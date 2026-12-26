/**
 * Trang "Chất liệu in" (chốt 2026-12-20): chất liệu là dữ liệu — mã `stock:<mã>` của file 3D, nền, lưu ý cho khách.
 * Danh sách tải một lần, lọc ở FE; tạo / sửa gửi đúng hợp đồng BE `PrintMaterialRequest`; đổi nền bắt lý do; Sale
 * chỉ xem.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { PrintMaterialsPage } from "..";
import { matchesMaterial } from "../list-filters";
import { PRINT_MATERIALS } from "./print-material-fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  push.mockReset();
});

const KRAFT = PRINT_MATERIALS[1]!;
const NO_FILTER = { q: "", code: "", name: "", status: null, shape: null, tone: null };

function openPage(
  role: "SALES_STAFF" | "SALES_MANAGER",
  routes: Parameters<typeof mockApi>[1] = {},
) {
  const api = mockApi(role, {
    ...routes,
    get: { "/print-materials": () => PRINT_MATERIALS, ...routes.get },
  });
  renderScreen(<PrintMaterialsPage />, role);
  return api;
}

describe("matchesMaterial", () => {
  it("ô tìm khớp mã, tên hoặc lưu ý, bỏ dấu; lọc dùng cho / nền cùng phải khớp", () => {
    const withNote = { ...KRAFT, customerNote: "Màu in sẽ tối hơn" };
    expect(matchesMaterial(withNote, { ...NO_FILTER, q: "toi hon" })).toBe(true);
    expect(matchesMaterial(KRAFT, { ...NO_FILTER, q: "giay kraft" })).toBe(true);
    expect(matchesMaterial(KRAFT, { ...NO_FILTER, tone: "WHITE" })).toBe(false);
    expect(matchesMaterial(KRAFT, { ...NO_FILTER, shape: "CUP", tone: "DARK" })).toBe(true);
    const white = PRINT_MATERIALS.filter((m) => m.code === "kraft-white");
    expect(
      white.filter((m) => matchesMaterial(m, { ...NO_FILTER, shape: "BOX" })).map((m) => m.name),
    ).toEqual(["Bìa kraft trắng"]);
  });
});

describe("Trang Chất liệu in", () => {
  it("hiện mã, tên, dùng cho, nền; tìm thu hẹp dòng không gọi lại API; Sale không tạo được", async () => {
    const user = userEvent.setup();
    const api = openPage("SALES_STAFF");
    expect(await screen.findByText("kraft-brown")).toBeInTheDocument();
    expect(screen.getAllByText("Nền sẫm").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Tạo mới chất liệu in" })).toBeDisabled();

    await user.type(screen.getByPlaceholderText("Tìm theo mã, tên hoặc lưu ý"), "nhua");
    await waitFor(() => expect(screen.queryByText("kraft-brown")).not.toBeInTheDocument());
    expect(screen.getByText("pet-clear")).toBeInTheDocument();
    expect(api.get.mock.calls.filter(([url]) => url === "/print-materials")).toHaveLength(1);
  });

  it("túi và hộp cùng mã kraft-white: hai dòng, mỗi dòng nói dùng cho gì và có nút thao tác riêng", async () => {
    openPage("SALES_MANAGER");
    const box = (await screen.findByText("Bìa kraft trắng")).closest("tr") as HTMLElement;
    expect(within(box).getByText("kraft-white")).toBeInTheDocument();
    expect(within(box).getByText("Hộp")).toBeInTheDocument();
    expect(
      within(box).getByRole("button", { name: "Thao tác — kraft-white · Hộp" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Thao tác — kraft-white · Túi" }),
    ).toBeInTheDocument();
  });

  it("tạo bìa cho hộp: chọn “Dùng cho” Hộp → gửi shape BOX, mã được trùng với giấy của túi", async () => {
    const user = userEvent.setup();
    const api = openPage("SALES_MANAGER", {
      post: { "/print-materials": () => ({ ...KRAFT, id: "m-new", shape: "BOX" }) },
    });
    await user.click(await screen.findByRole("button", { name: "Tạo mới chất liệu in" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Mã chất liệu"), "kraft-brown");
    await user.click(within(dialog).getByLabelText("Dùng cho"));
    await user.click(await screen.findByRole("option", { name: "Hộp" }));
    await user.type(within(dialog).getByLabelText("Tên chất liệu"), "Bìa kraft nâu");
    await user.click(within(dialog).getByRole("button", { name: "Tạo chất liệu" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/print-materials", {
        code: "kraft-brown",
        shape: "BOX",
        name: "Bìa kraft nâu",
        tone: "OTHER",
      }),
    );
  });

  it("tạo chất liệu: gửi code, shape, name, tone; mã sai dạng bị chặn ở form", async () => {
    const user = userEvent.setup();
    const api = openPage("SALES_MANAGER", {
      post: { "/print-materials": () => ({ ...KRAFT, id: "m-new", code: "kraft-black" }) },
    });
    await user.click(await screen.findByRole("button", { name: "Tạo mới chất liệu in" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Mã chất liệu"), "Kraft Black");
    await user.type(within(dialog).getByLabelText("Tên chất liệu"), "Kraft đen");
    await user.click(within(dialog).getByRole("button", { name: "Tạo chất liệu" }));
    expect(await within(dialog).findByText(/Chữ thường, số, dấu gạch nối/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByLabelText("Mã chất liệu"));
    await user.type(within(dialog).getByLabelText("Mã chất liệu"), "kraft-black");
    await user.click(within(dialog).getByRole("button", { name: "Tạo chất liệu" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/print-materials", {
        code: "kraft-black",
        shape: "CUP",
        name: "Kraft đen",
        tone: "OTHER",
      }),
    );
  });

  it("sửa: đổi nền mà không ghi lý do thì không gửi; có lý do thì gửi kèm version và note", async () => {
    const user = userEvent.setup();
    const api = openPage("SALES_MANAGER", {
      put: { [`/print-materials/${KRAFT.id}`]: () => ({ ...KRAFT, tone: "OTHER", version: 1 }) },
    });
    await screen.findByText("kraft-brown");
    await user.click(screen.getByRole("button", { name: "Thao tác — kraft · Ly" }));
    await user.click(await screen.findByRole("button", { name: "Sửa" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByLabelText("Nền"));
    await user.click(await screen.findByRole("option", { name: /Nền khác/ }));
    expect(within(dialog).getByText(/Đổi nền là đổi cách đếm màu/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(await within(dialog).findByText("Đổi nền cần ghi lý do")).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();

    await user.type(
      within(dialog).getByLabelText("Lý do (ghi vào lịch sử)"),
      "Giấy mới sáng màu hơn",
    );
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(
        `/print-materials/${KRAFT.id}`,
        expect.objectContaining({ version: 0, tone: "OTHER", note: "Giấy mới sáng màu hơn" }),
      ),
    );
  });

  it("“Xem lịch sử” mở Lịch sử quy tắc in lọc theo chất liệu", async () => {
    const user = userEvent.setup();
    openPage("SALES_STAFF");
    await screen.findByText("kraft-brown");
    await user.click(screen.getByRole("button", { name: "Thao tác — kraft · Ly" }));
    await user.click(await screen.findByRole("button", { name: "Xem lịch sử" }));
    expect(push).toHaveBeenCalledWith(`/admin/print-history?material=${KRAFT.id}`);
  });
});
