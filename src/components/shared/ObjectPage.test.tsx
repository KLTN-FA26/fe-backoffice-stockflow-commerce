import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { LifecycleSteps } from "./ObjectPage";

const STEPS = ["Đã xuất kho", "Lấy hàng", "Kiểm thùng", "Đang vận chuyển"];

describe("LifecycleSteps", () => {
  it("bước hiện tại đánh dấu aria-current, các bước giữ nguyên thứ tự", () => {
    render(<LifecycleSteps label="Vòng đời đơn hàng" steps={STEPS} current={2} />);
    const steps = within(screen.getByRole("list", { name: "Vòng đời đơn hàng" })).getAllByRole(
      "listitem",
    );
    expect(steps.map((step) => step.textContent)).toEqual(STEPS);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
  });

  it("ghi chú đỏ (alerts) hiện ngay dưới đúng bước, không bước nào khác có", () => {
    render(
      <LifecycleSteps
        label="Vòng đời đơn hàng"
        steps={STEPS}
        current={2}
        alerts={{ 2: "Giao hàng lại" }}
      />,
    );
    const steps = screen.getAllByRole("listitem");
    expect(within(steps[2]).getByText("Giao hàng lại")).toBeInTheDocument();
    expect(screen.getAllByText("Giao hàng lại")).toHaveLength(1);
  });

  it("ghi chú xám (notes) và ghi chú đỏ (alerts) cùng hiện được trên một bước", () => {
    render(
      <LifecycleSteps
        label="Vòng đời đơn hàng"
        steps={STEPS}
        current={2}
        notes={[null, null, "10:30"]}
        alerts={{ 2: "Giao hàng lại" }}
      />,
    );
    const step = screen.getAllByRole("listitem")[2];
    expect(within(step).getByText("10:30")).toBeInTheDocument();
    expect(within(step).getByText("Giao hàng lại")).toBeInTheDocument();
  });
});
