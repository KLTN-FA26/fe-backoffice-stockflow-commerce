"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { createCanvasMeasurer, fontCss } from "@/features/design-library/text/fonts";

import type { ReactNode } from "react";
import type { TextFonts } from "@/features/design-library/text/fonts";
import type { TextKit } from "@/features/design-library/text/text-doc";

const TextKitContext = createContext<TextKit | null>(null);

/** Phông của studio và bộ đo chữ cho mọi chỗ vẽ mẫu chữ (hình nhỏ của danh sách, màn soạn). */
export function TextFontsProvider({ value, children }: { value: TextFonts; children: ReactNode }) {
  const kit = useMemo(() => ({ fonts: value, measure: createCanvasMeasurer() }), [value]);
  return <TextKitContext value={kit}>{children}</TextKitContext>;
}

export function useTextKit(): TextKit {
  const kit = useContext(TextKitContext);
  if (!kit) throw new Error("useTextKit cần TextFontsProvider");
  return kit;
}

/** Kéo cả phần chữ Việt có dấu của phông, không chỉ phần la-tinh. */
const SAMPLE_TEXT = "Tiếng Việt";

/**
 * Nạp các mặt chữ mà `parts` dùng (phông không nạp sẵn). `ready` bật khi mọi mặt chữ đã xong hoặc hỏng: trước đó đo và
 * vẽ sẽ theo phông khác. Trình duyệt không có API phông (jsdom) thì coi như xong ngay.
 */
export function useTextFaces(
  parts: readonly { fontCode: string; bold: boolean; italic: boolean }[],
): boolean {
  const { fonts } = useTextKit();
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const faces = [
    ...new Set(
      parts.flatMap(({ fontCode, bold, italic }) => {
        const font = fonts[fontCode];
        if (!font) return [];
        // Chỉ họ phông đầu: next/font ghép thêm mặt chữ dự phòng `local("Arial")`, máy không có Arial thì báo lỗi oan
        const family = font.family.split(",")[0]?.trim() || font.family;
        return [fontCss({ family, bold, italic: italic && font.italic }, 16)];
      }),
    ),
  ].sort();
  const key = faces.join("\n");
  const set = typeof document === "undefined" ? undefined : document.fonts;
  useEffect(() => {
    if (!key || !set) return;
    let open = true;
    for (const css of key.split("\n")) {
      const settle = () => open && setLoaded((before) => new Set([...before, css]));
      set.load(css, SAMPLE_TEXT).then(settle, settle);
    }
    return () => {
      open = false;
    };
  }, [key, set]);
  return !set || faces.every((css) => loaded.has(css));
}
