import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ProgressLoadError, ProgressSteps, ProgressStepsSkeleton } from "./ProgressSteps";

describe("ProgressSteps", () => {
  it("each step carries its own state; several CURRENT steps are all marked current", () => {
    render(
      <ProgressSteps
        label="Tiến độ đợt 1"
        steps={[
          { key: "A", label: "Hợp đồng", state: "DONE", detail: "01/12/2026 09:00" },
          { key: "B", label: "Xe rời kho", state: "CURRENT", alert: "Giao thiếu" },
          { key: "C", label: "Đang đi", state: "CURRENT" },
          { key: "D", label: "Sản xuất", state: "SKIPPED" },
          { key: "E", label: "Đã giao", state: "TODO" },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Tiến độ đợt 1" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items.filter((item) => item.getAttribute("aria-current") === "step")).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Hợp đồng: Xong01/12/2026 09:00");
    expect(items[1]).toHaveTextContent("Xe rời kho: Đang làmGiao thiếu");
    expect(items[3]).toHaveTextContent("Sản xuất: Bỏ qua");
    expect(items[4]).toHaveTextContent("Đã giao: Chưa tới");
  });

  it("skeleton has one cell per step and a loading name", () => {
    render(<ProgressStepsSkeleton count={7} />);
    const status = screen.getByRole("status", { name: "Đang tải tiến độ…" });
    expect(status.children).toHaveLength(7);
  });

  it("load error shows the message, retry only when given", async () => {
    const retry = vi.fn();
    const { rerender } = render(
      <ProgressLoadError message="Không tải được tiến độ." onRetry={retry} />,
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalledTimes(1);
    rerender(<ProgressLoadError message="Customer owned by other sales" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Customer owned by other sales");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
