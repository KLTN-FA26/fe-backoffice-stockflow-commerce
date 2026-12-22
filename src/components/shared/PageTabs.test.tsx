import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { PageTabPanel, PageTabs } from "./PageTabs";

const TABS = [
  { value: "a", label: "Một" },
  { value: "b", label: "Hai" },
  { value: "c", label: "Ba" },
  { value: "d", label: "Bốn" },
] as const;
type Key = (typeof TABS)[number]["value"];

function Harness({ start = "a" }: { start?: Key }) {
  const [value, setValue] = useState<Key>(start);
  return (
    <>
      <PageTabs
        tabs={TABS}
        value={value}
        onChange={setValue}
        idPrefix="t"
        ariaLabel="Thử"
        more={["c", "d"]}
      />
      <PageTabPanel idPrefix="t" value={value}>
        nội dung {value}
      </PageTabPanel>
    </>
  );
}

describe("PageTabs — tab ít dùng trong nút Thêm", () => {
  it("shows only the main tabs plus a Thêm button holding the rest", async () => {
    render(<Harness />);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Một", "Hai"]);
    await userEvent.click(screen.getByRole("button", { name: "Thêm" }));
    await userEvent.click(await screen.findByRole("button", { name: "Bốn" }));
    expect(screen.getByText("nội dung d")).toBeInTheDocument();
    // The strip does not grow: the Thêm button becomes the chosen tab and labels the panel
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Một", "Hai", "Bốn"]);
    expect(screen.getByRole("tab", { name: "Bốn" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("button", { name: "Thêm" })).toBeNull();
    expect(screen.getByRole("tabpanel", { name: "Bốn" })).toBeInTheDocument();
  });

  it("arrow keys move between the tabs on the strip", async () => {
    render(<Harness />);
    screen.getByRole("tab", { name: "Một" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByText("nội dung b")).toBeInTheDocument();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByText("nội dung a")).toBeInTheDocument();
  });

  it("goes left from the Thêm button to the last tab on the strip", async () => {
    render(<Harness start="d" />);
    screen.getByRole("tab", { name: "Bốn" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByText("nội dung b")).toBeInTheDocument();
  });
});
