/**
 * Render màn xuất kho trong test với API giả lập theo URL — đi qua đúng chuỗi thật:
 * `/identity/me/permissions` (mã quyền) → useFulfillmentActor → UI.
 * Bộ quyền chép seed BE V20260903000100 + V20260919001300 + V20261022000200 (BE PR #148).
 */

import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { vi } from "vitest";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS as PACK,
  FULFILLMENT_PACKING_PERMISSIONS as PACKING,
  FULFILLMENT_PICK_PERMISSIONS as PICK,
  FULFILLMENT_PICKING_PERMISSIONS as PICKING,
  FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS as ASSIGNMENT,
  FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS as OVERSIGHT,
  ORDER_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";
import { TooltipProvider } from "@/components/ui/tooltip";

import { PICKER_ID, WAREHOUSE_ID } from "./task";

import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import type { PermissionCode } from "@/lib/auth";

/** Người đăng nhập trong test = một bộ mã quyền (FE không đọc tên vai trò để quyết định quyền). */
export interface TestIdentity {
  permissions: readonly PermissionCode[];
  /** Phạm vi dữ liệu của `GET /identity/me/permissions` (mặc định ALL — không giới hạn kho). */
  dataScope?: "WAREHOUSE" | "ALL";
  /** Kho được gán khi `dataScope` = WAREHOUSE. */
  warehouses?: readonly { id: string; prefix: string }[];
}

/** Đọc task + hàng chờ / phiên đóng gói (seed: nhân viên kho, quản lý kho). */
const FLOOR_READ: PermissionCode[] = [...Object.values(PICK), ...Object.values(PACK)];
/** Ghi: lấy hàng + đóng gói (BE PR #148: fulfillment-picking, fulfillment-packing). */
const FLOOR: PermissionCode[] = [
  ...FLOOR_READ,
  ...Object.values(PICKING),
  PACKING.read,
  PACKING.update,
];
/** Quản lý kho: thêm tiếp quản phiên, gán / giám sát task. */
const MANAGER: PermissionCode[] = [
  ...FLOOR,
  PACKING.approve,
  ...Object.values(ASSIGNMENT),
  OVERSIGHT.read,
];

/** Bộ quyền theo seed BE. Vai trò kho KHÔNG có sales-orders:READ. */
export const IDENTITIES = {
  warehouseStaff: { permissions: FLOOR },
  warehouseManager: { permissions: MANAGER },
  // Điều phối: gán / giám sát task, đọc task; không có quyền đóng gói
  orderCoordinator: {
    permissions: [
      ...Object.values(PICK),
      ...Object.values(ASSIGNMENT),
      OVERSIGHT.read,
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
    ],
  },
  // Không có VIEW_PAGE ở cả hai resource; chỉ đọc
  qcStaff: { permissions: [PICK.read, PACK.read] },
} satisfies Record<string, TestIdentity>;

export type RouteHandler = (params: unknown, body?: unknown, config?: unknown) => unknown;

/** Giả lập `api.get/post/put` theo URL. Trả spy để kiểm params / body đã gửi. */
export function mockFulfillmentApi(
  identity: TestIdentity,
  getRoutes: Record<string, RouteHandler>,
  postRoutes: Record<string, RouteHandler> = {},
  putRoutes: Record<string, RouteHandler> = {},
  deleteRoutes: Record<string, RouteHandler> = {},
) {
  const get = vi
    .spyOn(api, "get")
    .mockImplementation(async (url: string, config?: { params?: unknown }) => {
      if (url === "/identity/me/permissions") {
        return {
          data: {
            roles: ["TEST"],
            permissions: [...identity.permissions],
            dataScope: identity.dataScope ?? "ALL",
            ...(identity.warehouses ? { warehouses: [...identity.warehouses] } : {}),
          },
        };
      }
      const handler = getRoutes[url];
      if (!handler) throw new Error(`Không có mock cho GET ${url}`);
      return { data: await handler(config?.params) };
    });
  const post = vi
    .spyOn(api, "post")
    .mockImplementation(async (url: string, body?: unknown, config?: unknown) => {
      const handler = postRoutes[url];
      if (!handler) throw new Error(`Không có mock cho POST ${url}`);
      // `headers` như AxiosResponse — tải file (PDF nhãn) đọc `content-disposition`
      return { data: await handler(undefined, body, config), headers: {} };
    });
  const del = vi
    .spyOn(api, "delete")
    .mockImplementation(async (url: string, config?: { params?: unknown }) => {
      const handler = deleteRoutes[url];
      if (!handler) throw new Error(`Không có mock cho DELETE ${url}`);
      return { data: await handler(config?.params) };
    });
  const put = vi.spyOn(api, "put").mockImplementation(async (url: string, body?: unknown) => {
    const handler = putRoutes[url];
    if (!handler) throw new Error(`Không có mock cho PUT ${url}`);
    return { data: await handler(undefined, body) };
  });
  return { get, post, put, del };
}

/** Kho của tab theo kho trong test — trùng kho của task mẫu (`WAREHOUSE_ID`). */
export const TAB_WAREHOUSE = { id: WAREHOUSE_ID, prefix: "HCM", name: "Kho Hồ Chí Minh" };

/**
 * `userId` mặc định là người được gán của fixture `apiTask()`; `searchParams` = URL ban đầu (nuqs); `onUrlUpdate` nhận
 * mỗi lần màn ghi URL (kiểm bộ lọc lên URL).
 */
export function renderFulfillmentScreen(
  ui: React.ReactElement,
  userId: string = PICKER_ID,
  searchParams = "",
  onUrlUpdate?: OnUrlUpdateFunction,
) {
  // Ô chọn gõ-thẳng (cmdk) cần ResizeObserver / scrollIntoView mà jsdom không có
  patchCmdk();
  useAuthStore.setState({
    user: {
      userId,
      username: "t@t.vn",
      fullName: "Test",
      email: "t@t.vn",
      status: "ACTIVE",
      roles: [],
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter searchParams={searchParams} hasMemory onUrlUpdate={onUrlUpdate}>
        <Suspense fallback={<div>loading</div>}>
          {/* Màn lấy hàng / kiểm thùng / cất lại nằm trong tab theo kho (spec 2026-11-22) */}
          <WorkspaceWarehouseProvider value={TAB_WAREHOUSE}>
            {/* Nút "Tạo mới" trên topbar có tooltip — app bọc TooltipProvider ở layout */}
            <TooltipProvider>{ui}</TooltipProvider>
          </WorkspaceWarehouseProvider>
        </Suspense>
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
}

/**
 * Chọn một mục của shadcn `Select` (Radix): bấm trigger theo nhãn rồi bấm option.
 * jsdom thiếu pointer capture / scrollIntoView mà Radix gọi khi mở danh sách → vá rỗng.
 */
export async function pickSelectOption(
  user: { click: (el: Element) => Promise<void> },
  trigger: string | RegExp,
  option: string | RegExp,
) {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  await user.click(await screen.findByRole("combobox", { name: trigger }));
  await user.click(await screen.findByRole("option", { name: option }));
}

/** jsdom thiếu `ResizeObserver` / `scrollIntoView` mà `cmdk` (popover công cụ toolbar, lọc header cột) dùng → vá rỗng. */
export function patchCmdk() {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
}

/** Quét một mã vào ô quét lớn (`ScanInput`): gõ mã rồi Enter như máy quét. `scope` = hộp thoại chứa ô quét (nếu có). */
export async function scanCode(
  user: { type: (el: Element, text: string) => Promise<void> },
  label: string | RegExp,
  code: string,
  scope?: HTMLElement,
) {
  const field = scope ? within(scope).getByLabelText(label) : await screen.findByLabelText(label);
  await user.type(field, `${code}{Enter}`);
}

/**
 * Chọn một mục của combobox gõ-thẳng (`InputCombobox`, vd `CodeCombobox`): bấm ô theo nhãn, gõ chữ để lọc rồi
 * bấm option khớp tên. jsdom thiếu `ResizeObserver` / `scrollIntoView` mà `cmdk` dùng → vá trước.
 */
export async function pickInputComboboxOption(
  user: {
    click: (el: Element) => Promise<void>;
    type: (el: Element, text: string) => Promise<void>;
  },
  label: string | RegExp,
  option: string,
) {
  patchCmdk();
  const box = await screen.findByRole("combobox", { name: label });
  await user.click(box);
  await user.type(box, option);
  await user.click(await screen.findByRole("option", { name: option }));
}

/**
 * Quét / gõ đủ một mã vào combobox gõ-thẳng rồi Enter (máy quét kiểu bàn phím): KHÔNG bấm option — danh sách phải chọn
 * đúng mã đã gõ, kể cả khi có mã dài hơn chứa nó ("A-01-1" so với "A-01-10").
 */
export async function scanInputComboboxCode(
  user: {
    click: (el: Element) => Promise<void>;
    type: (el: Element, text: string) => Promise<void>;
  },
  label: string | RegExp,
  code: string,
) {
  patchCmdk();
  const box = await screen.findByRole("combobox", { name: label });
  await user.click(box);
  await user.type(box, `${code}{Enter}`);
}
