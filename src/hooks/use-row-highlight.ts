"use client";

import { useEffect, useRef, useState } from "react";
import { parseAsArrayOf, parseAsString, useQueryState } from "nuqs";

import { ROW_HIGHLIGHT_MS, ROW_HIGHLIGHT_PARAM } from "@/constants";

import type { RowHighlightPhase } from "@/constants";

/** Dòng đang được làm nổi ghi ở thuộc tính này — hook tìm nó để cuộn tới. */
export const ROW_HIGHLIGHT_ATTR = "data-row-highlight";

const PARSER = parseAsArrayOf(parseAsString);

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Dòng đầu tiên đang nổi có nằm trong khung nhìn không (chiều dọc). */
function isInView(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.top >= 0 && rect.bottom <= window.innerHeight;
}

interface Active {
  /** Số thứ tự lần làm nổi — đổi thì chạy lại đồng hồ và cuộn. */
  token: number;
  ids: ReadonlySet<string>;
  phase: RowHighlightPhase;
}

/**
 * Làm nổi dòng vừa tạo / vừa chạm tới khi trang được mở bằng nút của toast (`?highlight=<id>[,<id>]`, nuqs).
 *
 * - `ready`: dữ liệu bảng đã tải (dòng đã có trên màn) — chưa sẵn sàng thì giữ nguyên tham số, chưa làm gì.
 * - Dùng một lần: ngay khi bắt đầu, tham số bị xoá khỏi URL (`replace`, không thêm mục lịch sử) nên F5 / quay lại
 *   không làm nổi lại; id đã nhận vẫn được giữ trong hook cho tới khi hết giờ.
 * - Đồng hồ: `ROW_HIGHLIGHT_MS.visible` hiện rõ, rồi `fade` mờ dần (`phaseOf` đổi `on` → `fading`, class CSS lo
 *   transition). Người bật `prefers-reduced-motion`: không có `fading`, gỡ hẳn sau `visible`.
 * - Dòng đầu tiên nổi không nằm trong khung nhìn thì cuộn tới giữa màn hình.
 * - Id không có trong bảng (khác trang phân trang, đã bị lọc) thì không làm gì — không bịa dòng.
 *
 * Gắn vào bảng: `<DataTable rowHighlight={(row) => highlight.phaseOf(row.id)} />`.
 */
export function useRowHighlight(ready = true) {
  const [param, setParam] = useQueryState(ROW_HIGHLIGHT_PARAM, PARSER);
  const [active, setActive] = useState<Active | null>(null);
  const [handledKey, setHandledKey] = useState("");
  const paramKey = param?.join(",") ?? "";

  // Nhận tham số mới (render-time update, không dùng effect): một khoá chỉ nhận một lần; tham số rỗng thì mở khoá để
  // lần sau cùng id vẫn làm nổi lại được.
  if (!paramKey && handledKey) {
    setHandledKey("");
  } else if (ready && paramKey && paramKey !== handledKey && param) {
    setHandledKey(paramKey);
    setActive({
      token: (active?.token ?? 0) + 1,
      ids: new Set(param.filter((id) => id !== "")),
      phase: "on",
    });
  }

  const token = active?.token;
  const setParamRef = useRef(setParam);
  useEffect(() => {
    setParamRef.current = setParam;
  });

  useEffect(() => {
    if (token === undefined) return;
    // Đã dùng — gỡ khỏi URL để F5 / quay lại không làm nổi lại
    void setParamRef.current(null, { history: "replace" });
    const reduced = prefersReducedMotion();
    const toFading = setTimeout(
      () =>
        setActive((current) =>
          current?.token !== token ? current : reduced ? null : { ...current, phase: "fading" },
        ),
      ROW_HIGHLIGHT_MS.visible,
    );
    const done = reduced
      ? undefined
      : setTimeout(
          () => setActive((current) => (current?.token === token ? null : current)),
          ROW_HIGHLIGHT_MS.visible + ROW_HIGHLIGHT_MS.fade,
        );
    // Cuộn sau khi dòng đã vẽ với thuộc tính nổi
    const frame = requestAnimationFrame(() => {
      const row = document.querySelector(`[${ROW_HIGHLIGHT_ATTR}]`);
      if (row && !isInView(row)) {
        row.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      }
    });
    return () => {
      clearTimeout(toFading);
      if (done) clearTimeout(done);
      cancelAnimationFrame(frame);
    };
  }, [token]);

  return {
    /** Giai đoạn của dòng có id này; `undefined` = không nổi. */
    phaseOf: (id: string): RowHighlightPhase | undefined =>
      active?.ids.has(id) ? active.phase : undefined,
    /** Đang có dòng nổi. */
    active: active !== null,
  };
}

export type RowHighlight = ReturnType<typeof useRowHighlight>;
