"use client";

import { useEffect, useState } from "react";

import { SCENE_COLORS } from "@/constants";

import { useTheme } from "@/components/theme-provider";

/**
 * Màu cảnh 3D ô kệ đọc từ token CSS (WebGL không hiểu class / biến CSS): nền, khung, lưới theo theme; thùng màu giấy
 * kraft `--scene-carton` như bản đồ kho; thùng sắp cất `--dot-info`, chỗ chuyến giữ `--dot-warning`. Thiếu token (test,
 * SSR) → màu sáng của `SCENE_COLORS`.
 */
export interface BinSceneColors {
  background: string;
  frame: string;
  gridMajor: string;
  gridMinor: string;
  carton: string;
  cartonEdge: string;
  incoming: string;
  reserved: string;
}

const TOKENS: Record<keyof BinSceneColors, string> = {
  background: "--bg-subtle",
  frame: "--ink-secondary",
  gridMajor: "--border-strong",
  gridMinor: "--border-default",
  carton: "--scene-carton",
  cartonEdge: "--scene-carton-dark",
  incoming: "--dot-info",
  reserved: "--dot-warning",
};

export const FALLBACK_BIN_SCENE_COLORS: BinSceneColors = {
  background: SCENE_COLORS.background,
  frame: SCENE_COLORS.shellEdge,
  gridMajor: SCENE_COLORS.gridMajor,
  gridMinor: SCENE_COLORS.gridMinor,
  carton: SCENE_COLORS.gusset,
  cartonEdge: SCENE_COLORS.gussetEdge,
  incoming: SCENE_COLORS.emptySpaceEdge,
  reserved: SCENE_COLORS.gusset,
};

export function readBinSceneColors(root: HTMLElement = document.documentElement): BinSceneColors {
  const style = getComputedStyle(root);
  const entries = (Object.keys(TOKENS) as (keyof BinSceneColors)[]).map(
    (key) =>
      [key, style.getPropertyValue(TOKENS[key]).trim() || FALLBACK_BIN_SCENE_COLORS[key]] as const,
  );
  return Object.fromEntries(entries) as Record<keyof BinSceneColors, string>;
}

/** `ThemeProvider` đặt `data-theme` trong effect chạy SAU effect của con — chờ một khung hình rồi mới đọc token. */
export function useBinSceneColors(): BinSceneColors {
  const { theme } = useTheme();
  const [colors, setColors] = useState<BinSceneColors>(FALLBACK_BIN_SCENE_COLORS);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setColors(readBinSceneColors()));
    return () => cancelAnimationFrame(frame);
  }, [theme]);
  return colors;
}
