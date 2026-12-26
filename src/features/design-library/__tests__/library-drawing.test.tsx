import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LibraryDrawing } from "../components/LibraryDrawing";
import { DRAWING } from "./fixtures";

describe("LibraryDrawing", () => {
  it("vẽ đúng số nét, luật tô và màu theo slot; chỉ có path, không nhúng gì từ file", () => {
    const { container } = render(<LibraryDrawing drawing={DRAWING} label="Hạt cà phê" />);
    expect(screen.getByRole("img", { name: "Hạt cà phê" })).toHaveAttribute(
      "viewBox",
      "0 0 1000 820.5",
    );
    const paths = [...container.querySelectorAll("path")];
    expect(paths.map((p) => [p.getAttribute("fill-rule"), p.getAttribute("fill")])).toEqual([
      ["evenodd", "#4A2A1A"],
      ["nonzero", "#C9A227"],
    ]);
    expect(container.querySelector("img, use, image, foreignObject, script")).toBeNull();
  });

  it("lặp 3 × 3: khung rộng ba ô, vẽ dư một ô quanh mép để nét vượt ô lấp mối nối", () => {
    const { container } = render(<LibraryDrawing drawing={DRAWING} label="Nền" repeat={3} />);
    expect(screen.getByRole("img")).toHaveAttribute("viewBox", "0 0 3000 2461.5");
    expect(container.querySelectorAll("path")).toHaveLength(2 * 25);
    expect(container.querySelector("g")).toHaveAttribute("transform", "translate(-1000 -820.5)");
  });
});
