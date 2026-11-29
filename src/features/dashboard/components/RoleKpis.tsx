"use client";

import { useQuery } from "@tanstack/react-query";
import {
  DASHBOARD_LABELS,
  DASHBOARD_QUERY_KEYS,
  ROLE_DASHBOARD_API,
  ROLE_DASHBOARD_LABELS as L,
  ROLE_DASHBOARD_LIMITS,
} from "@/constants/dashboard";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { StatCell, StatStrip } from "@/components/shared/StatStrip";

import { expiringQuotesParams, fetchCounts } from "../role-api";
import { ROLE_TILES } from "../role-tiles";

import type { RoleTile } from "../role-tiles";

function useTileValue(tile: RoleTile, unreadChats: number | undefined) {
  // "Sắp hết hạn" = SENT, hết hiệu lực trong 3 ngày làm việc Việt Nam (Q-1 `validUntilTo`) — BE đếm, không quét ở FE
  const sources =
    tile.kind === "expiring-quotes"
      ? [
          {
            path: ROLE_DASHBOARD_API.quotes,
            params: expiringQuotesParams(ROLE_DASHBOARD_LIMITS.expiringWithinDays),
          },
        ]
      : (tile.sources ?? []);
  const count = useQuery({
    queryKey: [DASHBOARD_QUERY_KEYS.count, "role", tile.key, sources],
    queryFn: ({ signal }) => fetchCounts(sources, signal),
    enabled: tile.kind !== "unread-chats",
    ...QUERY_TIMES.dashboard,
  });
  const href =
    tile.kind === "expiring-quotes"
      ? `${tile.href}?${new URLSearchParams(sources[0]?.params).toString()}`
      : tile.href;
  if (tile.kind === "unread-chats") return { href, value: unreadChats ?? DASHBOARD_LABELS.loading };
  // Lỗi / đang tải không bao giờ thay bằng số đoán
  if (count.isError)
    return { href, value: DASHBOARD_LABELS.unavailable, title: DASHBOARD_LABELS.unavailableHint };
  return { href, value: count.data ?? DASHBOARD_LABELS.loading };
}

function RoleTileCell({ tile, unreadChats }: { tile: RoleTile; unreadChats?: number }) {
  const state = useTileValue(tile, unreadChats);
  return (
    <StatCell
      label={tile.label}
      icon={tile.icon}
      tone={tile.tone}
      href={state.href}
      value={state.value}
      title={state.title}
    />
  );
}

const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 xl:grid-cols-4",
  5: "grid-cols-2 md:grid-cols-3 xl:grid-cols-5",
  6: "grid-cols-2 md:grid-cols-3 xl:grid-cols-6",
};

/**
 * Hàng "Việc của bạn" trên trang tổng quan (L-12) — chỉ các ô người dùng có đủ quyền; không ô nào thì không hiện.
 * `unreadChats` do trang truyền vào (badge chat dùng chung của sidebar): feature này không import feature chat.
 */
export function RoleKpis({ unreadChats }: { unreadChats?: number }) {
  const permissions = useMyPermissions();
  if (!permissions.isSuccess) return null;
  const visible = ROLE_TILES.filter((tile) =>
    tile.permissions.every((code) => hasPermission(permissions.data, code)),
  );
  if (visible.length === 0) return null;
  return (
    <section aria-label={L.title} className="mb-6">
      <h2 className="text-ink-primary mb-2 text-[0.9375rem] font-semibold">{L.title}</h2>
      <StatStrip columns={COLUMNS[visible.length] ?? COLUMNS[6]}>
        {visible.map((tile) => (
          <RoleTileCell key={tile.key} tile={tile} unreadChats={unreadChats} />
        ))}
      </StatStrip>
    </section>
  );
}
