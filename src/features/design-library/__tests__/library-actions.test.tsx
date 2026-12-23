/** Menu "⋯" của mẫu: sửa, thay file, tải file gốc, hiện / ẩn, xoá — và lỗi khi người khác vừa sửa. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, bePage } from "@/test/api-screen";

import { DRAWING, GROUP_COFFEE, item, svgFile } from "./fixtures";
import { lastParams, openLibrary } from "./open-library.test-support";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("@/components/shared/Toast", async (original) => ({
  ...(await original<object>()),
  toast,
}));

const BASE = `/design-library-items/${item().id}`;
const stale = () => apiError(409, "OPTIMISTIC_LOCK", undefined, "stale");

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
});

async function openMenu(options: Parameters<typeof openLibrary>[0] = {}) {
  const user = userEvent.setup();
  const api = openLibrary(options);
  await user.click(await screen.findByRole("button", { name: "Thao tác — Hạt cà phê" }));
  const choose = (name: string) => user.click(screen.getByRole("button", { name }));
  return { user, api, choose };
}

describe("Thao tác trên mẫu", () => {
  it("menu đúng thứ tự, Xoá ở cuối; mẫu đang ẩn thì là Hiện", async () => {
    await openMenu({ items: [item({ status: "INACTIVE" })] });
    const menu = screen.getByRole("button", { name: "Tải file gốc" }).parentElement;
    if (!menu) throw new Error("không thấy menu");
    expect(
      within(menu)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Sửa", "Thay file SVG", "Tải file gốc", "Hiện", "Xoá"]);
  });

  it("thiếu quyền: thao tác vẫn hiện nhưng khoá, kèm lý do; vẫn tải được file gốc", async () => {
    await openMenu({
      role: "SALES_STAFF",
      extra: ["design-library:VIEW_PAGE", "design-library:READ"],
    });
    expect(screen.getByRole("button", { name: /^Sửa/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Xoá/ })).toBeDisabled();
    expect(screen.getAllByText("Bạn không có quyền sửa mẫu")).toHaveLength(3);
    expect(screen.getByText("Bạn không có quyền xoá mẫu")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tải file gốc" })).toBeEnabled();
  });

  it("sửa: gửi tên, nhóm, thứ tự kèm version", async () => {
    const { user, api, choose } = await openMenu({ routes: { put: { [BASE]: () => item() } } });
    await choose("Sửa");
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText(/Tên mẫu/);
    expect(name).toHaveValue("Hạt cà phê");
    await user.clear(name);
    await user.type(name, "Hạt rang");
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.put).toHaveBeenCalledWith(BASE, {
      name: "Hạt rang",
      groupId: GROUP_COFFEE,
      sortOrder: 10,
      version: 3,
    });
  });

  it("409: báo và tải lại; giữ chữ đang gõ, lần lưu sau dùng version mới", async () => {
    let version = 3;
    const answers = [
      () => {
        version = 4;
        throw stale();
      },
      () => item({ version: 5 }),
    ];
    const { user, api, choose } = await openMenu({
      page: () => bePage([item({ version, sortOrder: version * 10 })]),
      routes: { put: { [BASE]: () => answers.shift()?.() } },
    });
    await choose("Sửa");
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Tên mẫu/), " rang");
    const save = within(dialog).getByRole("button", { name: "Lưu" });
    await user.click(save);
    expect(
      await within(dialog).findByText("Mẫu vừa được người khác sửa, đã tải lại."),
    ).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByLabelText(/Thứ tự hiện/)).toHaveValue("40"));
    await user.click(save);
    await waitFor(() =>
      expect(api.put).toHaveBeenLastCalledWith(BASE, {
        name: "Hạt cà phê rang",
        groupId: GROUP_COFFEE,
        sortOrder: 40,
        version: 4,
      }),
    );
  });

  it("thay file: hình cũ và mới cạnh nhau, nói rõ thiết kế khách không đổi", async () => {
    const { user, api, choose } = await openMenu({
      routes: {
        post: {
          "/design-library-items/readings": () => ({
            problems: [],
            drawing: { ...DRAWING, height: 500 },
          }),
        },
        put: { [`${BASE}/drawing`]: () => item() },
      },
    });
    await choose("Thay file SVG");
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/Thiết kế khách đã làm giữ nguyên hình cũ/),
    ).toBeInTheDocument();
    const submit = within(dialog).getByRole("button", { name: "Thay file" });
    expect(submit).toBeDisabled();
    await user.upload(within(dialog).getByLabelText(/File SVG/), svgFile("moi.svg"));
    expect(await within(dialog).findByRole("img", { name: "File mới" })).toHaveAttribute(
      "viewBox",
      "0 0 3000 1500",
    );
    expect(within(dialog).getByRole("img", { name: "Đang dùng" })).toBeInTheDocument();
    await user.click(submit);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const body = api.put.mock.calls[0]?.[1] as FormData;
    expect(body.get("version")).toBe("3");
    expect((body.get("file") as File).name).toBe("moi.svg");
  });

  it("ẩn và hiện gọi đúng đường dẫn; lỗi thì báo và tải lại", async () => {
    const { api, choose } = await openMenu({
      routes: {
        post: {
          [`${BASE}/deactivation`]: () => {
            throw stale();
          },
        },
      },
    });
    const listCalls = () => api.get.mock.calls.filter(([u]) => u === "/design-library-items");
    const before = listCalls().length;
    await choose("Ẩn");
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Mẫu vừa được người khác sửa, đã tải lại."),
    );
    expect(api.post).toHaveBeenCalledWith(`${BASE}/deactivation`, { version: 3 });
    expect(listCalls().length).toBeGreaterThan(before);
  });

  it("hiện mẫu đang ẩn", async () => {
    const { api, choose } = await openMenu({
      items: [item({ status: "INACTIVE" })],
      routes: { post: { [`${BASE}/activation`]: () => item() } },
    });
    await choose("Hiện");
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Khách đã thấy mẫu Hạt cà phê trong studio"),
    );
    expect(api.post).toHaveBeenCalledWith(`${BASE}/activation`, { version: 3 });
  });

  it("xoá dòng cuối của trang cuối: hỏi lại có tên mẫu, xoá xong lùi một trang", async () => {
    const { user, api, choose } = await openMenu({
      search: "?page=2",
      page: (params) => bePage([item()], (params as { page: number }).page),
      routes: { delete: { [BASE]: () => null } },
    });
    await choose("Xoá");
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.getByRole("dialog"));
    expect(within(dialog).getByText("Xoá mẫu Hạt cà phê?")).toBeInTheDocument();
    expect(api.delete).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Xoá" }));
    await waitFor(() => expect(lastParams(api)).toMatchObject({ page: 0 }));
    expect(api.delete).toHaveBeenCalledWith(BASE, { params: { version: 3 } });
  });

  it("tải file gốc mở link của BE", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { choose } = await openMenu({
      routes: {
        get: {
          [`${BASE}/source-url`]: () => ({
            url: "https://files.example/a.svg",
            expiresAt: "2026-12-23T00:00:00Z",
          }),
        },
      },
    });
    await choose("Tải file gốc");
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        "https://files.example/a.svg",
        "_blank",
        "noopener,noreferrer",
      ),
    );
  });
});
