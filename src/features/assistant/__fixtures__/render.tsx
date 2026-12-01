/**
 * Render khối / trang trợ lý trong test: API giả lập theo URL (mẫu `test/production-screen.tsx`), bộ mã quyền tuỳ ý qua
 * chuỗi thật `/identity/me/permissions` → `useCan`, và cờ `ASSISTANT_UI` bật / tắt.
 */
import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { vi } from "vitest";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import { TooltipProvider } from "@/components/ui/tooltip";
import { AssistantUiProvider } from "@/providers/app-providers";

import type { PermissionCode } from "@/lib/auth/me-permissions";

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};

export type RouteHandler = (params: unknown, body?: unknown) => unknown;
export type Routes = Record<string, RouteHandler>;

/** `api.get/post` theo URL; URL không khai báo → lỗi rõ ràng. Handler ném `ApiError` để giả lập lỗi BE. */
export function mockAssistantApi(
  permissions: readonly PermissionCode[],
  routes: { get?: Routes; post?: Routes } = {},
) {
  const missing = (verb: string, url: string) => new Error(`Không có mock cho ${verb} ${url}`);
  const get = vi
    .spyOn(api, "get")
    .mockImplementation(async (url: string, config?: { params?: unknown }) => {
      if (url === "/identity/me/permissions")
        return { data: { roles: ["TEST"], permissions, dataScope: "ALL" } };
      const handler = routes.get?.[url];
      if (!handler) throw missing("GET", url);
      return { data: handler(config?.params) };
    });
  const post = vi.spyOn(api, "post").mockImplementation(async (url: string, body?: unknown) => {
    const handler = routes.post?.[url];
    if (!handler) throw missing("POST", url);
    return { data: handler(undefined, body) };
  });
  return { get, post };
}

/** Số lệnh mạng tới `/assistant` (không tính lệnh đọc quyền). */
export function assistantCalls(spy: { mock: { calls: unknown[][] } }): number {
  return spy.mock.calls.filter(([url]) => typeof url === "string" && url.startsWith("/assistant"))
    .length;
}

export function renderAssistant(
  ui: React.ReactElement,
  { flag = true, searchParams = "" }: { flag?: boolean; searchParams?: string } = {},
) {
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "Test",
      email: "t@t.vn",
      roles: [],
      username: "test",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
    impersonatedRole: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AssistantUiProvider value={flag}>
        <NuqsTestingAdapter searchParams={searchParams} hasMemory>
          <TooltipProvider>
            <Suspense fallback={<div>loading</div>}>{ui}</Suspense>
          </TooltipProvider>
        </NuqsTestingAdapter>
      </AssistantUiProvider>
    </QueryClientProvider>,
  );
}
