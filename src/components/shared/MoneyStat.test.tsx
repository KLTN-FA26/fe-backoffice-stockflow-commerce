import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MoneyStat, MoneyStatFailed } from "./MoneyStat";

describe("MoneyStat", () => {
  it("shows the short amount with the whole one beneath, and one line only for a small amount", () => {
    const { rerender } = render(<MoneyStat label="Quá hạn" amount={263_145_000} />);
    expect(screen.getByText("263,1 triệu")).toBeInTheDocument();
    expect(screen.getByText(/^263\.145\.000\s₫$/)).toBeInTheDocument();
    rerender(<MoneyStat label="Quá hạn" amount={950_000} />);
    expect(screen.getAllByText(/₫/)).toHaveLength(1);
  });

  it("is plain text without a target, a link or a button with one", async () => {
    const { rerender } = render(<MoneyStat label="Quá hạn" amount={0} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<MoneyStat label="Quá hạn" amount={0} href="/admin/orders" />);
    expect(screen.getByRole("link", { name: /^Quá hạn: 0\s₫$/ })).toHaveAttribute(
      "href",
      "/admin/orders",
    );

    const onSelect = vi.fn();
    rerender(<MoneyStat label="Quá hạn" amount={0} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: /^Quá hạn/ }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("names the whole tile: the full amount, the change with what it is measured from, the extra figure", () => {
    render(
      <MoneyStat
        label="Doanh thu"
        amount={145_300_000}
        delta={{ text: "+21,1%", direction: "up", hint: "so với kỳ trước" }}
        extra="4 đơn"
        href="/admin/orders"
      />,
    );
    expect(
      screen.getByRole("link", {
        name: /^Doanh thu: 145\.300\.000\s₫, \+21,1% so với kỳ trước, 4 đơn$/,
      }),
    ).toBeInTheDocument();
  });

  it("carries a count as the caller writes it, and words where an amount is not known", () => {
    const { rerender } = render(<MoneyStat label="Hợp đồng" value="5" />);
    expect(screen.getByText("5")).toBeInTheDocument();
    rerender(<MoneyStat label="Còn nợ" amount={null} emptyText="Chưa rõ" />);
    expect(screen.getByText("Chưa rõ")).toBeInTheDocument();
    expect(screen.queryByText(/₫/)).toBeNull();
  });

  it("says which figure did not load and offers to load it again", async () => {
    const onRetry = vi.fn();
    render(<MoneyStatFailed label="Biên" message="Không tải được." onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Biên");
    await userEvent.click(screen.getByRole("button", { name: "Thử lại: Biên" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
