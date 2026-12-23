/** Thêm mẫu: file được đọc thử trước, mẫu mới đang ẩn, lỗi nằm đúng ô. */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError } from "@/test/api-screen";

import { DRAWING, GROUP_COFFEE, item, svgFile } from "./fixtures";
import { openLibrary } from "./open-library.test-support";

import type { RouteTable } from "@/test/api-screen";

const READINGS = "/design-library-items/readings";
const ITEMS = "/design-library-items";
const readable = { problems: [], drawing: DRAWING };

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

async function openCreate(post: RouteTable, search = "") {
  const user = userEvent.setup({ applyAccept: false });
  const api = openLibrary({ search, routes: { post } });
  await user.click(await screen.findByRole("button", { name: /Tạo mới mẫu/ }));
  const dialog = await screen.findByRole("dialog");
  const pick = (file: File) => user.upload(within(dialog).getByLabelText(/File SVG/), file);
  const save = within(dialog).getByRole("button", { name: "Thêm mẫu" });
  const chooseGroup = async (name: string) => {
    await user.click(within(dialog).getByRole("combobox", { name: /Nhóm/ }));
    await user.click(await screen.findByRole("option", { name }));
  };
  return { user, api, dialog, pick, save, chooseGroup };
}

describe("Thêm mẫu", () => {
  it("đọc thử rồi cho xem nền lặp 3 × 3, các màu và tên gợi ý; lưu gửi đúng nội dung", async () => {
    const ui = await openCreate({ [READINGS]: () => readable, [ITEMS]: () => item() });
    expect(ui.save).toBeDisabled();
    await ui.pick(svgFile("hat-ca-phe.svg"));
    const preview = await within(ui.dialog).findByRole("img", { name: "Xem trước mẫu" });
    expect(preview).toHaveAttribute("viewBox", "0 0 3000 2461.5");
    expect(within(ui.dialog).getByRole("img", { name: "#C9A227" })).toBeInTheDocument();
    const name = within(ui.dialog).getByLabelText(/Tên mẫu/);
    expect(name).toHaveValue("Hat ca phe");
    await ui.user.clear(name);
    await ui.user.type(name, "Hạt cà phê");
    await ui.chooseGroup("Cà phê và trà");
    await ui.user.click(ui.save);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const body = ui.api.post.mock.calls.find(([url]) => url === ITEMS)?.[1] as FormData;
    expect(Object.fromEntries(body.entries())).toMatchObject({
      kind: "BACKGROUND",
      name: "Hạt cà phê",
      groupId: GROUP_COFFEE,
    });
  });

  it("tab Hình: xem trước một hình, không lặp", async () => {
    const ui = await openCreate({ [READINGS]: () => readable }, "?kind=ELEMENT");
    await ui.pick(svgFile());
    expect(await within(ui.dialog).findByRole("img", { name: "Xem trước mẫu" })).toHaveAttribute(
      "viewBox",
      "0 0 1000 820.5",
    );
    expect(ui.api.post.mock.calls[0]?.[2]).toMatchObject({ params: { kind: "ELEMENT" } });
  });

  it("file bị từ chối: hiện mọi lý do của BE, khoá nút lưu", async () => {
    const problems = [
      { code: "STROKE", message: "Hình có nét viền." },
      { code: "COLOURS", message: "Hình có 6 màu, tối đa 4 màu." },
    ];
    const ui = await openCreate({ [READINGS]: () => ({ problems }) });
    await ui.pick(svgFile());
    expect(await within(ui.dialog).findByText("Hình có nét viền.")).toBeInTheDocument();
    expect(within(ui.dialog).getByText("Hình có 6 màu, tối đa 4 màu.")).toBeInTheDocument();
    expect(ui.save).toBeDisabled();
  });

  it("file không phải .svg hoặc quá 1 MB: báo ngay, không gọi API", async () => {
    const ui = await openCreate({});
    await ui.pick(svgFile("la.png"));
    expect(await within(ui.dialog).findByText("Chỉ nhận file .svg.")).toBeInTheDocument();
    await ui.pick(svgFile("la.svg", 1024 * 1024 + 1));
    expect(await within(ui.dialog).findByText(/^(?!SVG).*tối đa 1 MB/)).toBeInTheDocument();
    expect(ui.api.post).not.toHaveBeenCalled();
    expect(ui.save).toBeDisabled();
  });

  it("chọn file khác khi đang đọc: huỷ lần trước, kết quả về muộn không ghi đè", async () => {
    let finishFirst: (value: unknown) => void = () => undefined;
    const answers = [
      () => new Promise((resolve) => (finishFirst = resolve)),
      () => ({ problems: [], drawing: { ...DRAWING, colours: ["#111111", "#222222"] } }),
    ];
    const ui = await openCreate({ [READINGS]: () => answers.shift()?.() });
    await ui.pick(svgFile("mot.svg"));
    await ui.pick(svgFile("hai.svg"));
    expect(await within(ui.dialog).findByRole("img", { name: "#111111" })).toBeInTheDocument();
    const first = ui.api.post.mock.calls[0]?.[2] as { signal: AbortSignal };
    expect(first.signal.aborted).toBe(true);
    finishFirst(readable);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(within(ui.dialog).queryByRole("img", { name: "#C9A227" })).not.toBeInTheDocument();
    expect(within(ui.dialog).getByLabelText(/Tên mẫu/)).toHaveValue("Hai");
  });

  it("trùng tên: lỗi nằm ở ô Tên, hộp thoại giữ nguyên; bấm hai lần chỉ gửi một", async () => {
    let refuse: (reason: unknown) => void = () => undefined;
    const ui = await openCreate({
      [READINGS]: () => readable,
      [ITEMS]: () => new Promise((_, reject) => (refuse = reject)),
    });
    await ui.pick(svgFile());
    await within(ui.dialog).findByRole("img", { name: "Xem trước mẫu" });
    await ui.chooseGroup("Cà phê và trà");
    await ui.user.dblClick(ui.save);
    await waitFor(() =>
      expect(ui.api.post.mock.calls.filter(([url]) => url === ITEMS)).toHaveLength(1),
    );
    refuse(apiError(409, "DESIGN_LIBRARY_NAME_TAKEN", { name: "Tên đã có" }, "Tên đã có"));
    await waitFor(() =>
      expect(within(ui.dialog).getByLabelText(/Tên mẫu/)).toHaveAccessibleDescription(
        "Tên này đã có.",
      ),
    );
    expect(ui.save).toBeEnabled();
  });

  it("vai trò chỉ được xem: nút Tạo mới bị khoá", async () => {
    openLibrary({
      role: "SALES_STAFF",
      extra: ["design-library:VIEW_PAGE", "design-library:READ"],
    });
    await screen.findByText("Hạt cà phê");
    expect(screen.getByRole("button", { name: /Tạo mới mẫu/ })).toBeDisabled();
  });
});
