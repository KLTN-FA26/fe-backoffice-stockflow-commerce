import { useCallback, useRef } from "react";

import { normalizeLocation, normalizeLpn } from "./selectors";

import type { MoveCreateInput } from "./types";

// The same content always goes out under the same idempotency key (a retry after a lost response replays the move
// instead of making it twice); different content gets a fresh key, otherwise the server refuses it with
// IDEMPOTENCY_KEY_REUSED. BE so sánh TẬP thùng + đích: đổi thứ tự quét không phải lệnh khác.
function signature(input: MoveCreateInput): string {
  const lpns = [...new Set(input.lpns.map(normalizeLpn))].sort();
  return `${lpns.join(",")}→${normalizeLocation(input.toLocation)}`;
}

/** Một id cho mỗi lệnh (tập thùng, đích) — bảng lệnh gửi nhiều lệnh, mỗi đích một lệnh, mỗi lệnh giữ id riêng. */
export function useMoveRequestId() {
  const ids = useRef(new Map<string, string>());
  const idFor = useCallback((input: MoveCreateInput) => {
    const key = signature(input);
    const id = ids.current.get(key) ?? crypto.randomUUID();
    ids.current.set(key, id);
    return id;
  }, []);
  const forget = useCallback((input: MoveCreateInput) => {
    ids.current.delete(signature(input));
  }, []);
  return { idFor, forget };
}
