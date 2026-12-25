/** Trang Kho mẫu: tab, cột, bộ lọc gửi đúng tham số BE, hai loại màn rỗng. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage } from "@/test/api-screen";

import { GROUP_COFFEE, item } from "./fixtures";
import { lastParams, openLibrary } from "./open-library.test-support";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("Trang Kho mẫu", () => {
  it("mặc định tab Nền, đủ cột, trạng thái và số màu của dòng", async () => {
    const api = openLibrary();
    const row = (await screen.findByText("Hạt cà phê")).closest("tr");
    expect(lastParams(api)).toMatchObject({ kind: "BACKGROUND", page: 0 });
    expect(screen.getByRole("tab", { name: "Nền" })).toHaveAttribute("aria-selected", "true");
    for (const name of ["Mẫu", "Tên", "Nhóm", "Số màu", "Trạng thái", "Thứ tự", "Cập nhật"])
      expect(screen.getByRole("columnheader", { name: new RegExp(name) })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Thao tác" })).toBeInTheDocument();
    if (!row) throw new Error("không thấy dòng");
    expect(within(row).getByText("Đang hiện")).toBeInTheDocument();
    expect(within(row).getByRole("img", { name: "#C9A227" })).toBeInTheDocument();
    expect(within(row).getByText("22/12/2026 10:15")).toBeInTheDocument();
  });

  it("lọc nhóm, số màu, trạng thái trên header gửi đúng tham số", async () => {
    const user = userEvent.setup();
    const api = openLibrary();
    await screen.findByText("Hạt cà phê");
    const choose = async (column: string, option: string) => {
      await user.click(screen.getByRole("button", { name: `Lọc ${column}` }));
      await user.click(await screen.findByRole("option", { name: option }));
      await user.keyboard("{Escape}");
    };
    await choose("Nhóm", "Cà phê và trà");
    await waitFor(() => expect(lastParams(api)).toMatchObject({ groupId: GROUP_COFFEE }));
    await choose("Số màu", "2 màu");
    await waitFor(() => expect(lastParams(api)).toMatchObject({ colourCount: 2 }));
    await choose("Trạng thái", "Đang ẩn");
    await waitFor(() => expect(lastParams(api)).toMatchObject({ status: "INACTIVE" }));
  });

  it("đổi tab thì bỏ lọc nhóm và về trang 1, giữ các lọc khác", async () => {
    const user = userEvent.setup();
    const api = openLibrary({ search: `?groupId=${GROUP_COFFEE}&page=2&status=ACTIVE` });
    await waitFor(() =>
      expect(lastParams(api)).toMatchObject({ groupId: GROUP_COFFEE, page: 1, status: "ACTIVE" }),
    );
    await user.click(screen.getByRole("tab", { name: "Hình" }));
    await waitFor(() =>
      expect(lastParams(api)).toMatchObject({ kind: "ELEMENT", page: 0, status: "ACTIVE" }),
    );
    expect(lastParams(api)).toMatchObject({ groupId: undefined });
  });

  it("bấm tiêu đề cột thì sắp xếp ở BE; khoá sắp xếp lạ trên URL bị bỏ qua", async () => {
    const user = userEvent.setup();
    const api = openLibrary({ search: "?sort=password,asc" });
    await screen.findByText("Hạt cà phê");
    expect(lastParams(api)).toMatchObject({ sort: undefined });
    await user.click(
      within(screen.getByRole("columnheader", { name: /Thứ tự/ })).getByRole("button", {
        name: /^Thứ tự|Sắp xếp/,
      }),
    );
    await waitFor(() =>
      expect(lastParams(api)).toMatchObject({ sort: expect.stringMatching(/^sortOrder,/) }),
    );
  });

  it("khoảng ngày cập nhật lọc trong trang đang xem và nói rõ phạm vi", async () => {
    openLibrary({
      search: "?changedFrom=2026-12-21",
      items: [
        item(),
        item({
          id: "5d0c7a52-2222-4000-8000-000000000002",
          name: "Cam chanh",
          lastModifiedAt: "2026-12-01T03:00:00Z",
        }),
      ],
    });
    expect(await screen.findByText("Hạt cà phê")).toBeInTheDocument();
    expect(screen.queryByText("Cam chanh")).not.toBeInTheDocument();
    expect(screen.getByText(/chỉ lọc trong trang đang xem/)).toBeInTheDocument();
  });

  it("lọc không ra: header vẫn còn, bỏ bộ lọc được; chưa có mẫu: màn rỗng khác", async () => {
    const user = userEvent.setup();
    const api = openLibrary({ search: "?q=khong-co", page: () => bePage([]) });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Nhóm/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(await screen.findByText("Chưa có nền nào")).toBeInTheDocument();
    await waitFor(() => expect(lastParams(api)).toMatchObject({ q: undefined }));
  });

  it("vai trò không có quyền thì không gọi danh sách", async () => {
    const api = openLibrary({ role: "SALES_STAFF" });
    expect(await screen.findByText("Bạn không có quyền mở trang này.")).toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => url === "/design-library-items")).toBe(false);
  });
});
