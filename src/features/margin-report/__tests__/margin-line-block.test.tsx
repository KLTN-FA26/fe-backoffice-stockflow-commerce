import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MARGIN_REPORT_LABELS as L } from "@/constants/labels-margin-report";

import { MarginLineBlock } from "../components/MarginLineBlock";
import { marginLineSchema } from "../schemas";
import { quoteRow, tierA, tierB } from "./fixtures";

const lineOf = (tiers: unknown[]) => marginLineSchema.parse({ ...quoteRow.lines[1], tiers });

const renderLine = (tiers: unknown[]) =>
  render(
    <ul>
      <MarginLineBlock line={lineOf(tiers)} />
    </ul>,
  );

describe("MarginLineBlock — một giá vốn mỗi dòng (18/12/2026)", () => {
  it("a line of a quote drawn from a pricing request: one cost, its floor / suggested and approval, no tier list", () => {
    renderLine([tierB]);
    expect(screen.queryByText(L.drawer.tiers)).not.toBeInTheDocument();
    expect(screen.queryByText(/Từ \d+ thùng/)).not.toBeInTheDocument();
    expect(screen.getByText(L.drawer.floor)).toBeInTheDocument();
    expect(screen.getByText(/Trần Quản Lý duyệt 10\/12\/2026/)).toBeInTheDocument();
  });

  it("an old quote's line with several breaks still renders each break, read only", () => {
    renderLine([
      { ...tierA, minCartons: 20, applied: false },
      { ...tierB, minCartons: 50 },
    ]);
    expect(screen.getByText(L.drawer.tiers)).toBeInTheDocument();
    expect(screen.getByText("Từ 20 thùng")).toBeInTheDocument();
    expect(screen.getByText("Từ 50 thùng")).toBeInTheDocument();
    expect(screen.getByText(L.drawer.applied)).toBeInTheDocument();
  });

  it("a line the BE sends without tiers parses and shows only the line's figures", () => {
    const { tiers: _tiers, ...rest } = quoteRow.lines[0];
    const line = marginLineSchema.parse(rest);
    expect(line.tiers).toEqual([]);
    render(
      <ul>
        <MarginLineBlock line={line} />
      </ul>,
    );
    expect(screen.queryByText(L.drawer.floor)).not.toBeInTheDocument();
  });
});
