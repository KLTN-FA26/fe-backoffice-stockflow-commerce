import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useUnsavedGuard } from "./use-unsaved-guard";

const leave = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

function addLink(href: string, attrs: Record<string, string> = {}) {
  const link = document.createElement("a");
  link.href = href;
  for (const [key, value] of Object.entries(attrs)) link.setAttribute(key, value);
  document.body.appendChild(link);
  return link;
}

describe("useUnsavedGuard", () => {
  it("asks the browser to confirm leaving only while there are unsaved changes", () => {
    const { rerender, unmount } = renderHook(({ dirty }) => useUnsavedGuard(dirty), {
      initialProps: { dirty: false },
    });
    expect(leave()).toBe(false);
    rerender({ dirty: true });
    expect(leave()).toBe(true);
    rerender({ dirty: false });
    expect(leave()).toBe(false);
    rerender({ dirty: true });
    unmount();
    expect(leave()).toBe(false);
  });

  it("blocks an in-app link click while dirty and re-clicks the same link on leave()", () => {
    const { result } = renderHook(() => useUnsavedGuard(true));
    const link = addLink("/admin/load-plans");
    const reached = vi.fn((event: Event) => event.preventDefault());
    link.addEventListener("click", reached);
    act(() => link.click());
    expect(reached).not.toHaveBeenCalled();
    expect(result.current.blocked).toBe(true);
    act(() => result.current.leave());
    expect(result.current.blocked).toBe(false);
    expect(reached).toHaveBeenCalledTimes(1);
  });

  it("stay() keeps the user on the page and the next click is asked again", () => {
    const { result } = renderHook(() => useUnsavedGuard(true));
    const link = addLink("/admin/loads");
    const reached = vi.fn();
    link.addEventListener("click", (event) => {
      event.preventDefault();
      reached();
    });
    act(() => link.click());
    act(() => result.current.stay());
    expect(result.current.blocked).toBe(false);
    expect(reached).not.toHaveBeenCalled();
    act(() => link.click());
    expect(result.current.blocked).toBe(true);
  });

  it("does not guard clean state, new-tab / modified / external / same-page links", () => {
    const clean = renderHook(() => useUnsavedGuard(false));
    const link = addLink("/admin/loads");
    link.addEventListener("click", (event) => event.preventDefault());
    act(() => link.click());
    expect(clean.result.current.blocked).toBe(false);
    clean.unmount();

    const { result } = renderHook(() => useUnsavedGuard(true));
    const blank = addLink("/admin/loads", { target: "_blank" });
    const external = addLink("https://example.org/x");
    const samePage = addLink(`${window.location.pathname}#top`);
    const swallow = (event: Event) => event.preventDefault();
    for (const a of [blank, external, samePage]) {
      a.addEventListener("click", swallow);
      act(() => a.click());
    }
    const modified = addLink("/admin/loads");
    modified.addEventListener("click", swallow);
    act(() => {
      modified.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }),
      );
    });
    expect(result.current.blocked).toBe(false);
  });

  it("asks on browser Back (placeholder entry popped): stay re-inserts it, leave goes back for real", () => {
    const push = vi.spyOn(window.history, "pushState");
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const { result } = renderHook(() => useUnsavedGuard(true));
    expect(push).toHaveBeenCalledTimes(1);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(result.current.blocked).toBe(true);
    act(() => result.current.stay());
    expect(push).toHaveBeenCalledTimes(2);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    act(() => result.current.leave());
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("removes its placeholder history entry when the changes end without leaving", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const { rerender } = renderHook(({ dirty }) => useUnsavedGuard(dirty), {
      initialProps: { dirty: true },
    });
    rerender({ dirty: false });
    expect(back).toHaveBeenCalledTimes(1);
  });
});
