/** Hộp "Nhóm mẫu": thêm nhóm, đổi tên, đổi thứ tự của loại đang mở. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError } from "@/test/api-screen";

import { BACKGROUND_GROUPS, GROUP_LEAF } from "./fixtures";
import { openLibrary } from "./open-library.test-support";

const GROUPS = "/design-library-groups";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

async function openGroups(options: Parameters<typeof openLibrary>[0] = {}) {
  const user = userEvent.setup();
  const api = openLibrary(options);
  await user.click(await screen.findByRole("button", { name: "Nhóm mẫu" }));
  return { user, api, dialog: await screen.findByRole("dialog") };
}

describe("Nhóm mẫu", () => {
  it("đổi tên và thứ tự một nhóm, kèm version; chưa đổi gì thì nút Lưu khoá", async () => {
    const { user, api, dialog } = await openGroups({
      routes: { put: { [`${GROUPS}/${GROUP_LEAF}`]: () => BACKGROUND_GROUPS[0] } },
    });
    const save = await within(dialog).findByRole("button", { name: "Lưu nhóm Lá và hoa" });
    expect(save).toBeDisabled();
    const name = within(dialog).getByRole("textbox", { name: "Tên nhóm Lá và hoa" });
    const order = within(dialog).getByRole("textbox", { name: "Thứ tự nhóm Lá và hoa" });
    await user.type(name, " cỏ");
    await user.clear(order);
    await user.type(order, "5{Enter}");
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`${GROUPS}/${GROUP_LEAF}`, {
        name: "Lá và hoa cỏ",
        sortOrder: 5,
        version: 0,
      }),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("thêm nhóm vào loại đang mở, thêm xong ô trống lại", async () => {
    const { user, api, dialog } = await openGroups({
      search: "?kind=ELEMENT",
      routes: { post: { [GROUPS]: () => ({ ...BACKGROUND_GROUPS[0], kind: "ELEMENT" }) } },
    });
    const name = within(dialog).getByRole("textbox", { name: "Tên nhóm mới" });
    await user.type(name, "Thú vật");
    await user.click(within(dialog).getByRole("button", { name: "Thêm nhóm" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(GROUPS, { kind: "ELEMENT", name: "Thú vật" }),
    );
    await waitFor(() => expect(name).toHaveValue(""));
  });

  it("trùng tên thì báo ngay dưới nhóm đó", async () => {
    const { user, dialog } = await openGroups({
      routes: {
        post: {
          [GROUPS]: () => {
            throw apiError(409, "DESIGN_LIBRARY_NAME_TAKEN", { name: "x" }, "x");
          },
        },
      },
    });
    await user.type(within(dialog).getByRole("textbox", { name: "Tên nhóm mới" }), "Lá và hoa");
    await user.click(within(dialog).getByRole("button", { name: "Thêm nhóm" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Tên này đã có.");
  });

  it("vai trò chỉ được xem thì không có nút Nhóm mẫu", async () => {
    openLibrary({
      role: "SALES_STAFF",
      extra: ["design-library:VIEW_PAGE", "design-library:READ"],
    });
    await screen.findByText("Hạt cà phê");
    expect(screen.queryByRole("button", { name: "Nhóm mẫu" })).not.toBeInTheDocument();
  });
});
