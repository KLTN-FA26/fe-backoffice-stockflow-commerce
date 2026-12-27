/** Tab Mẫu của Kho mẫu (docs 12 §4.13 bước 51–53): danh sách, lọc, ẩn / hiện, nhân bản, xoá. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";

import { lastParams, openLibrary, push } from "./open-library.test-support";
import { SAMPLE_ID as ID, sampleRow } from "./samples-fixtures";

const SAMPLES = "/design-library-samples";

beforeEach(() => push.mockClear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: "Thao tác — Cắt giấy" }));
  return (name: RegExp) => user.click(screen.getByRole("button", { name }));
};
const open = (options: Parameters<typeof openLibrary>[0] = {}) =>
  openLibrary({ search: "?kind=SAMPLE", ...options });

describe("Tab Mẫu", () => {
  it("đọc mẫu ghép; hình nhỏ tô bằng màu của mẫu, chỗ không dùng nói rõ", async () => {
    const user = userEvent.setup();
    const api = openLibrary({ search: "?groupId=0b7f2c1e-1111-4000-8000-000000000001&page=3" });
    await user.click(await screen.findByRole("tab", { name: "Mẫu" }));
    const thumb = await screen.findByRole("img", { name: "Cắt giấy" });
    expect([...thumb.querySelectorAll("path")].map((path) => path.getAttribute("fill"))).toEqual([
      "#C8472F",
      "#E7A33A",
    ]);
    // Đổi tab thì bỏ lọc nhóm và về trang đầu
    expect(lastParams(api, SAMPLES)).toMatchObject({ page: 0 });
    const row = screen.getByText("Cắt giấy").closest("tr");
    if (!row) throw new Error("không thấy dòng");
    expect(within(row).getByText("Nhãn giữa nền")).toBeInTheDocument();
    expect(within(row).getByText("20")).toBeInTheDocument();
    expect(within(row).getByText("Không dùng cho Tô")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nhóm mẫu" })).not.toBeInTheDocument();
  });

  it("lọc theo loại sản phẩm trên cột và sắp theo thứ tự khách thấy", async () => {
    const user = userEvent.setup();
    const api = open();
    await screen.findByText("Cắt giấy");
    await user.click(screen.getByRole("button", { name: "Lọc Túi" }));
    await user.click(await screen.findByRole("option", { name: "Chỉ mẫu dùng cho Túi" }));
    await waitFor(() => expect(lastParams(api, SAMPLES)).toMatchObject({ family: "BAG" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /^Túi$|Sắp xếp.*Túi/ }));
    await waitFor(() =>
      expect(lastParams(api, SAMPLES)).toMatchObject({
        family: "BAG",
        sort: expect.stringMatching(/^bagPlace,/),
      }),
    );
  });

  it("lọc từ link không khớp gì: vẫn còn header và chip, bỏ chip thì có lại", async () => {
    const user = userEvent.setup();
    const api = open({ search: "?kind=SAMPLE&layout=RING", samples: [] });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Kiểu bố cục/ })).toBeInTheDocument();
    expect(lastParams(api, SAMPLES)).toMatchObject({ layout: "RING" });
    await user.click(screen.getByRole("button", { name: /Bỏ.*Kiểu bố cục|Xoá.*Kiểu bố cục/ }));
    await waitFor(() => expect(lastParams(api, SAMPLES)).toMatchObject({ layout: undefined }));
  });

  it("bấm tên hoặc hình của mẫu là mở mẫu, kể cả người chỉ được xem", async () => {
    open({
      role: "SALES_STAFF",
      extra: ["design-library:VIEW_PAGE", "design-library:READ"],
    });
    await screen.findByRole("img", { name: "Cắt giấy" });
    const links = screen.getAllByRole("link", { name: "Cắt giấy" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      ADMIN_ROUTES.designLibrary.sampleDetail(ID),
      ADMIN_ROUTES.designLibrary.sampleDetail(ID),
    ]);
  });

  it("Sửa, Nhân bản và Tạo mới sang màn soạn; không có mục về file", async () => {
    const user = userEvent.setup();
    open();
    const choose = await openMenu(user);
    expect(screen.queryByRole("button", { name: /SVG|Tải file gốc/ })).not.toBeInTheDocument();
    await choose(/^Sửa$/);
    expect(push).toHaveBeenLastCalledWith(ADMIN_ROUTES.designLibrary.sampleDetail(ID));
    await (
      await openMenu(user)
    )(/^Nhân bản$/);
    expect(push).toHaveBeenLastCalledWith(ADMIN_ROUTES.designLibrary.sampleCopy(ID));
  });

  it("ẩn và xoá gọi endpoint mẫu ghép kèm version; hộp xoá nhắc nên Ẩn", async () => {
    const user = userEvent.setup();
    const api = open({
      routes: {
        post: {
          [`${SAMPLES}/${ID}/deactivation`]: () => sampleRow({ status: "INACTIVE", version: 4 }),
        },
        delete: { [`${SAMPLES}/${ID}`]: () => null },
      },
    });
    await (
      await openMenu(user)
    )(/^Ẩn$/);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${SAMPLES}/${ID}/deactivation`, { version: 3 }),
    );
    await (
      await openMenu(user)
    )(/^Xoá$/);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Muốn cất tạm thì bấm Ẩn/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /^Xoá/ }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith(`${SAMPLES}/${ID}`, { params: { version: 3 } }),
    );
  });

  it("chỉ được xem: Sửa, Nhân bản, Ẩn, Xoá đều khoá kèm lý do", async () => {
    const user = userEvent.setup();
    open({
      role: "SALES_STAFF",
      extra: ["design-library:VIEW_PAGE", "design-library:READ"],
    });
    await openMenu(user);
    for (const name of [/^Sửa/, /^Nhân bản/, /^Ẩn/, /^Xoá/])
      expect(screen.getByRole("button", { name })).toBeDisabled();
  });
});
