import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PanelState } from "./PanelState";

describe("PanelState", () => {
  it("nothing there: the empty sentence, no button", () => {
    render(<PanelState empty="Chưa có hoá đơn." />);
    expect(screen.getByText("Chưa có hoá đơn.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("a failed call says what could not be loaded, never the empty sentence, and can be tried again", async () => {
    const retry = vi.fn();
    render(
      <PanelState failed="Không tải được hoá đơn." empty="Chưa có hoá đơn." onRetry={retry} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được hoá đơn.");
    expect(screen.queryByText("Chưa có hoá đơn.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("still loading: neither sentence", () => {
    render(<PanelState pending empty="Chưa có hoá đơn." />);
    expect(screen.queryByText("Chưa có hoá đơn.")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a call tried again after failing keeps saying it failed until it answers", () => {
    render(<PanelState pending failed="Không tải được hoá đơn." empty="Chưa có hoá đơn." />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
