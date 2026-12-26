import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ConfirmFacts, ConfirmRows } from "./ConfirmDetails";

describe("ConfirmFacts", () => {
  it("puts each label beside its value and leaves out what has none", () => {
    render(
      <ConfirmFacts
        facts={[
          ["Khách", "Công ty A"],
          ["Đợt", null],
          ["Tổng có thuế", 0],
        ]}
      />,
    );
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "Khách",
      "Tổng có thuế",
    ]);
    // 0 is a value
    expect(screen.getAllByRole("definition").map((value) => value.textContent)).toEqual([
      "Công ty A",
      "0",
    ]);
  });

  it("draws nothing when no line has a value", () => {
    const { container } = render(<ConfirmFacts facts={[["Khách", undefined]]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ConfirmRows", () => {
  it("one named list the keyboard can scroll, each row with what its value is measured against", () => {
    render(
      <ConfirmRows
        label="Điều khoản khác chuẩn"
        rows={[
          { key: "a", title: "Phạt vi phạm (%)", value: "3", against: "Chuẩn: 8" },
          { key: "b", title: "Thoả thuận riêng", text: "Giao buổi sáng." },
        ]}
      />,
    );
    const region = screen.getByRole("region", { name: "Điều khoản khác chuẩn" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(
      within(region)
        .getAllByRole("listitem")
        .map((row) => row.textContent),
    ).toEqual(["Phạt vi phạm (%)3Chuẩn: 8", "Thoả thuận riêngGiao buổi sáng."]);
  });

  it("draws nothing without rows", () => {
    const { container } = render(<ConfirmRows label="Trống" rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
