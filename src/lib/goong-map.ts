/**
 * Goong Maps JS cho ô địa chỉ có bản đồ. Key maptiles (`GOONG_MAPTILES_KEY`) đọc ở SERVER lúc request
 * (`components/backoffice/GoongMapKey.tsx`) rồi đưa xuống client qua `useGoongMapKey` — không nhúng vào bundle lúc build.
 * Thư viện (WebGL, ~800 kB) chỉ tải khi bản đồ hiện ra.
 */

import type goongjs from "@goongmaps/goong-js";

export type GoongJs = typeof goongjs;

let loading: Promise<GoongJs> | null = null;

/** Tải lười thư viện + CSS một lần; lỗi tải thì lần sau thử lại. */
export function loadGoongJs(): Promise<GoongJs> {
  loading ??= Promise.all([
    import("@goongmaps/goong-js"),
    import("@goongmaps/goong-js/dist/goong-js.css"),
  ]).then(
    ([module]) => module.default,
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}
