"use client";

/**
 * Cờ trợ lý AI phía client (đọc ở server từ `ASSISTANT_UI`, xem `src/lib/config.ts`; `AppProviders` đặt giá trị). File
 * riêng, không nằm trong `app-providers.tsx`: test cũ `vi.mock` cả module đó, nên component cũ đọc cờ từ đây không vỡ.
 */
import { createContext, useContext } from "react";

const AssistantUiContext = createContext(false);

/** Phần trợ lý AI có đang bật không. Mặc định tắt. */
export function useAssistantUi(): boolean {
  return useContext(AssistantUiContext);
}

/** Đặt cờ cho một cây con (root layout qua `AppProviders`; test bật / tắt cờ). */
export const AssistantUiProvider = AssistantUiContext.Provider;
