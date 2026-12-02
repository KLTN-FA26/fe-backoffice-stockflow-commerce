"use client";

import { Check, KeyRound, TriangleAlert, UsersRound } from "lucide-react";

import { ADMIN_HOME_LABELS as L, WORK_QUEUE_LABELS } from "@/constants/dashboard";

import { todayIso } from "@/lib/date-range";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { Skeleton } from "@/components/ui/skeleton";

import { ADMIN_LOCKED_KEY, ADMIN_ROLE_ROWS, ADMIN_USER_ROWS } from "../../admin-home";
import { useWorkCounts } from "../../use-work-counts";
import { placedWorkRows } from "../../work-home-rows";
import { AdminViewAs } from "./AdminViewAs";
import { PermissionsError } from "./PermissionsError";
import { WorkCard } from "./WorkCard";
import { WorkGrid } from "./WorkGrid";
import { WorkHomeHeader } from "./WorkHomeHeader";
import { WorkRow } from "./WorkRow";

import type { ReactNode } from "react";
import type { WorkProfileChoice, WorkProfileKey } from "@/components/backoffice/work-profiles";
import type { WorkRowState } from "../../work-home";

interface AdminHomeProps {
  matching: readonly WorkProfileKey[];
  onProfileChange: (choice: WorkProfileChoice) => void;
  onViewOperations: () => void;
}

const rowsOf = (states: readonly WorkRowState[]) => (
  <ul className="flex flex-col">
    {states.map((state) => (
      <WorkRow key={state.row.key} state={state} />
    ))}
  </ul>
);

/** Trang chủ quản trị: "Cần chú ý", "Người dùng", "Vai trò & quyền", "Xem việc như một vai trò" — mỗi khối gate theo quyền. */
export function AdminHome({ matching, onProfileChange, onViewOperations }: AdminHomeProps) {
  const permissions = useMyPermissions();
  const can = (code: Parameters<typeof hasPermission>[1]) => hasPermission(permissions.data, code);
  const visible = [...ADMIN_USER_ROWS, ...ADMIN_ROLE_ROWS].filter(({ row }) =>
    row.permissions.every(can),
  );
  const counts = useWorkCounts(visible);
  if (permissions.isError) return <PermissionsError onRetry={() => void permissions.refetch()} />;
  if (!permissions.isSuccess) {
    return <Skeleton className="mb-4 h-40 rounded-[var(--card-radius)]" aria-busy="true" />;
  }
  const users = counts.states.filter(({ row }) => ADMIN_USER_ROWS.some((r) => r.row === row));
  const roles = counts.states.filter(({ row }) => ADMIN_ROLE_ROWS.some((r) => r.row === row));
  const locked = users.find(({ row }) => row.key === ADMIN_LOCKED_KEY);
  const attention = locked && { ...locked, row: { ...locked.row, label: L.lockedAccounts } };
  const hasOperations = placedWorkRows("operations", todayIso(), can).length > 0;
  const cells: ((className: string) => ReactNode)[] = [];
  if (attention)
    cells.push((className) => (
      <WorkCard
        key="attention"
        id="admin-attention"
        title={L.attention}
        icon={TriangleAlert}
        className={className}
      >
        {attention.status === "ready" && attention.count === 0 ? (
          <p className="text-ink-secondary flex items-center gap-2 px-3 py-1.5 text-[0.8125rem]">
            <Check className="text-positive size-3.5" aria-hidden />
            {L.attentionClear}
          </p>
        ) : (
          rowsOf([attention])
        )}
      </WorkCard>
    ));
  if (users.length > 0)
    cells.push((className) => (
      <WorkCard
        key="users"
        id="admin-users"
        title={L.users}
        icon={UsersRound}
        className={className}
      >
        {rowsOf(users)}
      </WorkCard>
    ));
  if (roles.length > 0)
    cells.push((className) => (
      <WorkCard key="roles" id="admin-roles" title={L.roles} icon={KeyRound} className={className}>
        {rowsOf(roles)}
      </WorkCard>
    ));
  if (matching.length > 0 || hasOperations)
    cells.push((className) => (
      <AdminViewAs
        key="view-as"
        matching={matching}
        onProfileChange={onProfileChange}
        onViewOperations={hasOperations ? onViewOperations : undefined}
        className={className}
      />
    ));
  const attentionCount =
    attention?.status === "ready" && attention.count !== undefined
      ? String(attention.count)
      : WORK_QUEUE_LABELS.unknown;
  return (
    <section aria-labelledby="work-home-title" className="mb-4">
      <WorkHomeHeader
        summary={`${attention ? `${L.attentionCount(attentionCount)} · ` : ""}${L.scope}`}
        updatedAt={counts.updatedAt}
        isRefreshing={counts.isRefreshing}
        onRefresh={counts.refresh}
      />
      <WorkGrid cells={cells} />
    </section>
  );
}
