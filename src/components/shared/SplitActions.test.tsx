import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pencil, Printer, Trash2 } from "lucide-react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ActionTrigger } from "./ObjectActions";
import { SplitActions } from "./SplitActions";

afterEach(cleanup);

function Harness({
  onDelete = vi.fn(),
  hasMenu = true,
}: {
  onDelete?: () => void;
  hasMenu?: boolean;
}) {
  const [dialog, setDialog] = useState(false);
  return (
    <>
      <SplitActions
        menuLabel="Thao tác khác"
        hasMenu={hasMenu}
        primary={<ActionTrigger icon={Printer} label="In phiếu" onClick={vi.fn()} />}
      >
        <ActionTrigger icon={Pencil} label="Sửa" onClick={() => setDialog(true)} />
        <ActionTrigger icon={Trash2} danger label="Xoá" onClick={onDelete} />
      </SplitActions>
      {dialog && <div role="dialog">Hộp thoại của thao tác Sửa</div>}
    </>
  );
}

describe("SplitActions", () => {
  it("shows ONE main button and a ▾ button; the secondary actions are closed until the ▾ is opened", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("button", { name: "In phiếu" })).toBeVisible();
    const caret = screen.getByRole("button", { name: "Thao tác khác" });
    expect(caret).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Sửa" })).not.toBeInTheDocument();
    await user.click(caret);
    expect(caret).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Sửa" })).toBeVisible();
  });

  it("puts the destructive item (red) where the caller placed it — last", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Thao tác khác" }));
    const labels = screen.getAllByRole("button").map((button) => button.textContent);
    expect(labels).toEqual(["In phiếu", "", "Sửa", "Xoá"]);
    expect(screen.getByRole("button", { name: "Xoá" })).toHaveClass("text-danger");
  });

  it("is keyboard accessible: Enter on the ▾ opens the list, Esc closes it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole("button", { name: "In phiếu" }).focus();
    await user.tab(); // → nút ▾ (các mục ẩn của danh sách đóng không nằm trong thứ tự Tab)
    expect(screen.getByRole("button", { name: "Thao tác khác" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Sửa" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Sửa" })).not.toBeInTheDocument();
  });

  it("an action keeps its own dialog after the list closes", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Thao tác khác" }));
    await user.click(screen.getByRole("button", { name: "Sửa" }));
    expect(screen.queryByRole("button", { name: "Sửa" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("calls the secondary action handler once", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);
    await user.click(screen.getByRole("button", { name: "Thao tác khác" }));
    await user.click(screen.getByRole("button", { name: "Xoá" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("without secondary actions there is no ▾, only the main button", () => {
    render(<Harness hasMenu={false} />);
    expect(screen.getByRole("button", { name: "In phiếu" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Thao tác khác" })).not.toBeInTheDocument();
  });
});
