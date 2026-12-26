import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { WarnBadge } from "./SidebarNavParts";

describe("WarnBadge", () => {
  it("nói con số là gì cho con trỏ và máy đọc màn hình, chỉ vẽ con số", () => {
    render(<WarnBadge count={5} />);
    expect(screen.getByTitle("5 hội thoại cần xem")).toBeInTheDocument();
    expect(screen.getByText("5")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("5 hội thoại cần xem")).toHaveClass("sr-only");
  });

  it("không có gì cần xem thì không vẽ", () => {
    const { container } = render(<WarnBadge count={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});
