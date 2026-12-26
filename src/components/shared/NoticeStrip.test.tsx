import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NoticeStrip, NoticeStripActions } from "./NoticeStrip";

describe("NoticeStrip", () => {
  it("announces a result once it appears, with its way on inside", () => {
    render(
      <NoticeStrip
        tone="positive"
        live
        action={
          <NoticeStripActions>
            <button type="button">Kế tiếp</button>
          </NoticeStripActions>
        }
      >
        Đã duyệt.
      </NoticeStrip>,
    );
    const strip = screen.getByRole("status");
    expect(strip).toHaveTextContent("Đã duyệt.");
    expect(within(strip).getByRole("button", { name: "Kế tiếp" })).toBeVisible();
  });

  it("a standing note is not announced", () => {
    render(<NoticeStrip tone="info">Đang chờ duyệt.</NoticeStrip>);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Đang chờ duyệt.")).toBeVisible();
  });
});
