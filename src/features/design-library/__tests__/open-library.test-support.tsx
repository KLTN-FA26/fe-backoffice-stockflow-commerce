import "@/test/jsdom-popover";

import { vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { DesignLibraryPage } from "..";
import { BACKGROUND_GROUPS, ELEMENT_GROUPS, FONTS, item, TEXT_GROUPS, textRow } from "./fixtures";
import { drawingOf, KEY, sampleRow } from "./samples-fixtures";

import type { DesignLibraryKind } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { RouteTable, TestRole } from "@/test/api-screen";
import type { LibraryItem } from "../types";
import type { SampleRow } from "./samples-fixtures";

/** Trang chuyển sang màn soạn khi sửa / tạo mẫu chữ và mẫu ghép. */
export const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

interface OpenOptions {
  role?: TestRole;
  search?: string;
  /** Quyền thêm ngoài bộ của vai trò. */
  extra?: readonly PermissionCode[];
  items?: LibraryItem[];
  /** Mẫu chữ như BE trả (không có `kind`). */
  texts?: ReturnType<typeof textRow>[];
  samples?: SampleRow[];
  page?: (params: unknown) => unknown;
  routes?: { get?: RouteTable; post?: RouteTable; put?: RouteTable; delete?: RouteTable };
}

export const SAMPLE_DRAWINGS: RouteTable = Object.fromEntries(
  Object.values(KEY).map((key) => [
    `/design-library-samples/drawings/${key}`,
    () => drawingOf(key),
  ]),
);

/** Mở trang Kho mẫu với API giả lập theo đường dẫn của BE. */
export function openLibrary({
  role = "SALES_MANAGER",
  search = "",
  extra,
  items = [item()],
  texts = [textRow()],
  samples = [sampleRow()],
  page = () => bePage(items),
  routes = {},
}: OpenOptions = {}) {
  const api = mockApi(
    role,
    {
      ...routes,
      get: {
        "/design-library-items": page,
        "/design-library-texts": () => bePage(texts),
        "/design-library-samples": () => bePage(samples),
        ...SAMPLE_DRAWINGS,
        "/design-library-groups": (params) =>
          ({ BACKGROUND: BACKGROUND_GROUPS, ELEMENT: ELEMENT_GROUPS, TEXT: TEXT_GROUPS })[
            (params as { kind: DesignLibraryKind }).kind
          ],
        ...routes.get,
      },
    },
    { extra },
  );
  renderScreen(<DesignLibraryPage fonts={FONTS} />, role, search);
  return api;
}

/** Tham số của lần gọi danh sách gần nhất. */
export const lastParams = (
  api: ReturnType<typeof mockApi>,
  path = "/design-library-items",
): unknown => api.get.mock.calls.filter(([url]) => url === path).at(-1)?.[1]?.params;
