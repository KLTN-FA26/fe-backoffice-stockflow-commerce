import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { CollapsibleRow, MoreToggle } from "./MoreToggle";

afterEach(cleanup);

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MoreToggle label="Xem thêm 3 loại" open={open} onOpenChange={setOpen} />
      {open && <p>Nội dung phụ</p>}
    </>
  );
}

describe("MoreToggle", () => {
  it("is closed by default, opens on click and says how to close again", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const toggle = screen.getByRole("button", { name: "Xem thêm 3 loại" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Nội dung phụ")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Thu gọn" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("Nội dung phụ")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thu gọn" }));
    expect(screen.queryByText("Nội dung phụ")).not.toBeInTheDocument();
  });
});

describe("CollapsibleRow", () => {
  it("renders the title as a closed row; the content is only built when it is opened", async () => {
    const user = userEvent.setup();
    render(
      <CollapsibleRow title="Số thùng theo xe">
        <p>Bảng chi tiết</p>
      </CollapsibleRow>,
    );
    const row = screen.getByRole("button", { name: "Số thùng theo xe" });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Bảng chi tiết")).not.toBeInTheDocument();
    await user.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Bảng chi tiết")).toBeInTheDocument();
  });
});
