import "@/test/jsdom-popover";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { DesignLibraryPage } from "..";
import { BACKGROUND_GROUPS, ELEMENT_GROUPS, item } from "./fixtures";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { RouteTable, TestRole } from "@/test/api-screen";
import type { LibraryItem } from "../types";

interface OpenOptions {
  role?: TestRole;
  search?: string;
  /** Quyền thêm ngoài bộ của vai trò. */
  extra?: readonly PermissionCode[];
  items?: LibraryItem[];
  page?: (params: unknown) => unknown;
  routes?: { get?: RouteTable; post?: RouteTable; put?: RouteTable; delete?: RouteTable };
}

/** Mở trang Kho mẫu với API giả lập theo đường dẫn của BE. */
export function openLibrary({
  role = "SALES_MANAGER",
  search = "",
  extra,
  items = [item()],
  page = () => bePage(items),
  routes = {},
}: OpenOptions = {}) {
  const api = mockApi(
    role,
    {
      ...routes,
      get: {
        "/design-library-items": page,
        "/design-library-groups": (params) =>
          (params as { kind: string }).kind === "ELEMENT" ? ELEMENT_GROUPS : BACKGROUND_GROUPS,
        ...routes.get,
      },
    },
    { extra },
  );
  renderScreen(<DesignLibraryPage />, role, search);
  return api;
}

/** Tham số của lần gọi danh sách gần nhất. */
export const lastParams = (api: ReturnType<typeof mockApi>): unknown =>
  api.get.mock.calls.filter(([url]) => url === "/design-library-items").at(-1)?.[1]?.params;
