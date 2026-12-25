/** Màn soạn mẫu chữ: thêm, sửa, tách, kéo, hoàn tác, lưu, hiện, khoá và hỏi khi rời trang. */

import "@/test/jsdom-popover";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { mockApi, renderScreen } from "@/test/api-screen";

import { TextTemplatePage } from "..";
import { docOf, templateOf } from "../text/text-doc";
import { createCanvasMeasurer } from "../text/fonts";
import { FONTS, GROUP_GREETING, part, TEXT_GROUPS, textRow } from "./fixtures";

import type { RouteTable, TestRole } from "@/test/api-screen";
import type { LibraryText } from "../types";

const TEXTS = "/design-library-texts";
/** Mẫu đã nằm giữa, như BE giữ. */
const ROW = {
  ...textRow(),
  ...templateOf(docOf(textRow()), { fonts: FONTS, measure: createCanvasMeasurer() }),
};
const DETAIL = `${TEXTS}/${ROW.id}`;

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

function openEditor(
  row: Omit<LibraryText, "kind"> | null = ROW,
  routes: { get?: RouteTable; post?: RouteTable; put?: RouteTable } = {},
  role: TestRole = "SALES_MANAGER",
) {
  const api = mockApi(role, {
    ...routes,
    get: {
      "/design-library-groups": () => TEXT_GROUPS,
      ...(row && { [DETAIL]: () => row }),
      ...routes.get,
    },
  });
  renderScreen(<TextTemplatePage id={row?.id ?? null} fonts={FONTS} />, role);
  return api;
}

const canvas = () => screen.findByRole("group", { name: "Khung soạn mẫu" });
const partOn = async (content: string) =>
  within(await canvas()).getByRole("button", { name: `Phần chữ ${content}` });
const body = (call: unknown[] | undefined) => call?.[1] as Record<string, unknown>;

describe("Màn soạn mẫu chữ", () => {
  it("mẫu đã lưu: vẽ đủ phần, tóm tắt đúng, chưa đổi gì thì khoá Lưu nháp", async () => {
    openEditor();
    expect((await canvas()).querySelectorAll("text")).toHaveLength(2);
    expect(screen.getByText("2 phần · 2 màu · 2 phông")).toBeInTheDocument();
    expect(screen.getByLabelText(/Tên/)).toHaveValue("Hello bạn");
    expect(screen.getByRole("button", { name: "Lưu nháp" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Hiện trong studio" })).toBeEnabled();
  });

  it("đổi tên rồi lưu: các phần và màu gửi lại y nguyên, kèm version", async () => {
    const user = userEvent.setup();
    const api = openEditor(ROW, {
      put: { [DETAIL]: () => ({ ...ROW, name: "Hello", version: 4 }) },
    });
    await canvas();
    await user.type(screen.getByLabelText(/Tên/), " ơi");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(body(api.put.mock.calls[0])).toEqual({
      name: "Hello bạn ơi",
      groupId: GROUP_GREETING,
      sortOrder: 10,
      colours: ROW.colours,
      parts: ROW.parts,
      version: 3,
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Lưu nháp" })).toBeDisabled());
  });

  it("mẫu mới: thêm phần, gõ chữ, lưu rồi hiện luôn; địa chỉ đổi sang mẫu vừa tạo", async () => {
    const user = userEvent.setup();
    const api = openEditor(null, {
      post: {
        [TEXTS]: () => ({ ...ROW, version: 0 }),
        [`${DETAIL}/activation`]: () => ({ ...ROW, status: "ACTIVE", version: 1 }),
      },
    });
    expect(await screen.findByText(/Mẫu chưa có chữ/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hiện trong studio" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Thêm phần chữ" }));
    const content = screen.getByLabelText("Nội dung");
    await user.clear(content);
    expect(screen.getByText("Có phần chữ chưa có nội dung.")).toBeInTheDocument();
    await user.type(content, "Xin chào");
    await user.type(screen.getByLabelText(/Tên/), "Xin chào");
    await user.click(screen.getByRole("combobox", { name: /Nhóm/ }));
    await user.click(await screen.findByRole("option", { name: "Lời chào và cảm ơn" }));
    await user.click(screen.getByRole("button", { name: "Hiện trong studio" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${DETAIL}/activation`, { version: 0 }),
    );
    expect(body(api.post.mock.calls[0])).toMatchObject({
      name: "Xin chào",
      groupId: GROUP_GREETING,
      parts: [{ content: "Xin chào", slot: 0, xMm: 0, yMm: 0 }],
    });
    expect(await screen.findByRole("button", { name: "Lưu" })).toBeDisabled();
    expect(window.location.pathname).toBe(`/admin/design-library/texts/${ROW.id}`);
  });

  it("tách từng chữ cái rồi hoàn tác một bước", async () => {
    const user = userEvent.setup();
    openEditor();
    await user.click(
      within(await screen.findByRole("list", { name: "Các phần chữ" })).getByText("HELLO"),
    );
    await user.click(screen.getByRole("button", { name: "Tách từng chữ cái" }));
    expect(screen.getByText(/^6 phần/)).toBeInTheDocument();
    expect(await partOn("H")).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Hoàn tác" }));
    expect(screen.getByText(/^2 phần/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu nháp" })).toBeDisabled();
  });

  it("phông không có đậm / nghiêng thì khoá nút, nói vì sao; phông liền nét cảnh báo khi tách", async () => {
    const user = userEvent.setup();
    openEditor();
    await user.click(await partOn("bạn"));
    expect(screen.getByRole("button", { name: /Đậm. Phông này không có/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Nghiêng. Phông này không có/ })).toBeDisabled();
    expect(screen.getByText(/viết liền nét/)).toBeInTheDocument();
  });

  it("phím mũi tên nhích 0,5 mm, giữ Shift 5 mm; Delete xoá; Ctrl+Z trả lại", async () => {
    const user = userEvent.setup();
    const api = openEditor(ROW, { put: { [DETAIL]: () => ROW } });
    (await partOn("bạn")).focus();
    await user.keyboard("{ArrowRight}{Shift>}{ArrowRight}{/Shift}");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const [hello, ban] = body(api.put.mock.calls[0]).parts as LibraryText["parts"];
    expect((ban?.xMm ?? 0) - (hello?.xMm ?? 0)).toBeCloseTo(5.5, 1);
    (await partOn("bạn")).focus();
    await user.keyboard("{Delete}");
    expect(screen.getByText(/^1 phần/)).toBeInTheDocument();
    await user.keyboard("{Control>}z{/Control}");
    expect(screen.getByText(/^2 phần/)).toBeInTheDocument();
  });

  it("kéo chữ trên khung: dời theo con trỏ và bắt vào tâm phần kia", async () => {
    openEditor();
    const svg = await canvas();
    const [, , width = 0, height = 0] = (svg.getAttribute("viewBox") ?? "").split(" ").map(Number);
    // 1 px = 0,1 mm
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, width, height));
    const ban = await partOn("bạn");
    const xOf = () => Number(within(svg).getByText("bạn").getAttribute("x"));
    const before = xOf();
    fireEvent.pointerDown(ban, { clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 100 });
    expect(Math.abs(xOf() - before - 200)).toBeLessThan(10);
    fireEvent.pointerMove(svg, { clientX: 104, clientY: 100 });
    expect(xOf()).toBeCloseTo(before, 0);
    fireEvent.pointerMove(svg, { clientX: 400, clientY: 100 });
    fireEvent.pointerUp(svg);
    expect(Math.abs(xOf() - before - 300)).toBeLessThan(10);
    expect(screen.getByRole("button", { name: "Hoàn tác" })).toBeEnabled();
  });

  it("cỡ chữ ngoài khoảng: báo khoảng, không đổi mẫu; rời ô thì về số cũ", async () => {
    const user = userEvent.setup();
    openEditor();
    const size = await screen.findByLabelText("Cỡ chữ");
    await user.clear(size);
    await user.type(size, "900");
    expect(screen.getByText("Từ 4 đến 400 pt")).toBeInTheDocument();
    await user.tab();
    expect(size).toHaveValue("90");
  });

  it("quá 6 màu thì không lưu được, nói rõ số màu", async () => {
    const colours = ["#000001", "#000002", "#000003", "#000004", "#000005", "#000006", "#000007"];
    openEditor({ ...ROW, colours, parts: colours.map((_, slot) => part({ slot, yMm: slot * 9 })) });
    expect(await screen.findByText("Mẫu đang dùng 7 màu, tối đa 6 màu.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hiện trong studio" })).toBeDisabled();
  });

  it("người khác vừa sửa: báo, tải bản mới rồi soạn tiếp được", async () => {
    const user = userEvent.setup();
    let row = ROW;
    openEditor(ROW, {
      get: { [DETAIL]: () => row },
      put: {
        [DETAIL]: () => {
          row = { ...ROW, name: "Tên của người khác", version: 9 };
          throw new ApiError(409, "OPTIMISTIC_LOCK", "stale");
        },
      },
    });
    await canvas();
    await user.type(screen.getByLabelText(/Tên/), " ơi");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await user.click(await screen.findByRole("button", { name: "Tải bản mới" }));
    await waitFor(() => expect(screen.getByLabelText(/Tên/)).toHaveValue("Tên của người khác"));
    expect(screen.queryByRole("button", { name: "Tải bản mới" })).not.toBeInTheDocument();
  });

  it("BE báo sai một phần: hiện câu của BE và chọn đúng phần đó", async () => {
    const user = userEvent.setup();
    const reason = "Phông Lobster không có kiểu đậm.";
    openEditor(ROW, {
      put: {
        [DETAIL]: () => {
          throw new ApiError(400, "VALIDATION_FAILED", "invalid", { "parts[1].bold": reason });
        },
      },
    });
    await canvas();
    await user.type(screen.getByLabelText(/Tên/), " ơi");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(await partOn("bạn")).toHaveAttribute("aria-pressed", "true");
  });

  it("còn thay đổi mà bấm link khác thì hỏi; ở lại thì giữ nguyên", async () => {
    const user = userEvent.setup();
    openEditor();
    await canvas();
    await user.type(screen.getByLabelText(/Tên/), " ơi");
    const link = document.body.appendChild(document.createElement("a"));
    link.href = "/admin/orders";
    await user.click(link);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Bỏ các thay đổi chưa lưu?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Tiếp tục soạn" }));
    expect(screen.getByLabelText(/Tên/)).toHaveValue("Hello bạn ơi");
    link.remove();
  });

  it("không có quyền đọc kho mẫu thì không mở được", async () => {
    openEditor(ROW, {}, "SALES_STAFF");
    await waitFor(() => expect(screen.queryByRole("group", { name: "Khung soạn mẫu" })).toBeNull());
  });
});
