/** Tab Chữ của Kho mẫu: danh sách đọc endpoint mẫu chữ, hình nhỏ đủ màu, thao tác gọi đúng đường dẫn. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";

import { textRow } from "./fixtures";
import { lastParams, openLibrary, push } from "./open-library.test-support";

const TEXTS = "/design-library-texts";
const ID = textRow().id;

beforeEach(() => push.mockClear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: "Thao tác — Hello bạn" }));
  return (name: RegExp) => user.click(screen.getByRole("button", { name }));
};

describe("Tab Chữ", () => {
  it("đọc mẫu chữ, không gửi kind; hình nhỏ vẽ từng phần đúng màu", async () => {
    const user = userEvent.setup();
    const api = openLibrary();
    await user.click(await screen.findByRole("tab", { name: "Chữ" }));
    const thumb = await screen.findByRole("img", { name: "Hello bạn" });
    expect(lastParams(api, TEXTS)).toMatchObject({ page: 0, kind: undefined });
    const texts = [...thumb.querySelectorAll("text")];
    expect(texts.map((each) => [each.textContent, each.getAttribute("fill")])).toEqual([
      ["HELLO", "#C4161C"],
      ["bạn", "#1F6B45"],
    ]);
  });

  it("lọc được tới 6 màu; tab Nền chỉ tới 4", async () => {
    const user = userEvent.setup();
    const api = openLibrary({ search: "?kind=TEXT" });
    await screen.findByText("Hello bạn");
    await user.click(screen.getByRole("button", { name: "Lọc Số màu" }));
    await user.click(await screen.findByRole("option", { name: "6 màu" }));
    await waitFor(() => expect(lastParams(api, TEXTS)).toMatchObject({ colourCount: 6 }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("tab", { name: "Nền" }));
    await waitFor(() => expect(lastParams(api)).toMatchObject({ kind: "BACKGROUND" }));
    expect(lastParams(api)).toMatchObject({ colourCount: undefined });
  });

  it("menu không có thay file / tải file; Sửa mở màn soạn", async () => {
    const user = userEvent.setup();
    openLibrary({ search: "?kind=TEXT" });
    const choose = await openMenu(user);
    expect(screen.queryByRole("button", { name: /SVG|Tải file gốc/ })).not.toBeInTheDocument();
    await choose(/^Sửa$/);
    expect(push).toHaveBeenLastCalledWith(ADMIN_ROUTES.designLibrary.textDetail(ID));
  });

  it("hiện và xoá gọi endpoint mẫu chữ kèm version", async () => {
    const user = userEvent.setup();
    const api = openLibrary({
      search: "?kind=TEXT",
      routes: {
        post: { [`${TEXTS}/${ID}/activation`]: () => textRow({ status: "ACTIVE", version: 4 }) },
        delete: { [`${TEXTS}/${ID}`]: () => null },
      },
    });
    await (
      await openMenu(user)
    )(/^Hiện$/);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${TEXTS}/${ID}/activation`, { version: 3 }),
    );
    await (
      await openMenu(user)
    )(/^Xoá$/);
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: /^Xoá/ }),
    );
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith(`${TEXTS}/${ID}`, { params: { version: 3 } }),
    );
  });
});
