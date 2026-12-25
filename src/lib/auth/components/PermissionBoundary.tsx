"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";

import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";
import { hasPermission, useMyPermissions } from "@/lib/auth/me-permissions";
import { describePermission } from "@/lib/auth/permission-text";

import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";

/** Local page UX; AuthGuard owns 401 navigation, Spring owns enforcement. */
export function PermissionBoundary({
  permissions,
  children,
  variant = "detail",
}: {
  permissions: readonly PermissionCode[];
  children: ReactNode;
  variant?: "list" | "detail";
}) {
  const authenticated = useAuthStore((state) => state.status === "authenticated");
  const query = useMyPermissions();
  if (!authenticated || query.isPending) return <PageSkeleton variant={variant} />;
  if (query.isError && !(query.error instanceof ApiError && query.error.status === 403))
    return (
      <section role="alert" className="space-y-4 p-[var(--card-pad)]">
        <h2 className="text-ink-primary font-semibold">{PERMISSION_UI.errorTitle}</h2>
        <Button onClick={() => void query.refetch()}>{PERMISSION_UI.retry}</Button>
      </section>
    );
  const missing = query.isError
    ? permissions
    : permissions.filter((code) => !hasPermission(query.data, code));
  if (missing.length > 0) return <Denied missing={missing} />;
  return children;
}

/** Trang 403 (vòng kiểm 3, P1): nói cần quyền gì, nhờ ai, và lối về trang chủ — không để người dùng tự đoán. */
function Denied({ missing }: { missing: readonly PermissionCode[] }) {
  return (
    <section role="alert" className="max-w-[68ch] space-y-3 p-[var(--card-pad)]">
      <h2 className="text-ink-primary font-semibold">{PERMISSION_UI.deniedTitle}</h2>
      <p className="text-ink-secondary">{PERMISSION_UI.deniedDescription}</p>
      <div className="text-ink-secondary text-[0.8125rem]">
        <p>{PERMISSION_UI.deniedNeeds}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {missing.map((code) => (
            // Mã quyền chỉ ở chú thích khi rê chuột — để người quản trị tra, không phải chữ cho người dùng
            <li key={code} title={code}>
              {describePermission(code)}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-ink-secondary text-[0.8125rem]">{PERMISSION_UI.deniedWhoToAsk}</p>
      <Button asChild size="sm" variant="outline">
        <Link href={ADMIN_ROUTES.home}>{PERMISSION_UI.backHome}</Link>
      </Button>
    </section>
  );
}
