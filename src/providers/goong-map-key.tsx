"use client";

/**
 * Key bản đồ Goong phía client — server đọc `GOONG_MAPTILES_KEY` lúc request (`GoongMapKey`) và đặt giá trị ở đây.
 * Mặc định rỗng = không có bản đồ (ô gợi ý địa chỉ vẫn chạy).
 */
import { createContext, useContext } from "react";

const GoongMapKeyContext = createContext("");

export function useGoongMapKey(): string {
  return useContext(GoongMapKeyContext);
}

export const GoongMapKeyProvider = GoongMapKeyContext.Provider;
