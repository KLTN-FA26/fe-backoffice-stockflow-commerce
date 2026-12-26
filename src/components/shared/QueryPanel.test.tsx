import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { QueryPanel } from "./QueryPanel";

const settled = { isPending: false, isError: false, refetch: vi.fn() };
const show = (props: Partial<React.ComponentProps<typeof QueryPanel>> = {}) =>
  render(
    <QueryPanel
      title="Đợt còn nợ"
      query={settled}
      failed="Không tải được các đợt."
      empty={false}
      {...props}
    >
      <p>nội dung</p>
    </QueryPanel>,
  );
const panel = () => screen.getByRole("region", { name: "Đợt còn nợ" });

describe("QueryPanel", () => {
  it("shows the content with the whole count once the call has answered", () => {
    show({ count: 34 });
    expect(within(panel()).getByText("nội dung")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Đợt còn nợ (34)" })).toBeInTheDocument();
  });

  it("nothing to show: the sentence instead of the content, the way out stays", () => {
    show({ empty: "Khách không còn nợ.", actions: <a href="/x">Tất cả các đợt</a> });
    expect(within(panel()).getByText("Khách không còn nợ.")).toBeInTheDocument();
    expect(screen.queryByText("nội dung")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tất cả các đợt" })).toBeInTheDocument();
  });

  it("a failed call is told as a failure, never as nothing to show, and can be tried again", async () => {
    const refetch = vi.fn();
    show({ query: { isPending: false, isError: true, refetch }, empty: "Khách không còn nợ." });
    expect(within(panel()).getByRole("alert")).toHaveTextContent("Không tải được các đợt.");
    expect(screen.queryByText("Khách không còn nợ.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it("while loading nothing is claimed yet", () => {
    show({ query: { ...settled, isPending: true }, empty: "Khách không còn nợ." });
    expect(screen.queryByText("Khách không còn nợ.")).not.toBeInTheDocument();
    expect(screen.queryByText("nội dung")).not.toBeInTheDocument();
  });
});
