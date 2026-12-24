import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmailText } from "./EmailText";

describe("EmailText", () => {
  it("reads as one address and may only break before the @", () => {
    const { container } = render(<EmailText email="muahang.bmv@stockflow.local" />);
    expect(screen.getByText("muahang.bmv@stockflow.local")).toBeInTheDocument();
    const breaks = container.querySelectorAll("wbr");
    expect(breaks).toHaveLength(1);
    expect(breaks[0]?.nextSibling?.textContent).toBe("@stockflow.local");
  });

  it("shows a value without an @ as it is", () => {
    const { container } = render(<EmailText email="0900 000 001" />);
    expect(screen.getByText("0900 000 001")).toBeInTheDocument();
    expect(container.querySelector("wbr")).toBeNull();
  });
});
