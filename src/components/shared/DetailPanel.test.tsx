import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DetailPanel } from "./DetailPanel";

describe("DetailPanel", () => {
  it("S8: the count is a separate word of the heading, not glued to the title", () => {
    render(
      <DetailPanel title="Dòng hàng" count={1}>
        <p>x</p>
      </DetailPanel>,
    );
    expect(screen.getByRole("heading", { name: "Dòng hàng (1)" })).toBeInTheDocument();
  });

  it("with nothing to hold it is its title line, which says why", () => {
    render(
      <DetailPanel title="Lô chuyển tạm" description="Không có lô nào.">
        {null}
      </DetailPanel>,
    );
    const region = screen.getByRole("region", { name: "Lô chuyển tạm" });
    expect(region).toHaveTextContent("Không có lô nào.");
    expect(region.children).toHaveLength(1);
  });
});
