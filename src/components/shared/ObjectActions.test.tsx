import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Printer, Trash2 } from "lucide-react";

import { ActionTrigger, ObjectActions } from "./ObjectActions";

function setup(split: boolean, onMain = vi.fn(), onSecond = vi.fn()) {
  render(
    <ObjectActions
      split={split}
      menuLabel="Cách khác"
      hasMenu
      primary={<ActionTrigger icon={Printer} label="In chính" onClick={onMain} />}
    >
      <ActionTrigger icon={Printer} label="In phụ" onClick={onSecond} />
      <ActionTrigger icon={Trash2} label="Huỷ" danger />
    </ObjectActions>,
  );
  return { onMain, onSecond };
}

describe("ObjectActions — nút chia (split, owner 04/12/2026)", () => {
  it("split: nút chính và nút ▾ dính liền trong một nhóm (nút chính bo trái, ▾ bo phải)", () => {
    setup(true);
    const main = screen.getByRole("button", { name: "In chính" });
    const caret = screen.getByRole("button", { name: "Cách khác" });
    expect(main.parentElement).toBe(caret.parentElement);
    expect(main).toHaveClass("rounded-r-none");
    expect(caret).toHaveClass("rounded-l-none");
    // Nút ▾ cùng màu nền đậm với nút chính (không phải nút viền "⋯" rời)
    expect(caret).toHaveAttribute("data-variant", "default");
  });

  it("không split: vẫn là nút chính + nút '⋯' viền rời như cũ", () => {
    setup(false);
    const main = screen.getByRole("button", { name: "In chính" });
    expect(main).not.toHaveClass("rounded-r-none");
    expect(screen.getByRole("button", { name: "Cách khác" })).toHaveAttribute(
      "data-variant",
      "outline",
    );
  });

  it("bấm nút chính chạy việc chính; mở ▾ rồi bấm mục phụ chạy việc phụ; việc huỷ ở cuối danh sách, chữ đỏ", async () => {
    const user = userEvent.setup();
    const { onMain, onSecond } = setup(true);
    await user.click(screen.getByRole("button", { name: "In chính" }));
    expect(onMain).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Cách khác" }));
    const items = (await screen.findAllByRole("button")).filter((item) =>
      ["In phụ", "Huỷ"].includes(item.textContent ?? ""),
    );
    expect(items.map((item) => item.textContent)).toEqual(["In phụ", "Huỷ"]);
    expect(items[1]).toHaveClass("text-danger");
    await user.click(items[0] as HTMLElement);
    expect(onSecond).toHaveBeenCalledTimes(1);
  });

  it("mục trong menu đang chạy: menu đã đóng nên nút mở nó báo thay, xong thì thôi", () => {
    const menu = (loading: boolean) => (
      <ObjectActions split menuLabel="Cách khác" hasMenu>
        <ActionTrigger icon={Printer} label="In phụ" loading={loading} />
      </ObjectActions>
    );
    const { rerender } = render(menu(false));
    const caret = screen.getByRole("button", { name: "Cách khác" });
    expect(caret).not.toHaveAttribute("aria-busy");
    rerender(menu(true));
    expect(caret).toHaveAttribute("aria-busy", "true");
    rerender(menu(false));
    expect(caret).not.toHaveAttribute("aria-busy");
  });

  it("split mà không có nút chính → chỉ còn nút '⋯' như thường", () => {
    render(
      <ObjectActions split menuLabel="Cách khác" hasMenu>
        <ActionTrigger icon={Printer} label="In phụ" />
      </ObjectActions>,
    );
    expect(screen.getByRole("button", { name: "Cách khác" })).toHaveAttribute(
      "data-variant",
      "outline",
    );
  });
});
