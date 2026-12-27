/**
 * Server-side app config — single source for env-derived flags.
 *
 * USE_MOCK is server-only (no NEXT_PUBLIC_ prefix): it is read once here, in
 * a Server Component (root layout), and threaded down to client components
 * via context (see `MockModeProvider`/`useIsMock` in `providers/app-providers.tsx`).
 * Client code must never read `process.env.USE_MOCK` directly.
 */

export const IS_MOCK = process.env.USE_MOCK === "true";

/**
 * Bật / tắt toàn bộ phần trợ lý AI ở FE (kế hoạch v2 Q8). Server-only, MẶC ĐỊNH TẮT, cùng mẫu USE_MOCK: đọc một lần ở
 * root layout, đưa xuống client qua `useAssistantUi`. Tắt → không khối, trang, mục menu hay lệnh mạng nào tới `/assistant`.
 */
export const IS_ASSISTANT_UI = process.env.ASSISTANT_UI === "true";

/**
 * STOREFRONT_URL: địa chỉ trang khách, để màn soạn mẫu nhờ `/xem-thu-mau` của nó vẽ thử (docs 12 §4.13). Server-only, đưa
 * xuống qua props của trang; trang khách phải khai địa chỉ của trang này ở BACKOFFICE_ORIGINS. Vắng hoặc sai → không có
 * hình xem thử, mẫu vẫn soạn và lưu được.
 */
export const STOREFRONT_URL: string | null = webUrl(process.env.STOREFRONT_URL);

function webUrl(value: string | undefined): string | null {
  const url = URL.parse(value?.trim() ?? "");
  return url && /^https?:$/.test(url.protocol) ? url.origin : null;
}
