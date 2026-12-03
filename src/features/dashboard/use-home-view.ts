"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { useCan } from "@/lib/auth/components/Can";

import { ADMIN_HOME_MARKER } from "./admin-home";

import type { WorkProfileChoice, WorkProfileKey } from "@/components/backoffice/work-profiles";
import type { WorkHomeProfile } from "./work-queues";

/** Trang người quản trị xem thay trang quản trị (khoá URL `view`) — chỉ đổi trang chủ, menu và quyền không đổi. */
const HOME_VIEWS = ["sales", "sales-lead", "finance", "operations"] as const;

/** Trang chủ đang hiện: trang quản trị, hoặc một bộ hàng việc. */
export type HomeView = "admin" | WorkHomeProfile;

export interface HomeViewState {
  /** `undefined` khi quyền chưa tải. */
  home: HomeView | undefined;
  /** Người xem có trang chủ quản trị (theo quyền đặc trưng, không theo tên vai trò — UI-only, BE kiểm lại). */
  isAdmin: boolean;
  /** Bộ hàng việc người quản trị xem được thay trang quản trị: hồ sơ đang khớp (trừ Kho) và kho / sản xuất. */
  viewChoices: readonly WorkHomeProfile[];
  /** Đổi trang đang xem; `null` = về trang quản trị. */
  setView: (view: WorkHomeProfile | null) => void;
}

/** Hồ sơ có bộ hàng việc riêng; hồ sơ Kho xem bộ kho và sản xuất. */
const ownProfiles = (matching: readonly WorkProfileKey[]): WorkHomeProfile[] =>
  matching.flatMap((key) => (key === "warehouse" ? [] : [key]));

/**
 * Trang chủ theo hồ sơ công việc (§E1): hồ sơ Kinh doanh / Quản lý kinh doanh / Kế toán → việc của hồ sơ; hồ sơ Kho →
 * việc kho và sản xuất; "Tất cả chức năng" → trang quản trị cho người giữ quyền đặc trưng quản trị, còn lại → việc kho
 * và sản xuất. Người quản trị xem việc của một vai trò qua `?view=` (không có ô chọn bố cục menu — menu theo hồ sơ khớp).
 */
export function useHomeView(
  profile: WorkProfileChoice | undefined,
  matching: readonly WorkProfileKey[],
): HomeViewState {
  const isAdmin = useCan(ADMIN_HOME_MARKER);
  const [view, setView] = useQueryState("view", parseAsStringLiteral(HOME_VIEWS));
  const viewChoices: WorkHomeProfile[] = [...ownProfiles(matching), "operations"];
  const base = {
    isAdmin,
    viewChoices,
    setView: (next: WorkHomeProfile | null) => void setView(next),
  };
  if (profile === undefined) return { ...base, home: undefined };
  if (profile === "warehouse") return { ...base, home: "operations" };
  if (profile !== "all") return { ...base, home: profile };
  if (!isAdmin) return { ...base, home: "operations" };
  return { ...base, home: view && viewChoices.includes(view) ? view : "admin" };
}
