import { act, render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ROW_HIGHLIGHT_MS } from "@/constants";

import { ROW_HIGHLIGHT_ATTR, useRowHighlight } from "./use-row-highlight";

import type { UrlUpdateEvent } from "nuqs/adapters/testing";

const ROWS = ["a", "b", "c"];

function Rows({ ready = true }: { ready?: boolean }) {
  const highlight = useRowHighlight(ready);
  return (
    <ul>
      {ROWS.map((id) => {
        const phase = highlight.phaseOf(id);
        return (
          <li key={id} data-testid={id} {...(phase ? { [ROW_HIGHLIGHT_ATTR]: phase } : {})}>
            {id}
          </li>
        );
      })}
    </ul>
  );
}

function renderRows(search: string, ready = true) {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  const view = (isReady: boolean) => (
    <NuqsTestingAdapter searchParams={search} onUrlUpdate={onUrlUpdate} hasMemory>
      <Rows ready={isReady} />
    </NuqsTestingAdapter>
  );
  const utils = render(view(ready));
  return {
    ...utils,
    onUrlUpdate,
    rerenderReady: (isReady: boolean) => utils.rerender(view(isReady)),
  };
}

const phase = (id: string) => screen.getByTestId(id).getAttribute(ROW_HIGHLIGHT_ATTR);

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
  stubReducedMotion(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useRowHighlight — ?highlight=<id>[,<id>]", () => {
  it("đọc danh sách id cách nhau dấu phẩy: các dòng đó nổi, dòng khác không", () => {
    renderRows("?highlight=a,c");
    expect(phase("a")).toBe("on");
    expect(phase("c")).toBe("on");
    expect(phase("b")).toBeNull();
  });

  it("một id đơn lẻ cũng được", () => {
    renderRows("?highlight=b");
    expect(phase("b")).toBe("on");
    expect(phase("a")).toBeNull();
  });

  it("dùng một lần: tham số bị xoá khỏi URL ngay (replace) nhưng dòng vẫn nổi tới hết giờ", () => {
    const { onUrlUpdate } = renderRows("?highlight=a,b");
    // nuqs gộp cập nhật URL trong một khoảng ngắn
    act(() => void vi.advanceTimersByTime(100));
    const last = onUrlUpdate.mock.calls.at(-1)?.[0];
    expect(last?.searchParams.has("highlight")).toBe(false);
    expect(last?.options.history).toBe("replace");
    expect(phase("a")).toBe("on");
  });

  it("tải lại trang (URL đã sạch) → không nổi lại", () => {
    renderRows("");
    expect(phase("a")).toBeNull();
  });

  it("hiện rõ 2 giây rồi mờ dần 1 giây (class CSS lo transition) rồi gỡ", () => {
    renderRows("?highlight=a");
    act(() => void vi.advanceTimersByTime(ROW_HIGHLIGHT_MS.visible - 1));
    expect(phase("a")).toBe("on");
    act(() => void vi.advanceTimersByTime(1));
    expect(phase("a")).toBe("fading");
    act(() => void vi.advanceTimersByTime(ROW_HIGHLIGHT_MS.fade - 1));
    expect(phase("a")).toBe("fading");
    act(() => void vi.advanceTimersByTime(1));
    expect(phase("a")).toBeNull();
  });

  it("prefers-reduced-motion: không có giai đoạn mờ dần, gỡ hẳn sau 2 giây", () => {
    stubReducedMotion(true);
    renderRows("?highlight=a");
    expect(phase("a")).toBe("on");
    act(() => void vi.advanceTimersByTime(ROW_HIGHLIGHT_MS.visible - 1));
    expect(phase("a")).toBe("on");
    act(() => void vi.advanceTimersByTime(1));
    expect(phase("a")).toBeNull();
  });

  it("dữ liệu chưa tải (ready=false): chưa làm gì, giữ tham số; tải xong mới nổi và xoá tham số", () => {
    const { onUrlUpdate, rerenderReady } = renderRows("?highlight=a", false);
    expect(phase("a")).toBeNull();
    expect(onUrlUpdate).not.toHaveBeenCalled();
    rerenderReady(true);
    expect(phase("a")).toBe("on");
    act(() => void vi.advanceTimersByTime(100));
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.has("highlight")).toBe(false);
  });

  it("dòng đầu tiên nổi nằm ngoài khung nhìn → cuộn tới giữa màn hình", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      top: window.innerHeight + 400,
      bottom: window.innerHeight + 440,
    } as DOMRect);
    renderRows("?highlight=b,c");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "smooth" });
  });

  it("dòng đã nằm trong khung nhìn → không cuộn", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      top: 10,
      bottom: 50,
    } as DOMRect);
    renderRows("?highlight=a");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("reduced motion: cuộn không animation", () => {
    stubReducedMotion(true);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      top: window.innerHeight + 400,
      bottom: window.innerHeight + 440,
    } as DOMRect);
    renderRows("?highlight=a");
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "auto" });
  });
});
