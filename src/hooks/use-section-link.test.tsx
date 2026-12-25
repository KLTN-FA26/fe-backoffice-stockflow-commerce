import { StrictMode, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openSection, useSectionAnchor, useSectionLink } from "./use-section-link";

const TABS = new Map([
  ["contract", "money"],
  ["shipments", "delivery"],
]);
const opened = vi.fn();

/** A page with two tabs; each section exists only while its tab is open. */
function Page() {
  const [tab, setTab] = useState("delivery");
  useSectionLink(TABS, (next) => {
    opened(next);
    setTab(next);
  });
  return tab === "money" ? (
    <section id="contract">HĐ</section>
  ) : (
    <section id="shipments">Lô</section>
  );
}

/** Long enough for the section to be found, held in place and let go. */
const settle = () => act(() => vi.advanceTimersByTime(3_000));

const scrolled: string[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  opened.mockReset();
  scrolled.length = 0;
  // jsdom has no scrollIntoView
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
    scrolled.push(this.id);
  };
});
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

describe("useSectionLink — a link to a section kept inside a tab", () => {
  it("opens the section's tab, brings it to the top with the reading position, then takes the hash off", () => {
    window.history.replaceState(null, "", "/admin/orders/1?q=a#contract");
    render(<Page />);
    act(() => vi.advanceTimersByTime(300));
    expect(opened).toHaveBeenCalledWith("money");
    expect(scrolled).toContain("contract");
    expect(screen.getByText("HĐ")).toHaveFocus();
    expect(window.location.hash).toBe("#contract");
    settle();
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?q=a");
  });

  it("works the same when effects run twice (StrictMode)", () => {
    window.history.replaceState(null, "", "/admin/orders/1#contract");
    render(
      <StrictMode>
        <Page />
      </StrictMode>,
    );
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByText("HĐ")).toBeInTheDocument();
    expect(scrolled).toContain("contract");
  });

  it("follows a link pressed while the page is open, and the same one again after moving to another tab", () => {
    render(<Page />);
    expect(opened).not.toHaveBeenCalled();
    act(() => openSection("contract"));
    settle();
    expect(screen.getByText("HĐ")).toBeInTheDocument();
    act(() => openSection("shipments"));
    settle();
    expect(screen.getByText("Lô")).toBeInTheDocument();
    act(() => openSection("contract"));
    settle();
    expect(opened.mock.calls.map(([tab]) => tab)).toEqual(["money", "delivery", "money"]);
  });

  it("adds no entry to the browser's history: Back leaves the page as before", () => {
    render(<Page />);
    const entries = window.history.length;
    act(() => openSection("contract"));
    settle();
    expect(window.history.length).toBe(entries);
  });

  it("lets go as soon as the person scrolls or presses a key", () => {
    window.history.replaceState(null, "", "/admin/orders/1#contract");
    render(<Page />);
    act(() => vi.advanceTimersByTime(300));
    act(() => void window.dispatchEvent(new Event("wheel")));
    const before = scrolled.length;
    settle();
    expect(scrolled).toHaveLength(before);
    expect(window.location.hash).toBe("");
  });

  it("on a page without tabs: waits for a section that comes with its data, then goes there", () => {
    function Report({ loaded }: { loaded: boolean }) {
      useSectionAnchor("sales");
      return loaded ? <section id="sales">Doanh số</section> : <p>Đang tải</p>;
    }
    window.history.replaceState(null, "", "/admin/reports/finance#sales");
    const { rerender } = render(<Report loaded={false} />);
    act(() => vi.advanceTimersByTime(300));
    expect(scrolled).toEqual([]);
    rerender(<Report loaded />);
    act(() => vi.advanceTimersByTime(300));
    expect(scrolled).toContain("sales");
    expect(screen.getByText("Doanh số")).toHaveFocus();
  });

  it("leaves a hash it does not know alone", () => {
    window.history.replaceState(null, "", "/admin/orders/1#something");
    render(<Page />);
    settle();
    expect(opened).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#something");
  });
});
